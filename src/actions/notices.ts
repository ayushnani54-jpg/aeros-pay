"use server";

import { revalidatePath } from "next/cache";
import { requireActingContext, requireGovernment, requireUser } from "@/lib/auth";
import {
  acknowledgeNoticeOrWarning,
  issueNoticeOrWarning,
  NoticeError,
  revokeNoticeOrWarning,
  type NoticeCategory,
  type NoticeKind,
  type NoticeRecipientType,
  type NoticeSeverity,
} from "@/lib/notices";
import {
  acknowledgeNoticeSchema,
  issueNoticeWarningSchema,
  revokeNoticeSchema,
} from "@/lib/validators";
import { canUserSend, canUserTransact } from "@/lib/status";
import {
  consumeRateLimit,
  noticeKey,
  noticePairKey,
  NOTICE_PAIR_RULE,
  NOTICE_RULE,
  rateLimitMessage,
} from "@/lib/ratelimit";
import type { ActionResult } from "./auth";

function firstIssue(err: { issues?: { message: string }[] }): string {
  return err.issues?.[0]?.message ?? "Invalid input.";
}

/**
 * Government Authority issues an official Notice or Warning to any Citizen or Company.
 */
export async function govIssueNoticeWarningAction(
  _prev: ActionResult<{ referenceNumber: string }> | null,
  formData: FormData,
): Promise<ActionResult<{ referenceNumber: string }>> {
  let gov;
  try {
    gov = await requireGovernment();
  } catch {
    return { ok: false, error: "Government authentication required." };
  }

  const parsed = issueNoticeWarningSchema.safeParse({
    recipientType: formData.get("recipientType"),
    recipientUsername: formData.get("recipientUsername"),
    kind: formData.get("kind"),
    severity: formData.get("severity"),
    category: formData.get("category") || "GENERAL",
    subject: formData.get("subject"),
    body: formData.get("body"),
  });

  if (!parsed.success) {
    return { ok: false, error: firstIssue(parsed.error) };
  }

  try {
    const created = await issueNoticeOrWarning({
      issuerType: "GOVERNMENT",
      issuerId: gov.id,
      issuerUsername: gov.username,
      issuerLabel: "Aeros Reserve Authority (Government)",
      recipientType: parsed.data.recipientType as NoticeRecipientType,
      recipientUsername: parsed.data.recipientUsername,
      kind: parsed.data.kind as NoticeKind,
      severity: parsed.data.severity as NoticeSeverity,
      category: parsed.data.category as NoticeCategory,
      subject: parsed.data.subject,
      body: parsed.data.body,
    });

    revalidatePath("/gov/notices");
    revalidatePath("/notices");
    revalidatePath("/notifications");
    revalidatePath("/gov/audit");

    return {
      ok: true,
      data: { referenceNumber: created.referenceNumber },
      message: `Issued official ${created.kind.toLowerCase()} ${created.referenceNumber} to @${created.recipientUsername}.`,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof NoticeError ? err.message : "Could not issue notice or warning.",
    };
  }
}

/**
 * Government Authority revokes any notice or warning platform-wide.
 */
export async function govRevokeNoticeWarningAction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  let gov;
  try {
    gov = await requireGovernment();
  } catch {
    return { ok: false, error: "Government authentication required." };
  }

  const parsed = revokeNoticeSchema.safeParse({
    noticeId: formData.get("noticeId"),
    reason: formData.get("reason") || "",
  });

  if (!parsed.success) {
    return { ok: false, error: firstIssue(parsed.error) };
  }

  try {
    const updated = await revokeNoticeOrWarning({
      noticeId: parsed.data.noticeId,
      actorType: "GOVERNMENT",
      actorId: gov.id,
      actorLabel: gov.username,
      reason: parsed.data.reason || "Revoked by Government Authority",
    });

    revalidatePath("/gov/notices");
    revalidatePath("/notices");
    revalidatePath("/gov/audit");

    return {
      ok: true,
      message: `Revoked ${updated.referenceNumber}.`,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof NoticeError ? err.message : "Could not revoke notice.",
    };
  }
}

/**
 * Active Citizen or Approved Company (based on server-verified acting context)
 * issues a formal Notice or Warning to another Citizen or Company.
 */
