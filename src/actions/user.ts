"use server";

import { requireUser, requireActingContext } from "@/lib/auth";
import {
  payByUsername,
  PaymentError,
  quotePayment,
  resolvePayee,
  resolvePayeeRefInTx,
  transferInTx,
  type ResolvedPayee,
  type TransferResult,
} from "@/lib/payments";
import { runIdempotent } from "@/lib/idempotency";
import { transactions } from "@/db/schema";
import {
  changePasswordSchema,
  paymentQuoteSchema,
  paySchema,
  resolvePayeeSchema,
  switchContextSchema,
  updateDisplayNameSchema,
} from "@/lib/validators";
import { db } from "@/db/client";
import { companies, users } from "@/db/schema";
import { and, asc, desc, eq, ilike, ne, or, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { setCompanyContext } from "@/lib/session";
import { requireOwnedCompany, CompanyError } from "@/lib/companies";
import { hashSecret, verifySecret } from "@/lib/password";
import { markNotificationsRead } from "@/lib/notify";
import { recordAudit } from "@/lib/audit";
import { canUserSend, canUserTransact } from "@/lib/status";
import { assertFeatureEnabled } from "@/lib/feature-governance";
import {
  consumeRateLimit,
  financialKey,
  rateLimitMessage,
  FINANCIAL_RULE,
} from "@/lib/ratelimit";
import type { ActionResult } from "./auth";

export type PaymentData = {
  txRef: string;
  grossAmount: number;
  taxAmount: number;
  netAmount: number;
  receiverUsername: string;
  receiverLabel: string;
  senderLabel: string;
};

/**
 * Pays from whichever wallet the user is currently acting as (personal or one
 * of their companies). The active wallet comes from the server-verified
 * acting context, never from the form — a client cannot choose to spend a
 * wallet it does not own.
 */
export async function payAction(
  _prev: ActionResult<PaymentData> | null,
  formData: FormData,
): Promise<ActionResult<PaymentData>> {
  let ctx;
  try {
    ctx = await requireActingContext();
  } catch {
    return { ok: false, error: "You must be logged in." };
  }

  if (!canUserSend(ctx.user)) {
    return {
      ok: false,
      error:
        ctx.effectiveStatus === "BANNED"
          ? "Your account is banned and cannot send Aeros."
          : "Your account is suspended and cannot send Aeros right now.",
    };
  }

  if (!canUserTransact(ctx.user)) {
    return {
      ok: false,
      error: "Only verified active members without pending migrations may send Aeros payments.",
    };
  }

  try {
    await assertFeatureEnabled("citizen_transfers", "Citizen Transfers");
  } catch (err: unknown) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }

  // Keyed on the acting wallet from the verified session, so it counts real
  // spending attempts rather than anything the client could rename.
  const rl = consumeRateLimit(financialKey("pay", ctx.wallet), FINANCIAL_RULE);
  if (!rl.allowed) return { ok: false, error: rateLimitMessage(rl) };

  const parsed = paySchema.safeParse({
    recipientUsername: formData.get("recipientUsername"),
    amount: formData.get("amount"),
    note: formData.get("note") ?? "",
    toGovernment: formData.get("toGovernment") === "1",
  });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }

  const recipient = parsed.data.recipientUsername.trim().toLowerCase().replace(/^@/, "");
  const idempotencyKey = (formData.get("idempotencyKey") as string | null)?.trim() || "";

  try {
    let result: TransferResult;
    if (idempotencyKey) {
      const outcome = await runIdempotent<TransferResult>({
        key: idempotencyKey,
        scope: "DIRECT_PAY",
        actor: {
          type: ctx.wallet.kind === "COMPANY" ? "COMPANY" : "USER",
          id: ctx.wallet.id,
        },
        facts: {
          fromKind: ctx.wallet.kind,
          fromId: ctx.wallet.id,
          recipient,
          toGovernment: Boolean(parsed.data.toGovernment),
          amount: parsed.data.amount,
        },
        perform: async (tx) => {
          const to = await resolvePayeeRefInTx(tx, {
            username: recipient,
            toGovernment: parsed.data.toGovernment,
          });
          const txRes = await transferInTx(tx, {
            from: ctx.wallet,
            to,
            amount: parsed.data.amount,
            reason: parsed.data.note || null,
          });
          return {
            value: txRes,
            txRef: txRes.txRef,
            entityType: "TRANSACTION",
            entityId: null,
          };
        },
        replay: async (record) => {
          if (!record.resultTxRef) {
            throw new PaymentError("Payment record could not be replayed.");
          }
          const [row] = await db
            .select()
            .from(transactions)
            .where(eq(transactions.txRef, record.resultTxRef))
            .limit(1);
          if (!row) throw new PaymentError("Payment record could not be replayed.");
          return {
            txRef: row.txRef,
            grossAmount: row.grossAmount,
            taxAmount: row.taxAmount,
            netAmount: row.netAmount,
            taxRateBpApplied: row.taxRateBpApplied,
            senderUsername: row.senderUsername,
            senderLabel: row.senderUsername,
            receiverUsername: row.receiverUsername,
            receiverLabel: row.receiverUsername,
          } as TransferResult;
        },
      });
      result = outcome.value;
    } else {
      result = await payByUsername({
        from: ctx.wallet,
        recipientUsername: recipient,
        toGovernment: parsed.data.toGovernment,
        amount: parsed.data.amount,
        reason: parsed.data.note || null,
      });
    }

    revalidatePath("/dashboard");
    revalidatePath("/pay");
    revalidatePath("/transactions");
    revalidatePath("/my-company");

    return {
      ok: true,
      data: {
        txRef: result.txRef,
        grossAmount: result.grossAmount,
        taxAmount: result.taxAmount,
        netAmount: result.netAmount,
        receiverUsername: result.receiverUsername,
        receiverLabel: result.receiverLabel,
        senderLabel: result.senderLabel,
      },
    };
  } catch (e) {
    if (e instanceof PaymentError) return { ok: false, error: e.message };
    return { ok: false, error: "Payment could not be completed." };
  }
}

