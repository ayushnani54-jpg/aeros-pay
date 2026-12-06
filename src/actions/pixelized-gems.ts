"use server";

import { revalidatePath } from "next/cache";
import { getCurrentGovernment, requireUser } from "@/lib/auth";
import {
  disconnectCitizenFromPixelizedGems,
  linkCitizenToPixelizedGems,
} from "@/lib/pixelized-gems-link";
import {
  createLivePixelizedGemsPromo,
  toggleLivePixelizedGemsPromo,
  upsertLivePixelizedGemsMysteryBox,
} from "@/lib/pixelized-gems";
import {
  createPromoCode,
  generateRandomPromoCode,
  normalizePromoCode,
  PromoCodeError,
} from "@/lib/promo-codes";

export type PixelizedActionState = {
  ok: boolean;
  message: string;
  linkedUsername?: string;
} | null;

export async function connectPixelizedGemsAccountAction(
  _prev: PixelizedActionState,
  formData: FormData,
): Promise<PixelizedActionState> {
  const user = await requireUser();

  const pgUsername = String(formData.get("pgUsername") || "");
  const pgPassword = String(formData.get("pgPassword") || "");

  const result = await linkCitizenToPixelizedGems({
    userId: user.id,
    pgUsername,
    pgPassword,
  });

  if (result.ok) {
    revalidatePath("/games");
    revalidatePath("/profile");
  }

  return result;
}

export async function disconnectPixelizedGemsAccountAction(
  _prev: PixelizedActionState,
  _formData: FormData,
): Promise<PixelizedActionState> {
  const user = await requireUser();
  const result = await disconnectCitizenFromPixelizedGems({ userId: user.id });

  if (result.ok) {
    revalidatePath("/games");
    revalidatePath("/profile");
  }

  return { ok: result.ok, message: result.message };
}

export async function createPixelizedGemsPromoAction(
  _prev: PixelizedActionState,
  formData: FormData,
): Promise<PixelizedActionState> {
  const gov = await getCurrentGovernment();
  if (!gov) return { ok: false, message: "Government authentication required." };

  const rawCode = String(formData.get("code") || "").trim();
  const gameId = String(formData.get("gameId") || "all").trim() || "all";
  const rewardTypeRaw = String(formData.get("rewardType") || "diamonds");
  const rewardType: "diamonds" | "aeros" | "both" =
    rewardTypeRaw === "aeros" || rewardTypeRaw === "both" ? rewardTypeRaw : "diamonds";
  const diamondsAmount = Math.max(0, Math.trunc(Number(formData.get("diamondsAmount") || 0)));
  const aerosAmount = Math.max(0, Math.trunc(Number(formData.get("aerosAmount") || 0)));
  const expirationDays = Math.max(1, Math.trunc(Number(formData.get("expirationDays") || 3)));
  const maxUses = Math.max(1, Math.trunc(Number(formData.get("maxUses") || 50)));
  const note = String(formData.get("note") || "").trim();

  if (rewardType === "diamonds" && diamondsAmount < 1) {
    return { ok: false, message: "Diamonds amount must be at least 1." };
  }
  if (rewardType === "aeros" && aerosAmount < 1) {
    return { ok: false, message: "Æ amount must be at least 1." };
  }
  if (rewardType === "both" && (diamondsAmount < 1 || aerosAmount < 1)) {
    return { ok: false, message: "Both Diamonds and Æ amounts must be at least 1." };
  }

  const code = rawCode ? normalizePromoCode(rawCode) : generateRandomPromoCode("PGEMS");
  if (!/^[A-Z0-9_-]{4,64}$/.test(code)) {
    return {
      ok: false,
      message: "Promo code must be 4-64 characters (letters, numbers, - or _).",
    };
  }

  // If Aeros reward is included, create the Treasury-backed promo code in Aeros Pay first
  let aerosSynced = false;
  if ((rewardType === "aeros" || rewardType === "both") && aerosAmount > 0) {
    try {
      const expiresAt = new Date(Date.now() + expirationDays * 24 * 60 * 60 * 1000);
      await createPromoCode({
        code,
        rewardAmount: aerosAmount,
        maxUses,
        note: note || `Pixelized Gems Collab (${gameId})`,
        expiresAt,
        createdBy: gov.username || "government",
      });
      aerosSynced = true;
    } catch (err) {
      if (!(err instanceof PromoCodeError)) {
        return {
          ok: false,
          message: err instanceof Error ? err.message : "Failed to create Æ promo code.",
        };
      }
      return { ok: false, message: err.message };
    }
  }

  const liveRes = await createLivePixelizedGemsPromo({
    code,
    gameId,
    rewardType,
    diamondsAmount: rewardType === "aeros" ? 0 : diamondsAmount,
    aerosAmount: rewardType === "diamonds" ? 0 : aerosAmount,
    expirationDays,
    maxUses,
    note,
    createdBy: gov.username || "government",
  });

  revalidatePath("/gov/pixelized-gems");
  revalidatePath("/gov/pixelized-gems/operator");
  revalidatePath("/gov/control-room");

  if (!liveRes.ok) {
    return {
      ok: aerosSynced,
      message: aerosSynced
        ? `Created ${code} in Aeros Pay, but Pixelized Gems live API returned: ${liveRes.error}`
        : liveRes.error || "Failed to execute promo code on Pixelized Gems.",
    };
  }

  return {
    ok: true,
    message: `Executed live promo code ${code} (${expirationDays}d expiry, max ${maxUses} uses)${aerosSynced ? " + synced to Aeros Pay Treasury" : ""}.`,
  };
}

