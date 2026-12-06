import "server-only";
import crypto from "crypto";
import { PIXELIZED_GEMS_PUBLIC_URL } from "@/lib/collab";
import { getCanonicalBaseUrl } from "@/lib/constants";

const LINK_TOKEN_TTL_SECONDS = 300; // 5 minutes

export class BridgeConfigError extends Error {
  constructor(message = "AEROS_PAY_BRIDGE_SECRET is not configured.") {
    super(message);
    this.name = "BridgeConfigError";
  }
}

export interface PixelizedGemsLinkPayload {
  aerosUserId: string;
  aerosUsername: string;
  aerosBalance: number;
  returnUrl: string;
  iat: number;
  exp: number;
}

export type BridgeSecretVerificationResult =
  | { ok: true }
  | { ok: false; status: 401 | 503; error: string };

export function getDefaultPixelizedGemsReturnUrl(): string {
  return `${getCanonicalBaseUrl()}/games`;
}

export function getBridgeSecret(): string {
  return (process.env.AEROS_PAY_BRIDGE_SECRET || "").trim();
}

export function getPixelizedGemsControlCode(): string {
  return (process.env.PIXELIZED_GEMS_CONTROL_CODE || "").trim();
}

export function isBridgeConfigured(): boolean {
  return getBridgeSecret().length > 0;
}

export function isPixelizedGemsLinkingConfigured(): boolean {
  return isBridgeConfigured() || getPixelizedGemsControlCode().length > 0;
}

/**
 * Constant-time verification of the `x-pg-bridge-secret` header.
 * Fail-closed when `AEROS_PAY_BRIDGE_SECRET` is unset.
 */
export function verifyBridgeSecret(
  providedSecret: string | null,
): BridgeSecretVerificationResult {
  const expected = getBridgeSecret();
  if (!expected) {
    return {
      ok: false,
      status: 503,
      error: "AEROS_PAY_BRIDGE_SECRET is not configured on Aeros Pay.",
    };
  }

  const provided = (providedSecret || "").trim();
  if (!provided) {
    return { ok: false, status: 401, error: "Missing x-pg-bridge-secret header." };
  }

  const expectedDigest = crypto.createHash("sha256").update(expected, "utf8").digest();
  const providedDigest = crypto.createHash("sha256").update(provided, "utf8").digest();

  if (!crypto.timingSafeEqual(expectedDigest, providedDigest)) {
    return { ok: false, status: 401, error: "Invalid bridge secret." };
  }

  return { ok: true };
}

/**
 * Signs a short-lived HMAC-SHA256 `linkToken` in `base64url(payload).base64url(sig)` format.
 */
export function signPixelizedGemsLinkToken(params: {
  aerosUserId: string;
  aerosUsername: string;
  aerosBalance: number;
  returnUrl?: string;
}): string {
  const secret = getBridgeSecret();
  if (!secret) {
    throw new BridgeConfigError();
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const payload: PixelizedGemsLinkPayload = {
    aerosUserId: params.aerosUserId,
    aerosUsername: params.aerosUsername,
    aerosBalance: Math.trunc(params.aerosBalance),
    returnUrl: params.returnUrl || getDefaultPixelizedGemsReturnUrl(),
    iat: nowSec,
    exp: nowSec + LINK_TOKEN_TTL_SECONDS,
  };

  const payloadB64 = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sigB64 = crypto
    .createHmac("sha256", secret)
    .update(payloadB64)
    .digest("base64url");

  return `${payloadB64}.${sigB64}`;
}

export function buildPixelizedGemsConnectUrl(params: {
  aerosUserId: string;
  aerosUsername: string;
  aerosBalance: number;
  returnUrl?: string;
}): string {
  const returnUrl = params.returnUrl || getDefaultPixelizedGemsReturnUrl();
  const balance = Math.trunc(params.aerosBalance);
  const token = signPixelizedGemsLinkToken({
    aerosUserId: params.aerosUserId,
    aerosUsername: params.aerosUsername,
    aerosBalance: balance,
    returnUrl,
  });

  const baseUrl = PIXELIZED_GEMS_PUBLIC_URL.replace(/\/+$/, "");
  const query = new URLSearchParams({
    token,
    aeros_user: params.aerosUsername,
    balance: String(balance),
    return_url: returnUrl,
  });

  return `${baseUrl}/connect.html?${query.toString()}`;
}

export function normalizeAerosUsername(raw: string | null | undefined): string {
  return String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/^@+/, "");
}
