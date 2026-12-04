import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { getNotificationsForUser } from "@/lib/queries";
import { MarkAllReadButton } from "@/components/forms/mark-read-button";
import { formatDateTime } from "@/lib/datetime";
import { PLATFORM_RELEASES } from "@/lib/platform-version";

function isSafeInternalHref(href: string | null | undefined): href is string {
  return typeof href === "string" && href.startsWith("/") && !href.startsWith("//");
}

/**
 * Unified Notifications & Platform Release History:
 * Combines personal account notifications (transactions, support replies, friend requests)
 * with the full platform release feed so returning users never miss an update.
 */
export default async function NotificationsPage() {
  const user = await getCurrentUser();
  if (!user) return null;

  const notifications = await getNotificationsForUser(user.id, 150);
  const unread = notifications.filter((n) => !n.read).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Notifications &amp; Updates</h1>
          <p className="mt-1 text-sm text-muted">
            Account alerts, support replies, friend requests, transactions, and platform release
            history.
          </p>
        </div>
        {unread > 0 && <MarkAllReadButton unread={unread} />}
      </div>

      {/* Personal Notifications */}
      <section className="space-y-3">
        <h2 className="text-xs font-bold uppercase tracking-wider text-muted">
          Account &amp; Activity Alerts ({notifications.length})
        </h2>
        {notifications.length === 0 ? (
          <div className="card p-6">
            <p className="text-sm text-muted">No account notifications yet.</p>
          </div>
        ) : (
          <div className="card divide-y divide-border">
            {notifications.map((n) => {
              const isoTime = new Date(n.createdAt).toISOString();
              const body = (
                <>
                  <p
                    className={
                      n.read
                        ? "break-words text-sm text-muted"
                        : "break-words text-sm font-medium text-foreground"
                    }
                  >
                    {!n.read && <span className="sr-only">Unread notification: </span>}
                    {n.message}
                  </p>
                  <time dateTime={isoTime} className="mt-0.5 block text-xs text-muted">
                    {formatDateTime(n.createdAt)}
                  </time>
                </>
              );

              return (
                <div key={n.id} className="flex items-start gap-3 p-4">
                  <span
                    aria-hidden="true"
                    className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                      n.read ? "bg-transparent" : "bg-emerald-500"
                    }`}
                  />
                  <div className="min-w-0 flex-1">
                    {isSafeInternalHref(n.href) ? (
                      <Link href={n.href} className="block hover:underline">
                        {body}
                      </Link>
                    ) : (
                      body
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Platform Release History (for users returning after weeks/months) */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xs font-bold uppercase tracking-wider text-muted">
            Platform Release History
          </h2>
          <Link
            href="/faq"
            className="text-xs font-medium text-muted underline hover:text-foreground"
          >
            Read Feature FAQs
          </Link>
        </div>
        <div className="space-y-3">
          {PLATFORM_RELEASES.slice(0, 6).map((rel, idx) => (
            <div key={rel.version} className="card space-y-2 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full border border-border bg-surface px-2.5 py-0.5 font-mono text-[11px] font-bold">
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
              <ul className="list-disc space-y-1 pl-4 text-xs text-muted">
                {rel.highlights.map((h) => (
                  <li key={h} className="break-words">
                    {h}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
