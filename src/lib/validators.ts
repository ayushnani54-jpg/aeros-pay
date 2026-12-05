import { z } from "zod";
import {
  COMPANY_CATEGORY_MAX_LENGTH,
  COMPANY_NAME_MAX_LENGTH,
  COMPANY_NAME_MIN_LENGTH,
  COMPANY_REASON_MAX_LENGTH,
  COMPANY_USERNAME_MAX_LENGTH,
  COMPANY_USERNAME_MIN_LENGTH,
  COMPANY_USERNAME_PATTERN,
  DISPLAY_NAME_MAX_LENGTH,
  DISPLAY_NAME_MIN_LENGTH,
  GOV_SECURITY_CODE_MIN_LENGTH,
  GOV_SECURITY_CODE_PATTERN,
  INVOICE_DESCRIPTION_MAX_LENGTH,
  INVOICE_ITEM_MAX_LENGTH,
  INVOICE_MAX_QUANTITY,
  INVOICE_MAX_UNIT_PRICE,
  INVOICE_NOTE_MAX_LENGTH,
  IP_COMPLAINT_REASON_MAX_LENGTH,
  IP_COMPLAINT_TEXT_MAX_LENGTH,
  MAX_RETENTION_DAYS,
  MIN_RETENTION_DAYS,
  PASSWORD_MIN_LENGTH,
  REGISTRATION_CODE_LENGTH,
  SUPPORT_MESSAGE_MAX_LENGTH,
  USERNAME_MAX_LENGTH,
  USERNAME_MIN_LENGTH,
  USERNAME_PATTERN,
  // --- V3 ---
  CONTRACT_MAX_BUDGET,
  CONTRACT_PROPOSAL_MAX_LENGTH,
  CONTRACT_TEXT_MAX_LENGTH,
  CONTRACT_TITLE_MAX_LENGTH,
  MARKETPLACE_CATEGORY_MAX_LENGTH,
  MARKETPLACE_DESCRIPTION_MAX_LENGTH,
  MARKETPLACE_MAX_QUANTITY,
  MARKETPLACE_MAX_UNIT_PRICE,
  MARKETPLACE_TITLE_MAX_LENGTH,
  PROMOTION_CTA_MAX_LENGTH,
  PROMOTION_DESCRIPTION_MAX_LENGTH,
  PROMOTION_HEADING_MAX_LENGTH,
  PROMOTION_MAX_DURATION_DAYS,
  WANTED_DESCRIPTION_MAX_LENGTH,
  WANTED_HEADING_MAX_LENGTH,
  WANTED_MAX_BUDGET,
  WANTED_RESPONSE_MAX_LENGTH,
  RATING_COMMENT_MAX_LENGTH,
  RATING_MIN_STARS,
  RATING_MAX_STARS,
  ARCHIVE_CLEAR_CONFIRM_PHRASE,
  ARCHIVE_DATASET_KEYS,
  // --- V5 ---
  DEFAULT_LEVERAGE,
  JOB_DESCRIPTION_MAX_LENGTH,
  JOB_MAX_COMPENSATION,
  JOB_REQUIREMENTS_MAX_LENGTH,
  JOB_TITLE_MAX_LENGTH,
  LEVERAGE_LEVELS,
  MARKET_UPDATE_INTERVALS,
  MEDIA_COMMENT_MAX_LENGTH,
  MEDIA_POST_MAX_LENGTH,
  PARTNERSHIP_TERMS_MAX_LENGTH,
  PARTNERSHIP_TITLE_MAX_LENGTH,
} from "./constants";

// Normalizes user-typed usernames to their canonical lowercase form before
// any validation happens, per spec section 5 ("prefer converting input to
// lowercase before final validation").
export function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase();
}

export const usernameSchema = z
  .string()
  .trim()
  .transform((v) => v.toLowerCase())
  .pipe(
    z
      .string()
      .min(USERNAME_MIN_LENGTH, `Username must be at least ${USERNAME_MIN_LENGTH} characters.`)
      .max(USERNAME_MAX_LENGTH, `Username must be at most ${USERNAME_MAX_LENGTH} characters.`)
      .regex(
        USERNAME_PATTERN,
        "Username can only contain lowercase letters, numbers, and underscores.",
      ),
  );

export const passwordSchema = z
  .string()
  .min(PASSWORD_MIN_LENGTH, `Password must be at least ${PASSWORD_MIN_LENGTH} characters.`);

export const displayNameSchema = z
  .string()
  .trim()
  .min(DISPLAY_NAME_MIN_LENGTH, "Display name is required.")
  .max(DISPLAY_NAME_MAX_LENGTH, `Display name must be at most ${DISPLAY_NAME_MAX_LENGTH} characters.`);

export const registrationCodeSchema = z
  .string()
  .trim()
  .transform((v) => v.replace(/[\s-]+/g, ""))
  .pipe(
    z
      .string()
      .length(REGISTRATION_CODE_LENGTH, `Registration code must be exactly ${REGISTRATION_CODE_LENGTH} digits.`)
      .regex(/^[0-9]+$/, "Registration code must be numeric."),
  );

export const registerSchema = z.object({
  username: usernameSchema,
  password: passwordSchema,
  displayName: displayNameSchema,
  registrationCode: registrationCodeSchema,
});

// --- V6 Schemas -------------------------------------------------------------
export const emailSchema = z
  .string()
  .trim()
  .email("Please provide a valid email address.")
  .max(255, "Email address is too long.");

export const v6ApplyAccountSchema = z.object({
  email: emailSchema,
  username: usernameSchema,
  phoneNumber: z.string().trim().max(32, "Phone number is too long.").optional(),
  instagramHandle: z.string().trim().max(64, "Instagram handle is too long.").optional(),
  referralSource: z.string().trim().min(1, "Please tell us what led you here.").max(80),
  referralDetail: z.string().trim().max(400, "Details must be under 400 characters.").optional(),
});

export const v6CompleteApplicationSchema = z.object({
  email: emailSchema,
  code: registrationCodeSchema,
  password: passwordSchema,
  username: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined))
    .pipe(usernameSchema.optional()),
});

export const v6RegisterInitiateSchema = z.object({
  username: usernameSchema,
  email: emailSchema,
  password: passwordSchema,
  displayName: displayNameSchema.optional(),
});

export const v6EmailVerifySchema = z.object({
  email: emailSchema,
  code: z
    .string()
    .trim()
    .length(8, "Verification code must be exactly 8 digits.")
    .regex(/^\d{8}$/, "Verification code must be numeric only."),
});

export const v6ExistingUserEmailSchema = z.object({
  email: emailSchema,
});

