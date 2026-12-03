import Link from "next/link";
import { getSupportInbox } from "@/lib/support";
import { listSupportRequests } from "@/lib/support-web3forms";
import { SupportStatusBadge } from "@/components/status-badge";
import { formatDate } from "@/lib/datetime";

export default async function GovSupportPage() {
  const [threads, deskTickets] = await Promise.all([
    getSupportInbox(),
    listSupportRequests(50).catch(() => []),
  ]);

  return (
    <div className="space-y-8">
      <div className="space-y-5">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Support inbox</h1>
          <p className="mt-1 text-sm text-muted">
            Private conversations between the Government and individual users. There is no
            user-to-user messaging.
          </p>
        </div>

        {threads.length === 0 ? (
          <div className="card p-6">
            <p className="text-sm text-muted">No one has written in yet.</p>
          </div>
        ) : (
          <div className="card divide-y divide-border">
            {threads.map(({ thread, username, displayName, lastMessage }) => (
              <Link
                key={thread.id}
                href={`/gov/support/${thread.id}`}
                className="flex flex-wrap items-start justify-between gap-3 p-4 hover:bg-surface"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="font-medium">{displayName}</p>
                    {thread.unreadForGovernment > 0 && (
                      <span className="badge badge-suspended">
                        {thread.unreadForGovernment} new
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-muted">@{username}</p>
                  {lastMessage && (
                    <p className="mt-1 line-clamp-1 text-sm text-muted">{lastMessage}</p>
                  )}
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <SupportStatusBadge status={thread.status} />
                  {thread.lastMessageAt && (
                    <p className="text-xs text-muted">
                      {formatDate(thread.lastMessageAt)}
                    </p>
                  )}
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>

      <div className="space-y-4">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">Support Desk Tickets (/support)</h2>
          <p className="mt-1 text-sm text-muted">
            Public and citizen bug reports / account inquiries submitted via the Support Desk form.
          </p>
        </div>

        {deskTickets.length === 0 ? (
          <div className="card p-6">
            <p className="text-sm text-muted">No Support Desk tickets recorded yet.</p>
          </div>
        ) : (
          <div className="card divide-y divide-border">
            {deskTickets.map((t) => (
              <div key={t.id} className="space-y-1.5 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-foreground">
                      {t.ticketNumber}
                    </span>
                    <span className="rounded bg-surface px-2 py-0.5 text-xs font-medium text-muted">
                      {t.category}
                    </span>
                    <span className="rounded bg-surface px-2 py-0.5 text-xs font-medium text-muted">
                      {t.severity}
                    </span>
                  </div>
                  <span
                    className={`rounded px-2 py-0.5 text-xs font-semibold ${
                      t.deliveryStatus === "DELIVERED"
                        ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                        : "bg-amber-500/10 text-amber-600 dark:text-amber-400"
                    }`}
                  >
                    {t.deliveryStatus}
                  </span>
                </div>
                <p className="font-medium text-foreground">{t.subject}</p>
                <p className="text-xs text-muted">
                  From: {t.email} {t.username ? `(@${t.username})` : "(Public)"} · {formatDate(t.createdAt)}
                </p>
                <p className="text-sm text-muted whitespace-pre-wrap break-words">{t.description}</p>
                {t.deliveryError && (
                  <p className="text-xs text-danger">Delivery note: {t.deliveryError}</p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
