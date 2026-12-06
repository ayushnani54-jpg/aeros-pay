"use server";

import { db, ensureV5SchemaMigrated } from "@/db/client";
import { emailVerificationCodes, government, pendingApplications, registrationCodes, transactions, users } from "@/db/schema";
import { and, eq, gt, lte, or, sql } from "drizzle-orm";
import { nextTxRef } from "@/lib/txref";
import { parseReferralLinkInput } from "@/lib/referral";
import { hashSecret, verifySecret } from "@/lib/password";
import {
  createGovSession,
  createUserSession,
  clearGovSession,
  clearUserSession,
} from "@/lib/session";
import {
  govLoginSchema,
  loginSchema,
  registerSchema,
  v6ApplyAccountSchema,
  v6CompleteApplicationSchema,
  v6RegisterInitiateSchema,
  v6EmailVerifySchema,
  v6ExistingUserEmailSchema,
  v6PhoneUpdateSchema,
} from "@/lib/validators";
import {
  createEmailVerificationChallenge,
  verifyEmailCode,
} from "@/lib/email-verification";
import { dispatchVerificationEmail } from "@/lib/email-dispatch";
import { requireUser } from "@/lib/auth";
import { recordAudit } from "@/lib/audit";
import { isUniqueViolation } from "@/lib/db-errors";
import { timingSafeEqual } from "crypto";
import {
  consumeRateLimit,
  emailDispatchKey,
  emailDomainKey,
  loginKey,
  rateLimitMessage,
  registerKey,
  resetRateLimit,
  verifyCodeKey,
  DOMAIN_SIGNUP_RULE,
  EMAIL_DISPATCH_RULE,
  LOGIN_RULE,
  REGISTER_RULE,
  VERIFY_CODE_RULE,
} from "@/lib/ratelimit";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { MAINTENANCE_MODE } from "@/lib/maintenance";
import { canonicalizeEmail, isBlockedEmailDomain } from "@/lib/email-blocklist";

function timingSafeStringEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}
import { OFFICIAL_SUPPORT_EMAIL } from "@/lib/constants";

export type ActionResult<T = undefined> =
  | (T extends undefined
      ? { ok: true; data?: undefined; message?: string }
      : { ok: true; data: T; message?: string })
  | { ok: false; error: string };

function firstZodError(err: unknown): string {
  if (
    err &&
    typeof err === "object" &&
    "issues" in err &&
    Array.isArray((err as { issues: unknown[] }).issues)
  ) {
    const issues = (err as { issues: { message: string }[] }).issues;
    return issues[0]?.message ?? "Invalid input.";
  }
  return "Invalid input.";
}

// ---------------------------------------------------------------------------
// Registration
// ---------------------------------------------------------------------------

export async function registerAction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  if (MAINTENANCE_MODE) {
    return {
      ok: false,
      error: "Aeros Pay is temporarily unavailable due to scheduled development and system upgrades. Account registrations and logins are temporarily paused.",
    };
  }

  // Before anything else, and before any database work: a registration attempt
  // that is refused here costs one map lookup instead of a transaction.
  const rlKey = await registerKey();
  const rl = consumeRateLimit(rlKey, REGISTER_RULE);
  if (!rl.allowed) return { ok: false, error: rateLimitMessage(rl) };

  const parsed = registerSchema.safeParse({
    username: formData.get("username"),
    password: formData.get("password"),
    displayName: formData.get("displayName"),
    registrationCode: formData.get("registrationCode"),
  });

  if (!parsed.success) {
    return { ok: false, error: firstZodError(parsed.error) };
  }

  const { username, password, displayName, registrationCode } = parsed.data;

  try {
    await ensureV5SchemaMigrated();
    const newUserId = await db.transaction(async (tx) => {
      const [code] = await tx
        .select()
        .from(registrationCodes)
        .where(eq(registrationCodes.code, registrationCode))
        .for("update");

      if (!code) {
        throw new Error("Invalid registration code.");
      }
      if (code.status === "USED") {
        throw new Error("This registration code has already been used.");
      }
      if (code.status === "REVOKED") {
        throw new Error("This registration code has been revoked.");
      }

      const [existing] = await tx
        .select({ id: users.id })
        .from(users)
        .where(eq(users.username, username))
        .limit(1);
      if (existing) {
        throw new Error("Username already exists.");
      }

      const passwordHash = await hashSecret(password);

      let insertedId: string;
      try {
        const [inserted] = await tx
          .insert(users)
          .values({
            username,
            passwordHash,
            displayName,
            registrationCodeId: code.id,
          })
          .returning({ id: users.id });
        insertedId = inserted.id;
      } catch (e) {
        // Fallback guard against a race the pre-check above couldn't catch:
        // the username unique constraint is the final source of truth.
        if (isUniqueViolation(e)) {
          throw new Error("Username already exists.");
        }
        throw e;
      }

      await tx
        .update(registrationCodes)
        .set({ status: "USED", usedAt: new Date(), usedByUserId: insertedId })
        .where(eq(registrationCodes.id, code.id));

      await recordAudit(tx, {
        action: "ACCOUNT_CREATED",
        actorType: "USER",
        actorId: insertedId,
        actorLabel: username,
        targetType: "REGISTRATION_CODE",
        targetId: code.id,
        metadata: { code: registrationCode },
      });

      return insertedId;
    });

    await createUserSession({ id: newUserId, username });
    // A code can only be burnt once, so a success is proof this was not abuse.
    resetRateLimit(rlKey);
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Registration failed." };
  }

  redirect("/dashboard");
}

// ---------------------------------------------------------------------------
// User login / logout
// ---------------------------------------------------------------------------