export const v6PhoneUpdateSchema = z.object({
  phoneNumber: z
    .string()
    .trim()
    .regex(/^\+[1-9]\d{7,14}$/, "Phone number must be valid E.164 format (e.g. +919876543210)")
    .or(z.literal(""))
    .optional(),
  whatsappConsent: z.boolean().optional(),
  publicContactEmail: emailSchema.or(z.literal("")).optional(),
  bio: z.string().max(500, "Bio cannot exceed 500 characters.").optional(),
});

export const supportRequestSchema = z.object({
  email: emailSchema,
  category: z.enum([
    "GENERAL",
    "BUG_REPORT",
    "TECHNICAL",
    "ACCOUNT_ACCESS",
    "FEATURE_REQUEST",
    "FEEDBACK",
    "OTHER",
  ]),
  severity: z.enum(["LOW", "NORMAL", "HIGH", "URGENT"]).default("NORMAL"),
  subject: z.string().trim().min(3, "Subject must be at least 3 characters.").max(200),
  description: z.string().trim().min(10, "Description must be at least 10 characters.").max(5000),
  relevantModule: z.string().trim().max(64).optional(),
  stepsToReproduce: z.string().trim().max(2000).optional(),
  expectedBehaviour: z.string().trim().max(1000).optional(),
  actualBehaviour: z.string().trim().max(1000).optional(),
  botcheck: z.string().optional(),
});

export const loginSchema = z.object({
  username: z.string().trim().min(1, "Username is required."),
  password: z.string().min(1, "Password is required."),
});

export const govLoginSchema = z.object({
  username: z.string().trim().min(1, "Username is required."),
  password: z.string().min(1, "Password is required."),
  securityCode: z
    .string()
    .trim()
    .min(
      GOV_SECURITY_CODE_MIN_LENGTH,
      `Security code must be at least ${GOV_SECURITY_CODE_MIN_LENGTH} characters.`,
    )
    .regex(
      GOV_SECURITY_CODE_PATTERN,
      "Security code must be uppercase letters and numbers only.",
    ),
});

export const sendAerosSchema = z.object({
  recipientUsername: usernameSchema,
  amount: z.coerce
    .number()
    .int("Amount must be a whole number.")
    .positive("Amount must be greater than zero."),
});

/** V2 pay form: recipient may be a user, a company, or the Government. */
export const paySchema = z
  .object({
    recipientUsername: z.string().trim(),
    amount: z.coerce
      .number()
      .int("Amount must be a whole number.")
      .positive("Amount must be greater than zero.")
      .max(2_147_483_647, "Amount exceeds maximum allowed limit."),
    note: z.string().trim().max(200).optional().or(z.literal("")),
    toGovernment: z.coerce.boolean().optional(),
  })
  .superRefine((data, ctx) => {
    if (!data.toGovernment && data.recipientUsername.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["recipientUsername"],
        message: "Recipient is required.",
      });
    }
  });

export const updateDisplayNameSchema = z.object({
  displayName: displayNameSchema,
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Your current password is required."),
    newPassword: passwordSchema,
    confirmPassword: z.string().min(1, "Please confirm your new password."),
  })
  .refine((v) => v.newPassword === v.confirmPassword, {
    message: "The new passwords do not match.",
    path: ["confirmPassword"],
  });

// ---------------------------------------------------------------------------
// Companies
// ---------------------------------------------------------------------------

export const companyUsernameSchema = z
  .string()
  .trim()
  .transform((v) => v.toLowerCase())
  .pipe(
    z
      .string()
      .min(
        COMPANY_USERNAME_MIN_LENGTH,
        `Company username must be at least ${COMPANY_USERNAME_MIN_LENGTH} characters.`,
      )
      .max(
        COMPANY_USERNAME_MAX_LENGTH,
        `Company username must be at most ${COMPANY_USERNAME_MAX_LENGTH} characters.`,
      )
      .regex(
        COMPANY_USERNAME_PATTERN,
        "Company username can only contain lowercase letters, numbers, and underscores.",
      ),
  );

export const createCompanySchema = z.object({
  name: z
    .string()
    .trim()
    .min(COMPANY_NAME_MIN_LENGTH, "Company name is required.")
    .max(COMPANY_NAME_MAX_LENGTH, `Company name must be at most ${COMPANY_NAME_MAX_LENGTH} characters.`),
  username: companyUsernameSchema,
  category: z
    .string()
    .trim()
    .min(1, "Business category is required.")
    .max(COMPANY_CATEGORY_MAX_LENGTH),
  reason: z
    .string()
    .trim()
    .min(1, "Please say why you are creating this company.")
    .max(COMPANY_REASON_MAX_LENGTH),
  // The 500-word cap is enforced in lib/companies.ts so the error message can
  // report the actual word count.
  description: z.string().trim().min(1, "Company description is required."),
});

export const companyIdSchema = z.object({
  companyId: z.string().uuid(),
});

export const reviewCompanySchema = z.object({
  companyId: z.string().uuid(),
  reason: z.string().trim().max(500).optional().or(z.literal("")),
});

export const rejectCompanySchema = z.object({
  companyId: z.string().uuid(),
  reason: z.string().trim().min(1, "A rejection reason is required.").max(500),
});

export const editCompanySchema = z.object({
  companyId: z.string().uuid(),
  name: z.string().trim().min(COMPANY_NAME_MIN_LENGTH).max(COMPANY_NAME_MAX_LENGTH),
  username: companyUsernameSchema,
  category: z.string().trim().min(1).max(COMPANY_CATEGORY_MAX_LENGTH),
  description: z.string().trim().min(1),
});

export const companyStatusSchema = z.object({
  companyId: z.string().uuid(),
  status: z.enum(["APPROVED", "SUSPENDED", "REVOKED"]),
  reason: z.string().trim().max(500).optional().or(z.literal("")),
  suspendUntilDate: z.string().trim().optional().or(z.literal("")),
  suspendUntilTime: z.string().trim().optional().or(z.literal("")),
});

export const setCompanyTaxSchema = z.object({
  companyId: z.string().uuid(),
  /** Empty string means "use the Government default". */
  taxRatePercent: z.string().trim(),
});

export const adjustCompanyBalanceSchema = z.object({
  companyId: z.string().uuid(),
  direction: z.enum(["CREDIT", "DEBIT"]),
  amount: z.coerce.number().int().positive("Amount must be greater than zero."),
  reason: z.string().trim().min(1, "A reason is required.").max(500),
});

export const switchContextSchema = z.object({
  /** "personal" or a company uuid. */
  context: z.string().trim().min(1),
});

// ---------------------------------------------------------------------------
// Invoices
// ---------------------------------------------------------------------------

