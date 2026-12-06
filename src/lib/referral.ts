const REFERRAL_USERNAME_RE = /^[a-z0-9_]{3,24}$/;

/**
 * Extracts a valid referrer username ONLY from a full or relative Aeros Pay
 * referral link (e.g. `https://aerospay.vercel.app/register?ref=username` or
 * `/register?ref=username`). Bare usernames like `"friend"` are rejected.
 */
export function extractUsernameFromReferralLink(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const isHttpUrl = /^https?:\/\//i.test(trimmed);
  const isRegisterPath = trimmed.startsWith("/register");
  if (!isHttpUrl && !isRegisterPath) {
    return null;
  }

  try {
    const parsed = new URL(trimmed, "https://aerospay.local");
    if (parsed.pathname !== "/register") {
      return null;
    }
    const refParam = parsed.searchParams.get("ref")?.trim().toLowerCase() ?? "";
    if (!REFERRAL_USERNAME_RE.test(refParam)) {
      return null;
    }
    return refParam;
  } catch {
    return null;
  }
}

export function parseReferralLinkInput(
  raw: string,
): { ok: true; username: string | null } | { ok: false; error: string } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: true, username: null };
  }

  const username = extractUsernameFromReferralLink(trimmed);
  if (!username) {
    return {
      ok: false,
      error:
        "Please enter a valid referral link (e.g. https://aerospay.vercel.app/register?ref=username), not just a username.",
    };
  }

  return { ok: true, username };
}