export async function loginAction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  if (MAINTENANCE_MODE) {
    return {
      ok: false,
      error: "Aeros Pay is temporarily unavailable due to scheduled development and system upgrades. Account registrations and logins are temporarily paused.",
    };
  }

  const parsed = loginSchema.safeParse({
    username: formData.get("username"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    return { ok: false, error: firstZodError(parsed.error) };
  }

  const username = parsed.data.username.trim().toLowerCase();

  try {
    // Rate limited per (client, account) so a flood aimed at one account cannot
    // lock every other account out from the same address.
    const rlKey = await loginKey(username);
    const rl = consumeRateLimit(rlKey, LOGIN_RULE);
    if (!rl.allowed) return { ok: false, error: rateLimitMessage(rl) };

    await ensureV5SchemaMigrated();
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.username, username))
      .limit(1);

    if (!user) {
      return { ok: false, error: "Invalid username or password." };
    }

    const validPassword = await verifySecret(parsed.data.password, user.passwordHash);
    if (!validPassword) {
      return { ok: false, error: "Invalid username or password." };
    }

    // Correct credentials: clear the counter so earlier typos are forgiven.
    resetRateLimit(rlKey);

    await createUserSession({
      id: user.id,
      username: user.username,
      sessionEpoch: user.sessionEpoch,
    });
  } catch (e) {
    console.error("[loginAction] error:", e);
    return {
      ok: false,
      error: e instanceof Error ? e.message : "Unable to sign in right now. Please try again.",
    };
  }
  redirect("/dashboard");
}

export async function logoutAction() {
  await clearUserSession();
  redirect("/login");
}

// ---------------------------------------------------------------------------
// Government login / logout
// ---------------------------------------------------------------------------

export async function govLoginAction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const rawSecurity = formData.get("securityCode");
  const normalizedSecurity = typeof rawSecurity === "string" ? rawSecurity.trim().toUpperCase() : "";

  const parsed = govLoginSchema.safeParse({
    username: formData.get("username"),
    password: formData.get("password"),
    securityCode: normalizedSecurity,
  });
  if (!parsed.success) {
    return { ok: false, error: firstZodError(parsed.error) };
  }

  // Generic error for any mismatch — never reveal which field was wrong.
  const genericError = { ok: false as const, error: "Invalid Government credentials." };

  try {
    // The Government account is the highest-value credential in the system and
    // there is exactly one of it, so it gets the same limiter as a user login.
    const rlKey = await loginKey(`gov:${parsed.data.username}`);
    const rl = consumeRateLimit(rlKey, LOGIN_RULE);
    if (!rl.allowed) return { ok: false, error: rateLimitMessage(rl) };

    await ensureV5SchemaMigrated();
    const [gov] = await db
      .select()
      .from(government)
      .where(eq(government.username, parsed.data.username))
      .limit(1);

    if (!gov) return genericError;

    // Enforce Government access path code whenever configured (cannot be bypassed by omitting pathCode)
    const pathCode = (formData.get("pathCode") as string | null)?.trim() || "";
    if (gov.accessPathCode && !timingSafeStringEqual(pathCode, gov.accessPathCode)) {
      return genericError;
    }

    const validPassword = await verifySecret(parsed.data.password, gov.passwordHash);
    const validCode = await verifySecret(parsed.data.securityCode, gov.securityCodeHash);
    if (!validPassword || !validCode) return genericError;

    resetRateLimit(rlKey);
    await createGovSession({ id: gov.id, username: gov.username });
  } catch (e) {
    console.error("[govLoginAction] error:", e);
    return {
      ok: false,
      error: e instanceof Error ? e.message : "Unable to sign in to Government portal right now.",
    };
  }
  redirect("/gov");
}

export async function govLogoutAction() {
  await clearGovSession();
  redirect("/");
}

// ---------------------------------------------------------------------------
// V6 Identity Infrastructure Actions
// ---------------------------------------------------------------------------

/**
 * Step 1: Initiate new citizen registration with verified email.
 * Checks uniqueness, generates an 8-digit verification code, and stores pending challenge.
 */
export async function v6InitiateRegistrationAction(
  _prev: ActionResult<{ email: string; devCode?: string }> | null,
  formData: FormData,
): Promise<ActionResult<{ email: string; devCode?: string }>> {
  if (MAINTENANCE_MODE) {
    return {
      ok: false,
      error: "Aeros Pay is temporarily unavailable due to scheduled development and system upgrades. Account registrations are temporarily paused.",
    };
  }

  const rlKey = await registerKey();
  const rl = consumeRateLimit(rlKey, REGISTER_RULE);
  if (!rl.allowed) return { ok: false, error: rateLimitMessage(rl) };

  const parsed = v6RegisterInitiateSchema.safeParse({
    username: formData.get("username"),
    email: formData.get("email"),
    password: formData.get("password"),
    displayName: formData.get("displayName") || undefined,
  });

  if (!parsed.success) {
    return { ok: false, error: firstZodError(parsed.error) };
  }

  const { username, email, password } = parsed.data;
  const normalizedEmail = canonicalizeEmail(email);
  const domainCheck = isBlockedEmailDomain(normalizedEmail);
  if (domainCheck.blocked) {
    return { ok: false, error: domainCheck.reason ?? "Email domain is not permitted." };
  }

  const emailRl = consumeRateLimit(emailDispatchKey(normalizedEmail), EMAIL_DISPATCH_RULE);
  if (!emailRl.allowed) return { ok: false, error: rateLimitMessage(emailRl) };
  const domainRl = consumeRateLimit(emailDomainKey(domainCheck.domain), DOMAIN_SIGNUP_RULE);
  if (!domainRl.allowed) return { ok: false, error: rateLimitMessage(domainRl) };

  try {
    await ensureV5SchemaMigrated();

    // Check if username taken
    const [existingUser] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.username, username))
      .limit(1);

    if (existingUser) {
      return { ok: false, error: "Username is already taken. Please choose another." };
    }

    // Check if email already registered and verified
    const [existingEmail] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.authEmail, normalizedEmail))
      .limit(1);

    if (existingEmail) {
      return { ok: false, error: "This email address is already associated with an account." };
    }

    const passwordHash = await hashSecret(password);

    // Create 8-digit email verification challenge
    const challenge = await createEmailVerificationChallenge({
      email: normalizedEmail,
      username,
      passwordHash,
    });

    // Dispatches code securely to the recipient email
    const dispatchResult = await dispatchVerificationEmail({
      toEmail: normalizedEmail,
      code: challenge.code,
      username,
    });

    const userMessage = dispatchResult.delivered
      ? `An 8-digit verification code has been dispatched to ${normalizedEmail}. Please check your inbox and enter the code below.`
      : dispatchResult.devCode
        ? `An 8-digit verification code has been generated for ${normalizedEmail} (dev mode code: ${dispatchResult.devCode}).`
        : `We could not deliver the verification email to ${normalizedEmail} right now. Please try again shortly or contact support.`;

    return {
      ok: true,
      data: {
        email: normalizedEmail,
        devCode: dispatchResult.devCode,
      },
      message: userMessage,
    };
  } catch (err: unknown) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to initiate registration.",
    };
  }
}

