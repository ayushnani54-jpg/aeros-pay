import { redirect } from "next/navigation";
import { getActingContext } from "@/lib/auth";
import { UserBottomNav, UserNavbar } from "@/components/user-nav";
import Link from "next/link";
import { getUnreadNotificationCount } from "@/lib/queries";
import { getActiveGovWarningCountForUser } from "@/lib/notices";
import { effectiveUserStatus, formatSuspensionRemaining } from "@/lib/status";
import { formatDateTime } from "@/lib/datetime";
import { GlobalActionFeedbackProvider } from "@/components/v5/action-feedback";
import { PixelizedGemsCollabBanner } from "@/components/v6/collab-banner";
import { EmailVerificationModal } from "@/components/v6/email-verification-modal";
import { PullToRefresh } from "@/components/v6/pull-to-refresh";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const ctx = await getActingContext();
  if (!ctx) redirect("/login");

  const { user } = ctx;
  const status = effectiveUserStatus(user);

  // A banned account keeps its data but cannot use the app at all (spec §9).
  if (status === "BANNED") redirect("/banned");

  const ownedCompanyIds = ctx.availableCompanies.map((c) => c.id);
  const [unreadCount, activeGovWarnings] = await Promise.all([
    getUnreadNotificationCount(user.id),
    getActiveGovWarningCountForUser(user.id, ownedCompanyIds).catch(() => 0),
  ]);
  const hasCompany = ctx.availableCompanies.length > 0;

  const needsEmailVerification =
    user.authEmailVerified === false || !user.authEmail || user.emailMigrationRequired;

  return (
    <div className="flex min-h-screen flex-col overscroll-y-contain">
      <PullToRefresh />
      <UserNavbar hasCompany={hasCompany} unreadCount={unreadCount} />
      <PixelizedGemsCollabBanner />
      <EmailVerificationModal
        username={user.username}
        needsVerification={needsEmailVerification}
      />

      <GlobalActionFeedbackProvider>
        {activeGovWarnings > 0 && (
          <div
            role="alert"
            className="border-b border-rose-500/40 bg-rose-950/90 px-4 py-2.5 text-center text-xs font-medium text-rose-100 sm:text-sm"
          >
            <span>
              You have {activeGovWarnings} unacknowledged official Government{" "}
              {activeGovWarnings === 1 ? "notice or warning" : "notices or warnings"}.
            </span>{" "}
            <Link
              href="/notices"
              className="ml-1 inline-block font-semibold underline underline-offset-4 hover:text-white"
            >
              Review &amp; Acknowledge →
            </Link>
          </div>
        )}

        {status === "SUSPENDED" && (
          <div className="bg-[#fff6e0] px-4 py-2 text-center text-sm font-medium text-[#8a5a00]">
            Your account is suspended
            {user.suspendedUntil
              ? ` for another ${formatSuspensionRemaining(user.suspendedUntil)} (until ${formatDateTime(user.suspendedUntil)})`
              : ""}
            . You can still receive Aeros and view your account, but not send.
            {user.suspensionReason ? ` Reason: ${user.suspensionReason}` : ""}
          </div>
        )}

        {user.mustChangePassword && (
          <div className="bg-[#fff6e0] px-4 py-2 text-center text-sm font-medium text-[#8a5a00]">
            You are using a temporary password. Please set a new one from your profile.
          </div>
        )}

        {ctx.company && (
          <div className="border-b border-border bg-surface px-4 py-2 text-center text-sm">
            Acting as <span className="font-medium">{ctx.company.name}</span> (@
            {ctx.company.username}) — company wallet
          </div>
        )}

        <main className="mx-auto w-full max-w-5xl flex-1 px-3 pb-24 pt-5 sm:px-6 sm:pb-12">
          {children}
        </main>
      </GlobalActionFeedbackProvider>

      <UserBottomNav hasCompany={hasCompany} unreadCount={unreadCount} />
    </div>
  );
}

