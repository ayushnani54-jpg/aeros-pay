import { formatAeros } from "@/lib/constants";
import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, ensureV5SchemaMigrated } from "@/db/client";
import { government, users } from "@/db/schema";
import {
  IdempotencyConflictError,
  IdempotencyError,
  IdempotencyInProgressError,
  MAX_IDEMPOTENCY_KEY_LENGTH,
  runIdempotent,
} from "@/lib/idempotency";
import { PaymentError, transferInTx } from "@/lib/payments";
import { governmentWallet, userWallet } from "@/lib/wallets";
import {
  normalizeAerosUsername,
  verifyBridgeRequest,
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
  let body: {
    aerosUsername?: unknown;
    pgUsername?: unknown;
    amount?: unknown;
    reason?: unknown;
    idempotencyKey?: unknown;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid JSON request body." },
      { status: 400 },
    );
  }

  const username = normalizeAerosUsername(
    typeof body.aerosUsername === "string" ? body.aerosUsername : "",
  );
  const amount = body.amount;

  const auth = await verifyBridgeRequest(request.headers, {
    op: "spend",
    aerosUsername: username || undefined,
    amount: typeof amount === "number" ? amount : undefined,
  });
  if (!auth.ok) {
    return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status });
  }
  if (!username) {
    return NextResponse.json(
      { ok: false, error: "aerosUsername is required." },
      { status: 400 },
    );
  }

  const pgUsername =
    typeof body.pgUsername === "string" ? body.pgUsername.trim().replace(/^@+/, "") : "";

  if (typeof amount !== "number" || !Number.isSafeInteger(amount) || amount < 1) {
    return NextResponse.json(
      { ok: false, error: "amount must be a positive whole-number integer of Æ." },
      { status: 400 },
    );
  }

  const rawReason = typeof body.reason === "string" ? body.reason.trim() : "";
  const reason = (rawReason || "Pixelized Gems Exclusive Store purchase").slice(0, 500);

  const idempotencyKey = (
    request.headers.get("x-idempotency-key") ||
    (typeof body.idempotencyKey === "string" ? body.idempotencyKey : "")
  ).trim();

  if (idempotencyKey && idempotencyKey.length > MAX_IDEMPOTENCY_KEY_LENGTH) {
    return NextResponse.json(
      { ok: false, error: `idempotencyKey exceeds ${MAX_IDEMPOTENCY_KEY_LENGTH} characters.` },
      { status: 400 },
    );
  }

  try {
    await ensureV5SchemaMigrated();

    const executeInTx = async (tx: Parameters<Parameters<typeof db.transaction>[0]>[0]) => {
      const [user] = await tx
        .select({
          id: users.id,
          username: users.username,
          pixelizedGemsUsername: users.pixelizedGemsUsername,
        })
        .from(users)
        .where(eq(users.username, username))
        .limit(1);

      if (!user) {
        throw new BridgeSpendError("Citizen account not found.", 404);
      }

      if (!user.pixelizedGemsUsername) {
        throw new BridgeSpendError(
          "Citizen account is not linked to Pixelized Gems. Link via Aeros Pay Games first.",
          403,
        );
      }

      if (
        pgUsername &&
        user.pixelizedGemsUsername.toLowerCase() !== pgUsername.toLowerCase()
      ) {
        throw new BridgeSpendError("Linked Pixelized Gems account mismatch.", 403);
      }

      const [gov] = await tx
        .select({ id: government.id })
        .from(government)
        .limit(1);

      if (!gov) {
        throw new BridgeSpendError("Government Treasury is not initialized.", 500);
      }

      let txRef: string | null = null;
      try {
        const transfer = await transferInTx(tx, {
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
        txRef = transfer.txRef;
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
        userId: user.id,
        value: {
          ok: true as const,
          balance: updated?.balance ?? 0,
          txRef,
        },
      };
    };

    if (idempotencyKey) {
      const [actorRow] = await db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.username, username))
        .limit(1);

      if (!actorRow) {
        throw new BridgeSpendError("Citizen account not found.", 404);
      }

      const idem = await runIdempotent({
        key: idempotencyKey,
        scope: "PIXELIZED_GEMS_SPEND",
        actor: { type: "USER", id: actorRow.id },
        facts: {
          aerosUsername: username,
          pgUsername: pgUsername.toLowerCase() || null,
          amount,
          reason,
        },
        perform: async (tx) => {
          const out = await executeInTx(tx);
          return {
            value: out.value,
            txRef: out.value.txRef,
            entityType: "USER",
            entityId: out.userId,
          };
        },
        replay: async (record) => {
          const [cur] = await db
            .select({ balance: users.balance })
            .from(users)
            .where(eq(users.id, actorRow.id))
            .limit(1);
          return {
            ok: true as const,
            balance: cur?.balance ?? 0,
            txRef: record.resultTxRef,
          };
        },
      });

      return NextResponse.json(
        { ...idem.value, replayed: idem.replayed },
        { status: 200, headers: { "Cache-Control": "no-store" } },
      );
    }

    const result = await db.transaction(async (tx) => executeInTx(tx));
    return NextResponse.json(
      { ...result.value, replayed: false },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    if (err instanceof BridgeSpendError) {
      return NextResponse.json({ ok: false, error: err.message }, { status: err.status });
    }
    if (err instanceof IdempotencyInProgressError) {
      return NextResponse.json(
        { ok: false, error: err.message },
        { status: 409, headers: { "Retry-After": "2" } },
      );
    }
    if (err instanceof IdempotencyConflictError) {
      return NextResponse.json({ ok: false, error: err.message }, { status: 409 });
    }
    if (err instanceof IdempotencyError) {
      return NextResponse.json({ ok: false, error: err.message }, { status: 400 });
    }
    return NextResponse.json(
      { ok: false, error: "Failed to process Exclusive Store spend." },
      { status: 500 },
    );
  }
}