export async function memberIssueNoticeWarningAction(
  _prev: ActionResult<{ referenceNumber: string }> | null,
  formData: FormData,
): Promise<ActionResult<{ referenceNumber: string }>> {
  let ctx;
  try {
    ctx = await requireActingContext();
  } catch {
    return { ok: false, error: "You must be logged in." };
  }

  if (!canUserSend(ctx.user) || !canUserTransact(ctx.user)) {
    return {
      ok: false,
      error: "Only verified active members in good standing may issue notices or warnings.",
    };
  }

  const issuerType = ctx.company ? "COMPANY" : "USER";
  const issuerId = ctx.company ? ctx.company.id : ctx.user.id;
  const issuerUsername = ctx.company ? ctx.company.username : ctx.user.username;
  const issuerLabel = ctx.company ? ctx.company.name : ctx.user.displayName;

  const rl = consumeRateLimit(noticeKey(issuerType, issuerId), NOTICE_RULE);
  if (!rl.allowed) {
    return { ok: false, error: rateLimitMessage(rl) };
  }

  const parsed = issueNoticeWarningSchema.safeParse({
    recipientType: formData.get("recipientType"),
    recipientUsername: formData.get("recipientUsername"),
    kind: formData.get("kind"),
    severity: formData.get("severity"),
    category: formData.get("category") || "GENERAL",
    subject: formData.get("subject"),
    body: formData.get("body"),
  });

  if (!parsed.success) {
    return { ok: false, error: firstIssue(parsed.error) };
  }

  if (parsed.data.severity === "FINAL_WARNING") {
    return {
      ok: false,
      error: "Only the Government Authority may issue Final Warnings.",
    };
  }

  const pairRl = consumeRateLimit(
    noticePairKey(issuerType, issuerId, parsed.data.recipientType, parsed.data.recipientUsername),
    NOTICE_PAIR_RULE,
  );
  if (!pairRl.allowed) {
    return {
      ok: false,
      error: `Please wait before sending another notice or warning to @${parsed.data.recipientUsername.replace(/^@/, "")}. ${rateLimitMessage(pairRl)}`,
    };
  }

  try {
    const created = await issueNoticeOrWarning({
      issuerType,
      issuerId,
      issuerUsername,
      issuerLabel,
      recipientType: parsed.data.recipientType as NoticeRecipientType,
      recipientUsername: parsed.data.recipientUsername,
      kind: parsed.data.kind as NoticeKind,
      severity: parsed.data.severity as NoticeSeverity,
      category: parsed.data.category as NoticeCategory,
      subject: parsed.data.subject,
      body: parsed.data.body,
    });

    revalidatePath("/notices");
    revalidatePath("/notifications");
    revalidatePath("/gov/notices");

    return {
      ok: true,
      data: { referenceNumber: created.referenceNumber },
      message: `Sent ${created.kind.toLowerCase()} ${created.referenceNumber} to @${created.recipientUsername}.`,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof NoticeError ? err.message : "Could not send notice or warning.",
    };
  }
}

/**
 * Recipient citizen (or company owner) acknowledges a received Notice or Warning.
 */
export async function acknowledgeNoticeWarningAction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  let user;
  try {
    user = await requireUser();
  } catch {
    return { ok: false, error: "You must be logged in." };
  }

  const parsed = acknowledgeNoticeSchema.safeParse({
    noticeId: formData.get("noticeId"),
  });
  if (!parsed.success) {
    return { ok: false, error: firstIssue(parsed.error) };
  }

  try {
    const updated = await acknowledgeNoticeOrWarning({
      noticeId: parsed.data.noticeId,
      actorUserId: user.id,
      actorUsername: user.username,
    });

    revalidatePath("/notices");
    revalidatePath("/gov/notices");
    revalidatePath("/", "layout");

    return {
      ok: true,
      message: `Acknowledged ${updated.referenceNumber}.`,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof NoticeError ? err.message : "Could not acknowledge notice.",
    };
  }
}

/**
 * Citizen or Company revokes a Notice/Warning that they personally issued.
 */
export async function memberRevokeNoticeWarningAction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  let ctx;
  try {
    ctx = await requireActingContext();
  } catch {
    return { ok: false, error: "You must be logged in." };
  }

  const parsed = revokeNoticeSchema.safeParse({
    noticeId: formData.get("noticeId"),
    reason: formData.get("reason") || "",
  });
  if (!parsed.success) {
    return { ok: false, error: firstIssue(parsed.error) };
  }

  const issuerType = ctx.company ? "COMPANY" : "USER";
  const issuerId = ctx.company ? ctx.company.id : ctx.user.id;
  const issuerLabel = ctx.company ? ctx.company.name : ctx.user.displayName;

  try {
    const updated = await revokeNoticeOrWarning({
      noticeId: parsed.data.noticeId,
      actorType: issuerType,
      actorId: issuerId,
      actorLabel: issuerLabel,
      reason: parsed.data.reason || "Revoked by issuer",
    });

    revalidatePath("/notices");
    revalidatePath("/gov/notices");

    return {
      ok: true,
      message: `Revoked ${updated.referenceNumber}.`,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof NoticeError ? err.message : "Could not revoke notice.",
    };
  }
}