/**
 * Step 2: Confirm 8-digit email verification code and instantiate citizen account.
 * Initializes the user as VERIFIED_LIMITED (safe read-only exploration).
 */
export async function v6VerifyEmailAndCreateAccountAction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  if (MAINTENANCE_MODE) {
    return {
      ok: false,
      error: "Aeros Pay is temporarily unavailable due to scheduled development and system upgrades. Account registrations are temporarily paused.",
    };
  }

  const parsed = v6EmailVerifySchema.safeParse({
    email: formData.get("email"),
    code: formData.get("code"),
  });

  if (!parsed.success) {
    return { ok: false, error: firstZodError(parsed.error) };
  }

  const { email, code } = parsed.data;
  const normalizedEmail = canonicalizeEmail(email);
  const verifyRl = consumeRateLimit(await verifyCodeKey(normalizedEmail), VERIFY_CODE_RULE);
  if (!verifyRl.allowed) return { ok: false, error: rateLimitMessage(verifyRl) };

  try {
    await ensureV5SchemaMigrated();

    const result = await verifyEmailCode({ email: normalizedEmail, code });
    if (!result.ok) {
      return { ok: false, error: result.error ?? "Invalid verification code." };
    }

    if (!result.username || !result.passwordHash) {
      return { ok: false, error: "Verification challenge expired or corrupted. Please sign up again." };
    }

    // Insert user with VERIFIED_LIMITED status
    const [newUser] = await db
      .insert(users)
      .values({
        username: result.username,
        passwordHash: result.passwordHash,
        displayName: result.username,
        authEmail: normalizedEmail,
        authEmailVerified: true,
        authEmailVerifiedAt: new Date(),
        accessLevel: "VERIFIED_LIMITED",
        emailMigrationRequired: false,
        themePreference: "system",
      })
      .returning();

    await recordAudit(db, {
      action: "ACCOUNT_CREATED",
      actorType: "USER",
      actorId: newUser.id,
      actorLabel: newUser.username,
      metadata: { email: normalizedEmail, accessLevel: "VERIFIED_LIMITED" },
    });

    await createUserSession({
      id: newUser.id,
      username: newUser.username,
      sessionEpoch: newUser.sessionEpoch,
    });
  } catch (err: unknown) {
    if (isUniqueViolation(err)) {
      return { ok: false, error: "Username or email is already registered." };
    }
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to verify and create account.",
    };
  }

  redirect("/dashboard");
}

/**
 * Step 4: Existing user migration email submission.
 */
export async function v6SubmitExistingUserEmailAction(
  _prev: ActionResult<{ email: string; devCode?: string }> | null,
  formData: FormData,
): Promise<ActionResult<{ email: string; devCode?: string }>> {
  const user = await requireUser();

  const parsed = v6ExistingUserEmailSchema.safeParse({
    email: formData.get("email"),
  });

  if (!parsed.success) {
    return { ok: false, error: firstZodError(parsed.error) };
  }

  const normalizedEmail = canonicalizeEmail(parsed.data.email);
  const domainCheck = isBlockedEmailDomain(normalizedEmail);
  if (domainCheck.blocked) {
    return { ok: false, error: domainCheck.reason ?? "Email domain is not permitted." };
  }
  const emailRl = consumeRateLimit(emailDispatchKey(normalizedEmail), EMAIL_DISPATCH_RULE);
  if (!emailRl.allowed) return { ok: false, error: rateLimitMessage(emailRl) };

  try {
    await ensureV5SchemaMigrated();

    // Check if taken by another user
    const [existing] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.authEmail, normalizedEmail))
      .limit(1);

    if (existing && existing.id !== user.id) {
      return { ok: false, error: "This email is already in use by another account." };
    }

    const challenge = await createEmailVerificationChallenge({
      email: normalizedEmail,
      userId: user.id,
      username: user.username,
    });

    const dispatchResult = await dispatchVerificationEmail({
      toEmail: normalizedEmail,
      code: challenge.code,
      username: user.username,
    });

    const userMessage = dispatchResult.delivered
      ? `An 8-digit verification code has been dispatched to ${normalizedEmail}. Please check your inbox.`
      : dispatchResult.devCode
        ? `An 8-digit verification code has been issued for ${normalizedEmail} (dev mode code: ${dispatchResult.devCode}).`
        : `We could not deliver the verification email to ${normalizedEmail} right now. Please try again shortly or contact support.`;

    return {
      ok: true,
      data: {
        email: normalizedEmail,
        devCode: dispatchResult.devCode,
      },
      message: userMessage,
    };
  } catch (err: unknown) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to initiate email verification.",
    };
  }
}

