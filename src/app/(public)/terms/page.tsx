import type { Metadata } from "next";
import Link from "next/link";
import { APP_NAME, CURRENCY_SYMBOL } from "@/lib/constants";
import { AerosLogo } from "@/components/logo";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { HamburgerMenu } from "@/components/v6/hamburger-menu";
import { getCurrentUser } from "@/lib/auth";

export const metadata: Metadata = {
  title: `Terms & Conditions — ${APP_NAME} (Aerospay)`,
  description:
    "Terms & Conditions for Aeros Pay (Aerospay): closed-loop virtual integer Æ notice (non-fiat, non-crypto), account verification, escrow integrity, and 24-hour ban purge policy.",
  alternates: { canonical: "/terms" },
};

export default async function TermsPage() {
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
            Terms &amp; Conditions
          </h1>
          <p className="mt-1 text-xs text-muted">Effective December 2026 • {APP_NAME} (Aerospay)</p>
        </div>

        <section className="card space-y-5 p-4 text-sm leading-relaxed text-muted sm:p-6">
          <div>
            <h2 className="mb-1 text-base font-bold text-foreground">
              1. Virtual Currency Notice (Non-Fiat, Non-Crypto)
            </h2>
            <p>
              {CURRENCY_SYMBOL} is strictly a closed-loop virtual utility unit used exclusively inside{" "}
              {APP_NAME}. {CURRENCY_SYMBOL} is <strong>not</strong> real money, legal tender, a
              security, or a cryptocurrency. It has zero guaranteed monetary redemption value
              outside the platform and cannot be withdrawn to external bank accounts or crypto
              wallets.
            </p>
          </div>

          <div>
            <h2 className="mb-1 text-base font-bold text-foreground">
              2. Account Eligibility &amp; Verification
            </h2>
            <p>
              All citizens must maintain a verified email address and accurate registration details.
              Accounts are subject to the Aeros Reserve Authority&apos;s onboarding rules, including
              configurable welcome allocation caps.
            </p>
          </div>

          <div>
            <h2 className="mb-1 text-base font-bold text-foreground">
              3. Payments, Escrow &amp; Ledger Integrity
            </h2>
            <p>
              All transfers, marketplace orders, invoices, and contracts are settled atomically in
              whole-number integers. Because every transaction is verified and locked for security,
              confirmation may take a few seconds. Completed transfers are final unless reversed
              through an official dispute/refund review.
            </p>
          </div>

          <div>
            <h2 className="mb-1 text-base font-bold text-foreground">
              4. Conduct, Suspensions &amp; 24-Hour Ban Purge
            </h2>
            <p>
              Fraud, abuse, spam, or attempts to exploit platform mechanics may result in temporary
              suspension or permanent ban. Suspended accounts retain their balances until the
              suspension ends. Permanently banned accounts have their remaining personal and company{" "}
              {CURRENCY_SYMBOL} swept back to the Central Reserve and all personal data permanently
              deleted after 24 hours.
            </p>
          </div>

          <div>
            <h2 className="mb-1 text-base font-bold text-foreground">
              5. Ephemeral Social Content (Aeros Media)
            </h2>
            <p>
              Posts published to Aeros Media are retained for 7 days and then automatically removed.
              Users are responsible for the content they publish.
            </p>
          </div>

          <div>
            <h2 className="mb-1 text-base font-bold text-foreground">
              6. Games Hub, Promo Codes &amp; Synthetic Market
            </h2>
            <p>
              Promo codes distributed through Pixelized Games or platform events are single-use and
              non-transferable. The Aeros Market Index (AMI) Synthetic Market is an internal virtual
              simulation priced strictly in whole-number {CURRENCY_SYMBOL} with no real-world
              financial value or investment advice.
            </p>
          </div>
        </section>

        <div className="flex flex-wrap gap-3">
          <Link
            href="/privacy"
            className="btn btn-secondary inline-flex min-h-[44px] items-center text-sm"
          >
            Privacy Policy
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
