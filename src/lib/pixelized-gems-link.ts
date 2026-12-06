import "server-only";
import { and, eq, ne, sql } from "drizzle-orm";
import { db, ensureV5SchemaMigrated } from "@/db/client";
import { users } from "@/db/schema";
import { recordAudit } from "@/lib/audit";
import { PIXELIZED_GEMS_PUBLIC_URL } from "@/lib/collab";
import {
  BridgeConfigError,
  getBridgeSecret,
  getDefaultPixelizedGemsReturnUrl,
  getPixelizedGemsControlCode,
  isBridgeConfigured,
  signPixelizedGemsLinkToken,
} from "@/lib/pixelized-gems-bridge";
import { effectiveUserStatus } from "@/lib/status";

export interface LinkPixelizedGemsResult {
  ok: boolean;
  message: string;
  linkedUsername?: string;
  linkedAt?: string;
}

export interface DisconnectPixelizedGemsResult {
  ok: boolean;
  message: string;
  previousPgUsername?: string | null;
}

const PG_USERNAME_RE = /^[a-zA-Z0-9_.-]{3,40}$/;

function buildRemoteBridgeHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "User-Agent": "Aeros-Pay-Bridge",
  };
  const controlCode = getPixelizedGemsControlCode();
  const bridgeSecret = getBridgeSecret();
  if (controlCode) {
    headers["x-pg-control-code"] = controlCode;
  }
  if (bridgeSecret) {
    headers["x-pg-bridge-secret"] = bridgeSecret;
  }
  return headers;
}