/**
 * Resolves a typed-in username to the entity that would be paid (spec §10).
 *
 * The payer types a handle; the SERVER decides whether that is a person, a
 * company or the Government and hands back only the identity, so the payer can
 * confirm who they are about to pay before any amount is entered. It returns no
 * balance — a payer never learns what anyone else holds — and it accepts no
 * wallet id, so a client cannot nominate a wallet.
 */
export async function resolvePayeeAction(input: {
  username: string;
  toGovernment?: boolean;
}): Promise<ActionResult<ResolvedPayee>> {
  try {
    await requireActingContext();
  } catch {
    return { ok: false, error: "Your session has expired. Please sign in again." };
  }

  const parsed = resolvePayeeSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }

  try {
    const payee = await resolvePayee({
      username: parsed.data.username,
      toGovernment: parsed.data.toGovernment,
    });
    return { ok: true, data: payee };
  } catch (e) {
    if (e instanceof PaymentError) return { ok: false, error: e.message };
    return { ok: false, error: "That recipient could not be found." };
  }
}

export interface PayeeDirectoryEntry {
  kind: "USER" | "COMPANY";
  username: string;
  label: string;
  sublabel: string;
  isOfficial?: boolean;
  isGovMember?: boolean;
}

/**
 * Lists active citizens and approved companies for manual recipient selection
 * in the Pay screen (names & @usernames only — zero private fields).
 */
export async function listPayeeDirectoryAction(input?: {
  query?: string;
  filter?: "all" | "people" | "companies";
}): Promise<ActionResult<PayeeDirectoryEntry[]>> {
  let ctx;
  try {
    ctx = await requireActingContext();
  } catch {
    return { ok: false, error: "Your session has expired. Please sign in again." };
  }

  const q = (input?.query ?? "").trim().replace(/^@/, "");
  const filter = input?.filter ?? "all";

  const results: PayeeDirectoryEntry[] = [];

  if (filter === "all" || filter === "people") {
    const userConds = [ne(users.status, "BANNED"), ne(users.id, ctx.user.id)];
    if (q) {
      userConds.push(or(ilike(users.username, `%${q}%`), ilike(users.displayName, `%${q}%`))!);
    }
    const people = await db
      .select({
        username: users.username,
        displayName: users.displayName,
        isOfficial: users.isOfficialGovernmentUser,
        isGovMember: users.isGovernmentMember,
      })
      .from(users)
      .where(and(...userConds))
      .orderBy(
        desc(users.isOfficialGovernmentUser),
        desc(users.isGovernmentMember),
        asc(users.username),
      )
      .limit(30);

    for (const p of people) {
      results.push({
        kind: "USER",
        username: p.username,
        label: p.displayName,
        sublabel: "Citizen",
        isOfficial: p.isOfficial,
        isGovMember: p.isGovMember,
      });
    }
  }

  if (filter === "all" || filter === "companies") {
    const compConds = [eq(companies.status, "APPROVED")];
    if (ctx.company) {
      compConds.push(ne(companies.id, ctx.company.id));
    }
    if (q) {
      compConds.push(
        or(ilike(companies.username, `%${q}%`), ilike(companies.name, `%${q}%`))!,
      );
    }
    const comps = await db
      .select({
        username: companies.username,
        name: companies.name,
        category: companies.category,
      })
      .from(companies)
      .where(and(...compConds))
      .orderBy(asc(companies.name))
      .limit(30);

    for (const c of comps) {
      results.push({
        kind: "COMPANY",
        username: c.username,
        label: c.name,
        sublabel: c.category || "Company",
      });
    }
  }

  return { ok: true, data: results };
}