/**
 * V3: an invoice may be addressed to a user, a company, or the Government.
 * The recipient TYPE is explicit and the username is resolved server-side; for
 * a GOVERNMENT invoice the username is not used at all (the server resolves the
 * Treasury entity), so it may be blank.
 */
export const invoiceRecipientTypeSchema = z.enum(["USER", "COMPANY", "GOVERNMENT"]);

/** A handle as typed: normalized, but not tied to the user/company namespace. */
export const recipientHandleSchema = z
  .string()
  .trim()
  .transform((v) => v.toLowerCase().replace(/^@/, ""));

export const createInvoiceSchema = z
  .object({
    recipientType: invoiceRecipientTypeSchema,
    recipientUsername: recipientHandleSchema,
    itemName: z
      .string()
      .trim()
      .min(1, "Item or service name is required.")
      .max(INVOICE_ITEM_MAX_LENGTH),
    description: z.string().trim().max(INVOICE_DESCRIPTION_MAX_LENGTH).optional().or(z.literal("")),
    quantity: z.coerce
      .number()
      .int("Quantity must be a whole number.")
      .positive("Quantity must be at least 1.")
      .max(INVOICE_MAX_QUANTITY, "Quantity is too large."),
    unitPrice: z.coerce
      .number()
      .int("Unit price must be a whole number.")
      .positive("Unit price must be at least 1 Aeros.")
      .max(INVOICE_MAX_UNIT_PRICE, "Unit price is too large."),
    note: z.string().trim().max(INVOICE_NOTE_MAX_LENGTH).optional().or(z.literal("")),
    dueDate: z.string().trim().optional().or(z.literal("")),
  })
  .refine(
    (v) =>
      v.recipientType === "GOVERNMENT" ||
      (v.recipientUsername.length >= USERNAME_MIN_LENGTH &&
        v.recipientUsername.length <= COMPANY_USERNAME_MAX_LENGTH &&
        USERNAME_PATTERN.test(v.recipientUsername)),
    {
      message: "Enter the recipient's username.",
      path: ["recipientUsername"],
    },
  );

/** Server-side quote preview for the create-invoice form (no money moves). */
export const invoiceQuoteSchema = z.object({
  recipientType: invoiceRecipientTypeSchema,
  recipientUsername: recipientHandleSchema,
  quantity: z.coerce
    .number()
    .int("Quantity must be a whole number.")
    .positive("Quantity must be at least 1.")
    .max(INVOICE_MAX_QUANTITY, "Quantity is too large."),
  unitPrice: z.coerce
    .number()
    .int("Unit price must be a whole number.")
    .positive("Unit price must be at least 1 Aeros.")
    .max(INVOICE_MAX_UNIT_PRICE, "Unit price is too large."),
});

export const invoiceIdSchema = z.object({
  invoiceId: z.string().uuid(),
});

// ---------------------------------------------------------------------------
// Pay screen — server-side recipient resolution and quoting (spec §10)
// ---------------------------------------------------------------------------

export const resolvePayeeSchema = z.object({
  username: recipientHandleSchema,
  toGovernment: z.coerce.boolean().optional(),
});

export const paymentQuoteSchema = z.object({
  username: recipientHandleSchema,
  toGovernment: z.coerce.boolean().optional(),
  amount: z.coerce
    .number()
    .int("Amount must be a whole number.")
    .positive("Amount must be greater than zero."),
});

// ---------------------------------------------------------------------------
// PWA offline payments (V3)
// ---------------------------------------------------------------------------

/** Government-configurable offline-transaction allowance policy. Empty string
 * for the expiry field means "use the built-in default" — same "" = default
 * convention as the retention/text-scrub forms. */
export const offlinePolicySchema = z.object({
  offlineTransactionsEnabled: z.coerce.boolean(),
  offlineTotalAllowance: z.coerce
    .number()
    .int("Must be a whole number.")
    .min(0, "Must be zero or more.")
    .max(1_000_000, "Must be at most 1,000,000."),
  offlineMaxPerTransaction: z.coerce
    .number()
    .int("Must be a whole number.")
    .min(1, "Must be at least 1.")
    .max(1_000_000, "Must be at most 1,000,000."),
  offlineAuthExpiryMinutes: z.string().trim(),
});

/** What the client presents to sync one queued offline payment. */
export const syncOfflinePaymentSchema = z.object({
  token: z.string().trim().min(10, "Missing offline authorization."),
  clientKey: z.string().uuid("Invalid idempotency key."),
  recipientUsername: recipientHandleSchema,
  amount: z.coerce
    .number()
    .int("Amount must be a whole number.")
    .positive("Amount must be greater than zero."),
  note: z.string().trim().max(200).optional().or(z.literal("")),
  clientTimestamp: z.string().trim().optional(),
});

// ---------------------------------------------------------------------------
// Support
// ---------------------------------------------------------------------------

export const supportMessageSchema = z.object({
  body: z
    .string()
    .trim()
    .min(1, "Please type a message.")
    .max(SUPPORT_MESSAGE_MAX_LENGTH, "Message is too long."),
});

export const supportReplySchema = z.object({
  threadId: z.string().uuid(),
  body: z
    .string()
    .trim()
    .min(1, "Please type a reply.")
    .max(SUPPORT_MESSAGE_MAX_LENGTH, "Message is too long."),
});

export const supportStatusSchema = z.object({
  threadId: z.string().uuid(),
  status: z.enum(["OPEN", "WAITING", "RESOLVED"]),
});

// ---------------------------------------------------------------------------
// IP complaints
// ---------------------------------------------------------------------------

export const ipComplaintSchema = z.object({
  accusedCompanyUsername: companyUsernameSchema,
  reason: z
    .string()
    .trim()
    .min(1, "A short reason is required.")
    .max(IP_COMPLAINT_REASON_MAX_LENGTH),
  description: z
    .string()
    .trim()
    .min(1, "Please describe the issue.")
    .max(IP_COMPLAINT_TEXT_MAX_LENGTH),
  evidence: z
    .string()
    .trim()
    .min(1, "Please provide your evidence.")
    .max(IP_COMPLAINT_TEXT_MAX_LENGTH),
  referenceMaterial: z
    .string()
    .trim()
    .max(IP_COMPLAINT_TEXT_MAX_LENGTH)
    .optional()
    .or(z.literal("")),
});

export const ipDecisionSchema = z.object({
  complaintId: z.string().uuid(),
  decision: z.enum([
    "DISMISSED",
    "WARNING",
    "STRIKE",
    "SECOND_STRIKE",
    "TEMPORARY_SUSPENSION",
    "PERMANENT_REVOCATION",
  ]),
  reason: z.string().trim().min(1, "A written reason is required.").max(1000),
  suspendUntilDate: z.string().trim().optional().or(z.literal("")),
  suspendUntilTime: z.string().trim().optional().or(z.literal("")),
});