async function callRemoteDisconnect(params: {
  aerosUserId: string;
  aerosUsername: string;
  pgUsername: string;
  fetchImpl?: typeof fetch;
}): Promise<{ ok: boolean; error?: string }> {
  const baseUrl = PIXELIZED_GEMS_PUBLIC_URL.replace(/\/+$/, "");
  const doFetch = params.fetchImpl ?? fetch;

  let linkToken: string | null = null;
  if (isBridgeConfigured()) {
    try {
      linkToken = signPixelizedGemsLinkToken({
        aerosUserId: params.aerosUserId,
        aerosUsername: params.aerosUsername,
        aerosBalance: 0,
        returnUrl: getDefaultPixelizedGemsReturnUrl(),
      });
    } catch {
      linkToken = null;
    }
  }

  try {
    const res = await doFetch(`${baseUrl}/api/link-aeros`, {
      method: "POST",
      headers: buildRemoteBridgeHeaders(),
      body: JSON.stringify({
        action: "disconnect",
        origin: "aeros-pay",
        aerosUserId: params.aerosUserId,
        aerosUsername: params.aerosUsername,
        pgUsername: params.pgUsername,
        ...(linkToken ? { linkToken } : {}),
      }),
      signal: AbortSignal.timeout(12_000),
      cache: "no-store",
    });

    if (res.status === 404) {
      return { ok: true };
    }
    const data = (await res.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
    if (res.ok && data?.ok) {
      return { ok: true };
    }
    return {
      ok: false,
      error:
        typeof data?.error === "string" && data.error.trim()
          ? data.error.trim()
          : `Pixelized Gems disconnect failed (${res.status}).`,
    };
  } catch {
    return {
      ok: false,
      error: "Could not reach Pixelized Gems right now. Please try disconnecting again in a moment.",
    };
  }
}

/**
 * Verifies a Citizen's Pixelized Gems credentials directly against Pixelized Gems'
 * `/api/link-aeros` endpoint using both HMAC-SHA256 `linkToken` and `x-pg-control-code`
 * (when configured), then persists the 1-to-1 link metadata on Neon `users`.
 * Rolls back the remote link if Neon persistence fails.
 */
export async function linkCitizenToPixelizedGems(params: {
  userId: string;
  pgUsername: string;
  pgPassword: string;
  fetchImpl?: typeof fetch;
}): Promise<LinkPixelizedGemsResult> {
  const cleanUsername = params.pgUsername.trim().replace(/^@+/, "");
  const password = params.pgPassword;

  if (!PG_USERNAME_RE.test(cleanUsername)) {
    return {
      ok: false,
      message:
        "Enter a valid Pixelized Gems username (3-40 characters: letters, numbers, _, ., or -).",
    };
  }

  if (!password || password.length < 4 || password.length > 100) {
    return {
      ok: false,
      message: "Enter your Pixelized Gems password (at least 4 characters).",
    };
  }

  await ensureV5SchemaMigrated();

  const [user] = await db
    .select({
      id: users.id,
      username: users.username,
      balance: users.balance,
      status: users.status,
      suspendedUntil: users.suspendedUntil,
      pixelizedGemsUsername: users.pixelizedGemsUsername,
    })
    .from(users)
    .where(eq(users.id, params.userId))
    .limit(1);

  if (!user) {
    return { ok: false, message: "Citizen account not found." };
  }

  if (effectiveUserStatus(user) === "BANNED") {
    return {
      ok: false,
      message: "Banned accounts cannot connect external gaming accounts.",
    };
  }

  if (
    user.pixelizedGemsUsername &&
    user.pixelizedGemsUsername.toLowerCase() !== cleanUsername.toLowerCase()
  ) {
    return {
      ok: false,
      message: `Your Aeros Pay account is already connected to @${user.pixelizedGemsUsername} (1-to-1 account limit). Disconnect first to link another account.`,
    };
  }

  const [conflict] = await db
    .select({ id: users.id })
    .from(users)
    .where(
      and(
        ne(users.id, user.id),
        sql`lower(${users.pixelizedGemsUsername}) = ${cleanUsername.toLowerCase()}`,
      ),
    )
    .limit(1);

  if (conflict) {
    return {
      ok: false,
      message:
        "This Pixelized Gems account is already connected to another Aeros Pay Citizen (1-to-1 limit).",
    };
  }

  let linkToken: string | null = null;
  const controlCode = getPixelizedGemsControlCode();
  const returnUrl = getDefaultPixelizedGemsReturnUrl();

  if (isBridgeConfigured()) {
    try {
      linkToken = signPixelizedGemsLinkToken({
        aerosUserId: user.id,
        aerosUsername: user.username,
        aerosBalance: user.balance,
        returnUrl,
      });
    } catch (err) {
      if (err instanceof BridgeConfigError) {
        linkToken = null;
      } else {
        return {
          ok: false,
          message: "Could not initialize Pixelized Gems verification token.",
        };
      }
    }
  }

  if (!linkToken && !controlCode) {
    return {
      ok: false,
      message:
        "Pixelized Gems account linking is temporarily unavailable while bridge configuration is pending.",
    };
  }

  const baseUrl = PIXELIZED_GEMS_PUBLIC_URL.replace(/\/+$/, "");
  const doFetch = params.fetchImpl ?? fetch;

  let response: Response;
  try {
    const requestBody = {
      action: "connect",
      origin: "aeros-pay",
      ...(linkToken ? { linkToken } : {}),
      aerosUserId: user.id,
      aerosUsername: user.username,
      aerosBalance: Math.trunc(user.balance),
      returnUrl,
      username: cleanUsername,
      password,
    };

    response = await doFetch(`${baseUrl}/api/link-aeros`, {
      method: "POST",
      headers: buildRemoteBridgeHeaders(),
      body: JSON.stringify(requestBody),
      signal: AbortSignal.timeout(12_000),
      cache: "no-store",
    });
  } catch {
    return {
      ok: false,
      message:
        "Could not reach Pixelized Gems right now. Please try again in a moment.",
    };
  }

  interface LinkAerosApiResponse {
    ok?: boolean;
    error?: string;
    username?: string;
    aerosLink?: { linkedAt?: string };
  }

  let data: LinkAerosApiResponse | null = null;
  try {
    data = (await response.json()) as LinkAerosApiResponse;
  } catch {
    data = null;
  }

  if (!response.ok || !data || !data.ok) {
    return {
      ok: false,
      message:
        typeof data?.error === "string" && data.error.trim().length > 0
          ? data.error.trim()
          : "Invalid Pixelized Gems username or password.",
    };
  }

  const linkedUsername =
    typeof data.username === "string" && data.username.trim().length > 0
      ? data.username.trim()
      : cleanUsername;

  const parsedLinkedAt =
    data.aerosLink?.linkedAt && !Number.isNaN(Date.parse(data.aerosLink.linkedAt))
      ? new Date(data.aerosLink.linkedAt)
      : new Date();

  try {
    await db.transaction(async (tx) => {
      await tx
        .update(users)
        .set({
          pixelizedGemsUsername: linkedUsername,
          pixelizedGemsLinkedAt: parsedLinkedAt,
        })
        .where(eq(users.id, user.id));

      await recordAudit(tx, {
        action: "PIXELIZED_GEMS_LINKED",
        actorType: "USER",
        actorId: user.id,
        actorLabel: user.username,
        targetType: "USER",
        targetId: user.id,
        previousValue: user.pixelizedGemsUsername,
        newValue: linkedUsername,
        reason: "Direct 1-to-1 link via Aeros Pay Games Hub",
        metadata: { source: "games_hub_connect", linkedUsername },
      });
    });
  } catch (err) {
    // Best-effort remote rollback so GitHub db is never left with an orphan link
    await callRemoteDisconnect({
      aerosUserId: user.id,
      aerosUsername: user.username,
      pgUsername: linkedUsername,
      fetchImpl: params.fetchImpl,
    }).catch(() => undefined);

    const code = (err as { code?: string } | null)?.code;
    if (code === "23505") {
      return {
        ok: false,
        message:
          "This Pixelized Gems account is already connected to another Aeros Pay Citizen (1-to-1 limit).",
      };
    }
    throw err;
  }

  return {
    ok: true,
    message: `Connected! @${user.username} is now linked 1-to-1 with Pixelized Gems (@${linkedUsername}).`,
    linkedUsername,
    linkedAt: parsedLinkedAt.toISOString(),
  };
}

/**
 * Remote-first fail-safe disconnect: unlinks Pixelized Gems first so GitHub `db`
 * never retains an orphan lock, then clears Neon `users.pixelized_gems_username`.
 */
export async function disconnectCitizenFromPixelizedGems(params: {
  userId: string;
  fetchImpl?: typeof fetch;
}): Promise<DisconnectPixelizedGemsResult> {
  await ensureV5SchemaMigrated();

  const [user] = await db
    .select({
      id: users.id,
      username: users.username,
      status: users.status,
      suspendedUntil: users.suspendedUntil,
      pixelizedGemsUsername: users.pixelizedGemsUsername,
    })
    .from(users)
    .where(eq(users.id, params.userId))
    .limit(1);

  if (!user) {
    return { ok: false, message: "Citizen account not found." };
  }

  if (!user.pixelizedGemsUsername) {
    return {
      ok: true,
      message: "Your Aeros Pay account is not currently connected to Pixelized Gems.",
      previousPgUsername: null,
    };
  }

  if (!isBridgeConfigured() && !getPixelizedGemsControlCode()) {
    return {
      ok: false,
      message: "Cannot disconnect right now while Pixelized Gems bridge configuration is pending.",
    };
  }

  const previousPgUsername = user.pixelizedGemsUsername;

  const remote = await callRemoteDisconnect({
    aerosUserId: user.id,
    aerosUsername: user.username,
    pgUsername: previousPgUsername,
    fetchImpl: params.fetchImpl,
  });

  if (!remote.ok) {
    return {
      ok: false,
      message: remote.error || "Could not disconnect on Pixelized Gems. Please try again.",
    };
  }

  await db.transaction(async (tx) => {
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
      reason: "Disconnected via Aeros Pay Games Hub",
      metadata: { source: "games_hub_disconnect", previousPgUsername },
    });
  });

  return {
    ok: true,
    message: `Disconnected @${previousPgUsername} from your Aeros Pay account. You can reconnect anytime.`,
    previousPgUsername,
  };
}
