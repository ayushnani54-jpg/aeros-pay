import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getNotificationsForUser } from "@/lib/queries";
import { MarkAllReadButton } from "@/components/forms/mark-read-button";
import { formatDateTime } from "@/lib/datetime";
import { PLATFORM_RELEASES } from "@/lib/platform-version";
import { InstagramNotificationsClient } from "@/components/v6/instagram-notifications";

export default async function NotificationsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const rows = await getNotificationsForUser(user.id, 150);
  const unread = rows.filter((n) => !n.read).length;

  const serialized = rows.map((n) => ({
    id: n.id,
    message: n.message,
    read: n.read,
    href: n.href ?? null,
    type: n.type,
    createdAtLabel: formatDateTime(n.createdAt),
    createdAtIso: new Date(n.createdAt).toISOString(),
  }));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Notifications</h1>
          <p className="mt-1 text-sm text-muted">
            Tap any notification to expand details.{" "}
            <Link href="/faq" className="underline hover:text-foreground">
              Need help?
            </Link>
          </p>
        </div>
        {unread > 0 && <MarkAllReadButton unread={unread} />}
      </div>

      <InstagramNotificationsClient
        notifications={serialized}
        releases={PLATFORM_RELEASES.slice(0, 6)}
      />
    </div>
  );
}
