import { formatAeros } from "@/lib/constants";
import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, ensureV5SchemaMigrated } from "@/db/client";
import { government, users } from "@/db/schema";
import { PaymentError, transferInTx } from "@/lib/payments";
import { governmentWallet, userWallet } from "@/lib/wallets";
import {
  normalizeAerosUsername,
  verifyBridgeSecret,
} from "@/lib/pixelized-gems-bridge";

export const dynamic = "force-dynamic";

class BridgeSpendError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function POST(request: NextRequest) {
  const auth = verifyBridgeSecret(request.headers.get("x-pg-bridge-secret"));
  if (!auth.ok) {
    return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status });
  }

  let body: { aerosUsername?: unknown; amount?: unknown; reason?: unknown };
  try {
    body = (await request.json()) as {
      aerosUsername?: unknown;
      amount?: unknown;
      reason?: unknown;
    };
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid JSON request body." },
      { status: 400 },
    );
  }

  const username = normalizeAerosUsername(
    typeof body.aerosUsername === "string" ? body.aerosUsername : "",
  );
  if (!username) {
    return NextResponse.json(
      { ok: false, error: "aerosUsername is required." },
      { status: 400 },
    );
  }

  const amount = body.amount;
  if (typeof amount !== "number" || !Number.isSafeInteger(amount) || amount < 1) {
    return NextResponse.json(
      { ok: false, error: "amount must be a positive whole-number integer of Æ." },
      { status: 400 },
    );
  }

  const rawReason = typeof body.reason === "string" ? body.reason.trim() : "";
  const reason = (rawReason || "Pixelized Gems Exclusive Store purchase").slice(0, 500);

  try {
    await ensureV5SchemaMigrated();

    const result = await db.transaction(async (tx) => {
      const [user] = await tx
        .select({ id: users.id, username: users.username })
        .from(users)
        .where(eq(users.username, username))
        .limit(1);

      if (!user) {
        throw new BridgeSpendError("Citizen account not found.", 404);
      }

      const [gov] = await tx
        .select({ id: government.id })
        .from(government)
        .limit(1);

      if (!gov) {
        throw new BridgeSpendError("Government Treasury is not initialized.", 500);
      }

      try {
        await transferInTx(tx, {
          from: userWallet(user.id),
          to: governmentWallet(gov.id),
          amount,
          forcedTaxRateBp: 0,
          type: "GOVERNMENT_RECEIPT",
          reason,
          notify: {
            senderType: "PAYMENT_SENT",
            senderMessage: (r) =>
              `Spent ${formatAeros(r.grossAmount)} in Pixelized Gems (${reason}). Ref ${r.txRef}.`,
          },
        });
      } catch (err) {
        if (err instanceof PaymentError) {
          if (err.message.toLowerCase().includes("insufficient")) {
            throw new BridgeSpendError(err.message, 402);
          }
          if (
            err.message.toLowerCase().includes("banned") ||
            err.message.toLowerCase().includes("suspended")
          ) {
            throw new BridgeSpendError(err.message, 403);
          }
          throw new BridgeSpendError(err.message, 400);
        }
        throw err;
      }

      const [updated] = await tx
        .select({ balance: users.balance })
        .from(users)
        .where(eq(users.id, user.id))
        .limit(1);

      return {
        ok: true as const,
        balance: updated?.balance ?? 0,
      };
    });

    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    if (err instanceof BridgeSpendError) {
      return NextResponse.json(
        { ok: false, error: err.message },
        { status: err.status },
      );
    }
    return NextResponse.json(
      { ok: false, error: "Failed to process Exclusive Store spend." },
      { status: 500 },
    );
  }
}