// ---------------------------------------------------------------------------
// Government-only actions
// ---------------------------------------------------------------------------

export const revokeCodeSchema = z.object({
  codeId: z.string().uuid(),
});

export const dismissPendingApplicationSchema = z.object({
  applicationId: z.string().uuid(),
});

export const adjustBalanceSchema = z.object({
  userId: z.string().uuid(),
  direction: z.enum(["CREDIT", "DEBIT"]),
  amount: z.coerce.number().int().positive("Amount must be greater than zero."),
  reason: z.string().trim().min(1, "A reason is required.").max(500),
});

export const fundUserSchema = z.object({
  userId: z.string().uuid(),
  amount: z.coerce.number().int().positive("Amount must be greater than zero."),
});

/** Government paying any wallet from the treasury (spec §5). */
export const governmentPaymentSchema = z.object({
  recipientUsername: z.string().trim().min(1, "Recipient username is required."),
  amount: z.coerce.number().int().positive("Amount must be greater than zero."),
  reason: z.string().trim().min(1, "A reason is required.").max(500),
});

export const setTaxRateSchema = z.object({
  // Accepts a percentage like "5" or "5.25" and converts to basis points.
  taxRatePercent: z.coerce
    .number()
    .min(0, "Tax rate cannot be negative.")
    .max(100, "Tax rate cannot exceed 100%."),
});

export const suspendUserSchema = z.object({
  userId: z.string().uuid(),
  reason: z.string().trim().max(500).optional(),
});

/** Timed suspension (spec §8): an exact date and time the suspension ends. */
export const timedSuspendSchema = z.object({
  userId: z.string().uuid(),
  untilDate: z.string().trim().min(1, "Please choose an end date."),
  untilTime: z.string().trim().min(1, "Please choose an end time."),
  reason: z.string().trim().min(1, "A reason is required.").max(500),
});

export const banUserSchema = z.object({
  userId: z.string().uuid(),
  reason: z.string().trim().min(1, "A reason is required.").max(500),
  confirm: z.string().trim(),
});

export const resetPasswordSchema = z.object({
  userId: z.string().uuid(),
  reason: z.string().trim().min(1, "A reason is required.").max(500),
});

export const issuanceRequestSchema = z.object({
  amount: z.coerce
    .number()
    .int("Amount must be a whole number.")
    .positive("Amount must be greater than zero."),
  reason: z.string().trim().min(1, "A reason is required.").max(1000),
  note: z.string().trim().max(1000).optional().or(z.literal("")),
});

export const issuanceVoteSchema = z.object({
  requestId: z.string().uuid(),
  vote: z.enum(["APPROVE", "REJECT"]),
});

export const publishUpdateSchema = z.object({
  title: z.string().trim().min(1, "Title is required.").max(160),
  content: z.string().trim().min(1, "Content is required.").max(5000),
});

export const retentionSettingsSchema = z.object({
  updatesRetentionDays: z.string().trim(),
  notificationsRetentionDays: z.string().trim(),
  supportRetentionDays: z.string().trim(),
});

/** V3 Phase I: the retention periods for the temporary V3 record classes.
 * Same shape and same "" = keep forever convention as the V2 form above; kept
 * separate so submitting one form can never blank the other's columns. */
export const v3RetentionSettingsSchema = z.object({
  pausedOfferRetentionDays: z.string().trim(),
  ratingCommentRetentionDays: z.string().trim(),
  expiredWantedRetentionDays: z.string().trim(),
  expiredOrderRetentionDays: z.string().trim(),
  expiredContractRetentionDays: z.string().trim(),
  promotionCampaignRetentionDays: z.string().trim(),
  idempotencyKeyRetentionDays: z.string().trim(),
});

/** V2.1: Government-configurable economy policy (funding amount, issuance
 * cap, issuance cooldown) — previously hardcoded constants. */
export const economyPolicySchema = z.object({
  companyApprovalFundingAmount: z.coerce
    .number()
    .int()
    .min(0, "Must be zero or more.")
    .max(1_000_000, "Must be at most 1,000,000."),
  maxIssuanceAmount: z.coerce
    .number()
    .int()
    .min(1, "Must be at least 1.")
    .max(100_000, "Must be at most 100,000."),
  issuanceCooldownDays: z.coerce
    .number()
    .int()
    .min(0, "Must be zero or more.")
    .max(365, "Must be at most 365."),
});

/** Government-set limit on how many companies one person may own at once. */
export const maxCompaniesPolicySchema = z.object({
  maxCompaniesPerUser: z.coerce
    .number({ error: "Enter a whole number." })
    .int("Enter a whole number.")
    .min(1, "Must be at least 1.")
    .max(100, "Must be at most 100."),
});

/** V2.1: text-field scrubbing ages, one per data class. Empty = never scrub
 * that class. */
export const textScrubSettingsSchema = z.object({
  transactionReasonMaxAgeDays: z.string().trim(),
  invoiceTextMaxAgeDays: z.string().trim(),
  loanTextMaxAgeDays: z.string().trim(),
  issuanceNoteMaxAgeDays: z.string().trim(),
});

export const confirmPhraseSchema = z.object({
  confirm: z.string().trim(),
});

export const archiveAuditSchema = z.object({
  olderThanDays: z.coerce
    .number()
    .int()
    .min(MIN_RETENTION_DAYS)
    .max(MAX_RETENTION_DAYS),
});

export const adminSearchSchema = z.object({
  q: z.string().trim().max(120),
});

/** Parses a date + time pair from the timed-suspension form into a Date. */
export function parseDateTime(date: string, time: string): Date | null {
  if (!date) return null;
  const value = new Date(`${date}T${time || "00:00"}`);
  if (Number.isNaN(value.getTime())) return null;
  return value;
}

// ---------------------------------------------------------------------------
// V3 — marketplace offers and orders (spec §§11,12,13,14)
// ---------------------------------------------------------------------------

/** Blank availability means "unlimited"; a number means a real stock figure. */
const availabilitySchema = z
  .string()
  .trim()
  .transform((v) => (v === "" ? null : Math.trunc(Number(v))))
  .refine(
    (v) => v === null || (Number.isInteger(v) && v >= 0 && v <= MARKETPLACE_MAX_QUANTITY),
    "Availability must be a whole number, or blank for unlimited.",
  );

