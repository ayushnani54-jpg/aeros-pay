"use server";

import { formatAeros } from "@/lib/constants";
import { revalidatePath } from "next/cache";
import { requireActiveMember, requireGovernment } from "@/lib/auth";
import { consumeRateLimit, promoIpKey, PROMO_IP_RULE, rateLimitMessage } from "@/lib/ratelimit";
import {
  createPromoCode,
  PromoCodeError,
  redeemPromoCode,
  togglePromoCodeStatus,
} from "@/lib/promo-codes";
import type { ActionResult } from "./auth";

export async function createPromoCodeAction(
  _prev: ActionResult<{ code: string; rewardAmount: number; maxUses: number }> | null,
  formData: FormData,
): Promise<ActionResult<{ code: string; rewardAmount: number; maxUses: number }>> {
  let gov;
  try {
    gov = await requireGovernment();
  } catch {
    return { ok: false, error: "Government authorization required." };
  }

  const rawCode = (formData.get("code") as string | null)?.trim() || undefined;
  const rewardRaw = Number(formData.get("rewardAmount"));
  const maxUsesRaw = Number(formData.get("maxUses") || 1);
  const note = (formData.get("note") as string | null)?.trim() || undefined;
  const expiresAtRaw = (formData.get("expiresAt") as string | null)?.trim() || "";

  if (!Number.isSafeInteger(rewardRaw) || rewardRaw < 1 || rewardRaw > 2_147_483_647) {
    return { ok: false, error: "Reward amount must be a whole integer between 1 and 2,147,483,647." };
  }
  if (!Number.isSafeInteger(maxUsesRaw) || maxUsesRaw < 1 || maxUsesRaw > 1_000_000) {
    return { ok: false, error: "Max uses must be a whole integer between 1 and 1,000,000." };
  }

  let expiresAt: Date | null = null;
  if (expiresAtRaw) {
    const parsed = new Date(expiresAtRaw);
    if (Number.isNaN(parsed.getTime())) {
      return { ok: false, error: "Invalid expiration date." };
    }
    expiresAt = parsed;
  }

  try {
    const created = await createPromoCode({
      code: rawCode,
      rewardAmount: rewardRaw,
      maxUses: maxUsesRaw,
      note,
      expiresAt,
      createdBy: gov.username,
    });

    revalidatePath("/gov/control-room");
    revalidatePath("/gov");
    return {
      ok: true,
      data: {
        code: created.code,
        rewardAmount: created.rewardAmount,
        maxUses: created.maxUses,
      },
      message: `Promo code ${created.code} created (${formatAeros(created.rewardAmount)}, max ${created.maxUses} use${created.maxUses === 1 ? "" : "s"}).`,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof PromoCodeError ? err.message : "Failed to create promo code.",
    };
  }
}

export async function togglePromoCodeStatusAction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  let gov;
  try {
    gov = await requireGovernment();
  } catch {
    return { ok: false, error: "Government authorization required." };
  }

  const promoCodeId = (formData.get("promoCodeId") as string | null)?.trim();
  const isActive = formData.get("isActive") === "true";

  if (!promoCodeId) {
    return { ok: false, error: "Promo code ID is required." };
  }

  try {
    const updated = await togglePromoCodeStatus({
      promoCodeId,
      isActive,
      actorLabel: gov.username,
    });
    revalidatePath("/gov/control-room");
    return {
      ok: true,
      message: `Promo code ${updated.code} is now ${updated.isActive ? "ACTIVE" : "PAUSED"}.`,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof PromoCodeError ? err.message : "Failed to update promo code status.",
    };
  }
}

export async function redeemPromoCodeAction(
  _prev: ActionResult<{ code: string; rewardAmount: number; txRef: string }> | null,
  formData: FormData,
): Promise<ActionResult<{ code: string; rewardAmount: number; txRef: string }>> {
  let user;
  try {
    user = await requireActiveMember();
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Active member authorization required.",
    };
  }

  const ipRl = consumeRateLimit(await promoIpKey(), PROMO_IP_RULE);
  if (!ipRl.allowed) return { ok: false, error: rateLimitMessage(ipRl) };

  const rl = consumeRateLimit(`promo-redeem:${user.id}`, { limit: 10, windowMs: 15 * 60_000 });
  if (!rl.allowed) return { ok: false, error: rateLimitMessage(rl) };

  const rawCode = (formData.get("code") as string | null) ?? "";

  try {
    const result = await redeemPromoCode({
      userId: user.id,
      rawCode,
    });

    revalidatePath("/dashboard");
    revalidatePath("/transactions");
    revalidatePath("/notifications");
    revalidatePath("/gov");
    revalidatePath("/gov/treasury");
    revalidatePath("/gov/control-room");

    return {
      ok: true,
      data: result,
      message: `Promo code ${result.code} redeemed! ${formatAeros(result.rewardAmount, { signed: true })} added to your wallet (Ref ${result.txRef}).`,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof PromoCodeError ? err.message : "Failed to redeem promo code.",
    };
  }
}
