import type { Metadata } from "next";
import Link from "next/link";
import { APP_NAME } from "@/lib/constants";
import { AerosLogo } from "@/components/logo";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { HamburgerMenu } from "@/components/v6/hamburger-menu";
import { getCurrentUser } from "@/lib/auth";

export const metadata: Metadata = {
  title: `Privacy & Data Policy — ${APP_NAME} (Aerospay)`,
  description:
    "Privacy & Data Policy for Aeros Pay (Aerospay): strict directory privacy, sanitized historical archival, 7-day Aeros Media expiry, and 24-hour banned data deletion.",
  alternates: { canonical: "/privacy" },
};

export default async function PrivacyPage() {
  const user = await getCurrentUser().catch(() => null);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-40 border-b border-border bg-background/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link href={user ? "/dashboard" : "/"} className="flex min-w-0 items-center gap-2">
            <span className="shrink-0">
              <AerosLogo size={28} />
            </span>
            <span className="truncate font-bold tracking-tight">{APP_NAME}</span>
          </Link>
          <div className="flex shrink-0 items-center gap-2">
            <div className="hidden sm:block">
              <ThemeToggle />
            </div>
            <HamburgerMenu isAuthenticated={Boolean(user)} />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
            Privacy &amp; Data Policy
          </h1>
          <p className="mt-1 text-xs text-muted">Effective December 2026 • {APP_NAME} (Aerospay)</p>
        </div>

        <section className="card space-y-5 p-4 text-sm leading-relaxed text-muted sm:p-6">
          <div>
            <h2 className="mb-1 text-base font-bold text-foreground">
              1. Strict Directory Privacy
            </h2>
            <p>
              In the People &amp; Friends directory, only your <strong>Display Name</strong> and{" "}
              <strong>@username</strong> are visible to other users. Your sign-in email, phone
              number, and wallet balance are never exposed publicly.
            </p>
          </div>

          <div>
            <h2 className="mb-1 text-base font-bold text-foreground">
              2. Lean Operational Storage &amp; Historical Archival
            </h2>
            <p>
              Our live operational database stores only essential account credentials, active
              balances, and recent activity. Older terminal ledger records are sanitized (removing
              passwords, tokens, and sensitive personal identifiers) before historical archival.
            </p>
          </div>

          <div>
            <h2 className="mb-1 text-base font-bold text-foreground">
              3. 7-Day Media &amp; 24-Hour Banned Data Deletion
            </h2>
            <p>
              Aeros Media posts expire after 7 days. Accounts that are permanently banned are purged
              from both live operational storage and historical indexes after 24 hours so zero
              banned user data is retained.
            </p>
          </div>

          <div>
            <h2 className="mb-1 text-base font-bold text-foreground">
              4. Verification Emails, Sessions &amp; Social Relationships
            </h2>
            <p>
              Your verified email address is used strictly for 8-digit security codes, account
              recovery, and official support replies. Friend connections and notifications remain
              scoped to participating citizens and are never sold or shared with third-party
              advertisers.
            </p>
          </div>
        </section>

        <div className="flex flex-wrap gap-3">
          <Link
            href="/terms"
            className="btn btn-secondary inline-flex min-h-[44px] items-center text-sm"
          >
            Terms &amp; Conditions
          </Link>
          <Link
            href="/faq"
            className="btn btn-secondary inline-flex min-h-[44px] items-center text-sm"
          >
            Read FAQs
          </Link>
          <Link
            href="/support"
            className="btn btn-primary inline-flex min-h-[44px] items-center text-sm"
          >
            Contact Support
          </Link>
        </div>
      </main>
    </div>
  );
}
