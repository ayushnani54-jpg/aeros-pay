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
 * Verifies either `x-pg-bridge-secret` (when `AEROS_PAY_BRIDGE_SECRET` is configured)
 * OR a single-use cryptographic `x-pg-bridge-proof` committed by Pixelized Gems
 * to its GitHub `db/bridge-nonces/` directory.
 */
export async function verifyBridgeRequest(
  headers: { get(name: string): string | null },
  expectedContext: {
    op: "wallet" | "spend" | "sync-link" | "disconnect";
    aerosUsername?: string;
    amount?: number;
  },
): Promise<BridgeSecretVerificationResult> {
  const secretHeader = headers.get("x-pg-bridge-secret");
  if (secretHeader && getBridgeSecret()) {
    return verifyBridgeSecret(secretHeader);
  }

  const proofHeader = (headers.get("x-pg-bridge-proof") || "").trim();
  if (proofHeader) {
    const pat = (process.env.PIXELIZED_GEMS_GITHUB_PAT || "").trim();
    if (!pat) {
      return {
        ok: false,
        status: 503,
        error: "Pixelized Gems GitHub bridge verifier is not configured.",
      };
    }

    const parts = proofHeader.split(".");
    const nonceId = parts[0] || "";
    const nonce = parts[1] || "";
    if (parts.length !== 2 || !/^[a-f0-9]{24}$/.test(nonceId) || !/^[a-f0-9]{64}$/.test(nonce)) {
      return { ok: false, status: 401, error: "Malformed bridge proof." };
    }

    const owner = (process.env.PIXELIZED_GEMS_GITHUB_OWNER || "ayushnani54-jpg").trim();
    const repo = (process.env.PIXELIZED_GEMS_GITHUB_REPO || "pixelized-gems").trim();
    const filePath = `db/bridge-nonces/${nonceId}.json`;
    const ghHeaders = {
      Authorization: `Bearer ${pat}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "Aeros-Pay-Bridge-Verifier",
    };

    const getRes = await fetch(
      `https://api.github.com/repos/${owner}/${repo}/contents/${filePath}?ref=db`,
      { headers: ghHeaders, cache: "no-store", signal: AbortSignal.timeout(8000) },
    ).catch(() => null);

    if (!getRes || !getRes.ok) {
      return { ok: false, status: 401, error: "Invalid or expired bridge proof." };
    }

    const ghJson = (await getRes.json().catch(() => null)) as {
      content?: string;
      sha?: string;
    } | null;
    if (!ghJson?.content || !ghJson?.sha) {
      return { ok: false, status: 401, error: "Invalid bridge proof record." };
    }

    interface BridgeProofRecord {
      hash?: string;
      op?: string;
      aerosUsername?: string;
      amount?: number | null;
      exp?: number;
    }

    let record: BridgeProofRecord | null = null;
    try {
      record = JSON.parse(
        Buffer.from(ghJson.content, "base64").toString("utf8"),
      ) as BridgeProofRecord;
    } catch {
      record = null;
    }

    if (
      record === null ||
      typeof record.hash !== "string" ||
      !/^[a-f0-9]{64}$/.test(record.hash) ||
      typeof record.exp !== "number" ||
      Date.now() > record.exp ||
      record.op !== expectedContext.op
    ) {
      return { ok: false, status: 401, error: "Bridge proof expired or operation mismatch." };
    }

    if (expectedContext.aerosUsername) {
      const expectedUser = normalizeAerosUsername(expectedContext.aerosUsername);
      if (normalizeAerosUsername(record.aerosUsername) !== expectedUser) {
        return { ok: false, status: 401, error: "Bridge proof username mismatch." };
      }
    }

    if (expectedContext.op === "spend" && record.amount !== expectedContext.amount) {
      return { ok: false, status: 401, error: "Bridge proof amount mismatch." };
    }

    const actualDigest = crypto.createHash("sha256").update(nonce, "utf8").digest();
    const expectedDigest = Buffer.from(record.hash, "hex");
    if (
      actualDigest.length !== expectedDigest.length ||
      !crypto.timingSafeEqual(actualDigest, expectedDigest)
    ) {
      return { ok: false, status: 401, error: "Invalid bridge proof signature." };
    }

    // Consume single-use nonce asynchronously/best-effort
    await fetch(`https://api.github.com/repos/${owner}/${repo}/contents/${filePath}`, {
      method: "DELETE",
      headers: { ...ghHeaders, "Content-Type": "application/json" },
      body: JSON.stringify({
        message: `Consume bridge proof ${nonceId} [skip ci]`,
        sha: ghJson.sha,
        branch: "db",
      }),
      signal: AbortSignal.timeout(5000),
    }).catch(() => undefined);

    return { ok: true };
  }

  return verifyBridgeSecret(secretHeader);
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
