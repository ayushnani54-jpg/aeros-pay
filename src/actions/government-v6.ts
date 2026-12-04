"use server";

import { requireGovernment } from "@/lib/auth";
import { setFeatureFlag } from "@/lib/feature-governance";
import { generateGovernmentActivationCode } from "@/lib/government-activation";
import { db, ensureV5SchemaMigrated } from "@/db/client";
import { government, governmentPublicContent, users } from "@/db/schema";
import { DEFAULT_PUBLIC_CONTENT } from "@/lib/public-content";
import { purgeExpiredBannedAccounts } from "@/lib/ban-purge";
import { eq } from "drizzle-orm";
import type { ActionResult } from "./auth";
import { revalidatePath } from "next/cache";

export async function togglePlatformFeatureFlagAction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  let gov;
  try {
    gov = await requireGovernment();
  } catch {
    return { ok: false, error: "Government authorization required." };
  }
  const featureId = (formData.get("featureId") as string)?.trim();
  const enabledStr = formData.get("enabled");
  const enabled = enabledStr === "true" || enabledStr === "on";
  const reason = (formData.get("reason") as string)?.trim() || undefined;

  if (!featureId) {
    return { ok: false, error: "Feature identifier is required." };
  }

  if (
    (featureId === "aeros_exchange" || featureId === "trading_terminal") &&
    enabled
  ) {
    return {
      ok: false,
      error: "This feature is locked disabled at the application code level.",
    };
  }

  try {
    await setFeatureFlag(featureId, enabled, reason, gov.username);
    revalidatePath("/gov/control-room");
    revalidatePath("/");
    return {
      ok: true,
      message: `Feature ${featureId} updated to ${enabled ? "ENABLED" : "DISABLED"}.`,
    };
  } catch (err: unknown) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to update feature flag.",
    };
  }
}

export async function generateCitizenActivationCodeAction(
  _prev: ActionResult<{ code: string; username: string }> | null,
  formData: FormData,
): Promise<ActionResult<{ code: string; username: string }>> {
  let gov;
  try {
    gov = await requireGovernment();
  } catch {
    return { ok: false, error: "Government authorization required." };
  }
  const identifier = (formData.get("username") as string)?.trim().toLowerCase();
  const notes = (formData.get("adminNotes") as string)?.trim() || undefined;

  if (!identifier) {
    return { ok: false, error: "Citizen username is required." };
  }

  try {
    await ensureV5SchemaMigrated();
    const [targetUser] = await db
      .select({ id: users.id, username: users.username, accessLevel: users.accessLevel })
      .from(users)
      .where(eq(users.username, identifier))
      .limit(1);

    if (!targetUser) {
      return { ok: false, error: `Citizen @${identifier} not found.` };
    }

    const { code } = await generateGovernmentActivationCode({
      userId: targetUser.id,
      adminUsername: gov.username,
      adminNotes: notes,
    });

    revalidatePath("/gov/control-room");
    return {
      ok: true,
      data: { code, username: targetUser.username },
      message: `Activation code generated for @${targetUser.username}: ${code}`,
    };
  } catch (err: unknown) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to generate activation code.",
    };
  }
}

export async function updateGovernmentPublicContentAction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  let gov;
  try {
    gov = await requireGovernment();
  } catch {
    return { ok: false, error: "Government authorization required." };
  }
  const key = (formData.get("key") as string)?.trim();
  const rawValue = formData.get("value");
  const value = typeof rawValue === "string" ? rawValue.trim() : "";

  if (!key) {
    return { ok: false, error: "Content key is required." };
  }
  if (!value && key !== "landing_announcement_banner") {
    return { ok: false, error: "Content value is required." };
  }

  try {
    await ensureV5SchemaMigrated();
    const def = DEFAULT_PUBLIC_CONTENT[key];
    const label = def?.label || key.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
    const isPrivate = def?.isPrivate ?? false;

    // Use UPSERT so new or unseeded keys persist reliably
    await db
      .insert(governmentPublicContent)
      .values({
        key,
        value,
        label,
        isPrivate,
        updatedBy: gov.username,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: governmentPublicContent.key,
        set: {
          value,
          updatedBy: gov.username,
          updatedAt: new Date(),
        },
      });

    revalidatePath("/gov/control-room");
    revalidatePath("/");
    return {
      ok: true,
      message: `Platform setting '${label || key}' updated successfully to '${value}'.`,
    };
  } catch (err: unknown) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to update public content.",
    };
  }
}

export async function setSignupBonusPolicyAction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  try {
    await requireGovernment();
  } catch {
    return { ok: false, error: "Government authorization required." };
  }

  const amount = Number.parseInt(String(formData.get("signupBonusAmount") ?? "0"), 10);
  const maxUsers = Number.parseInt(String(formData.get("signupBonusMaxUsers") ?? "0"), 10);
  const resetCount = formData.get("resetAwardedCount") === "true";

  if (!Number.isInteger(amount) || amount < 0 || amount > 100000) {
    return { ok: false, error: "Signup bonus amount must be a whole integer between 0 and 100,000." };
  }
  if (!Number.isInteger(maxUsers) || maxUsers < 0 || maxUsers > 100000) {
    return { ok: false, error: "Max bonus users must be a whole integer between 0 and 100,000." };
  }

  const [govRow] = await db.select({ id: government.id }).from(government).limit(1);
  if (!govRow) return { ok: false, error: "Government singleton not found." };

  await db
    .update(government)
    .set({
      signupBonusAmount: amount,
      signupBonusMaxUsers: maxUsers,
      ...(resetCount ? { signupBonusAwardedCount: 0 } : {}),
    })
    .where(eq(government.id, govRow.id));

  revalidatePath("/gov/control-room");
  return {
    ok: true,
    message: `Signup bonus policy saved: ${amount} Aeros for up to ${maxUsers} new users${resetCount ? " (counter reset to 0)" : ""}.`,
  };
}

export async function runBanPurgeNowAction(): Promise<
  ActionResult<{ purgedUsers: number; sweptAeros: number; skippedUsernames: string[] }>
> {
  try {
    await requireGovernment();
  } catch {
    return { ok: false, error: "Government authorization required." };
  }

  const res = await purgeExpiredBannedAccounts(24);
  revalidatePath("/gov/users");
  revalidatePath("/gov/treasury");
  return {
    ok: true,
    data: res,
    message: `Purged ${res.purgedUsers} expired banned account(s) and swept ${res.sweptAeros.toLocaleString()} Aeros to Treasury.`,
  };
}

export async function setReferralBonusPolicyAction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  try {
    await requireGovernment();
  } catch {
    return { ok: false, error: "Government authorization required." };
  }

  const enabled = formData.get("referralBonusEnabled") === "true";
  const amount = Number.parseInt(String(formData.get("referralBonusAmount") ?? "100"), 10);

  if (!Number.isInteger(amount) || amount < 0 || amount > 10000) {
    return { ok: false, error: "Referral bonus must be a whole integer between 0 and 10,000." };
  }

  const [govRow] = await db.select({ id: government.id }).from(government).limit(1);
  if (!govRow) return { ok: false, error: "Government singleton not found." };

  await db
    .update(government)
    .set({
      referralBonusEnabled: enabled,
      referralBonusAmount: amount,
    })
    .where(eq(government.id, govRow.id));

  revalidatePath("/gov/control-room");
  return {
    ok: true,
    message: `Invitation referral bonus ${enabled ? "ENABLED" : "DISABLED"} (${amount} Aeros).`,
  };
}
