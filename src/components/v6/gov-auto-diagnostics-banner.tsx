"use client";

import { useCallback, useEffect, useRef, useState } from "react";

interface DiagnosticCheck {
  id: string;
  label: string;
  status: "PASS" | "WARN" | "FAIL";
  detail: string;
  durationMs: number;
}

interface DiagnosticsReport {
  ok: boolean;
  ranAt: string;
  durationMs: number;
  failedCount: number;
  warningCount: number;
  checks: DiagnosticCheck[];
}

export function GovAutoDiagnosticsBanner() {
  const [running, setRunning] = useState(false);
  const [report, setReport] = useState<DiagnosticsReport | null>(null);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const runCheck = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setRunning(true);
    setFetchError(null);
    try {
      const res = await fetch("/api/gov/diagnostics", {
        cache: "no-store",
        signal: controller.signal,
      });
      if (!res.ok) {
        setFetchError(`Diagnostics check returned HTTP ${res.status}.`);
        return;
      }
      const data = (await res.json()) as DiagnosticsReport;
      if (!controller.signal.aborted) {
        setReport(data);
        try {
          sessionStorage.setItem("aeros_gov_diag_report", JSON.stringify(data));
        } catch {
          // ignore storage quota / private mode errors
        }
      }
    } catch (err) {
      if ((err as { name?: string })?.name !== "AbortError") {
        setFetchError("Unable to reach diagnostics endpoint.");
      }
    } finally {
      if (!controller.signal.aborted) {
        setRunning(false);
      }
    }
  }, []);

  useEffect(() => {
    let active = true;
    try {
      const cached = sessionStorage.getItem("aeros_gov_diag_report");
      if (cached) {
        const parsed = JSON.parse(cached) as DiagnosticsReport;
        if (parsed && Array.isArray(parsed.checks)) {
          void Promise.resolve().then(() => {
            if (active) setReport(parsed);
          });
          return () => {
            active = false;
            abortRef.current?.abort();
          };
        }
      }
    } catch {
      // re-run if malformed or storage unavailable
    }

    void Promise.resolve().then(() => {
      if (active) void runCheck();
    });
    return () => {
      active = false;
      abortRef.current?.abort();
    };
  }, [runCheck]);

  if (!report && !running && !fetchError) return null;

  const hasFailures = (report?.failedCount ?? 0) > 0;
  const hasWarnings = !hasFailures && (report?.warningCount ?? 0) > 0;
  const detailsId = "gov-diagnostics-details";

  return (
    <div className="mb-4 space-y-2" aria-live="polite">
      {fetchError && !report ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs"
        >
          <span className="font-medium text-amber-800 dark:text-amber-300">
            Diagnostics unavailable: {fetchError}
          </span>
          <button
            type="button"
            disabled={running}
            onClick={() => void runCheck()}
            className="btn btn-secondary min-h-[36px] px-2.5 py-1 text-[11px]"
          >
            {running ? "Retrying…" : "Retry Check"}
          </button>
        </div>
      ) : hasFailures ? (
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls={detailsId}
          onClick={() => setExpanded((v) => !v)}
          className="w-full rounded-xl border border-red-500/60 bg-red-600/15 px-4 py-3 text-left transition-colors hover:bg-red-600/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/60"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <span
                aria-hidden="true"
                className="h-2.5 w-2.5 shrink-0 rounded-full bg-red-500 animate-pulse motion-reduce:animate-none"
              />
              <span className="text-sm font-bold text-red-700 dark:text-red-400">
                SYSTEM ALERT: {report?.failedCount} check(s) failed — Tap to inspect exact reason
              </span>
            </div>
            <span className="shrink-0 text-xs font-medium text-red-700 dark:text-red-400">
              {expanded ? "Hide Details" : "View Exact Reason"}{" "}
              <span aria-hidden="true">{expanded ? "▲" : "▼"}</span>
            </span>
          </div>
        </button>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-surface/70 px-3 py-2 text-xs">
          <div className="flex min-w-0 items-center gap-2">
            <span
              aria-hidden="true"
              className={`h-2 w-2 shrink-0 rounded-full ${
                running
                  ? "bg-amber-500 animate-pulse motion-reduce:animate-none"
                  : hasWarnings
                    ? "bg-amber-500"
                    : "bg-emerald-500"
              }`}
            />
            <span className="font-medium text-foreground">
              {running
                ? "Running background platform verification…"
                : hasWarnings
                  ? `${report?.checks.length ?? 0} checks completed with ${report?.warningCount} warning(s) (${report?.durationMs ?? 0} ms)`
                  : `All ${report?.checks.length ?? 0} system checks passed (${report?.durationMs ?? 0} ms)`}
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-3">
            {report && (
              <button
                type="button"
                aria-expanded={expanded}
                aria-controls={detailsId}
                onClick={() => setExpanded((v) => !v)}
                className="min-h-[36px] text-muted underline hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/50 rounded px-1"
              >
                {expanded ? "Hide Report" : "Details"}
              </button>
            )}
            <button
              type="button"
              disabled={running}
              onClick={() => void runCheck()}
              className="btn btn-secondary min-h-[36px] px-2.5 py-1 text-[11px]"
            >
              {running ? "Checking…" : "Re-run Check"}
            </button>
          </div>
        </div>
      )}

      {expanded && report && (
        <div
          id={detailsId}
          className="space-y-2 rounded-xl border border-border bg-background p-4 shadow-md"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted">
              Background Verification Report ({report.durationMs} ms)
            </span>
            <button
              type="button"
              disabled={running}
              onClick={() => void runCheck()}
              className="btn btn-secondary min-h-[36px] px-2.5 py-1 text-[11px]"
            >
              {running ? "Running…" : "Re-run"}
            </button>
          </div>
          <div className="divide-y divide-border text-xs">
            {report.checks.map((c) => (
              <div key={c.id} className="flex flex-wrap items-start justify-between gap-2 py-2">
                <div className="min-w-0 flex-1">
                  <span className="font-semibold text-foreground">{c.label}</span>
                  <p className="break-words text-muted">{c.detail}</p>
                </div>
                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 font-mono text-[10px] font-bold ${
                    c.status === "PASS"
                      ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                      : c.status === "WARN"
                        ? "bg-amber-500/15 text-amber-800 dark:text-amber-300"
                        : "bg-red-500/15 text-red-700 dark:text-red-400"
                  }`}
                >
                  {c.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
