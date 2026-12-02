"use server";

import { revalidatePath } from "next/cache";
import { requireGovernment, requireUser } from "@/lib/auth";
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
  const gov = await requireGovernment();

  const rawCode = (formData.get("code") as string | null)?.trim() || undefined;
  const rewardRaw = Number(formData.get("rewardAmount"));
  const maxUsesRaw = Number(formData.get("maxUses") || 1);
  const note = (formData.get("note") as string | null)?.trim() || undefined;
  const expiresAtRaw = (formData.get("expiresAt") as string | null)?.trim() || "";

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
      message: `Promo code ${created.code} created (${created.rewardAmount.toLocaleString()} Aeros, max ${created.maxUses} use${created.maxUses === 1 ? "" : "s"}).`,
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
  const gov = await requireGovernment();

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
  const user = await requireUser();
  const rawCode = (formData.get("code") as string | null) ?? "";

  try {
    const result = await redeemPromoCode({
      userId: user.id,
      rawCode,
    });

    revalidatePath("/dashboard");
    revalidatePath("/transactions");
    revalidatePath("/notifications");
    revalidatePath("/gov/control-room");

    return {
      ok: true,
      data: result,
      message: `Promo code ${result.code} redeemed! +${result.rewardAmount.toLocaleString()} Aeros added to your wallet (Ref ${result.txRef}).`,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof PromoCodeError ? err.message : "Failed to redeem promo code.",
    };
  }
}
