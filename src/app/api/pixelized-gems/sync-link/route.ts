import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, ensureV5SchemaMigrated } from "@/db/client";
import { users } from "@/db/schema";
import { recordAudit } from "@/lib/audit";
import { isUniqueViolation } from "@/lib/db-errors";
import { effectiveUserStatus } from "@/lib/status";
import {
  normalizeAerosUsername,
  verifyBridgeRequest,
} from "@/lib/pixelized-gems-bridge";

export const dynamic = "force-dynamic";

const PG_USERNAME_RE = /^[a-zA-Z0-9_.-]{3,40}$/;

interface SyncLinkBody {
  aerosUsername?: unknown;
  pgUsername?: unknown;
  linkedAt?: unknown;
}

/**
 * Called server-to-server by Pixelized Gems `api/link-aeros.js` whenever a Citizen
 * completes linking via the browser handoff (`connect.html?token=...`), guaranteeing
 * Neon `users.pixelized_gems_username` stays 100% synchronized with GitHub `db`.
 */
export async function POST(request: NextRequest) {
  let body: SyncLinkBody;
  try {
    body = (await request.json()) as SyncLinkBody;
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON request body." }, { status: 400 });
  }

  const aerosUsername = normalizeAerosUsername(
    typeof body.aerosUsername === "string" ? body.aerosUsername : "",
  );

  const auth = await verifyBridgeRequest(request.headers, {
    op: "sync-link",
    aerosUsername: aerosUsername || undefined,
  });
  if (!auth.ok) {
    return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status });
  }
  const pgUsername = typeof body.pgUsername === "string" ? body.pgUsername.trim().replace(/^@+/, "") : "";

  if (!aerosUsername || !pgUsername || !PG_USERNAME_RE.test(pgUsername)) {
    return NextResponse.json(
      { ok: false, error: "Valid aerosUsername and pgUsername are required." },
      { status: 400 },
    );
  }

  const linkedAt =
    typeof body.linkedAt === "string" && !Number.isNaN(Date.parse(body.linkedAt))
      ? new Date(body.linkedAt)
      : new Date();

  try {
    await ensureV5SchemaMigrated();

    const result = await db.transaction(async (tx) => {
      const [user] = await tx
        .select({
          id: users.id,
          username: users.username,
          status: users.status,
          suspendedUntil: users.suspendedUntil,
          pixelizedGemsUsername: users.pixelizedGemsUsername,
          pixelizedGemsLinkedAt: users.pixelizedGemsLinkedAt,
        })
        .from(users)
        .where(eq(users.username, aerosUsername))
        .for("update")
        .limit(1);

      if (!user) {
        return { status: 404 as const, payload: { ok: false as const, error: "Citizen account not found." } };
      }

      if (effectiveUserStatus(user) === "BANNED") {
        return {
          status: 403 as const,
          payload: { ok: false as const, error: "Banned accounts cannot connect Pixelized Gems." },
        };
      }

      if (user.pixelizedGemsUsername) {
        if (user.pixelizedGemsUsername.toLowerCase() === pgUsername.toLowerCase()) {
          return {
            status: 200 as const,
            payload: {
              ok: true as const,
              linked: true as const,
              alreadyLinked: true,
              aerosUsername: user.username,
              pgUsername: user.pixelizedGemsUsername,
            },
          };
        }
        return {
          status: 409 as const,
          payload: {
            ok: false as const,
            error: "Citizen is already linked to a different Pixelized Gems account.",
          },
        };
      }

      await tx
        .update(users)
        .set({
          pixelizedGemsUsername: pgUsername,
          pixelizedGemsLinkedAt: linkedAt,
        })
        .where(eq(users.id, user.id));

      await recordAudit(tx, {
        action: "PIXELIZED_GEMS_LINKED",
        actorType: "USER",
        actorId: user.id,
        actorLabel: user.username,
        targetType: "USER",
        targetId: user.id,
        previousValue: null,
        newValue: pgUsername,
        reason: "Synced via Pixelized Gems browser handoff",
        metadata: { source: "bridge_sync_link", pgUsername },
      });

      return {
        status: 200 as const,
        payload: {
          ok: true as const,
          linked: true as const,
          alreadyLinked: false,
          aerosUsername: user.username,
          pgUsername,
        },
      };
    });

    return NextResponse.json(result.payload, {
      status: result.status,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    if (isUniqueViolation(err)) {
      return NextResponse.json(
        { ok: false, error: "This Pixelized Gems account is already connected to another Citizen." },
        { status: 409 },
      );
    }
    console.error("[api/pixelized-gems/sync-link] error:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to synchronize Pixelized Gems link." },
      { status: 500 },
    );
  }
}