export const offerSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "A title is required.")
    .max(MARKETPLACE_TITLE_MAX_LENGTH, "That title is too long."),
  description: z
    .string()
    .trim()
    .min(1, "A description is required.")
    .max(MARKETPLACE_DESCRIPTION_MAX_LENGTH, "That description is too long."),
  category: z
    .string()
    .trim()
    .min(1, "A category is required.")
    .max(MARKETPLACE_CATEGORY_MAX_LENGTH),
  unitPrice: z.coerce
    .number()
    .int("The price must be a whole number of Aeros.")
    .min(1, "The price must be at least 1 Aeros.")
    .max(MARKETPLACE_MAX_UNIT_PRICE, "That price is too large."),
  quantityAvailable: availabilitySchema,
  durationDays: z.coerce
    .number()
    .int("Listing duration must be whole days.")
    .min(1, "Minimum listing duration is 1 day.")
    .max(30, "Maximum listing duration is 30 days.")
    .optional()
    .default(30),
  imageDataUrl: z
    .string()
    .max(145_000, "Listing image must be under 100 KB.")
    .refine(
      (v) => v === "" || /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(v),
      "Image must be a compressed WebP, JPEG, or PNG under 100 KB.",
    )
    .optional()
    .or(z.literal("")),
});

export const offerIdSchema = z.object({ offerId: z.string().uuid() });

export const offerStatusSchema = z.object({
  offerId: z.string().uuid(),
  status: z.enum(["ACTIVE", "PAUSED", "CLOSED"]),
});

export const editOfferSchema = offerSchema.extend({ offerId: z.string().uuid() });

export const placeOrderSchema = z.object({
  offerId: z.string().uuid(),
  quantity: z.coerce
    .number()
    .int("Quantity must be a whole number.")
    .min(1, "Order at least 1.")
    .max(MARKETPLACE_MAX_QUANTITY, "That quantity is too large."),
});

export const orderIdSchema = z.object({ orderId: z.string().uuid() });

export const orderActionSchema = z.object({
  orderId: z.string().uuid(),
  reason: z.string().trim().max(500).optional().or(z.literal("")),
});

export const issueOrderInvoiceSchema = z.object({
  orderId: z.string().uuid(),
  dueDate: z.string().trim().optional().or(z.literal("")),
});

/** Refunds and reversals (spec §18). */
export const reverseTransactionSchema = z.object({
  transactionId: z.string().uuid(),
  reason: z.string().trim().min(1, "A reason is required.").max(500),
  /** Blank means a full reversal. */
  amount: z
    .string()
    .trim()
    .transform((v) => (v === "" ? null : Math.trunc(Number(v))))
    .refine((v) => v === null || (Number.isInteger(v) && v >= 1), "Enter a whole number of Aeros."),
});

// ---------------------------------------------------------------------------
// V3 — wanted requests (spec §16)
// ---------------------------------------------------------------------------

export const wantedSchema = z.object({
  heading: z
    .string()
    .trim()
    .min(1, "A heading is required.")
    .max(WANTED_HEADING_MAX_LENGTH, "That heading is too long."),
  description: z
    .string()
    .trim()
    .min(1, "A description is required.")
    .max(WANTED_DESCRIPTION_MAX_LENGTH, "That description is too long."),
  category: z.string().trim().min(1, "A category is required.").max(MARKETPLACE_CATEGORY_MAX_LENGTH),
  quantity: z.coerce
    .number()
    .int("Quantity must be a whole number.")
    .min(1, "Ask for at least 1.")
    .max(MARKETPLACE_MAX_QUANTITY, "That quantity is too large."),
  budget: z.coerce
    .number()
    .int("The budget must be a whole number of Aeros.")
    .min(1, "The budget must be at least 1 Aeros.")
    .max(WANTED_MAX_BUDGET, "That budget is too large."),
  deadline: z.string().trim().optional().or(z.literal("")),
});

export const wantedIdSchema = z.object({ requestId: z.string().uuid() });

export const wantedResponseSchema = z.object({
  requestId: z.string().uuid(),
  message: z
    .string()
    .trim()
    .min(1, "Please say what you can offer.")
    .max(WANTED_RESPONSE_MAX_LENGTH, "That message is too long."),
  offeredPrice: z
    .string()
    .trim()
    .transform((v) => (v === "" ? null : Math.trunc(Number(v))))
    .refine(
      (v) => v === null || (Number.isInteger(v) && v >= 1 && v <= WANTED_MAX_BUDGET),
      "A quoted price must be a whole number of at least 1 Aeros.",
    ),
});

export const wantedDecisionSchema = z.object({
  responseId: z.string().uuid(),
  decision: z.enum(["ACCEPTED", "DECLINED"]),
});

export const closeWantedSchema = z.object({
  requestId: z.string().uuid(),
  status: z.enum(["FULFILLED", "CANCELLED"]),
});

// ---------------------------------------------------------------------------
// V3 — contracts (spec §17)
// ---------------------------------------------------------------------------

export const contractSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "A title is required.")
    .max(CONTRACT_TITLE_MAX_LENGTH, "That title is too long."),
  requirement: z
    .string()
    .trim()
    .min(1, "State what is required.")
    .max(CONTRACT_TEXT_MAX_LENGTH, "That requirement is too long."),
  description: z
    .string()
    .trim()
    .min(1, "A description is required.")
    .max(CONTRACT_TEXT_MAX_LENGTH, "That description is too long."),
  conditions: z.string().trim().max(CONTRACT_TEXT_MAX_LENGTH).optional().or(z.literal("")),
  budget: z.coerce
    .number()
    .int("The budget must be a whole number of Aeros.")
    .min(1, "The budget must be at least 1 Aeros.")
    .max(CONTRACT_MAX_BUDGET, "That budget is too large."),
  deadline: z.string().trim().optional().or(z.literal("")),
});

export const contractIdSchema = z.object({ contractId: z.string().uuid() });

export const contractApplicationSchema = z.object({
  contractId: z.string().uuid(),
  proposal: z
    .string()
    .trim()
    .min(1, "Please describe your proposal.")
    .max(CONTRACT_PROPOSAL_MAX_LENGTH, "That proposal is too long."),
  quotedPrice: z
    .string()
    .trim()
    .transform((v) => (v === "" ? null : Math.trunc(Number(v))))
    .refine(
      (v) => v === null || (Number.isInteger(v) && v >= 1 && v <= CONTRACT_MAX_BUDGET),
      "A quoted price must be a whole number of at least 1 Aeros.",
    ),
});

export const contractAwardSchema = z.object({
  contractId: z.string().uuid(),
  applicationId: z.string().uuid(),
});

export const contractInvoiceSchema = z.object({
  contractId: z.string().uuid(),
  dueDate: z.string().trim().optional().or(z.literal("")),
});

