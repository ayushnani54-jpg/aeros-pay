import { NextRequest, NextResponse } from "next/server";
import { eq, sql } from "drizzle-orm";
import { db, ensureV5SchemaMigrated } from "@/db/client";
import { users } from "@/db/schema";
import { recordAudit } from "@/lib/audit";
import {
  normalizeAerosUsername,
  verifyBridgeRequest,
} from "@/lib/pixelized-gems-bridge";

export const dynamic = "force-dynamic";

interface DisconnectBody {
  aerosUserId?: unknown;
  aerosUsername?: unknown;
  pgUsername?: unknown;
  reason?: unknown;
}

export async function POST(request: NextRequest) {
  let body: DisconnectBody;
  try {
    body = (await request.json()) as DisconnectBody;
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON request body." }, { status: 400 });
  }

  const aerosUserId = typeof body.aerosUserId === "string" ? body.aerosUserId.trim() : "";
  const aerosUsername = normalizeAerosUsername(
    typeof body.aerosUsername === "string" ? body.aerosUsername : "",
  );

  const auth = await verifyBridgeRequest(request.headers, {
    op: "disconnect",
    aerosUsername: aerosUsername || aerosUserId || undefined,
  });
  if (!auth.ok) {
    return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status });
  }
  const pgUsername = typeof body.pgUsername === "string" ? body.pgUsername.trim().replace(/^@+/, "") : "";
  const reason =
    typeof body.reason === "string" && body.reason.trim()
      ? body.reason.trim().slice(0, 240)
      : "Disconnected from Pixelized Gems";

  if (!aerosUserId && !aerosUsername && !pgUsername) {
    return NextResponse.json(
      { ok: false, error: "aerosUserId, aerosUsername, or pgUsername is required." },
      { status: 400 },
    );
  }

  try {
    await ensureV5SchemaMigrated();

    const result = await db.transaction(async (tx) => {
      const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      const whereClause =
        aerosUserId && uuidRe.test(aerosUserId)
          ? eq(users.id, aerosUserId)
          : aerosUsername
            ? eq(users.username, aerosUsername)
            : sql`lower(${users.pixelizedGemsUsername}) = lower(${pgUsername})`;

      const [user] = await tx
        .select({
          id: users.id,
          username: users.username,
          pixelizedGemsUsername: users.pixelizedGemsUsername,
        })
        .from(users)
        .where(whereClause)
        .for("update")
        .limit(1);

      if (!user) {
        return {
          status: 404 as const,
          payload: { ok: false as const, error: "Citizen account not found." },
        };
      }

      if (!user.pixelizedGemsUsername) {
        return {
          status: 200 as const,
          payload: {
            ok: true as const,
            disconnected: true as const,
            alreadyDisconnected: true,
            aerosUsername: user.username,
            previousPgUsername: null,
          },
        };
      }

      if (
        pgUsername &&
        user.pixelizedGemsUsername.toLowerCase() !== pgUsername.toLowerCase()
      ) {
        return {
          status: 409 as const,
          payload: { ok: false as const, error: "Linked Pixelized Gems username mismatch." },
        };
      }

      const previousPgUsername = user.pixelizedGemsUsername;

      await tx
        .update(users)
        .set({
          pixelizedGemsUsername: null,
          pixelizedGemsLinkedAt: null,
        })
        .where(eq(users.id, user.id));

      await recordAudit(tx, {
        action: "PIXELIZED_GEMS_UNLINKED",
        actorType: "USER",
        actorId: user.id,
        actorLabel: user.username,
        targetType: "USER",
        targetId: user.id,
        previousValue: previousPgUsername,
        newValue: null,
        reason,
        metadata: { source: "bridge_disconnect", previousPgUsername },
      });

      return {
        status: 200 as const,
        payload: {
          ok: true as const,
          disconnected: true as const,
          alreadyDisconnected: false,
          aerosUsername: user.username,
          previousPgUsername,
        },
      };
    });

    return NextResponse.json(result.payload, {
      status: result.status,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    console.error("[api/pixelized-gems/disconnect] error:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to disconnect Pixelized Gems account." },
      { status: 500 },
    );
  }
}