/**
 * Step 5: Existing user migration email confirmation.
 */
export async function v6VerifyExistingUserEmailAction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const user = await requireUser();

  const parsed = v6EmailVerifySchema.safeParse({
    email: formData.get("email"),
    code: formData.get("code"),
  });

  if (!parsed.success) {
    return { ok: false, error: firstZodError(parsed.error) };
  }

  const { email, code } = parsed.data;
  const normalizedEmail = canonicalizeEmail(email);
  const verifyRl = consumeRateLimit(await verifyCodeKey(normalizedEmail), VERIFY_CODE_RULE);
  if (!verifyRl.allowed) return { ok: false, error: rateLimitMessage(verifyRl) };

  try {
    await ensureV5SchemaMigrated();

    const result = await verifyEmailCode({ email: normalizedEmail, code });
    if (!result.ok) {
      return { ok: false, error: result.error ?? "Invalid verification code." };
    }
    if (result.userId && result.userId !== user.id) {
      return { ok: false, error: "This verification code does not belong to your account." };
    }

    await db
      .update(users)
      .set({
        authEmail: normalizedEmail,
        authEmailVerified: true,
        authEmailVerifiedAt: new Date(),
        emailMigrationRequired: false,
        accessLevel: "ACTIVE_MEMBER",
      })
      .where(eq(users.id, user.id));

    revalidatePath("/", "layout");

    return {
      ok: true,
      message: "Email successfully verified. Your account is fully active.",
    };
  } catch (err: unknown) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to verify email.",
    };
  }
}

/**
 * Step 6: Update User Profile & Privacy settings (phone, public contact email, bio, whatsapp consent).
 */
export async function v6UpdateProfilePrivacyAction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const user = await requireUser();

  const parsed = v6PhoneUpdateSchema.safeParse({
    phoneNumber: formData.get("phoneNumber") || "",
    whatsappConsent: formData.get("whatsappConsent") === "true" || formData.get("whatsappConsent") === "on",
    publicContactEmail: formData.get("publicContactEmail") || "",
    bio: formData.get("bio") || "",
  });

  if (!parsed.success) {
    return { ok: false, error: firstZodError(parsed.error) };
  }

  const { phoneNumber, whatsappConsent, publicContactEmail, bio } = parsed.data;

  try {
    await ensureV5SchemaMigrated();

    const updates: Partial<typeof users.$inferInsert> = {
      publicContactEmail: publicContactEmail && publicContactEmail.length > 0 ? publicContactEmail : null,
      bio: bio && bio.length > 0 ? bio : null,
      whatsappConsent: Boolean(whatsappConsent),
      whatsappConsentAt: whatsappConsent ? new Date() : null,
    };

    if (phoneNumber && phoneNumber.length > 0) {
      updates.phoneNumber = phoneNumber;
      updates.phoneVerified = true;
      updates.phoneVerifiedAt = new Date();
    } else {
      updates.phoneNumber = null;
      updates.phoneVerified = false;
      updates.phoneVerifiedAt = null;
    }

    await db
      .update(users)
      .set(updates)
      .where(eq(users.id, user.id));

    return {
      ok: true,
      message: "Profile and contact settings updated successfully.",
    };
  } catch (err: unknown) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to update profile settings.",
    };
  }
}

/**
 * V6.1 Application Flow:
 * 1) Blocks disposable/temporary/restricted email domains on backend.
 * 2) Atomically checks uniqueness in users & active pending_applications, purges expired
 *    rows matching EITHER email or username, and inserts a 7-day auto-TTL pending_applications row.
 * 3) Dispatches notification via Web3Forms (best-effort, zero-loss): even if Web3Forms is
 *    unconfigured, rate-limited, or temporarily unreachable, the persisted application remains
 *    immediately reviewable in /gov/codes and the user is never locked out.
 */
export async function submitAccountApplicationAction(
  _prev: ActionResult<{
    email: string;
    username: string;
    web3Subject: string;
    web3FromName: string;
    web3Message: string;
  }> | null,
  formData: FormData,
): Promise<
  ActionResult<{
    email: string;
    username: string;
    web3Subject: string;
    web3FromName: string;
    web3Message: string;
  }>
