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
]);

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
  if (BLOCKED_EMAIL_DOMAINS.has(domain)) {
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
