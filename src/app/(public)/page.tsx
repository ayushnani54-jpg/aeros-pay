import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser, getCurrentGovernment } from "@/lib/auth";
import { AerosLogo } from "@/components/logo";
import {
  APP_NAME,
  CURRENCY_NAME,
  OFFICIAL_SUPPORT_EMAIL,
  OFFICIAL_SUPPORT_PHONE,
  OFFICIAL_SUPPORT_PHONE_DISPLAY,
  getCanonicalBaseUrl,
} from "@/lib/constants";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { HamburgerMenu } from "@/components/v6/hamburger-menu";
import { getPublicCommunityContent } from "@/lib/public-content";
import { getPlatformFeatureFlags } from "@/lib/feature-governance";
import { MAINTENANCE_MODE } from "@/lib/maintenance";
import { MaintenanceView } from "@/components/maintenance-view";

export const metadata: Metadata = {
  title: `${APP_NAME} (Aerospay) — Sovereign Virtual Economy & Digital Aeros Wallet`,
  description:
    "Join Aeros Pay (Aerospay): a closed-loop sovereign virtual economy for citizens and companies. Hold whole-number Aeros, connect with friends, redeem Pixelized Games promo codes, and settle marketplace orders.",
  keywords: [
    "Aeros Pay",
    "Aerospay",
    "AerosPay",
    "AeroPay",
    "Aero pay",
    "virtual economy",
    "Aeros wallet",
    "Aeros digital currency",
    "Aeros Pay APK",
    "digital ledger",
    "Pixelized Games",
    "Pixelized Games promo codes",
    "closed-loop virtual currency",
  ],
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    url: "/",
    siteName: APP_NAME,
    title: `${APP_NAME} (Aerospay) — Sovereign Virtual Economy & Digital Aeros Wallet`,
    description:
      "A closed-loop virtual economic platform for verified citizens and enterprises. Instant email signup, atomic Aeros transfers, Friends, and Marketplace.",
  },
  twitter: {
    card: "summary_large_image",
    title: `${APP_NAME} (Aerospay) — Sovereign Virtual Economy`,
    description:
      "Hold whole-number Aeros, connect with friends, and settle marketplace orders on Aeros Pay.",
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default async function HomePage() {
  if (MAINTENANCE_MODE) {
    return <MaintenanceView />;
  }

  const [user, gov] = await Promise.all([getCurrentUser(), getCurrentGovernment()]);
  if (user) redirect("/dashboard");
  if (gov) redirect("/gov");

  const [communityContent, flags] = await Promise.all([
    getPublicCommunityContent(),
    getPlatformFeatureFlags(),
  ]);

  const flagsMap = Object.fromEntries(flags.map((f) => [f.id, f.enabled]));

  const supportEmail = communityContent.support_email || OFFICIAL_SUPPORT_EMAIL;
  const supportPhone = communityContent.support_phone || OFFICIAL_SUPPORT_PHONE;
  const cleanPhone = supportPhone.replace(/[^0-9]/g, "");
  const whatsappDirectUrl = `https://wa.me/${cleanPhone}`;
  const instagramUrl = communityContent.instagram_url || "https://ig.me/j/z4UsyUJYrbo8xeH3/";
  const intridiumUrl = communityContent.intridium_url || "https://intridium.com/d/aerospaypublic";
  const heroBadge =
    communityContent.landing_hero_badge ||
    "V6.3 Platform Upgrade Live • Verified Identity & Friends";
  const heroTitle =
    communityContent.landing_hero_title ||
    "A Sovereign Closed-Loop Virtual Economy.";
  const heroSubtitle =
    communityContent.landing_hero_subtitle ||
    `${APP_NAME} is a purpose-built digital economic platform governed by strict double-entry accounting invariants. Hold, transfer, and trade ${CURRENCY_NAME} within a regulated community of verified citizens and registered corporations.`;
  const announcementBanner = communityContent.landing_announcement_banner || "";
  const baseUrl = getCanonicalBaseUrl();

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${baseUrl}/#organization`,
        name: APP_NAME,
        alternateName: "Aerospay",
        url: baseUrl,
        email: supportEmail,
        telephone: `+${cleanPhone}`,
        sameAs: [instagramUrl, intridiumUrl],
        contactPoint: [
          {
            "@type": "ContactPoint",
            contactType: "customer support",
            email: supportEmail,
            telephone: `+${cleanPhone}`,
            availableLanguage: ["English", "Hindi"],
          },
        ],
      },
      {
        "@type": "WebSite",
        "@id": `${baseUrl}/#website`,
        url: baseUrl,
        name: APP_NAME,
        alternateName: ["Aerospay", "AerosPay", "Aeros Pay Wallet", "Aerospay App"],
        publisher: { "@id": `${baseUrl}/#organization` },
      },
      {
        "@type": "WebApplication",
        "@id": `${baseUrl}/#webapp`,
        name: `${APP_NAME} (Aerospay)`,
        alternateName: ["Aerospay", "AerosPay", "Aeros Wallet"],
        url: baseUrl,
        applicationCategory: "FinanceApplication",
        operatingSystem: "Web, Android",
        offers: {
          "@type": "Offer",
          price: "0",
          priceCurrency: "USD",
        },
        publisher: { "@id": `${baseUrl}/#organization` },
      },
      {
        "@type": "FAQPage",
        mainEntity: [
          {
            "@type": "Question",
            name: "What is Aeros Pay?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "Aeros Pay is an institutional-grade, closed-loop sovereign virtual economic platform. It provides verified citizens and registered corporations with an atomic digital ledger to transfer internal Aeros, redeem promo codes, settle marketplace orders, and manage business operations.",
            },
          },
          {
            "@type": "Question",
            name: "What is an Aeros, and can it be converted to cryptocurrency?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "Aeros is strictly a virtual integer utility unit native to Aeros Pay. It has zero fractional decimals, is not a cryptocurrency, is not mined on a blockchain, and cannot be traded on external speculative crypto exchanges.",
            },
          },
          {
            "@type": "Question",
            name: "How do I contact support or report an issue?",
            acceptedAnswer: {
              "@type": "Answer",
              text: `You can reach our dedicated support desk via the Support page, by email at ${supportEmail}, or by phone/WhatsApp at ${OFFICIAL_SUPPORT_PHONE_DISPLAY}.`,
            },
          },
        ],
      },
    ],
  };

  return (
    <div className="flex flex-1 flex-col bg-background text-foreground">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      {announcementBanner && (
        <div className="border-b border-border bg-emerald-500/10 px-4 py-2 text-center text-xs font-medium text-foreground">
          {announcementBanner}
        </div>
      )}
      {/* 1. Header Navigation */}
      <header className="sticky top-0 z-40 border-b border-border bg-background/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 py-2 sm:px-6 sm:py-4">
          <Link href="/" className="flex min-w-0 shrink items-center gap-2 sm:gap-3">
            <span className="shrink-0">
              <AerosLogo size={26} />
            </span>
            <span className="truncate text-sm font-bold tracking-tight text-foreground sm:text-xl">
              {APP_NAME}
            </span>
          </Link>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
            <div className="hidden sm:block">
              <ThemeToggle />
            </div>
            <Link
              href="/login"
              className="btn btn-secondary inline-flex min-h-[44px] items-center whitespace-nowrap px-2.5 py-2 text-xs sm:min-h-[40px] sm:px-3.5 sm:text-sm"
            >
              Sign In
            </Link>
            <Link
              href="/register"
              className="btn btn-primary inline-flex min-h-[44px] shrink-0 items-center whitespace-nowrap px-3 py-2 text-xs font-semibold shadow-sm sm:min-h-[40px] sm:px-4 sm:text-sm"
            >
              <span className="sm:hidden">Join</span>
              <span className="hidden sm:inline">Join Platform</span>
            </Link>
            <HamburgerMenu isAuthenticated={false} />
          </div>
        </div>
      </header>

      <main id="main-content" className="flex-1">
        {/* 2. Hero Section */}
        <section className="relative overflow-hidden border-b border-border bg-surface/30 py-12 sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="grid items-center gap-12 lg:grid-cols-12">
              <div className="space-y-6 lg:col-span-7">
                <div className="inline-flex max-w-full items-center gap-2 rounded-2xl border border-border bg-surface px-3 py-1 text-xs font-medium text-foreground sm:rounded-full">
                  <span
                    aria-hidden="true"
                    className="h-2 w-2 shrink-0 rounded-full bg-emerald-500 animate-pulse motion-reduce:animate-none"
                  />
                  <span>{heroBadge}</span>
                </div>
                <h1 className="text-3xl font-extrabold tracking-tight text-foreground sm:text-5xl lg:text-6xl">
                  {heroTitle}
                </h1>
                <p className="max-w-2xl text-base leading-relaxed text-muted sm:text-lg">
                  {heroSubtitle}
                </p>
                <div className="pt-2">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
                    <a
                      href="/downloads/AerosPay.apk"
                      download="AerosPay.apk"
                      className="inline-flex min-h-[56px] w-full sm:w-auto items-center justify-center gap-3 rounded-2xl bg-emerald-600 px-7 py-3.5 text-base sm:text-lg font-bold text-white shadow-md transition-all duration-200 hover:-translate-y-0.5 hover:bg-emerald-500 hover:shadow-lg active:scale-[0.98]"
                    >
                      <svg
                        className="h-6 w-6 shrink-0"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={2.2}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <path d="M12 3v12" />
                        <path d="m7 10 5 5 5-5" />
                        <path d="M5 20h14" />
                      </svg>
                      <span>Download Aeros Pay App (.APK)</span>
                    </a>
                    <Link
                      href="/android"
                      className="text-xs font-medium text-muted underline-offset-4 hover:text-foreground hover:underline"
                    >
                      Android install guide
                    </Link>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-3 pt-1 sm:gap-4">
                  <Link
                    href="/register"
                    className="btn btn-primary inline-flex min-h-[44px] items-center px-6 py-2.5 text-base"
                  >
                    Create Citizen Account
                  </Link>
                  <Link
                    href="/login"
                    className="btn btn-secondary inline-flex min-h-[44px] items-center px-6 py-2.5 text-base"
                  >
                    Access Existing Wallet
                  </Link>
                  <a
                    href="#how-it-works"
                    className="px-2 text-sm font-medium text-muted transition-colors hover:text-foreground"
                  >
                    Explore Ecosystem <span aria-hidden="true">↓</span>
                  </a>
                </div>
                <p className="text-xs text-muted">
                  Zero cryptocurrency • Zero fractional units • Whole integer ledger integrity
                </p>
              </div>

              {/* Economic System Visualizer Card */}
              <div className="lg:col-span-5">
                <div className="card space-y-5 border-border bg-surface/80 p-5 shadow-md sm:p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
                    <span className="text-xs font-semibold uppercase tracking-wider text-muted">
                      Sovereign Balance Engine
                    </span>
                    <span className="rounded bg-emerald-500/10 px-2 py-0.5 font-mono text-xs text-emerald-700 dark:text-emerald-400">
                      INVARIANT PRESERVED
                    </span>
                  </div>

                  <div className="space-y-3 font-mono text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-lg border border-border bg-background p-3">
                      <span className="text-muted">Citizen Wallets</span>
                      <span className="font-semibold text-foreground">Atomic P2P Transfers</span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-lg border border-border bg-background p-3">
                      <span className="text-muted">Corporate Treasuries</span>
                      <span className="font-semibold text-foreground">Invoicing &amp; Partnerships</span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-lg border border-border bg-background p-3">
                      <span className="text-muted">Escrow Settlement</span>
                      <span className="font-semibold text-foreground">Milestones &amp; Bounties</span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-lg border border-border bg-background p-3">
                      <span className="text-muted">Aeros Reserve Authority</span>
                      <span className="font-semibold text-foreground">Sovereign Treasury</span>
                    </div>
                  </div>

                  <div className="rounded-lg border border-border bg-background p-3 text-center">
                    <span className="text-xs text-muted">Formula: </span>
                    <span className="break-words font-mono text-xs font-bold text-foreground">
                      Total Supply = Σ Users + Σ Companies + Treasury
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3. About Section */}
        <section id="about" className="border-b border-border py-16 sm:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-3xl space-y-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                Core Architecture
              </p>
              <h2 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
                Engineered as a Controlled Sovereign Digital Environment.
              </h2>
              <p className="text-base leading-relaxed text-muted">
                Unlike speculative cryptocurrencies or unsecured payment tokens, {APP_NAME} operates
                as an isolated, double-entry financial ledger where every Aeros is backed and accounted
                for in whole-number integers.
              </p>
            </div>

            <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              <div className="card space-y-2 p-5">
                <div className="font-mono text-xl font-bold text-foreground">100% Integer</div>
                <h3 className="font-medium text-foreground">Zero Fractional Units</h3>
                <p className="text-xs text-muted">
                  Arithmetic is strictly calculated with whole numbers, completely eliminating floating-point drift and rounding errors.
                </p>
              </div>
              <div className="card space-y-2 p-5">
                <div className="font-mono text-xl font-bold text-foreground">Row Locks</div>
                <h3 className="font-medium text-foreground">Atomic Concurrency</h3>
                <p className="text-xs text-muted">
                  Transfers execute inside serializable database transactions with row-level locks, preventing double-spend exploits.
                </p>
              </div>
              <div className="card space-y-2 p-5">
                <div className="font-mono text-xl font-bold text-foreground">Append-Only</div>
                <h3 className="font-medium text-foreground">Immutable History</h3>
                <p className="text-xs text-muted">
                  Permanent cryptographic audit references guarantee that balance histories can never be retroactively manipulated.
                </p>
              </div>
              <div className="card space-y-2 p-5">
                <div className="font-mono text-xl font-bold text-foreground">V6 Identity</div>
                <h3 className="font-medium text-foreground">Verified Membership</h3>
                <p className="text-xs text-muted">
                  Mandatory verified email infrastructure paired with 8-digit cryptographic activation keys.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 4. How Ecosystem Works */}
        <section id="how-it-works" className="border-b border-border bg-surface/20 py-16 sm:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mx-auto max-w-2xl space-y-3 text-center">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                Three-Pillar Protocol
              </p>
              <h2 className="text-3xl font-bold tracking-tight text-foreground">
                How the Aeros Pay Ecosystem Operates
              </h2>
              <p className="text-sm text-muted">
                Three sovereign participant tiers coordinate to build a flourishing, accountable digital economy.
              </p>
            </div>

            <div className="mt-12 grid gap-8 md:grid-cols-3">
              <div className="card space-y-4 p-6">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-500/10 font-bold text-blue-700 dark:text-blue-400">
                  1
                </div>
                <h3 className="text-lg font-semibold text-foreground">Citizens (Users)</h3>
                <p className="text-sm text-muted">
                  Individual economic actors. Citizens can hold Aeros, execute instant zero-fee transfers,
                  purchase marketplace goods, apply for corporate jobs, publish media updates, and earn wages.
                </p>
              </div>

              <div className="card space-y-4 p-6">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-500/10 font-bold text-emerald-700 dark:text-emerald-400">
                  2
                </div>
                <h3 className="text-lg font-semibold text-foreground">Registered Companies</h3>
                <p className="text-sm text-muted">
                  Corporate entities verified by the platform. Companies issue formal itemized invoices,
                  post job contracts with escrowed wages, and form 50/50 profit-sharing corporate alliances.
                </p>
              </div>

              <div className="card space-y-4 p-6">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-500/10 font-bold text-amber-800 dark:text-amber-300">
                  3
                </div>
                <h3 className="text-lg font-semibold text-foreground">Aeros Reserve Authority</h3>
                <p className="text-sm text-muted">
                  The central regulatory administrator. Controls sovereign issuance, maintains the central Treasury,
                  approves corporate licenses, moderates dispute escrows, and generates membership activation keys.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 5. Platform Features & Real Availability Status */}
        <section id="features" className="border-b border-border py-16 sm:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mb-12 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                  Platform Capabilities
                </p>
                <h2 className="text-3xl font-bold tracking-tight text-foreground">
                  Active Modules &amp; Transparent Status
                </h2>
              </div>
              <p className="max-w-sm text-xs text-muted">
                We uphold complete transparency: feature statuses reflect live backend configuration directly from the Protocol Feature Registry.
              </p>
            </div>

            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              <FeatureModuleCard
                title="Citizen Wallets & Transfers"
                description="Direct balance transfers between verified citizens with instant settlement, unique reference codes, and atomic locking."
                status={flagsMap.citizen_transfers ?? true ? "ACTIVE" : "PAUSED"}
              />
              <FeatureModuleCard
                title="Public Marketplace & Escrow"
                description="Listing directory for services, digital assets, and goods with buyer protection and automated escrow disbursement."
                status={flagsMap.marketplace ?? true ? "ACTIVE" : "PAUSED"}
              />
              <FeatureModuleCard
                title="Corporate Invoicing & Payroll"
                description="Business registration, corporate tax handling, itemized invoices, and multi-member treasury controls."
                status={flagsMap.companies ?? true ? "ACTIVE" : "PAUSED"}
              />
              <FeatureModuleCard
                title="Employment & Job Bounties"
                description="Corporate job listings, applicant resume workflows, and automated escrow payouts upon verified task completion."
                status={flagsMap.jobs ?? true ? "ACTIVE" : "PAUSED"}
              />
              <FeatureModuleCard
                title="Corporate Partnerships"
                description="Bilateral joint venture proposals, reserve approvals, and automated 50/50 profit and tax distributions."
                status={flagsMap.partnerships ?? true ? "ACTIVE" : "PAUSED"}
              />
              <FeatureModuleCard
                title="Aeros Media Social Stream"
                description="Text-only community feed with mentions, threading, comments, tips, and 7-day hot retention lifecycle."
                status={flagsMap.aeros_media ?? true ? "ACTIVE" : "PAUSED"}
              />
              <FeatureModuleCard
                title="People & Friends Directory"
                description="Privacy-separated citizen directory displaying only handles and display names with friend requests and quick pay."
                status="ACTIVE"
              />
              <FeatureModuleCard
                title="Games Hub & Promo Codes"
                description="Redeem single-use Pixelized Games reward codes directly into your personal whole-number Aeros wallet."
                status="ACTIVE"
              />
              <FeatureModuleCard
                title="In-App Support Desk"
                description="Integrated ticket submission for Help & Support, Feedback, Improvement Requests, and Bug Issues."
                status="ACTIVE"
              />
            </div>
          </div>
        </section>

        {/* 6. How to Join */}
        <section id="how-to-join" className="border-b border-border bg-surface/20 py-16 sm:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-3xl space-y-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                Onboarding Process
              </p>
              <h2 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
                Three Simple Steps to Join the Economy
              </h2>
              <p className="text-sm text-muted">
                Aeros Pay enforces a two-tier access architecture to protect the integrity of economic transactions.
              </p>
            </div>

            <div className="mt-12 grid gap-6 md:grid-cols-3">
              <div className="card space-y-3 p-6">
                <span className="font-mono text-xs font-bold uppercase text-muted">Stage 01</span>
                <h3 className="text-base font-semibold text-foreground">Submit Account Application</h3>
                <p className="text-xs leading-relaxed text-muted">
                  Choose a unique citizen handle and submit your permanent email address. Your application is queued for Aeros Reserve Authority review.
                </p>
              </div>
              <div className="card space-y-3 p-6">
                <span className="font-mono text-xs font-bold uppercase text-muted">Stage 02</span>
                <h3 className="text-base font-semibold text-foreground">Receive 8-Digit Code</h3>
                <p className="text-xs leading-relaxed text-muted">
                  Once approved, the Aeros Reserve Authority generates a single 8-digit access code and sends it to your email address.
                </p>
              </div>
              <div className="card space-y-3 p-6">
                <span className="font-mono text-xs font-bold uppercase text-muted">Stage 03</span>
                <h3 className="text-base font-semibold text-foreground">Activate &amp; Transact</h3>
                <p className="text-xs leading-relaxed text-muted">
                  Enter your email, your 8-digit access code, and your new password to activate your account with full member access.
                </p>
              </div>
            </div>

            <div className="mt-10 text-center">
              <Link
                href="/register"
                className="btn btn-primary inline-flex min-h-[44px] items-center px-8 py-3 text-base"
              >
                Start Citizen Registration Now
              </Link>
            </div>
          </div>
        </section>

        {/* 7. Community & Official Links */}
        <section className="border-b border-border py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mx-auto mb-10 max-w-2xl space-y-3 text-center">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                Connect With Us
              </p>
              <h2 className="text-2xl font-bold tracking-tight text-foreground">
                Official Community &amp; Communication Channels
              </h2>
              <p className="text-xs text-muted">
                Stay informed on sovereign policy changes, economic updates, and community proposals.
              </p>
            </div>

            <div className="mx-auto grid max-w-3xl gap-4 sm:grid-cols-2">
              <a
                href={instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="card flex items-center justify-between p-4 transition-colors hover:border-foreground/40"
              >
                <div>
                  <div className="text-sm font-semibold text-foreground">Instagram Community</div>
                  <div className="text-xs text-muted">Official @aerospay community &amp; updates</div>
                </div>
                <span aria-hidden="true" className="text-sm text-muted">
                  ↗
                </span>
              </a>

              <a
                href={intridiumUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="card flex items-center justify-between p-4 transition-colors hover:border-foreground/40"
              >
                <div>
                  <div className="text-sm font-semibold text-foreground">Intridium Community</div>
                  <div className="text-xs text-muted">Aerospay public community on Intridium</div>
                </div>
                <span aria-hidden="true" className="text-sm text-muted">
                  ↗
                </span>
              </a>
            </div>
          </div>
        </section>

        {/* 8. Frequently Asked Questions */}
        <section className="border-b border-border bg-surface/30 py-16 sm:py-20">
          <div className="mx-auto max-w-4xl px-4 sm:px-6">
            <div className="mb-12 space-y-2 text-center">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                Clear Answers
              </p>
              <h2 className="text-3xl font-bold tracking-tight text-foreground">
                Frequently Asked Questions
              </h2>
            </div>

            <div className="space-y-4">
              <FaqItem
                question="What is Aeros Pay?"
                answer="Aeros Pay is an institutional-grade, closed-loop sovereign virtual economic platform. It provides verified citizens and registered corporations with an atomic digital ledger to transfer internal Aeros, settle marketplace orders, and manage business operations."
              />
              <FaqItem
                question="What is an Aeros, and can it be converted to cryptocurrency?"
                answer="Aeros is strictly a virtual integer utility unit native to Aeros Pay. It has zero fractional decimals, is not a cryptocurrency, is not mined on a blockchain, and cannot be traded on external speculative crypto exchanges."
              />
              <FaqItem
                question="How do I get an 8-digit access code?"
                answer="Submit your account application on the Register page with a permanent email address. Once reviewed, the Aeros Reserve Authority generates a single 8-digit access code and sends it to your email so you can set your password and enter Aeros Pay as an active member."
              />
              <FaqItem
                question="How do I contact support or report an issue?"
                answer={`You can reach our dedicated support desk directly inside the application via the Support page or by sending an email to ${supportEmail}. Inquiries are tracked via automated ticket references.`}
              />
            </div>
          </div>
        </section>
      </main>

      {/* 9. Official Footer - ZERO Government Links */}
      <footer className="bg-surface py-12">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="flex flex-col items-center justify-between gap-6 border-b border-border pb-8 sm:flex-row">
            <div className="flex items-center gap-3">
              <AerosLogo size={28} />
              <span className="text-lg font-bold tracking-tight text-foreground">{APP_NAME}</span>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-muted">
              <Link href="/faq" className="hover:text-foreground">
                FAQs
              </Link>
              <Link href="/android" className="hover:text-foreground">
                Android App
              </Link>
              <Link href="/terms" className="hover:text-foreground">
                Terms &amp; Conditions
              </Link>
              <Link href="/privacy" className="hover:text-foreground">
                Privacy Policy
              </Link>
              <Link href="/support" className="hover:text-foreground">
                Support
              </Link>
              <span>
                Email:{" "}
                <a href={`mailto:${supportEmail}`} className="text-foreground hover:underline">
                  {supportEmail}
                </a>
              </span>
              <span>
                WhatsApp:{" "}
                <a
                  href={whatsappDirectUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-foreground hover:underline"
                >
                  {OFFICIAL_SUPPORT_PHONE_DISPLAY}
                </a>
              </span>
              <a
                href={instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-foreground"
              >
                Instagram
              </a>
              <a
                href={intridiumUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-foreground"
              >
                Intridium
              </a>
            </div>
          </div>

          <div className="flex flex-col items-center justify-between gap-4 pt-6 text-xs text-muted sm:flex-row">
            <p>
              © {new Date().getFullYear()} {APP_NAME}. All rights reserved. Sovereign closed-loop
              virtual economy.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-4">
              <span>Privacy-Separated Data Architecture</span>
              <span aria-hidden="true">•</span>
              <span>Double-Entry Balance Invariants</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}

function FeatureModuleCard({
  title,
  description,
  status,
  notice,
}: {
  title: string;
  description: string;
  status: "ACTIVE" | "PAUSED" | "DISABLED";
  notice?: string;
}) {
  const isAvailable = status === "ACTIVE";

  return (
    <div
      className={`card flex flex-col justify-between space-y-4 p-6 ${
        !isAvailable ? "border-dashed opacity-85" : ""
      }`}
    >
      <div className="space-y-2">
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-base font-semibold text-foreground">{title}</h3>
          <span
            className={`shrink-0 rounded px-2 py-0.5 font-mono text-[10px] font-bold ${
              isAvailable
                ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                : "bg-amber-500/10 text-amber-800 dark:text-amber-300"
            }`}
          >
            {status}
          </span>
        </div>
        <p className="text-xs leading-relaxed text-muted">{description}</p>
      </div>

      {notice && (
        <div className="rounded-lg border border-border bg-background p-2.5 text-[11px] text-muted">
          <span className="font-semibold text-foreground">Notice: </span>
          {notice}
        </div>
      )}
    </div>
  );
}

function FaqItem({ question, answer }: { question: string; answer: string }) {
  return (
    <details className="card group p-4 transition-colors open:bg-surface/50">
      <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-4 rounded-md text-sm font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/50 sm:text-base [&::-webkit-details-marker]:hidden">
        <span>{question}</span>
        <span
          aria-hidden="true"
          className="shrink-0 font-mono text-xs text-muted transition-transform group-open:rotate-180"
        >
          ▼
        </span>
      </summary>
      <p className="mt-3 border-t border-border pt-3 text-xs leading-relaxed text-muted sm:text-sm">
        {answer}
      </p>
    </details>
  );
}