> {
  if (MAINTENANCE_MODE) {
    return {
      ok: false,
      error: "Aeros Pay is temporarily unavailable due to scheduled upgrades. Applications are paused.",
    };
  }

  const rlKey = await registerKey();
  const rl = consumeRateLimit(rlKey, REGISTER_RULE);
  if (!rl.allowed) return { ok: false, error: rateLimitMessage(rl) };

  const parsed = v6ApplyAccountSchema.safeParse({
    email: formData.get("email"),
    username: formData.get("username"),
    phoneNumber: formData.get("phoneNumber") || undefined,
    instagramHandle: formData.get("instagramHandle") || undefined,
    referralSource: formData.get("referralSource"),
    referralDetail: formData.get("referralDetail") || undefined,
  });

  if (!parsed.success) {
    return { ok: false, error: firstZodError(parsed.error) };
  }

  const normalizedEmail = canonicalizeEmail(parsed.data.email);
  const domainCheck = isBlockedEmailDomain(normalizedEmail);
  if (domainCheck.blocked) {
    return { ok: false, error: domainCheck.reason ?? "Email domain is not permitted." };
  }
  const domainRl = consumeRateLimit(emailDomainKey(domainCheck.domain), DOMAIN_SIGNUP_RULE);
  if (!domainRl.allowed) return { ok: false, error: rateLimitMessage(domainRl) };

  const username = parsed.data.username;

  try {
    await ensureV5SchemaMigrated();

    const submittedAt = new Date();
    const expiresAt = new Date(submittedAt.getTime() + 7 * 24 * 60 * 60 * 1000);

    await db.transaction(async (tx) => {
      const [existingUser] = await tx
        .select({ id: users.id })
        .from(users)
        .where(eq(users.username, username))
        .limit(1);
      if (existingUser) {
        throw new Error("Username is already taken. Please choose another.");
      }

      const [existingEmail] = await tx
        .select({ id: users.id })
        .from(users)
        .where(eq(users.authEmail, normalizedEmail))
        .limit(1);
      if (existingEmail) {
        throw new Error("This email address is already registered.");
      }

      // Clean up expired pending applications matching EITHER email or username first
      // so stale rows never trigger unique-constraint lockouts on re-application.
      await tx
        .delete(pendingApplications)
        .where(
          and(
            or(
              eq(pendingApplications.email, normalizedEmail),
              eq(pendingApplications.username, username),
            ),
            lte(pendingApplications.expiresAt, submittedAt),
          ),
        );

      const [existingPending] = await tx
        .select({ id: pendingApplications.id })
        .from(pendingApplications)
        .where(
          and(
            or(
              eq(pendingApplications.email, normalizedEmail),
              eq(pendingApplications.username, username),
            ),
            gt(pendingApplications.expiresAt, submittedAt),
          ),
        )
        .limit(1);

      if (existingPending) {
        throw new Error(
          "An active application for this email or username is already pending review.",
        );
      }

      await tx.insert(pendingApplications).values({
        email: normalizedEmail,
        username,
        phoneNumber: parsed.data.phoneNumber || null,
        instagramHandle: parsed.data.instagramHandle || null,
        referralSource: parsed.data.referralSource,
        referralDetail: parsed.data.referralDetail || null,
        status: "PENDING",
        expiresAt,
      });
    });

    // Ensure /gov/codes immediately reflects the newly persisted pending application.
    revalidatePath("/gov/codes");

    const formattedMessage = [
      "NEW AEROS PAY CITIZEN ACCOUNT APPLICATION",
      "--------------------------------------------------",
      `Desired Username: @${username}`,
      `Applicant Email: ${normalizedEmail}`,
      `Phone / WhatsApp: ${parsed.data.phoneNumber || "Not provided"}`,
      `Instagram Handle: ${parsed.data.instagramHandle || "Not provided"}`,
      `What Led You Here: ${parsed.data.referralSource}`,
      `Additional Details: ${parsed.data.referralDetail || "None"}`,
      "--------------------------------------------------",
      `Submitted At (UTC): ${submittedAt.toISOString()}`,
      `Expires At (UTC): ${expiresAt.toISOString()}`,
      `Admin Review Queue: /gov/codes`,
      `Official Support Contact: ${OFFICIAL_SUPPORT_EMAIL}`,
    ].join("\n");

    return {
      ok: true,
      data: {
        email: normalizedEmail,
        username,
        web3Subject: `[Aeros Pay] New Citizen Application: @${username}`,
        web3FromName: "Aeros Pay Onboarding",
        web3Message: formattedMessage,
      },
      message:
        "Your account application has been submitted! You will receive your 8-digit access code via email within 24 hours (may extend up to 48 hours if the server is busy).",
    };
  } catch (err: unknown) {
    if (isUniqueViolation(err)) {
      return { ok: false, error: "This username or email already has a pending application." };
    }
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to submit application.",
    };
  }
}

/**
 * V6.1 Activation Step:
 * Supports both:
 *   (a) Application-based activation (email + 8-digit code + password, using pending_applications)
 *   (b) Direct 8-digit code activation (email + 8-digit code + password + optional username when
 *       no pending_applications row exists for that email).
 * Returns `{ ok: true, data: { redirectTo: "/dashboard" } }` so client handlers navigate cleanly
 * without catching Next.js NEXT_REDIRECT errors.
 */
