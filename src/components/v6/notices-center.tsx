"use client";

import { useActionState, useMemo, useState } from "react";
import {
  acknowledgeNoticeWarningAction,
  memberIssueNoticeWarningAction,
  memberRevokeNoticeWarningAction,
} from "@/actions/notices";
import type { NoticeWarning } from "@/db/schema";

type NoticeRecord = Omit<NoticeWarning, "createdAt" | "updatedAt" | "acknowledgedAt" | "resolvedAt"> & {
  createdAt: string;
  updatedAt: string;
  acknowledgedAt: string | null;
  resolvedAt: string | null;
};

interface NoticesCenterProps {
  actingLabel: string;
  actingHandle: string;
  actingKind: "USER" | "COMPANY";
  received: NoticeRecord[];
  sent: NoticeRecord[];
}

function SeverityIcon({ severity }: { severity: string }) {
  if (severity === "FINAL_WARNING") {
    return (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
        <polygon points="7.86 2 16.14 2 22 7.86 22 16.14 16.14 22 7.86 22 2 16.14 2 7.86 7.86 2" />
        <line x1="12" y1="8" x2="12" y2="12" />
        <line x1="12" y1="16" x2="12.01" y2="16" />
      </svg>
    );
  }
  if (severity === "WARNING" || severity === "CAUTION") {
    return (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
        <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
        <line x1="12" y1="9" x2="12" y2="13" />
        <line x1="12" y1="17" x2="12.01" y2="17" />
      </svg>
    );
  }
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
      <circle cx="12" cy="12" r="10" />
      <line x1="12" y1="16" x2="12" y2="12" />
      <line x1="12" y1="8" x2="12.01" y2="8" />
    </svg>
  );
}

function severityBadgeClass(severity: string): string {
  switch (severity) {
    case "FINAL_WARNING":
      return "border-rose-500/70 bg-rose-950/90 text-rose-100 font-semibold";
    case "WARNING":
      return "border-orange-500/70 bg-orange-950/85 text-orange-200";
    case "CAUTION":
      return "border-amber-500/70 bg-amber-950/80 text-amber-200";
    default:
      return "border-sky-500/60 bg-sky-950/80 text-sky-200";
  }
}

function statusBadgeClass(status: string): string {
  switch (status) {
    case "ACTIVE":
      return "border-amber-400/50 bg-amber-500/10 text-amber-300";
    case "ACKNOWLEDGED":
      return "border-emerald-500/50 bg-emerald-500/10 text-emerald-300";
    case "REVOKED":
      return "border-border bg-surface text-muted line-through";
    default:
      return "border-border bg-surface text-muted";
  }
}