// ---------------------------------------------------------------------------
// V3 — promotions (spec §24)
// ---------------------------------------------------------------------------

export const promotionRequestSchema = z.object({
  offerId: z.string().uuid("Choose one of your listings."),
  heading: z
    .string()
    .trim()
    .min(1, "A heading is required.")
    .max(PROMOTION_HEADING_MAX_LENGTH, "That heading is too long."),
  shortDescription: z
    .string()
    .trim()
    .min(1, "A short description is required.")
    .max(PROMOTION_DESCRIPTION_MAX_LENGTH, "Keep it under 240 characters."),
  ctaLabel: z.string().trim().max(PROMOTION_CTA_MAX_LENGTH).optional().or(z.literal("")),
  requestedDurationDays: z.coerce
    .number()
    .int("Choose a whole number of days.")
    .min(1, "Run it for at least one day.")
    .max(PROMOTION_MAX_DURATION_DAYS, "That is too long."),
});

export const promotionIdSchema = z.object({ campaignId: z.string().uuid() });

export const promotionReviewSchema = z.object({
  campaignId: z.string().uuid(),
  decision: z.enum(["APPROVE", "REJECT"]),
  reason: z.string().trim().max(500).optional().or(z.literal("")),
});

export const promotionPolicySchema = z.object({
  enabled: z.coerce.boolean().optional(),
  dailyRate: z.coerce
    .number()
    .int("The daily rate must be a whole number of Aeros.")
    .min(0, "The daily rate cannot be negative.")
    .max(1_000_000, "That rate is too large."),
});

export const officialPromotionSchema = z.object({
  kind: z.enum(["NEW_PLAYER_BONUS", "GOVERNMENT_DEMAND", "LIMITED_OPPORTUNITY"]),
  heading: z.string().trim().min(1, "A heading is required.").max(PROMOTION_HEADING_MAX_LENGTH),
  shortDescription: z
    .string()
    .trim()
    .min(1, "A short description is required.")
    .max(PROMOTION_DESCRIPTION_MAX_LENGTH),
  ctaLabel: z.string().trim().max(PROMOTION_CTA_MAX_LENGTH).optional().or(z.literal("")),
  destination: z
    .string()
    .trim()
    .min(1, "A destination path is required.")
    .max(200)
    .refine((v) => v.startsWith("/") && !v.startsWith("//"), "Use an in-app path starting with /."),
  durationDays: z.coerce
    .number()
    .int("Choose a whole number of days.")
    .min(1)
    .max(PROMOTION_MAX_DURATION_DAYS),
});

// ---------------------------------------------------------------------------
// V3 Phase F — ratings and the leaderboard
// ---------------------------------------------------------------------------

/**
 * A rating submission carries only an order id, a star count and an optional
 * comment. There is deliberately no company field and no rater field: the
 * server derives the rated company from the order's own seller column and the
 * rater from the session's acting wallet (src/lib/ratings.ts).
 */
export const rateOrderSchema = z.object({
  orderId: z.string().uuid(),
  stars: z.coerce
    .number()
    .int("Choose a whole number of stars.")
    .min(RATING_MIN_STARS, `Choose between ${RATING_MIN_STARS} and ${RATING_MAX_STARS} stars.`)
    .max(RATING_MAX_STARS, `Choose between ${RATING_MIN_STARS} and ${RATING_MAX_STARS} stars.`),
  comment: z
    .string()
    .trim()
    .max(RATING_COMMENT_MAX_LENGTH, "That comment is too long.")
    .optional()
    .or(z.literal("")),
});

export const leaderboardSortSchema = z.enum(["orders", "sales", "rating", "activity"]);

// ---------------------------------------------------------------------------
// V3 Phase G — Government badges
// ---------------------------------------------------------------------------

/**
 * The two identity labels, as a pair. Sending both flags every time makes the
 * form idempotent (it sets a state rather than toggling one) and keeps the
 * audit row's before/after readable.
 *
 * These are LABELS. Nothing in the app reads them to decide what anyone may
 * do — see the comment at the top of src/lib/badges.ts.
 */
/** A checkbox or hidden flag from a form. `Boolean("false")` is true, so the
 * accepted true values are spelled out rather than coerced. */
const formFlagSchema = z
  .union([z.boolean(), z.string(), z.null(), z.undefined()])
  .transform((v) => v === true || v === "1" || v === "true" || v === "on" || v === "yes");

export const userBadgesSchema = z.object({
  userId: z.string().uuid(),
  official: formFlagSchema,
  member: formFlagSchema,
});

// ---------------------------------------------------------------------------
// V4 — Feature Toggles, Aeros Exchange, Synthetic Market, Refund & Archive
// ---------------------------------------------------------------------------

export const v4FeatureTogglesSchema = z.object({
  exchangeEnabled: formFlagSchema,
  exchangeLivePaymentsEnabled: formFlagSchema,
  marketEnabled: formFlagSchema,
  tradingEnabled: formFlagSchema,
  refundCenterEnabled: formFlagSchema,
  retentionEnabled: formFlagSchema,
  archiveCenterEnabled: formFlagSchema,
});

export const exchangePackagePolicySchema = z.object({
  policyCode: z
    .string()
    .trim()
    .transform((v) => v.toUpperCase())
    .pipe(
      z
        .string()
        .min(3, "Policy code must be at least 3 characters.")
        .max(32, "Policy code must be at most 32 characters.")
        .regex(/^[A-Z0-9_-]+$/, "Use uppercase letters, digits, hyphens, or underscores."),
    ),
  title: z.string().trim().min(2, "Title is required.").max(120),
  description: z.string().trim().max(500).optional().or(z.literal("")),
  inrPrice: z.coerce
    .number()
    .int("INR price must be a whole number.")
    .min(1, "INR price must be at least ₹1.")
    .max(1_000_000, "INR price is too high."),
  aerosAmount: z.coerce
    .number()
    .int("Aeros amount must be a whole number.")
    .min(1, "Aeros amount must be at least 1.")
    .max(1_000_000, "Aeros amount is too high."),
  bonusAeros: z.coerce
    .number()
    .int("Bonus Aeros must be a whole number.")
    .min(0, "Bonus Aeros cannot be negative.")
    .max(1_000_000, "Bonus Aeros is too high."),
  active: formFlagSchema,
  disclosureText: z
    .string()
    .trim()
    .min(20, "Clear private virtual-economy disclosure text is required.")
    .max(1000),
});

export const requestExchangePurchaseSchema = z.object({
  policyId: z.string().uuid("Select a valid package."),
  paymentReference: z
    .string()
    .trim()
    .max(120, "Reference note is too long.")
    .optional()
    .or(z.literal("")),
  acknowledgedDisclosure: formFlagSchema.refine(
    (v) => v === true,
    "You must acknowledge the private virtual-economy disclosure before proceeding.",
  ),
  idempotencyKey: z.string().trim().min(8).max(80).optional(),
});