export async function togglePixelizedGemsPromoAction(
  _prev: PixelizedActionState,
  formData: FormData,
): Promise<PixelizedActionState> {
  const gov = await getCurrentGovernment();
  if (!gov) return { ok: false, message: "Government authentication required." };

  const code = String(formData.get("code") || "").trim();
  const active = String(formData.get("active") || "") === "true";

  if (!code) return { ok: false, message: "Missing promo code." };

  const res = await toggleLivePixelizedGemsPromo({ code, active });
  revalidatePath("/gov/pixelized-gems/operator");

  return res.ok
    ? { ok: true, message: `Promo ${code} is now ${active ? "ACTIVE" : "PAUSED"}.` }
    : { ok: false, message: res.error || "Failed to update promo status." };
}

export async function upsertPixelizedGemsMysteryBoxAction(
  _prev: PixelizedActionState,
  formData: FormData,
): Promise<PixelizedActionState> {
  const gov = await getCurrentGovernment();
  if (!gov) return { ok: false, message: "Government authentication required." };

  const id = String(formData.get("id") || "").trim() || undefined;
  const name = String(formData.get("name") || "").trim();
  const tier = String(formData.get("tier") || "Standard").trim();
  const diamondCost = Math.max(1, Math.trunc(Number(formData.get("diamondCost") || 25)));
  const minDiamonds = Math.max(0, Math.trunc(Number(formData.get("minDiamonds") || 0)));
  const maxDiamonds = Math.max(minDiamonds, Math.trunc(Number(formData.get("maxDiamonds") || 0)));
  const minAeros = Math.max(0, Math.trunc(Number(formData.get("minAeros") || 0)));
  const maxAeros = Math.max(minAeros, Math.trunc(Number(formData.get("maxAeros") || 0)));
  const active = formData.get("active") === "on" || formData.get("active") === "true";

  if (!name) {
    return { ok: false, message: "Mystery Box name is required." };
  }

  const res = await upsertLivePixelizedGemsMysteryBox({
    id,
    name,
    tier,
    diamondCost,
    minDiamonds,
    maxDiamonds,
    minAeros,
    maxAeros,
    active,
  });

  revalidatePath("/gov/pixelized-gems/operator");

  return res.ok
    ? { ok: true, message: `Saved Mystery Box "${name}" (${diamondCost} Diamonds).` }
    : { ok: false, message: res.error || "Failed to save Mystery Box." };
}