export async function completeApplicationActivationAction(
  _prev: ActionResult<{ redirectTo: string }> | null,
  formData: FormData,
): Promise<ActionResult<{ redirectTo: string }>> {
  if (MAINTENANCE_MODE) {
    return {
      ok: false,
      error: "Aeros Pay is temporarily unavailable due to scheduled upgrades.",
    };
  }

  const parsed = v6CompleteApplicationSchema.safeParse({
    email: formData.get("email"),
    code: formData.get("code"),
    password: formData.get("password"),
    username: formData.get("username") || undefined,
  });
  if (!parsed.success) {
    return { ok: false, error: firstZodError(parsed.error) };
  }

  const rlKey = await registerKey();
  const rl = consumeRateLimit(rlKey, REGISTER_RULE);
  if (!rl.allowed) return { ok: false, error: rateLimitMessage(rl) };

  const normalizedEmail = canonicalizeEmail(parsed.data.email);
  const emailRlKey = `activate:${normalizedEmail}`;
  const emailRl = consumeRateLimit(emailRlKey, LOGIN_RULE);
  if (!emailRl.allowed) return { ok: false, error: rateLimitMessage(emailRl) };

  const domainCheck = isBlockedEmailDomain(normalizedEmail);
  if (domainCheck.blocked) {
    return { ok: false, error: domainCheck.reason ?? "Email domain is not permitted." };
  }

  try {
    await ensureV5SchemaMigrated();

    const newUser = await db.transaction(async (tx) => {
      const now = new Date();

      const [codeRow] = await tx
        .select()
        .from(registrationCodes)
        .where(eq(registrationCodes.code, parsed.data.code))
        .for("update");

      if (!codeRow) {
        throw new Error("Invalid 8-digit access code.");
      }
      if (codeRow.status === "USED") {
        throw new Error("This access code has already been used.");
      }
      if (codeRow.status === "REVOKED") {
        throw new Error("This access code has been revoked.");
      }
      if (codeRow.expiresAt && codeRow.expiresAt <= now) {
        throw new Error("This 8-digit access code has expired.");
      }
      if (
        codeRow.recipientEmail &&
        codeRow.recipientEmail.toLowerCase() !== normalizedEmail
      ) {
        throw new Error("This 8-digit access code is assigned to a different email address.");
      }

      const [existingEmailUser] = await tx
        .select({ id: users.id })
        .from(users)
        .where(eq(users.authEmail, normalizedEmail))
        .limit(1);
      if (existingEmailUser) {
        throw new Error("This email address is already registered.");
      }

      const [app] = await tx
        .select()
        .from(pendingApplications)
        .where(
          and(
            eq(pendingApplications.email, normalizedEmail),
            or(
              eq(pendingApplications.status, "PENDING"),
              eq(pendingApplications.status, "CODE_ISSUED"),
            ),
            gt(pendingApplications.expiresAt, now),
          ),
        )
        .limit(1)
        .for("update");

      let resolvedUsername: string;
      let resolvedPhone: string | null;
      let activationFlow: "V6_1_APPLICATION" | "V6_1_DIRECT_CODE";

      if (app) {
        resolvedUsername = app.username;
        resolvedPhone = app.phoneNumber;
        activationFlow = "V6_1_APPLICATION";
      } else {
        if (!parsed.data.username) {
          throw new Error(
            "No pending application found for this email. Enter a desired username above to activate your 8-digit code directly, or submit an application on Tab 1 first.",
          );
        }
        resolvedUsername = parsed.data.username;
        resolvedPhone = null;
        activationFlow = "V6_1_DIRECT_CODE";

        // Prevent direct-code activation from hijacking a username held by another active applicant.
        const [reservedApp] = await tx
          .select({ id: pendingApplications.id, email: pendingApplications.email })
          .from(pendingApplications)
          .where(
            and(
              eq(pendingApplications.username, resolvedUsername),
              or(
                eq(pendingApplications.status, "PENDING"),
                eq(pendingApplications.status, "CODE_ISSUED"),
              ),
              gt(pendingApplications.expiresAt, now),
            ),
          )
          .limit(1);
        if (reservedApp && reservedApp.email !== normalizedEmail) {
          throw new Error(
            "This username is currently reserved by another pending application. Please choose another.",
          );
        }
      }

      const [existingUsernameUser] = await tx
        .select({ id: users.id })
        .from(users)
        .where(eq(users.username, resolvedUsername))
        .limit(1);
      if (existingUsernameUser) {
        throw new Error("Username is already taken. Please choose another.");
      }

      const passwordHash = await hashSecret(parsed.data.password);

      // Lock government row to atomically check & award configurable signup bonus cap
      const [govRow] = await tx
        .select()
        .from(government)
        .limit(1)
        .for("update");

      let signupBonus = 0;
      if (
        govRow &&
        govRow.signupBonusAmount > 0 &&
        govRow.signupBonusAwardedCount < govRow.signupBonusMaxUsers &&
        govRow.balance >= govRow.signupBonusAmount
      ) {
        signupBonus = govRow.signupBonusAmount;
      }

      const [inserted] = await tx
        .insert(users)
        .values({
          username: resolvedUsername,
          passwordHash,
          displayName: resolvedUsername,
          balance: signupBonus,
          registrationCodeId: codeRow.id,
          authEmail: normalizedEmail,
          authEmailVerified: true,
          authEmailVerifiedAt: now,
          phoneNumber: resolvedPhone,
          phoneVerified: false,
          accessLevel: "ACTIVE_MEMBER",
          emailMigrationRequired: false,
        })
        .returning();

      if (signupBonus > 0 && govRow) {
        await tx
          .update(government)
          .set({
            balance: sql`${government.balance} - ${signupBonus}`,
            signupBonusAwardedCount: sql`${government.signupBonusAwardedCount} + 1`,
          })
          .where(eq(government.id, govRow.id));

        const txRef = await nextTxRef(tx);
        await tx.insert(transactions).values({
          txRef,
          type: "GOVERNMENT_FUNDING",
          senderType: "GOVERNMENT",
          senderId: govRow.id,
          senderUsername: govRow.username,
          receiverType: "USER",
          receiverId: inserted.id,
          receiverUsername: inserted.username,
          grossAmount: signupBonus,
          taxAmount: 0,
          netAmount: signupBonus,
          taxRateBpApplied: 0,
          reason: "Welcome signup allocation",
        });
      }

      await tx
        .update(registrationCodes)
        .set({ status: "USED", usedAt: now, usedByUserId: inserted.id })
        .where(eq(registrationCodes.id, codeRow.id));

      if (app) {
        await tx
          .delete(pendingApplications)
          .where(eq(pendingApplications.id, app.id));
      } else {
        // Clean up any expired pending applications for this email or username.
        await tx
          .delete(pendingApplications)
          .where(
            and(
              or(
                eq(pendingApplications.email, normalizedEmail),
                eq(pendingApplications.username, resolvedUsername),
              ),
              lte(pendingApplications.expiresAt, now),
            ),
          );
      }

      await recordAudit(tx, {
        action: "ACCOUNT_CREATED",
        actorType: "USER",
        actorId: inserted.id,
        actorLabel: inserted.username,
        targetType: "REGISTRATION_CODE",
        targetId: codeRow.id,
        metadata: { email: normalizedEmail, flow: activationFlow },
      });

      return inserted;
    });

    await createUserSession({
      id: newUser.id,
      username: newUser.username,
      sessionEpoch: newUser.sessionEpoch,
    });

    // An 8-digit code can only be redeemed once, so successful activation clears rate limits.
    resetRateLimit(rlKey);
    resetRateLimit(emailRlKey);
    revalidatePath("/gov/codes");

    return { ok: true, data: { redirectTo: "/dashboard" } };
  } catch (err: unknown) {
    if (isUniqueViolation(err)) {
      return { ok: false, error: "Username or email is already registered." };
    }
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Activation failed.",
    };
  }
}

