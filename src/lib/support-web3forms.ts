import "server-only";
import { db, ensureV5SchemaMigrated } from "@/db/client";
import { supportRequests } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import crypto from "crypto";

export interface CreateSupportRequestInput {
  userId?: string | null;
  username?: string | null;
  email: string;
  category: "GENERAL" | "BUG_REPORT" | "TECHNICAL" | "ACCOUNT_ACCESS" | "FEATURE_REQUEST" | "FEEDBACK" | "OTHER";
  severity?: "LOW" | "NORMAL" | "HIGH" | "URGENT";
  subject: string;
  description: string;
  relevantModule?: string | null;
  stepsToReproduce?: string | null;
  expectedBehaviour?: string | null;
  actualBehaviour?: string | null;
  userAgent?: string | null;
  ipAddress?: string | null;
  botcheck?: string | null; // Honeypot field
}

export function generateSupportTicketNumber(): string {
  const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const randomHex = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `SUP-${dateStr}-${randomHex}`;
}

export async function submitSupportRequest(input: CreateSupportRequestInput): Promise<{
  ticketNumber: string;
  delivered: boolean;
  message: string;
  web3Subject: string;
  web3FromName: string;
  web3Message: string;
}> {
  // 1. Anti-spam honeypot detection
  if (input.botcheck && input.botcheck.trim().length > 0) {
    console.warn("[support] Honeypot triggered, silently accepting without dispatch.");
    return {
      ticketNumber: generateSupportTicketNumber(),
      delivered: true,
      message: "Your support request has been received.",
      web3Subject: "",
      web3FromName: "",
      web3Message: "",
    };
  }

  await ensureV5SchemaMigrated();
  const ticketNumber = generateSupportTicketNumber();
  const severity = input.severity ?? "NORMAL";
  const normalizedEmail = input.email.trim().toLowerCase();

  // 2. Insert into Neon outbox first (guarantees zero message loss)
  await db
    .insert(supportRequests)
    .values({
      ticketNumber,
      userId: input.userId ?? null,
      username: input.username ?? null,
      email: normalizedEmail,
      category: input.category,
      severity,
      subject: input.subject.trim(),
      description: input.description.trim(),
      relevantModule: input.relevantModule ?? null,
      stepsToReproduce: input.stepsToReproduce ?? null,
      expectedBehaviour: input.expectedBehaviour ?? null,
      actualBehaviour: input.actualBehaviour ?? null,
      deliveryStatus: "PENDING",
      userAgent: input.userAgent ?? null,
      ipAddress: input.ipAddress ?? null,
      createdAt: new Date(),
    })
    .returning();

  const web3Subject = `[Aeros Pay Support] [${input.category}] [${severity}] ${input.subject}`;
  const web3FromName = input.username ? `${input.username} (Aeros Citizen)` : "Aeros Pay Citizen";
  const web3Message = `
TICKET NUMBER: ${ticketNumber}
USER: ${input.username ?? "Unauthenticated"} (ID: ${input.userId ?? "N/A"})
VERIFIED EMAIL: ${normalizedEmail}
CATEGORY: ${input.category}
SEVERITY: ${severity}
MODULE: ${input.relevantModule ?? "None specified"}

SUBJECT:
${input.subject}

DESCRIPTION:
${input.description}

${input.stepsToReproduce ? `STEPS TO REPRODUCE:\n${input.stepsToReproduce}\n` : ""}
${input.expectedBehaviour ? `EXPECTED BEHAVIOUR:\n${input.expectedBehaviour}\n` : ""}
${input.actualBehaviour ? `ACTUAL BEHAVIOUR:\n${input.actualBehaviour}\n` : ""}
--------------------------------------------------
System Timestamp: ${new Date().toISOString()}
User Agent: ${input.userAgent ?? "Not supplied"}
  `.trim();

  return {
    ticketNumber,
    delivered: false,
    message: `Support ticket ${ticketNumber} has been logged in our internal system.`,
    web3Subject,
    web3FromName,
    web3Message,
  };
}

export async function updateSupportRequestDelivery(params: {
  ticketNumber: string;
  delivered: boolean;
  messageId?: string | null;
  error?: string | null;
}): Promise<void> {
  await ensureV5SchemaMigrated();
  await db
    .update(supportRequests)
    .set({
      deliveryStatus: params.delivered ? "DELIVERED" : "STORED_LOCALLY",
      web3formsMessageId: params.messageId ?? null,
      deliveryError: params.delivered ? null : (params.error ?? "Client dispatch failed"),
      retryCount: params.delivered ? 0 : 1,
    })
    .where(eq(supportRequests.ticketNumber, params.ticketNumber));
}

export async function listSupportRequests(limit = 50) {
  await ensureV5SchemaMigrated();
  return db
    .select()
    .from(supportRequests)
    .orderBy(desc(supportRequests.createdAt))
    .limit(limit);
}
