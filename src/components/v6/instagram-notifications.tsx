"use client";

import { useState } from "react";
import Link from "next/link";

export interface NotificationItem {
  id: string;
  message: string;
  read: boolean;
  href: string | null;
  type: string;
  createdAtLabel: string;
  createdAtIso: string;
}

export interface ReleaseItem {
  version: string;
  title: string;
  releaseDate: string;
  tagline: string;
  highlights: string[];
}

function isSafeInternalHref(href: string | null | undefined): href is string {
  if (typeof href !== "string") return false;
  if (!/^\/(?:$|[^/\\\s\x00-\x1f])/.test(href) || href.includes("\\")) return false;
  try {
    const parsed = new URL(href, "https://aerospay.invalid");
    return parsed.origin === "https://aerospay.invalid";
  } catch {
    return false;
  }
}

function getKindBadge(type: string): string {
  if (type.includes("FRIEND")) return "FR";
  if (type.includes("PAYMENT") || type.includes("TRANSFER") || type.includes("INVOICE")) return "AE";
  if (type.includes("SUPPORT")) return "SP";
  return "AL";
}

export function InstagramNotificationsClient({
  notifications,
  releases,
}: {
  notifications: NotificationItem[];
  releases: ReleaseItem[];
}) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [showReleases, setShowReleases] = useState(false);

  return (
    <div className="space-y-5">
      {/* Compact Activity Feed (Instagram-style rows with tap-to-expand detail) */}
      <section className="card divide-y divide-border overflow-hidden">
        {notifications.length === 0 ? (
          <div className="p-6 text-center text-sm text-muted">
            You&apos;re all caught up — no account notifications right now.
          </div>
        ) : (
          notifications.map((n) => {
            const isExpanded = expandedId === n.id;
            return (
              <div
                key={n.id}
                className={`p-3.5 sm:px-4 transition-colors ${
                  !n.read ? "bg-surface/60" : ""
                }`}
              >
                <div className="flex items-center gap-3">
                  <span
                    aria-hidden="true"
                    className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border text-xs font-bold ${
                      !n.read
                        ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                        : "border-border bg-surface text-muted"
                    }`}
                  >
                    {getKindBadge(n.type)}
                  </span>

                  <button
                    type="button"
                    onClick={() => setExpandedId(isExpanded ? null : n.id)}
                    className="min-w-0 min-h-[44px] flex-1 py-1 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
                    aria-expanded={isExpanded}
                  >
                    <p
                      className={`text-sm ${
                        isExpanded ? "whitespace-normal break-words" : "truncate"
                      } ${!n.read ? "font-semibold text-foreground" : "text-muted"}`}
                    >
                      {!n.read && <span className="sr-only">Unread: </span>}
                      {n.message}
                    </p>
                    <time dateTime={n.createdAtIso} className="mt-0.5 block text-[11px] text-muted">
                      {n.createdAtLabel}
                    </time>
                  </button>

                  {isSafeInternalHref(n.href) && (
                    <Link
                      href={n.href}
                      className="btn btn-secondary min-h-[44px] min-w-[44px] sm:min-h-[32px] shrink-0 px-3 py-1 text-xs"
                    >
                      Open
                    </Link>
                  )}
                </div>

                {isExpanded && (
                  <div className="mt-2.5 ml-0 sm:ml-12 rounded-lg border border-border bg-background p-3 text-xs text-muted space-y-1.5">
                    <p className="text-foreground break-words">{n.message}</p>
                    <p>Received: {n.createdAtLabel}</p>
                    {isSafeInternalHref(n.href) && (
                      <Link href={n.href} className="inline-block font-semibold text-foreground underline">
                        Go to related page →
                      </Link>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </section>

      {/* Collapsible Platform Updates (keeps Notifications uncluttered like Instagram) */}
      <section className="card overflow-hidden">
        <button
          type="button"
          onClick={() => setShowReleases((v) => !v)}
          aria-expanded={showReleases}
          className="flex w-full items-center justify-between gap-3 p-4 text-left hover:bg-surface/50 transition-colors"
        >
          <div className="flex items-center gap-3">
            <span aria-hidden="true" className="inline-flex h-9 min-w-[2.25rem] shrink-0 items-center justify-center rounded-full border border-border bg-surface px-2 font-mono text-[10px] font-bold">
              v{releases[0]?.version ?? "6.3"}
            </span>
            <div>
              <p className="text-sm font-semibold text-foreground">
                Platform Updates &amp; What&apos;s New
              </p>
              <p className="text-xs text-muted">
                Latest: {releases[0]?.title ?? "Aeros Pay"} · Tap to {showReleases ? "collapse" : "view"} full release history
              </p>
            </div>
          </div>
          <span className="text-xs font-medium text-muted">
            {showReleases ? "Hide ▲" : "View ▼"}
          </span>
        </button>

        {showReleases && (
          <div className="divide-y divide-border border-t border-border">
            {releases.map((rel, idx) => (
              <div key={rel.version} className="p-4 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full border border-border bg-surface px-2 py-0.5 font-mono text-[11px] font-bold">
                      v{rel.version}
                    </span>
                    {idx === 0 && (
                      <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                        LATEST
                      </span>
                    )}
                    <h3 className="text-sm font-semibold text-foreground">{rel.title}</h3>
                  </div>
                  <span className="text-xs text-muted">{rel.releaseDate}</span>
                </div>
                <p className="text-xs text-muted">{rel.tagline}</p>
                <ul className="list-disc pl-4 space-y-0.5 text-xs text-muted">
                  {rel.highlights.map((h) => (
                    <li key={h}>{h}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