export const reviewExchangePurchaseSchema = z.object({
  purchaseId: z.string().uuid(),
  decision: z.enum(["CREDITED", "CANCELLED"]),
  reviewNote: z.string().trim().max(500).optional().or(z.literal("")),
});

export const marketConfigSchema = z
  .object({
    minPrice: z.coerce.number().int().min(1, "Minimum price must be at least 1 Aeros.").max(500_000),
    maxPrice: z.coerce.number().int().min(2, "Maximum price must be at least 2 Aeros.").max(1_000_000),
    baseVolatilityBp: z.coerce.number().int().min(10, "Min 0.10% (10 bp).").max(2500, "Max 25.00% (2500 bp)."),
    demandSensitivityBp: z.coerce.number().int().min(0, "Min 0 bp.").max(1000, "Max 10.00% (1000 bp)."),
    maxStepChangeBp: z.coerce.number().int().min(25, "Min 0.25% (25 bp).").max(3000, "Max 30.00% (3000 bp)."),
    maxOrderUnits: z.coerce.number().int().min(1, "Min 1 unit.").max(100_000, "Max 100,000 units."),
    userCooldownSeconds: z.coerce.number().int().min(0, "Min 0 seconds.").max(3600, "Max 3600 seconds."),
    shortSellingEnabled: formFlagSchema.optional(),
    shortCollateralRatioBp: z.coerce
      .number()
      .int()
      .min(10000, "Short collateral must be at least 100% (10000 bp).")
      .max(20000, "Short collateral cannot exceed 200% (20000 bp).")
      .default(10000),
    maxShortUnitsPerUser: z.coerce
      .number()
      .int()
      .min(1, "Min 1 unit.")
      .max(100_000, "Max 100,000 units.")
      .default(1000),
  })
  .refine((d) => d.maxPrice > d.minPrice, {
    message: "Maximum price must be strictly greater than minimum price.",
    path: ["maxPrice"],
  });

export const placeMarketOrderSchema = z.object({
  side: z.enum(["BUY", "SELL", "SHORT", "COVER"]),
  quantity: z.coerce
    .number()
    .int("Quantity must be a whole number of units.")
    .min(1, "Order quantity must be at least 1 unit.")
    .max(100_000, "Order quantity is too large."),
  expectedPrice: z.coerce
    .number()
    .int("Expected price must be a whole number.")
    .min(1, "Expected price must be positive."),
  maxSlippageBp: z.coerce
    .number()
    .int()
    .min(0)
    .max(2000)
    .default(200),
  idempotencyKey: z.string().trim().min(8).max(80).optional(),
});

export const createRefundRequestSchema = z.object({
  refundType: z.enum(["VIRTUAL_AEROS_REFUND", "EXCHANGE_PACKAGE_REFUND"]),
  sourceTxRef: z.string().trim().max(32).optional().or(z.literal("")),
  exchangePurchaseId: z.string().uuid().optional().or(z.literal("")),
  requestedAerosAmount: z.coerce
    .number()
    .int("Amount must be a whole number of Aeros.")
    .min(1, "Refund amount must be at least 1 Aeros.")
    .max(1_000_000, "Refund amount exceeds limit."),
  reason: z.string().trim().min(5, "Please provide a clear reason (at least 5 characters).").max(1000),
  userNotes: z.string().trim().max(1000).optional().or(z.literal("")),
  idempotencyKey: z.string().trim().min(8).max(80).optional(),
});

export const govRefundDecisionSchema = z.object({
  refundId: z.string().uuid(),
  nextStatus: z.enum([
    "UNDER_REVIEW",
    "DELAYED",
    "APPROVED",
    "PROCESSING",
    "COMPLETED",
    "REJECTED",
  ]),
  approvedAerosAmount: z
    .string()
    .trim()
    .optional()
    .or(z.literal("")),
  governmentDecisionNote: z.string().trim().min(1, "A decision note is required.").max(1000),
  delayReason: z.string().trim().max(500).optional().or(z.literal("")),
  expectedResolutionDate: z.string().trim().optional().or(z.literal("")),
  executeAerosTransfer: formFlagSchema,
});

export const v4RetentionSettingsSchema = z.object({
  transactionHistoryRetentionDays: z.string().trim(),
  settledOrderHistoryRetentionDays: z.string().trim(),
  closedRefundRetentionDays: z.string().trim(),
  marketCandleRetentionDays: z.string().trim(),
});

export const createArchiveBatchSchema = z.object({
  datasetKey: z.enum(ARCHIVE_DATASET_KEYS),
  olderThanDays: z.coerce
    .number()
    .int("Must be a whole number of days.")
    .min(0, "Days cannot be negative.")
    .max(3650, "Days cannot exceed 3650."),
  dateFrom: z.string().trim().optional().or(z.literal("")),
  dateTo: z.string().trim().optional().or(z.literal("")),
  pushToGithub: formFlagSchema.optional(),
});

export const verifyArchiveBatchSchema = z.object({
  batchId: z.string().uuid(),
  verificationToken: z.string().trim().min(4, "Enter the verification token from the archive manifest."),
});

export const clearArchiveBatchSchema = z.object({
  batchId: z.string().uuid(),
  verificationToken: z.string().trim().min(4, "Verification token is required."),
  confirmPhrase: z
    .string()
    .trim()
    .refine(
      (v) => v === ARCHIVE_CLEAR_CONFIRM_PHRASE,
      `Type the exact confirmation phrase: ${ARCHIVE_CLEAR_CONFIRM_PHRASE}`,
    ),
});

export const downloadAllArchivesSchema = z.object({
  olderThanDays: z.coerce
    .number()
    .int("Must be a whole number of days.")
    .min(0, "Days cannot be negative.")
    .max(3650, "Days cannot exceed 3650.")
    .default(0),
  dateFrom: z.string().trim().optional().or(z.literal("")),
  dateTo: z.string().trim().optional().or(z.literal("")),
});

// ---------------------------------------------------------------------------
// V5 — Validation Schemas (Trading, Leverage, Jobs, Partnerships, Media, Archival)
// ---------------------------------------------------------------------------

export const marketIntervalConfigSchema = z.object({
  marketUpdateIntervalMinutes: z.coerce
    .number()
    .int()
    .refine(
      (v) => (MARKET_UPDATE_INTERVALS as readonly number[]).includes(v),
      "Market update interval must be 1 or 5 minutes.",
    ),
});

