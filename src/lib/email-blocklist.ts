/**
 * Backend & Client Email Domain Blocklist
 * Blocks disposable, temporary, and restricted burner email providers
 * during account application and registration.
 */

const BLOCKED_EMAIL_DOMAINS = new Set<string>([
  // Disposable / Temporary email services
  "10minutemail.com",
  "10minutemail.net",
  "10minutemail.org",
  "guerrillamail.com",
  "guerrillamail.net",
  "guerrillamail.org",
  "guerrillamailblock.com",
  "sharklasers.com",
  "grr.la",
  "mailinator.com",
  "mailinator.net",
  "mailinator.org",
  "yopmail.com",
  "yopmail.fr",
  "yopmail.net",
  "tempmail.com",
  "temp-mail.org",
  "temp-mail.io",
  "tempmailo.com",
  "tempail.com",
  "trashmail.com",
  "trashmail.net",
  "throwawaymail.com",
  "fakeinbox.com",
  "getnada.com",
  "nada.email",
  "maildrop.cc",
  "dispostable.com",
  "mintemail.com",
  "mytemp.email",
  "mohmal.com",
  "emailondeck.com",
  "burnermail.io",
  "mailsac.com",
  "harakirimail.com",
  "inboxbear.com",
  "spamgourmet.com",
  "mailcatch.com",
  "moakt.com",
  "dropmail.me",
  // Privacy/alias/burner services per platform policy
  "proton.me",
  "protonmail.com",
  "protonmail.ch",
  "pm.me",
  "tutanota.com",
  "tuta.io",
  "tuta.com",
  "simplelogin.io",
  "simplelogin.co",
  "anonaddy.com",
  "addy.io",
  "duck.com",
  "cock.li",
  // Additional high-abuse disposable / temporary mail domains
  "mail.tm",
  "guerrillamail.info",
  "guerrillamail.de",
  "guerrillamail.biz",
  "temp-mail.com",
  "10mail.org",
  "inboxkitten.com",
  "mailnesia.com",
  "trashmail.me",
  "disposablemail.com",
  "spam4.me",
  "mailpoof.com",
  "emailfake.com",
  "crazymailing.com",
  "tempr.email",
  "tmailor.com",
  "mohmal.in",
  "yopmail.gq",
  "getairmail.com",
  "mailtemp.org",
  "tempinbox.com",
]);

/**
 * Canonicalizes an email address to stop Sybil / multi-account farming:
 * - Lowercases & trims
 * - Maps `googlemail.com` -> `gmail.com`
 * - Strips `+subaddress` tags (e.g. `user+promo2@gmail.com` -> `user@gmail.com`)
 * - Removes dots in the local part for Gmail/Googlemail (`u.s.e.r@gmail.com` -> `user@gmail.com`)
 */
export function canonicalizeEmail(email: string): string {
  const normalized = email.trim().toLowerCase();
  const atIndex = normalized.lastIndexOf("@");
  if (atIndex <= 0) return normalized;

  let local = normalized.slice(0, atIndex);
  let domain = normalized.slice(atIndex + 1);

  if (domain === "googlemail.com") {
    domain = "gmail.com";
  }

  // Strip +subaddress tags on all providers to stop bonus/promo farming via aliases
  const plusIndex = local.indexOf("+");
  if (plusIndex > 0) {
    local = local.slice(0, plusIndex);
  }

  // Gmail ignores dots in the local part
  if (domain === "gmail.com") {
    local = local.replace(/\./g, "");
  }

  return `${local}@${domain}`;
}

export function isBlockedEmailDomain(email: string): {
  blocked: boolean;
  domain: string;
  reason?: string;
} {
  const normalized = email.trim().toLowerCase();
  const atIndex = normalized.lastIndexOf("@");
  if (atIndex === -1) {
    return { blocked: true, domain: "", reason: "Invalid email format." };
  }
  const domain = normalized.slice(atIndex + 1);
  if (!domain || !domain.includes(".")) {
    return { blocked: true, domain, reason: "Invalid email domain." };
  }
  // Reject direct matches AND any subdomain of a blocked disposable/alias provider
  // (e.g., `sub.mailinator.com` or `a.yopmail.com`).
  const isBlocked =
    BLOCKED_EMAIL_DOMAINS.has(domain) ||
    Array.from(BLOCKED_EMAIL_DOMAINS).some((blocked) => domain.endsWith(`.${blocked}`));
  if (isBlocked) {
    return {
      blocked: true,
      domain,
      reason: `Email provider "${domain}" is not permitted. Please use a standard personal or work email (e.g., Gmail, Outlook, iCloud).`,
    };
  }
  return { blocked: false, domain };
}

/**
 * Live client-side helper: returns a block reason only once the user has typed
 * a complete domain (contains "@" and "."), avoiding premature errors while typing.
 */
export function getBlockedEmailDomainReason(email: string): string | null {
  const normalized = email.trim().toLowerCase();
  const atIndex = normalized.lastIndexOf("@");
  if (atIndex === -1) return null;
  const domain = normalized.slice(atIndex + 1);
  if (!domain || !domain.includes(".")) return null;
  const check = isBlockedEmailDomain(normalized);
  return check.blocked ? (check.reason ?? "Email domain is not permitted.") : null;
}
