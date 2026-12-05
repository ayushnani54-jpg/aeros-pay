import "server-only";
import { formatAeros } from "./constants";
import crypto from "crypto";
import { and, desc, eq, sql } from "drizzle-orm";
import { db, ensureV5SchemaMigrated } from "@/db/client";
import {
  government,
  promoCodeRedemptions,
  promoCodes,
  transactions,
  type PromoCode,
  type PromoCodeRedemption,
} from "@/db/schema";
import { transferInTx, PaymentError } from "@/lib/payments";
import { governmentWallet, userWallet } from "@/lib/wallets";
import { recordAudit } from "@/lib/audit";

export class PromoCodeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PromoCodeError";
  }
}

export function normalizePromoCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s+/g, "");
}

export function generateRandomPromoCode(prefix = "PIXEL"): string {
  const cleanPrefix = normalizePromoCode(prefix).replace(/[^A-Z0-9_-]/g, "").slice(0, 12) || "PIXEL";
  const partA = crypto.randomBytes(2).toString("hex").toUpperCase();
  const partB = crypto.randomBytes(2).toString("hex").toUpperCase();
  return `${cleanPrefix}-${partA}-${partB}`;
}

export async function listPromoCodesForGovernment(): Promise<{
  promoCodes: PromoCode[];
  nowMs: number;
}> {
  await ensureV5SchemaMigrated();
  const rows = await db
    .select()
    .from(promoCodes)
    .orderBy(desc(promoCodes.createdAt))
    .limit(100);
  return { promoCodes: rows, nowMs: Date.now() };
}

export async function listPromoRedemptionsForUser(userId: string): Promise<PromoCodeRedemption[]> {
  await ensureV5SchemaMigrated();
  return db
    .select()
    .from(promoCodeRedemptions)
    .where(eq(promoCodeRedemptions.userId, userId))
    .orderBy(desc(promoCodeRedemptions.redeemedAt))
    .limit(50);
}

export async function createPromoCode(params: {
  code?: string;
  rewardAmount: number;
  maxUses: number;
  note?: string;
  expiresAt?: Date | null;
  createdBy: string;
}): Promise<PromoCode> {
  await ensureV5SchemaMigrated();

  const rewardAmount = Math.trunc(params.rewardAmount);
  const maxUses = Math.trunc(params.maxUses);

  if (!Number.isSafeInteger(rewardAmount) || rewardAmount < 1) {
    throw new PromoCodeError("Reward amount must be a whole integer of at least Æ1.");
  }
  if (!Number.isSafeInteger(maxUses) || maxUses < 1) {
    throw new PromoCodeError("Max uses must be a whole integer of at least 1.");
  }

  const normalized = params.code?.trim()
    ? normalizePromoCode(params.code)
    : generateRandomPromoCode("PIXEL");

  if (!/^[A-Z0-9_-]{4,64}$/.test(normalized)) {
    throw new PromoCodeError(
      "Promo code must be 4–64 characters using only letters, numbers, hyphens, or underscores.",
    );
  }

  const [existing] = await db
    .select({ id: promoCodes.id })
    .from(promoCodes)
    .where(eq(promoCodes.code, normalized))
    .limit(1);

  if (existing) {
    throw new PromoCodeError(`Promo code "${normalized}" already exists.`);
  }

  const [created] = await db
    .insert(promoCodes)
    .values({
      code: normalized,
      rewardAmount,
      maxUses,
      usedCount: 0,
      isActive: true,
      note: params.note?.trim() || null,
      expiresAt: params.expiresAt ?? null,
      createdBy: params.createdBy,
    })
    .returning();

  await recordAudit(db, {
    action: "PROMO_CODE_CREATED",
    actorType: "GOVERNMENT",
    actorLabel: params.createdBy,
    targetType: "SYSTEM",
    targetId: created.id,
    reason: `Created promo code ${created.code} (${formatAeros(created.rewardAmount)}, max ${created.maxUses} uses)`,
    metadata: {
      promoCodeId: created.id,
      code: created.code,
      rewardAmount: created.rewardAmount,
      maxUses: created.maxUses,
      expiresAt: created.expiresAt?.toISOString() ?? null,
    },
  });

  return created;
}