export type PaymentQuote = {
  payee: ResolvedPayee;
  grossAmount: number;
  taxAmount: number;
  netAmount: number;
  taxRateBp: number;
};

/**
 * Amount → tax → final amount, all computed server-side for the real resolved
 * pair of wallets via `src/lib/taxmatrix.ts` (spec §10). The confirm step shows
 * this and nothing it worked out itself.
 */
export async function quotePaymentAction(input: {
  username: string;
  toGovernment?: boolean;
  amount: number;
}): Promise<ActionResult<PaymentQuote>> {
  let ctx;
  try {
    ctx = await requireActingContext();
  } catch {
    return { ok: false, error: "Your session has expired. Please sign in again." };
  }

  const parsed = paymentQuoteSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }

  try {
    const quote = await quotePayment({
      from: ctx.wallet,
      username: parsed.data.username,
      toGovernment: parsed.data.toGovernment,
      amount: parsed.data.amount,
    });
    return { ok: true, data: quote };
  } catch (e) {
    if (e instanceof PaymentError) return { ok: false, error: e.message };
    return { ok: false, error: "That payment could not be quoted." };
  }
}

/**
 * Kept so any existing V1 call site keeps working.
 *
 * Declared as a real async function rather than a const alias, because a
 * "use server" module may only export async functions.
 */
export async function sendAerosAction(
  prev: ActionResult<PaymentData> | null,
  formData: FormData,
): Promise<ActionResult<PaymentData>> {
  return payAction(prev, formData);
}

/**
 * Switches the active wallet between personal and one of the user's approved
 * companies. Ownership is re-verified server-side before the context cookie
 * is written.
 */
export async function switchContextAction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  let user;
  try {
    user = await requireUser();
  } catch {
    return { ok: false, error: "You must be logged in." };
  }

  const parsed = switchContextSchema.safeParse({ context: formData.get("context") });
  if (!parsed.success) return { ok: false, error: "Invalid request." };

  if (parsed.data.context === "personal") {
    await setCompanyContext(null);
  } else {
    try {
      await requireOwnedCompany(user.id, parsed.data.context);
    } catch (e) {
      if (e instanceof CompanyError) return { ok: false, error: e.message };
      return { ok: false, error: "Could not switch to that company." };
    }
    await setCompanyContext(parsed.data.context);
  }

  revalidatePath("/", "layout");
  return { ok: true, data: undefined };
}

export async function updateDisplayNameAction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  let user;
  try {
    user = await requireUser();
  } catch {
    return { ok: false, error: "You must be logged in." };
  }

  const parsed = updateDisplayNameSchema.safeParse({
    displayName: formData.get("displayName"),
  });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }

  await db
    .update(users)
    .set({ displayName: parsed.data.displayName })
    .where(eq(users.id, user.id));

  revalidatePath("/profile");
  revalidatePath("/dashboard");
  return { ok: true, data: undefined };
}

/**
 * Lets a user change their own password. Requires the current password, and
 * bumps the session epoch so any other session is signed out.
 */
export async function changePasswordAction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  let user;
  try {
    user = await requireUser();
  } catch {
    return { ok: false, error: "You must be logged in." };
  }

  const parsed = changePasswordSchema.safeParse({
    currentPassword: formData.get("currentPassword"),
    newPassword: formData.get("newPassword"),
    confirmPassword: formData.get("confirmPassword"),
  });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }

  const valid = await verifySecret(parsed.data.currentPassword, user.passwordHash);
  if (!valid) return { ok: false, error: "Your current password is incorrect." };

  const passwordHash = await hashSecret(parsed.data.newPassword);

  await db
    .update(users)
    .set({
      passwordHash,
      mustChangePassword: false,
      passwordUpdatedAt: new Date(),
      sessionEpoch: sql`${users.sessionEpoch} + 1`,
    })
    .where(eq(users.id, user.id));

  await recordAudit(db, {
    action: "PASSWORD_CHANGED",
    actorType: "USER",
    actorId: user.id,
    actorLabel: user.username,
    targetType: "USER",
    targetId: user.id,
  });

  // The epoch bump invalidates the current cookie too, so the user is asked
  // to sign in again with the new password.
  revalidatePath("/profile");
  return { ok: true, data: undefined };
}

export async function markNotificationsReadAction(): Promise<ActionResult> {
  let user;
  try {
    user = await requireUser();
  } catch {
    return { ok: false, error: "You must be logged in." };
  }

  await markNotificationsRead(user.id);
  revalidatePath("/notifications");
  revalidatePath("/", "layout");
  return { ok: true, data: undefined };
}