function issuerBadge(issuerType: string) {
  if (issuerType === "GOVERNMENT") {
    return (
      <span className="inline-flex items-center gap-1 rounded border border-rose-500/50 bg-rose-500/15 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-rose-200">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
        </svg>
        Official Government
      </span>
    );
  }
  if (issuerType === "COMPANY") {
    return (
      <span className="inline-flex items-center rounded border border-blue-500/40 bg-blue-500/10 px-2 py-0.5 text-[11px] font-medium uppercase tracking-wide text-blue-300">
        Company
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded border border-border bg-surface px-2 py-0.5 text-[11px] font-medium uppercase tracking-wide text-muted">
      Citizen
    </span>
  );
}

export function NoticesCenter({
  actingLabel,
  actingHandle,
  actingKind,
  received,
  sent,
}: NoticesCenterProps) {
  const [tab, setTab] = useState<"inbox" | "sent" | "compose">("inbox");
  const [inboxFilter, setInboxFilter] = useState<"all" | "active" | "warnings">("all");
  const [subjectLen, setSubjectLen] = useState(0);
  const [bodyLen, setBodyLen] = useState(0);

  const [issueState, issueAction, isIssuing] = useActionState(memberIssueNoticeWarningAction, null);
  const [ackState, ackAction, isAcking] = useActionState(acknowledgeNoticeWarningAction, null);
  const [revokeState, revokeAction, isRevoking] = useActionState(memberRevokeNoticeWarningAction, null);

  const unackCount = useMemo(
    () => received.filter((n) => n.status === "ACTIVE").length,
    [received],
  );
  const unackGovCount = useMemo(
    () => received.filter((n) => n.status === "ACTIVE" && n.issuerType === "GOVERNMENT").length,
    [received],
  );

  const filteredInbox = useMemo(() => {
    if (inboxFilter === "active") return received.filter((n) => n.status === "ACTIVE");
    if (inboxFilter === "warnings") return received.filter((n) => n.kind === "WARNING");
    return received;
  }, [received, inboxFilter]);

  return (
    <div className="space-y-6 overflow-x-clip">
      <div className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Notices &amp; Warnings
          </h1>
          <p className="mt-1 text-sm text-muted">
            Official Government warnings, corporate notices, and formal citizen communications.
          </p>
        </div>
        <div className="inline-flex shrink-0 items-center gap-2 rounded-lg border border-border bg-surface px-3 py-2 text-xs text-foreground">
          <span className="text-muted">Acting as:</span>
          <span className="font-semibold">
            {actingLabel} (@{actingHandle})
          </span>
          <span className="rounded bg-background px-1.5 py-0.5 font-mono text-[10px] uppercase text-muted">
            {actingKind === "COMPANY" ? "Company" : "Personal"}
          </span>
        </div>
      </div>

      {unackCount > 0 && (
        <section
          role="region"
          aria-label="Pending acknowledgements"
          className={`flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between ${
            unackGovCount > 0
              ? "border-rose-500/60 bg-rose-950/40 text-rose-100"
              : "border-amber-500/50 bg-amber-950/30 text-amber-100"
          }`}
        >
          <div className="min-w-0 text-sm">
            <p className="font-semibold">
              {unackCount} active {unackCount === 1 ? "notice or warning requires" : "notices or warnings require"} acknowledgement
              {unackGovCount > 0 ? ` (${unackGovCount} from Government)` : ""}.
            </p>
            <p className="mt-0.5 text-xs opacity-85">
              Review the details below and click Acknowledge Receipt to confirm.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setTab("inbox");
              setInboxFilter("active");
            }}
            className="btn btn-secondary min-h-[44px] shrink-0 px-4 text-xs font-semibold"
          >
            Show Pending ({unackCount})
          </button>
        </section>
      )}

      <div aria-live="polite" className="space-y-2">
        {issueState && (
          <div
            role={issueState.ok ? "status" : "alert"}
            className={`rounded-lg border px-4 py-3 text-sm ${
              issueState.ok
                ? "border-emerald-500/50 bg-emerald-500/10 text-emerald-300"
                : "border-rose-500/50 bg-rose-500/10 text-rose-300"
            }`}
          >
            {issueState.ok ? issueState.message : issueState.error}
          </div>
        )}
        {ackState && (
          <div
            role={ackState.ok ? "status" : "alert"}
            className={`rounded-lg border px-4 py-3 text-sm ${
              ackState.ok
                ? "border-emerald-500/50 bg-emerald-500/10 text-emerald-300"
                : "border-rose-500/50 bg-rose-500/10 text-rose-300"
            }`}
          >
            {ackState.ok ? ackState.message : ackState.error}
          </div>
        )}
        {revokeState && (
          <div
            role={revokeState.ok ? "status" : "alert"}
            className={`rounded-lg border px-4 py-3 text-sm ${
              revokeState.ok
                ? "border-emerald-500/50 bg-emerald-500/10 text-emerald-300"
                : "border-rose-500/50 bg-rose-500/10 text-rose-300"
            }`}
          >
            {revokeState.ok ? revokeState.message : revokeState.error}
          </div>
        )}
      </div>

      {/* Responsive Tabs */}
      <div role="tablist" aria-label="Notices sections" className="grid grid-cols-3 gap-2 sm:flex sm:w-fit">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "inbox"}
          onClick={() => setTab("inbox")}
          className={`min-h-[44px] rounded-lg border px-4 py-2 text-xs font-semibold transition-colors sm:text-sm ${
            tab === "inbox"
              ? "border-foreground bg-foreground text-background"
              : "border-border bg-surface text-foreground hover:border-foreground/40"
          }`}
        >
          Received ({received.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "sent"}
          onClick={() => setTab("sent")}
          className={`min-h-[44px] rounded-lg border px-4 py-2 text-xs font-semibold transition-colors sm:text-sm ${
            tab === "sent"
              ? "border-foreground bg-foreground text-background"
              : "border-border bg-surface text-foreground hover:border-foreground/40"
          }`}
        >
          Sent ({sent.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "compose"}
          onClick={() => setTab("compose")}
          className={`min-h-[44px] rounded-lg border px-4 py-2 text-xs font-semibold transition-colors sm:text-sm ${
            tab === "compose"
              ? "border-foreground bg-foreground text-background"
              : "border-border bg-surface text-foreground hover:border-foreground/40"
          }`}
        >
          Issue New
        </button>
      </div>

      {tab === "inbox" && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {(
              [
                ["all", "All Received"],
                ["active", `Pending (${unackCount})`],
                ["warnings", "Warnings Only"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setInboxFilter(key)}
                className={`min-h-[40px] rounded-lg border px-3 py-1.5 text-xs font-medium ${
                  inboxFilter === key
                    ? "border-foreground/70 bg-foreground/10 text-foreground"
                    : "border-border bg-surface text-muted hover:text-foreground"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {filteredInbox.length === 0 ? (
            <div className="card p-10 text-center">
              <p className="text-base font-semibold text-foreground">All clear for @{actingHandle}</p>
              <p className="mt-1 text-xs text-muted">
                Official Government warnings, corporate notices, and citizen notices addressed to you or your companies will appear here.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredInbox.map((item) => (
                <article
                  key={item.id}
                  className={`card space-y-3 p-4 sm:p-5 ${
                    item.issuerType === "GOVERNMENT" && item.status === "ACTIVE"
                      ? "border-rose-500/60"
                      : ""
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      {issuerBadge(item.issuerType)}
                      <span
                        className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] uppercase tracking-wide ${severityBadgeClass(item.severity)}`}
                      >
                        <SeverityIcon severity={item.severity} />
                        {item.kind} · {item.severity.replace("_", " ")}
                      </span>
                      <span
                        className={`rounded border px-2 py-0.5 text-[11px] uppercase tracking-wide ${statusBadgeClass(item.status)}`}
                      >
                        {item.status}
                      </span>
                    </div>
                    <span className="font-mono text-xs text-muted tabular-nums">
                      {item.referenceNumber} · {item.createdAt.slice(0, 10)}
                    </span>
                  </div>

                  <div className="min-w-0 space-y-1">
                    <h2 className="break-words text-base font-semibold text-foreground">
                      {item.subject}
                    </h2>
                    <p className="text-xs text-muted">
                      From <span className="font-medium text-foreground">{item.issuerLabel}</span> (@
                      {item.issuerUsername}) → To{" "}
                      <span className="font-medium text-foreground">{item.recipientLabel}</span> (@
                      {item.recipientUsername}) · Category: {item.category}
                    </p>
                  </div>

                  <p className="whitespace-pre-wrap break-words rounded-lg border border-border bg-background/70 p-3 text-sm leading-relaxed text-foreground">
                    {item.body}
                  </p>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    {item.status === "ACTIVE" ? (
                      <form action={ackAction}>
                        <input type="hidden" name="noticeId" value={item.id} />
                        <button
                          type="submit"
                          disabled={isAcking}
                          className="btn btn-primary min-h-[44px] px-4 text-xs font-semibold sm:text-sm"
                        >
                          {isAcking ? "Acknowledging..." : "Acknowledge Receipt"}
                        </button>
                      </form>
                    ) : (
                      <span className="text-xs text-muted">
                        {item.status === "ACKNOWLEDGED" && item.acknowledgedAt
                          ? `Acknowledged on ${item.acknowledgedAt.slice(0, 10)}`
                          : item.revokedReason
                            ? `Revoked: ${item.revokedReason}`
                            : `Status: ${item.status}`}
                      </span>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === "sent" && (
        <div className="space-y-3">
          {sent.length === 0 ? (
            <div className="card p-10 text-center">
              <p className="text-base font-semibold text-foreground">No notices or warnings sent yet</p>
              <p className="mt-1 text-xs text-muted">
                Issue a formal notice or warning to any Citizen or Registered Company from the Issue New tab.
              </p>
              <button
                type="button"
                onClick={() => setTab("compose")}
                className="btn btn-primary mt-4 min-h-[44px] px-5 text-xs font-semibold"
              >
                Issue Notice or Warning
              </button>
            </div>
          ) : (
            sent.map((item) => (
              <article key={item.id} className="card space-y-3 p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] uppercase tracking-wide ${severityBadgeClass(item.severity)}`}
                    >
                      <SeverityIcon severity={item.severity} />
                      {item.kind} · {item.severity.replace("_", " ")}
                    </span>
                    <span
                      className={`rounded border px-2 py-0.5 text-[11px] uppercase tracking-wide ${statusBadgeClass(item.status)}`}
                    >
                      {item.status}
                    </span>
                  </div>
                  <span className="font-mono text-xs text-muted tabular-nums">
                    {item.referenceNumber} · {item.createdAt.slice(0, 10)}
                  </span>
                </div>
                <h2 className="break-words text-base font-semibold text-foreground">{item.subject}</h2>
                <p className="text-xs text-muted">
                  Sent to <span className="font-medium text-foreground">{item.recipientLabel}</span> (@
                  {item.recipientUsername}) [{item.recipientType}]
                </p>
                <p className="whitespace-pre-wrap break-words rounded-lg border border-border bg-background/70 p-3 text-sm text-foreground">
                  {item.body}
                </p>
                {item.status === "ACTIVE" && (
                  <form action={revokeAction} className="pt-1">
                    <input type="hidden" name="noticeId" value={item.id} />
                    <input type="hidden" name="reason" value="Withdrawn by issuer" />
                    <button
                      type="submit"
                      disabled={isRevoking}
                      className="btn btn-secondary min-h-[44px] px-4 text-xs"
                    >
                      {isRevoking ? "Revoking..." : "Withdraw / Revoke"}
                    </button>
                  </form>
                )}
              </article>
            ))
          )}
        </div>
      )}

      {tab === "compose" && (
        <form action={issueAction} className="card max-w-2xl space-y-4 p-5 sm:p-6">
          <div>
            <h2 className="text-lg font-semibold text-foreground">Issue Formal Notice or Warning</h2>
            <p className="mt-1 text-xs text-muted">
              Issuing as <span className="font-semibold text-foreground">{actingLabel}</span> (@{actingHandle}).
              All notices are permanently audited and delivered directly to the recipient&apos;s Notices &amp; Warnings inbox.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="member-recipient-type" className="block text-xs font-medium text-foreground">
                Recipient Type
              </label>
              <select
                id="member-recipient-type"
                name="recipientType"
                defaultValue="USER"
                className="input min-h-[44px] w-full"
              >
                <option value="USER">Citizen (@user)</option>
                <option value="COMPANY">Registered Company (@company)</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="member-recipient-username" className="block text-xs font-medium text-foreground">
                Recipient Handle
              </label>
              <input
                id="member-recipient-username"
                name="recipientUsername"
                type="text"
                required
                placeholder="@username"
                className="input min-h-[44px] w-full"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <label htmlFor="member-kind" className="block text-xs font-medium text-foreground">
                Document Type
              </label>
              <select id="member-kind" name="kind" defaultValue="NOTICE" className="input min-h-[44px] w-full">
                <option value="NOTICE">Formal Notice</option>
                <option value="WARNING">Formal Warning</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="member-severity" className="block text-xs font-medium text-foreground">
                Severity
              </label>
              <select id="member-severity" name="severity" defaultValue="INFO" className="input min-h-[44px] w-full">
                <option value="INFO">Info</option>
                <option value="CAUTION">Caution</option>
                <option value="WARNING">Warning</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="member-category" className="block text-xs font-medium text-foreground">
                Category
              </label>
              <select id="member-category" name="category" defaultValue="GENERAL" className="input min-h-[44px] w-full">
                <option value="GENERAL">General</option>
                <option value="PAYMENT">Payment / Invoice</option>
                <option value="DISPUTE">Dispute</option>
                <option value="COMPLIANCE">Compliance</option>
                <option value="CONDUCT">Conduct</option>
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="member-subject" className="font-medium text-foreground">
                Subject
              </label>
              <span className="font-mono text-muted tabular-nums">{subjectLen}/120</span>
            </div>
            <input
              id="member-subject"
              name="subject"
              type="text"
              required
              minLength={3}
              maxLength={120}
              onChange={(e) => setSubjectLen(e.target.value.length)}
              placeholder="Concise summary of the notice or warning"
              className="input min-h-[44px] w-full"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="member-body" className="font-medium text-foreground">
                Details
              </label>
              <span className="font-mono text-muted tabular-nums">{bodyLen}/1500</span>
            </div>
            <textarea
              id="member-body"
              name="body"
              required
              minLength={10}
              maxLength={1500}
              rows={5}
              onChange={(e) => setBodyLen(e.target.value.length)}
              placeholder="Provide clear facts, reference numbers, and expected action..."
              className="input w-full"
            />
          </div>

          <button
            type="submit"
            disabled={isIssuing}
            className="btn btn-primary min-h-[44px] w-full text-sm font-semibold sm:w-auto sm:px-6"
          >
            {isIssuing ? "Dispatching..." : "Send Formal Notice / Warning"}
          </button>
        </form>
      )}
    </div>
  );
}