export const placeHedgePositionSchema = z.object({
  direction: z.enum(["LONG", "SHORT"]),
  quantity: z.coerce
    .number()
    .int("Quantity must be a whole number.")
    .positive("Quantity must be at least 1 unit.")
    .max(10_000, "Maximum order is 10,000 units."),
  leverage: z.coerce
    .number()
    .int()
    .refine(
      (v) => (LEVERAGE_LEVELS as readonly number[]).includes(v),
      "Leverage must be 2, 4, 8, or 10.",
    )
    .default(DEFAULT_LEVERAGE),
  expectedPrice: z.coerce.number().int().positive("Expected price must be positive."),
  maxSlippageBp: z.coerce.number().int().min(0).max(1000).default(200),
});

export const closeHedgePositionSchema = z.object({
  positionId: z.string().uuid("Invalid position ID."),
});

export const requestLeverageSchema = z.object({
  requestedLeverage: z.coerce
    .number()
    .int()
    .refine((v) => [4, 8, 10].includes(v), "Target leverage must be 4x, 8x, or 10x."),
});

export const reviewLeverageRequestSchema = z.object({
  requestId: z.string().uuid("Invalid request ID."),
  decision: z.enum(["APPROVE", "REJECT"]),
  rejectionReason: z.string().trim().max(1000).optional().or(z.literal("")),
  adminNotes: z.string().trim().max(1000).optional().or(z.literal("")),
});

export const createJobSchema = z.object({
  title: z.string().trim().min(3, "Title must be at least 3 characters.").max(JOB_TITLE_MAX_LENGTH),
  category: z.string().trim().min(2, "Category is required.").max(64),
  description: z.string().trim().min(10, "Description must be at least 10 characters.").max(JOB_DESCRIPTION_MAX_LENGTH),
  requirements: z.string().trim().min(5, "Requirements must be at least 5 characters.").max(JOB_REQUIREMENTS_MAX_LENGTH),
  compensationAeros: z.coerce
    .number()
    .int("Compensation must be a whole number.")
    .positive("Compensation must be at least 1 Aeros.")
    .max(JOB_MAX_COMPENSATION, "Compensation exceeds maximum limit."),
});

export const applyForJobSchema = z.object({
  jobId: z.string().uuid("Invalid job ID."),
  coverNote: z.string().trim().min(5, "Cover note is required.").max(2000),
});

export const reviewJobApplicationSchema = z.object({
  applicationId: z.string().uuid("Invalid application ID."),
  decision: z.enum(["ACCEPT", "REJECT"]),
});

export const completeJobSchema = z.object({
  jobId: z.string().uuid("Invalid job ID."),
});

export const proposePartnershipSchema = z.object({
  initiatorCompanyId: z.string().uuid("Invalid initiating company ID."),
  partnerCompanyUsername: recipientHandleSchema,
  title: z.string().trim().min(3, "Title must be at least 3 characters.").max(PARTNERSHIP_TITLE_MAX_LENGTH),
  termsDescription: z.string().trim().min(10, "Terms description must be at least 10 characters.").max(PARTNERSHIP_TERMS_MAX_LENGTH),
  initiatorShareBp: z.coerce.number().int().min(1000).max(9000).default(5000),
  partnerShareBp: z.coerce.number().int().min(1000).max(9000).default(5000),
}).refine((v) => v.initiatorShareBp + v.partnerShareBp === 10000, {
  message: "Shares must sum to 100% (10,000 basis points).",
  path: ["partnerShareBp"],
});

export const respondPartnershipSchema = z.object({
  partnershipId: z.string().uuid("Invalid partnership ID."),
  decision: z.enum(["ACCEPT", "REJECT"]),
  rejectionReason: z.string().trim().max(1000).optional().or(z.literal("")),
});

export const reviewGovernmentPartnershipSchema = z.object({
  partnershipId: z.string().uuid("Invalid partnership ID."),
  decision: z.enum(["APPROVE", "REJECT"]),
  govTaxRateBp: z.coerce.number().int().min(0).max(5000).default(500),
  rejectionReason: z.string().trim().max(1000).optional().or(z.literal("")),
});

export const settlePartnershipSchema = z.object({
  partnershipId: z.string().uuid("Invalid partnership ID."),
  grossAmount: z.coerce.number().int().positive("Gross amount must be at least 1 Aeros."),
  referenceNote: z.string().trim().min(2, "Reference note is required.").max(500),
});

export const createMediaPostSchema = z.object({
  content: z.string().trim().min(1, "Post cannot be empty.").max(MEDIA_POST_MAX_LENGTH, `Post cannot exceed ${MEDIA_POST_MAX_LENGTH} characters.`),
});

export const createMediaCommentSchema = z.object({
  postId: z.string().uuid("Invalid post ID."),
  content: z.string().trim().min(1, "Comment cannot be empty.").max(MEDIA_COMMENT_MAX_LENGTH, `Comment cannot exceed ${MEDIA_COMMENT_MAX_LENGTH} characters.`),
});

export const moderateMediaPostSchema = z.object({
  postId: z.string().uuid("Invalid post ID."),
  action: z.enum(["FLAG", "HIDE", "RESTORE"]),
  reason: z.string().trim().max(1000).optional().or(z.literal("")),
});

export const startManualArchiveJobSchema = z.object({
  category: z.string().trim().optional().or(z.literal("")),
});

export const issueNoticeWarningSchema = z.object({
  recipientType: z.enum(["USER", "COMPANY"]),
  recipientUsername: z
    .string()
    .trim()
    .min(2, "Recipient @username is required.")
    .max(64, "Recipient @username is too long.")
    .transform((v) => v.toLowerCase().replace(/^@/, "")),
  kind: z.enum(["NOTICE", "WARNING"]),
  severity: z.enum(["INFO", "CAUTION", "WARNING", "FINAL_WARNING"]).default("INFO"),
  category: z
    .enum(["GENERAL", "COMPLIANCE", "PAYMENT", "CONDUCT", "DISPUTE", "POLICY"])
    .default("GENERAL"),
  subject: z
    .string()
    .trim()
    .min(3, "Subject must be at least 3 characters.")
    .max(120, "Subject cannot exceed 120 characters."),
  body: z
    .string()
    .trim()
    .min(10, "Message must be at least 10 characters.")
    .max(1500, "Message cannot exceed 1,500 characters."),
});

export const acknowledgeNoticeSchema = z.object({
  noticeId: z.string().uuid("Invalid notice ID."),
});

export const revokeNoticeSchema = z.object({
  noticeId: z.string().uuid("Invalid notice ID."),
  reason: z.string().trim().max(300, "Revocation reason cannot exceed 300 characters.").optional().or(z.literal("")),
});