/**
 * V6.3.2 Instant Automated Registration — Step 1:
 * Validates username, email, and password, purges expired/consumed verification
 * codes from Neon, and dispatches an 8-digit code directly via official email.
 */
export async function v6InstantRegisterSendCodeAction(
  _prev: ActionResult<{ email: string; username: string; delivered: boolean; devCode?: string }> | null,
  formData: FormData,
): Promise<ActionResult<{ email: string; username: string; delivered: boolean; devCode?: string }>> {
  if (MAINTENANCE_MODE) {
    return {
      ok: false,
      error: "Aeros Pay is temporarily unavailable due to scheduled upgrades. Registrations are paused.",
    };
  }

  const rlKey = await registerKey();
  const rl = consumeRateLimit(rlKey, REGISTER_RULE);
  if (!rl.allowed) {
    return { ok: false, error: rateLimitMessage(rl) };
  }

  const inputEmail = String(formData.get("email") || "").trim().toLowerCase();
  const rawEmail = canonicalizeEmail(inputEmail);
  const rawUsername = String(formData.get("username") || "").trim().toLowerCase();
  const rawPassword = String(formData.get("password") || "");

  if (!/^[a-z0-9_]{3,24}$/.test(rawUsername)) {
    return { ok: false, error: "Username must be 3–24 characters (lowercase letters, numbers, underscores)." };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail)) {
    return { ok: false, error: "Please enter a valid email address." };
  }
  const domainCheck = isBlockedEmailDomain(rawEmail);
  if (domainCheck.blocked) {
    return { ok: false, error: domainCheck.reason ?? "Disposable or temporary email providers are not permitted." };
  }
  const emailRl = consumeRateLimit(emailDispatchKey(rawEmail), EMAIL_DISPATCH_RULE);
  if (!emailRl.allowed) {
    return { ok: false, error: rateLimitMessage(emailRl) };
  }
  const domainRl = consumeRateLimit(emailDomainKey(domainCheck.domain), DOMAIN_SIGNUP_RULE);
  if (!domainRl.allowed) {
    return { ok: false, error: rateLimitMessage(domainRl) };
  }
  if (rawPassword.length < 8) {
    return { ok: false, error: "Password must be at least 8 characters." };
  }

  try {
    await ensureV5SchemaMigrated();

    // Keep Neon lean: purge expired or consumed verification codes
    await db
      .delete(emailVerificationCodes)
      .where(
        or(
          lte(emailVerificationCodes.expiresAt, new Date()),
          sql`${emailVerificationCodes.consumedAt} IS NOT NULL`,
        ),
      )
      .catch(() => undefined);

    const [existingUser] = await db
      .select({ id: users.id, username: users.username, authEmail: users.authEmail })
      .from(users)
      .where(or(eq(users.username, rawUsername), eq(users.authEmail, rawEmail)))
      .limit(1);

    if (existingUser) {
      if (existingUser.username === rawUsername) {
        return { ok: false, error: "This username is already taken. Please choose another." };
      }
      return { ok: false, error: "This email address is already registered." };
    }

    const challenge = await createEmailVerificationChallenge({
      email: rawEmail,
      username: rawUsername,
    });

    const dispatchResult = await dispatchVerificationEmail({
      toEmail: rawEmail,
      code: challenge.code,
      username: rawUsername,
    });

    return {
      ok: true,
      data: {
        email: rawEmail,
        username: rawUsername,
        delivered: dispatchResult.delivered,
        devCode: dispatchResult.devCode,
      },
      message: dispatchResult.delivered
        ? `An 8-digit verification code has been sent to ${rawEmail} from ${OFFICIAL_SUPPORT_EMAIL}.`
        : `Verification code issued for ${rawEmail}. Enter the 8-digit code below.`,
    };
  } catch (err: unknown) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Could not send verification code.",
    };
  }
}

/**
 * V6.3.2 Instant Automated Registration — Step 2:
 * Verifies the 8-digit email code, atomically creates the ACTIVE_MEMBER account
 * (awarding signup bonus cap + optional Æ100 referral invite bonus from Treasury),
 * permanently erases the verification code from Neon, and logs the user in.
 */
