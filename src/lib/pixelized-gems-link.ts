import "server-only";
import { and, eq, ne, sql } from "drizzle-orm";
import { db, ensureV5SchemaMigrated } from "@/db/client";
import { users } from "@/db/schema";
import { PIXELIZED_GEMS_PUBLIC_URL } from "@/lib/collab";
import {
  BridgeConfigError,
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

const PG_USERNAME_RE = /^[a-zA-Z0-9_.-]{3,40}$/;

/**
 * Verifies a Citizen's Pixelized Gems credentials directly against Pixelized Gems'
 * `/api/link-aeros` endpoint using an HMAC-SHA256 signed handoff token, then persists
 * the non-secret 1-to-1 link metadata on the Citizen's `users` row.
 *
 * The Pixelized Gems password is never stored or logged by Aeros Pay.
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
      message: `Your Aeros Pay account is already connected to @${user.pixelizedGemsUsername} (1-to-1 account limit).`,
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
  let controlCode = "";

  if (isBridgeConfigured()) {
    try {
      linkToken = signPixelizedGemsLinkToken({
        aerosUserId: user.id,
        aerosUsername: user.username,
        aerosBalance: user.balance,
        returnUrl: "https://aerospay.vercel.app/games",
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

  if (!linkToken) {
    controlCode = getPixelizedGemsControlCode();
    if (!controlCode) {
      return {
        ok: false,
        message:
          "Pixelized Gems account linking is temporarily unavailable while bridge configuration is pending.",
      };
    }
  }

  const baseUrl = PIXELIZED_GEMS_PUBLIC_URL.replace(/\/+$/, "");
  const doFetch = params.fetchImpl ?? fetch;

  let response: Response;
  try {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      "User-Agent": "Aeros-Pay-Bridge",
    };
    if (controlCode) {
      headers["x-pg-control-code"] = controlCode;
    }

    const requestBody = linkToken
      ? {
          action: "connect",
          linkToken,
          username: cleanUsername,
          password,
        }
      : {
          action: "connect",
          aerosUserId: user.id,
          aerosUsername: user.username,
          aerosBalance: Math.trunc(user.balance),
          returnUrl: "https://aerospay.vercel.app/games",
          username: cleanUsername,
          password,
        };

    response = await doFetch(`${baseUrl}/api/link-aeros`, {
      method: "POST",
      headers,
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
    await db
      .update(users)
      .set({
        pixelizedGemsUsername: linkedUsername,
        pixelizedGemsLinkedAt: parsedLinkedAt,
      })
      .where(eq(users.id, user.id));
  } catch (err) {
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
