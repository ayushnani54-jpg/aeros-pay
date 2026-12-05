"use client";

import { useActionState, useMemo, useState } from "react";
import {
  govIssueNoticeWarningAction,
  govRevokeNoticeWarningAction,
} from "@/actions/notices";
import type { NoticeWarning } from "@/db/schema";

type NoticeRecord = Omit<NoticeWarning, "createdAt" | "updatedAt" | "acknowledgedAt" | "resolvedAt"> & {
  createdAt: string;
  updatedAt: string;
  acknowledgedAt: string | null;
  resolvedAt: string | null;
};

export function GovNoticesPanel({ notices }: { notices: NoticeRecord[] }) {
  const [severity, setSeverity] = useState("WARNING");
  const [finalConfirmed, setFinalConfirmed] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "ACKNOWLEDGED" | "REVOKED">("ALL");
  const [kindFilter, setKindFilter] = useState<"ALL" | "WARNING" | "NOTICE">("ALL");

  const [issueState, issueAction, isIssuing] = useActionState(govIssueNoticeWarningAction, null);
  const [revokeState, revokeAction, isRevoking] = useActionState(govRevokeNoticeWarningAction, null);

  const stats = useMemo(() => {
    const active = notices.filter((n) => n.status === "ACTIVE").length;
    const govWarnings = notices.filter((n) => n.issuerType === "GOVERNMENT" && n.kind === "WARNING").length;
    const acknowledged = notices.filter((n) => n.status === "ACKNOWLEDGED").length;
    const finalWarnings = notices.filter((n) => n.severity === "FINAL_WARNING" && n.status === "ACTIVE").length;
    return { total: notices.length, active, govWarnings, acknowledged, finalWarnings };
  }, [notices]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return notices.filter((n) => {
      if (statusFilter !== "ALL" && n.status !== statusFilter) return false;
      if (kindFilter !== "ALL" && n.kind !== kindFilter) return false;
      if (q) {
        const hay = `${n.referenceNumber} ${n.recipientUsername} ${n.recipientLabel} ${n.issuerUsername} ${n.subject}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [notices, search, statusFilter, kindFilter]);

  const canSubmit = severity !== "FINAL_WARNING" || finalConfirmed;

  return (
    <div className="space-y-6 overflow-x-clip">
      <div className="border-b border-border pb-4">
        <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          Government Notices &amp; Warnings Console
        </h1>
        <p className="mt-1 text-sm text-muted">
          Issue official sovereign warnings or formal notices to any Citizen or Registered Company, and oversee all platform-wide notices.
        </p>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="card p-4">
          <p className="text-xs font-medium text-muted">Active Notices</p>
          <p className="mt-1 text-2xl font-bold text-foreground tabular-nums">{stats.active}</p>
        </div>
        <div className="card p-4">
          <p className="text-xs font-medium text-muted">Gov Warnings Issued</p>
          <p className="mt-1 text-2xl font-bold text-foreground tabular-nums">{stats.govWarnings}</p>
        </div>
        <div className="card p-4">
          <p className="text-xs font-medium text-muted">Active Final Warnings</p>
          <p className="mt-1 text-2xl font-bold text-rose-400 tabular-nums">{stats.finalWarnings}</p>
        </div>
        <div className="card p-4">
          <p className="text-xs font-medium text-muted">Acknowledged</p>
          <p className="mt-1 text-2xl font-bold text-emerald-400 tabular-nums">{stats.acknowledged}</p>
        </div>
      </div>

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

      {/* Official Dispatch Form */}
      <form action={issueAction} className="card space-y-4 p-5 sm:p-6">
        <div>
          <h2 className="text-lg font-semibold text-foreground">Issue Official Government Notice / Warning</h2>
          <p className="mt-0.5 text-xs text-muted">
            Delivered with the Official Government seal, triggers an app-wide unacknowledged alert banner, and logs to the immutable Audit Log.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-1.5">
            <label htmlFor="gov-recipient-type" className="block text-xs font-medium text-foreground">
              Target Entity
            </label>
            <select id="gov-recipient-type" name="recipientType" defaultValue="USER" className="input min-h-[44px] w-full">
              <option value="USER">Citizen (@user)</option>
              <option value="COMPANY">Registered Company (@company)</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="gov-recipient-username" className="block text-xs font-medium text-foreground">
              Target @username
            </label>
            <input
              id="gov-recipient-username"
              name="recipientUsername"
              type="text"
              required
              placeholder="@handle"
              className="input min-h-[44px] w-full"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="gov-kind" className="block text-xs font-medium text-foreground">
              Type
            </label>
            <select id="gov-kind" name="kind" defaultValue="WARNING" className="input min-h-[44px] w-full">
              <option value="WARNING">Official Warning</option>
              <option value="NOTICE">Official Notice</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="gov-severity" className="block text-xs font-medium text-foreground">
              Severity Tier
            </label>
            <select
              id="gov-severity"
              name="severity"
              value={severity}
              onChange={(e) => {
                setSeverity(e.target.value);
                if (e.target.value !== "FINAL_WARNING") setFinalConfirmed(false);
              }}
              className="input min-h-[44px] w-full"
            >
              <option value="INFO">INFO</option>
              <option value="CAUTION">CAUTION</option>
              <option value="WARNING">WARNING</option>
              <option value="FINAL_WARNING">FINAL WARNING</option>
            </select>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <label htmlFor="gov-category" className="block text-xs font-medium text-foreground">
              Category
            </label>
            <select id="gov-category" name="category" defaultValue="COMPLIANCE" className="input min-h-[44px] w-full">
              <option value="COMPLIANCE">Compliance</option>
              <option value="POLICY">Policy Directive</option>
              <option value="CONDUCT">Conduct</option>
              <option value="PAYMENT">Financial / Tax</option>
              <option value="DISPUTE">Dispute</option>
              <option value="GENERAL">General</option>
            </select>
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <label htmlFor="gov-subject" className="block text-xs font-medium text-foreground">
              Subject
            </label>
            <input
              id="gov-subject"
              name="subject"
              type="text"
              required
              minLength={3}
              maxLength={120}
              placeholder="Official notice or warning title"
              className="input min-h-[44px] w-full"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="gov-body" className="block text-xs font-medium text-foreground">
            Directive / Details
          </label>
          <textarea
            id="gov-body"
            name="body"
            required
            minLength={10}
            maxLength={1500}
            rows={4}
            placeholder="Specify the reason, required corrective action, and deadline..."
            className="input w-full"
          />
        </div>

        {severity === "FINAL_WARNING" && (
          <label className="flex min-h-[44px] cursor-pointer items-center gap-3 rounded-lg border border-rose-500/60 bg-rose-950/40 px-3 py-2 text-xs text-rose-100">
            <input
              type="checkbox"
              checked={finalConfirmed}
              onChange={(e) => setFinalConfirmed(e.target.checked)}
              className="h-4 w-4 shrink-0"
            />
            <span>I confirm this Final Warning is formally documented and authorized by the Government Authority.</span>
          </label>
        )}

        <button
          type="submit"
          disabled={isIssuing || !canSubmit}
          className="btn btn-primary min-h-[44px] w-full px-6 text-sm font-semibold sm:w-auto"
        >
          {isIssuing ? "Issuing Official Record..." : "Issue Official Notice / Warning"}
        </button>
      </form>

      {/* Filterable Platform-Wide Registry */}
      <section className="card space-y-4 p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-lg font-semibold text-foreground">
            Platform Notices &amp; Warnings Registry ({filtered.length})
          </h2>
          <div className="flex flex-wrap gap-2">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search @handle, ref, subject..."
              aria-label="Search notices"
              className="input min-h-[44px] w-full sm:w-56"
            />
            <select
              value={kindFilter}
              onChange={(e) => setKindFilter(e.target.value as typeof kindFilter)}
              aria-label="Filter by type"
              className="input min-h-[44px]"
            >
              <option value="ALL">All Types</option>
              <option value="WARNING">Warnings</option>
              <option value="NOTICE">Notices</option>
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
              aria-label="Filter by status"
              className="input min-h-[44px]"
            >
              <option value="ALL">All Statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="ACKNOWLEDGED">Acknowledged</option>
              <option value="REVOKED">Revoked</option>
            </select>
          </div>
        </div>

        {filtered.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted">No notices or warnings match your filters.</p>
        ) : (
          <div className="space-y-3">
            {filtered.map((item) => (
              <div
                key={item.id}
                className="flex flex-col gap-3 rounded-lg border border-border bg-background/60 p-4 sm:flex-row sm:items-start sm:justify-between"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase">
                    <span className="font-mono text-muted">{item.referenceNumber}</span>
                    <span className="rounded border border-border bg-surface px-1.5 py-0.5 text-foreground">
                      {item.issuerType}
                    </span>
                    <span className="rounded border border-amber-500/50 bg-amber-500/10 px-1.5 py-0.5 text-amber-300">
                      {item.kind} · {item.severity}
                    </span>
                    <span className="rounded border border-border px-1.5 py-0.5 text-muted">
                      {item.status}
                    </span>
                  </div>
                  <p className="break-words text-sm font-semibold text-foreground">{item.subject}</p>
                  <p className="text-xs text-muted">
                    From @{item.issuerUsername} ({item.issuerType}) → To @{item.recipientUsername} ({item.recipientType}) · {item.createdAt.slice(0, 10)}
                  </p>
                  <p className="whitespace-pre-wrap break-words pt-1 text-xs text-muted">
                    {item.body}
                  </p>
                </div>

                {item.status !== "REVOKED" && (
                  <form action={revokeAction} className="shrink-0">
                    <input type="hidden" name="noticeId" value={item.id} />
                    <input type="hidden" name="reason" value="Revoked via Government Console" />
                    <button
                      type="submit"
                      disabled={isRevoking}
                      className="btn btn-secondary min-h-[44px] w-full px-3 text-xs sm:w-auto"
                    >
                      {isRevoking ? "Revoking..." : "Revoke"}
                    </button>
                  </form>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