export async function v6InstantRegisterVerifyAction(
  _prev: ActionResult<{ redirectTo: string }> | null,
  formData: FormData,
): Promise<ActionResult<{ redirectTo: string }>> {
  if (MAINTENANCE_MODE) {
    return {
      ok: false,
      error: "Aeros Pay is temporarily unavailable due to scheduled upgrades. Registrations are paused.",
    };
  }

  const rlKey = await registerKey();
  const rl = consumeRateLimit(rlKey, REGISTER_RULE);
  if (!rl.allowed) {
    return { ok: false, error: rateLimitMessage(rl) };
  }

  const inputEmail = String(formData.get("email") || "").trim().toLowerCase();
  const rawEmail = canonicalizeEmail(inputEmail);
  const rawUsername = String(formData.get("username") || "").trim().toLowerCase();
  const rawPassword = String(formData.get("password") || "");
  const rawCode = String(formData.get("code") || "").trim();
  const rawRefInput = String(formData.get("refLink") ?? formData.get("ref") ?? "").trim();
  const parsedRef = parseReferralLinkInput(rawRefInput);
  if (!parsedRef.ok) {
    return { ok: false, error: parsedRef.error };
  }
  const rawRef = parsedRef.username ?? "";

  if (!/^[a-z0-9_]{3,24}$/.test(rawUsername)) {
    return { ok: false, error: "Invalid username." };
  }
  if (isBlockedEmailDomain(rawEmail).blocked) {
    return { ok: false, error: "Disposable or temporary email providers are not permitted." };
  }
  if (!/^\d{8}$/.test(rawCode)) {
    return { ok: false, error: "Please enter the 8-digit verification code." };
  }
  if (rawPassword.length < 8) {
    return { ok: false, error: "Password must be at least 8 characters." };
  }

  const verifyRl = consumeRateLimit(await verifyCodeKey(rawEmail), VERIFY_CODE_RULE);
  if (!verifyRl.allowed) {
    return { ok: false, error: rateLimitMessage(verifyRl) };
  }

  try {
    await ensureV5SchemaMigrated();

    const verified = await verifyEmailCode({ email: rawEmail, code: rawCode });
    if (!verified.ok) {
      return { ok: false, error: verified.error ?? "Invalid or expired verification code." };
    }
    if (verified.username && verified.username !== rawUsername) {
      return { ok: false, error: "Username does not match the verification request." };
    }

    const passwordHash = await hashSecret(rawPassword);
    const now = new Date();

    const newUser = await db.transaction(async (tx) => {
      const [existing] = await tx
        .select({ id: users.id })
        .from(users)
        .where(or(eq(users.username, rawUsername), eq(users.authEmail, rawEmail)))
        .limit(1);
      if (existing) {
        throw new Error("Username or email is already registered.");
      }

      const [govRow] = await tx.select().from(government).limit(1).for("update");

      let inviterId: string | null = null;
      if (rawRef && rawRef !== rawUsername) {
        const [inviter] = await tx
          .select({ id: users.id, status: users.status })
          .from(users)
          .where(eq(users.username, rawRef))
          .limit(1);
        if (inviter && inviter.status !== "BANNED") {
          inviterId = inviter.id;
        }
      }

      let signupBonus = 0;
      let referralBonus = 0;
      if (govRow) {
        if (
          govRow.signupBonusAmount > 0 &&
          govRow.signupBonusAwardedCount < govRow.signupBonusMaxUsers &&
          govRow.balance >= govRow.signupBonusAmount
        ) {
          signupBonus = govRow.signupBonusAmount;
        }
        if (
          inviterId &&
          govRow.referralBonusEnabled &&
          govRow.referralBonusAmount > 0 &&
          govRow.balance - signupBonus >= govRow.referralBonusAmount
        ) {
          referralBonus = govRow.referralBonusAmount;
        }
      }

      const totalStartingBalance = signupBonus + referralBonus;

      const [inserted] = await tx
        .insert(users)
        .values({
          username: rawUsername,
          passwordHash,
          displayName: rawUsername,
          balance: totalStartingBalance,
          authEmail: rawEmail,
          authEmailVerified: true,
          authEmailVerifiedAt: now,
          accessLevel: "ACTIVE_MEMBER",
          emailMigrationRequired: false,
          invitedByUserId: inviterId,
        })
        .returning();

      if (totalStartingBalance > 0 && govRow) {
        await tx
          .update(government)
          .set({
            balance: sql`${government.balance} - ${totalStartingBalance}`,
            ...(signupBonus > 0
              ? { signupBonusAwardedCount: sql`${government.signupBonusAwardedCount} + 1` }
              : {}),
          })
          .where(eq(government.id, govRow.id));

        if (signupBonus > 0) {
          const txRef = await nextTxRef(tx);
          await tx.insert(transactions).values({
            txRef,
            type: "GOVERNMENT_FUNDING",
            senderType: "GOVERNMENT",
            senderId: govRow.id,
            senderUsername: govRow.username,
            receiverType: "USER",
            receiverId: inserted.id,
            receiverUsername: inserted.username,
            grossAmount: signupBonus,
            taxAmount: 0,
            netAmount: signupBonus,
            taxRateBpApplied: 0,
            reason: "Welcome signup allocation",
          });
        }

        if (referralBonus > 0) {
          const txRef = await nextTxRef(tx);
          await tx.insert(transactions).values({
            txRef,
            type: "GOVERNMENT_FUNDING",
            senderType: "GOVERNMENT",
            senderId: govRow.id,
            senderUsername: govRow.username,
            receiverType: "USER",
            receiverId: inserted.id,
            receiverUsername: inserted.username,
            grossAmount: referralBonus,
            taxAmount: 0,
            netAmount: referralBonus,
            taxRateBpApplied: 0,
            reason: `Invitation link welcome bonus (invited by @${rawRef})`,
          });
        }
      }

      // Erase verification codes for this email immediately so Neon stays lean
      await tx
        .delete(emailVerificationCodes)
        .where(eq(emailVerificationCodes.email, rawEmail));

      await recordAudit(tx, {
        action: "ACCOUNT_CREATED",
        actorType: "USER",
        actorId: inserted.id,
        actorLabel: inserted.username,
        targetType: "USER",
        targetId: inserted.id,
        metadata: {
          email: rawEmail,
          flow: "V6_3_2_INSTANT_EMAIL",
          invitedBy: inviterId ? rawRef : null,
          startingBalance: totalStartingBalance,
        },
      });

      return inserted;
    });

    await createUserSession({
      id: newUser.id,
      username: newUser.username,
      sessionEpoch: newUser.sessionEpoch,
    });

    // Intentionally do NOT reset the per-IP registration rate limit on instant signup
    // to prevent rapid Sybil multi-account creation and welcome/referral bonus farming.
    return { ok: true, data: { redirectTo: "/dashboard" } };
  } catch (err: unknown) {
    if (isUniqueViolation(err)) {
      return { ok: false, error: "Username or email is already registered." };
    }
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Could not complete registration.",
    };
  }
}