export async function togglePromoCodeStatus(params: {
  promoCodeId: string;
  isActive: boolean;
  actorLabel: string;
}): Promise<PromoCode> {
  await ensureV5SchemaMigrated();

  const [updated] = await db
    .update(promoCodes)
    .set({
      isActive: params.isActive,
      updatedAt: new Date(),
    })
    .where(eq(promoCodes.id, params.promoCodeId))
    .returning();

  if (!updated) {
    throw new PromoCodeError("Promo code not found.");
  }

  await recordAudit(db, {
    action: params.isActive ? "PROMO_CODE_ACTIVATED" : "PROMO_CODE_PAUSED",
    actorType: "GOVERNMENT",
    actorLabel: params.actorLabel,
    targetType: "SYSTEM",
    targetId: updated.id,
    reason: `${params.isActive ? "Activated" : "Paused"} promo code ${updated.code}`,
    metadata: { promoCodeId: updated.id, code: updated.code, isActive: params.isActive },
  });

  return updated;
}

export async function redeemPromoCode(params: {
  userId: string;
  rawCode: string;
}): Promise<{
  code: string;
  rewardAmount: number;
  txRef: string;
}> {
  await ensureV5SchemaMigrated();

  const normalized = normalizePromoCode(params.rawCode);
  if (!normalized || normalized.length < 4) {
    throw new PromoCodeError("Please enter a valid promo code.");
  }

  return db.transaction(async (tx) => {
    // 1. Lock the promo code row for update to prevent concurrent over-redemption.
    const lockedRows = await tx
      .select()
      .from(promoCodes)
      .where(eq(promoCodes.code, normalized))
      .for("update")
      .limit(1);

    const promo = lockedRows[0];
    if (!promo) {
      throw new PromoCodeError("Invalid promo code. Please check the code and try again.");
    }

    if (!promo.isActive) {
      throw new PromoCodeError("This promo code is currently paused or inactive.");
    }

    if (promo.expiresAt && promo.expiresAt.getTime() <= Date.now()) {
      throw new PromoCodeError("This promo code has expired.");
    }

    if (promo.usedCount >= promo.maxUses) {
      throw new PromoCodeError("This promo code has reached its maximum usage limit.");
    }

    // 2. Enforce strictly one redemption per user account per promo code.
    const [existingRedemption] = await tx
      .select({ id: promoCodeRedemptions.id })
      .from(promoCodeRedemptions)
      .where(
        and(
          eq(promoCodeRedemptions.promoCodeId, promo.id),
          eq(promoCodeRedemptions.userId, params.userId),
        ),
      )
      .limit(1);

    if (existingRedemption) {
      throw new PromoCodeError("You have already redeemed this promo code on your account.");
    }

    // 3. Locate Government Treasury singleton and settle atomically.
    const [gov] = await tx
      .select({ id: government.id })
      .from(government)
      .limit(1);

    if (!gov) {
      throw new PromoCodeError("Government Treasury is not initialized.");
    }

    let transfer;
    try {
      transfer = await transferInTx(tx, {
        from: governmentWallet(gov.id),
        to: userWallet(params.userId),
        amount: promo.rewardAmount,
        forcedTaxRateBp: 0,
        type: "GOVERNMENT_PAYMENT",
        reason: `Promo code reward: ${promo.code}`,
        notify: {
          receiverType: "PAYMENT_RECEIVED",
          receiverMessage: (r) =>
            `Promo code ${promo.code} redeemed! You received ${formatAeros(r.netAmount)}. Ref ${r.txRef}.`,
        },
      });
    } catch (err) {
      if (err instanceof PaymentError) {
        throw new PromoCodeError(err.message);
      }
      throw err;
    }

    const [txRow] = await tx
      .select({ id: transactions.id })
      .from(transactions)
      .where(eq(transactions.txRef, transfer.txRef))
      .limit(1);

    // 4. Increment usage count and record the redemption.
    await tx
      .update(promoCodes)
      .set({
        usedCount: sql`${promoCodes.usedCount} + 1`,
        updatedAt: new Date(),
      })
      .where(eq(promoCodes.id, promo.id));

    await tx.insert(promoCodeRedemptions).values({
      promoCodeId: promo.id,
      userId: params.userId,
      codeSnapshot: promo.code,
      rewardAmount: promo.rewardAmount,
      transactionId: txRow?.id ?? null,
      txRef: transfer.txRef,
    });

    await recordAudit(tx, {
      action: "PROMO_CODE_REDEEMED",
      actorType: "USER",
      actorId: params.userId,
      actorLabel: transfer.receiverUsername,
      targetType: "USER",
      targetId: params.userId,
      reason: `Redeemed promo code ${promo.code} for ${formatAeros(promo.rewardAmount)}`,
      metadata: {
        promoCodeId: promo.id,
        code: promo.code,
        rewardAmount: promo.rewardAmount,
        txRef: transfer.txRef,
      },
    });

    return {
      code: promo.code,
      rewardAmount: promo.rewardAmount,
      txRef: transfer.txRef,
    };
  });
}
