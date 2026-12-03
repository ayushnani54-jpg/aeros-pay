import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/db/client";
import { users } from "@/db/schema";
import { count } from "drizzle-orm";
import { APP_NAME, CURRENCY_NAME, OFFICIAL_SUPPORT_EMAIL } from "@/lib/constants";
import { AerosLogo } from "@/components/logo";
import { ThemeToggle } from "@/components/theme/theme-toggle";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: `Economy & Market Preview · ${APP_NAME}`,
  description:
    "Explore a surface-level preview of the Aeros Pay sovereign virtual economy, marketplace templates, and synthetic market index before applying for an account.",
};

const TEMPLATE_MARKETPLACE = [
  {
    title: "UI/UX Design Sprint Package",
    category: "Digital Services",
    price: 450,
    duration: "14d listing",
    seller: "Template Studio",
  },
  {
    title: "AI Workflow Automation Audit",
    category: "Engineering",
    price: 800,
    duration: "30d listing",
    seller: "Template Labs",
  },
  {
    title: "Video Editing & Motion Pack",
    category: "Creator Assets",
    price: 250,
    duration: "7d listing",
    seller: "Template Media",
  },
];

const TEMPLATE_MEDIA = [
  {
    handle: "@template_builder",
    time: "Sample Post",
    body: "Settled my first milestone contract in whole-number Aeros with zero platform fees.",
  },
  {
    handle: "@template_designer",
    time: "Sample Post",
    body: "Listed a new UI kit on the Marketplace—escrow protects both buyer and seller.",
  },
];

export default async function PublicPreviewPage() {
  let activeCitizensCount = 0;
  try {
    const [row] = await db.select({ c: count() }).from(users);
    activeCitizensCount = row?.c ?? 0;
  } catch {
    activeCitizensCount = 0;
  }

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <header className="sticky top-0 z-40 border-b border-border bg-background/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-3 sm:px-6 sm:py-4">
          <Link href="/" className="flex shrink-0 items-center gap-2 sm:gap-3">
            <AerosLogo size={30} />
            <span className="text-base font-bold tracking-tight whitespace-nowrap sm:text-lg">
              {APP_NAME}
            </span>
          </Link>
          <div className="flex items-center gap-2 sm:gap-3">
            <ThemeToggle />
            <Link href="/login" className="btn btn-secondary whitespace-nowrap text-xs px-2.5 py-1.5 sm:px-3">
              Sign In
            </Link>
            <Link href="/register" className="btn btn-primary whitespace-nowrap text-xs px-3 py-1.5 sm:px-3.5">
              <span className="sm:hidden">Apply</span>
              <span className="hidden sm:inline">Apply for Full Access</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-10 px-4 py-8 sm:px-6 sm:py-10">
        <section className="card p-5 sm:p-8 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <span className="badge badge-active">READ-ONLY SURFACE PREVIEW</span>
              <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                Explore {APP_NAME} Without an Account
              </h1>
              <p className="text-sm text-muted max-w-2xl">
                This preview uses template examples and aggregate counters only. No private citizen
                wallets, balances, or live ledger records are exposed publicly.
              </p>
            </div>
            <div className="w-full sm:w-auto rounded-xl border border-border bg-background px-5 py-3 text-center">
              <p className="text-xs text-muted uppercase tracking-wider">Registered Citizens</p>
              <p className="text-2xl font-bold font-mono">{activeCitizensCount.toLocaleString()}</p>
            </div>
          </div>

          <div className="flex flex-wrap gap-3 pt-2">
            <Link href="/register" className="btn btn-primary text-sm">
              Create Account for Full Access
            </Link>
            <a
              href={`mailto:${OFFICIAL_SUPPORT_EMAIL}?subject=Aeros%20Pay%20Question`}
              className="btn btn-secondary max-w-full text-center text-xs sm:text-sm break-all sm:break-normal"
            >
              Ask a Question ({OFFICIAL_SUPPORT_EMAIL})
            </a>
          </div>
        </section>

        <section className="grid gap-6 md:grid-cols-3">
          <div className="card p-5 space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted">
              Sample Market Index (AMI)
            </p>
            <p className="text-2xl font-bold font-mono">124 {CURRENCY_NAME}</p>
            <p className="text-xs text-muted">
              Template preview of the deterministic synthetic index. Full trading requires an
              activated citizen account.
            </p>
          </div>
          <div className="card p-5 space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted">
              Closed-Loop Ledger
            </p>
            <p className="text-2xl font-bold font-mono">0 Decimals</p>
            <p className="text-xs text-muted">
              Strictly whole-number integer {CURRENCY_NAME} conserved across Citizens, Companies,
              and Treasury.
            </p>
          </div>
          <div className="card p-5 space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted">
              Escrow &amp; Jobs
            </p>
            <p className="text-2xl font-bold font-mono">Atomic Lock</p>
            <p className="text-xs text-muted">
              Marketplace orders, freelance contracts, and corporate payroll settle inside
              row-locked transactions.
            </p>
          </div>
        </section>

        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold">Marketplace Preview (Template Listings)</h2>
            <span className="text-xs text-muted">Sample templates only</span>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {TEMPLATE_MARKETPLACE.map((item) => (
              <div key={item.title} className="card p-5 flex flex-col justify-between space-y-4">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] text-muted">
                    <span>{item.category}</span>
                    <span>{item.duration}</span>
                  </div>
                  <h3 className="font-semibold text-foreground">{item.title}</h3>
                  <p className="text-xs text-muted">Listed by {item.seller}</p>
                </div>
                <div className="flex items-center justify-between border-t border-border pt-3">
                  <span className="font-mono font-bold">
                    {item.price} {CURRENCY_NAME}
                  </span>
                  <Link href="/register" className="btn btn-secondary text-xs px-3 py-1">
                    Join to Order
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold">Aeros Media Preview (Template Feed)</h2>
            <span className="text-xs text-muted">7-day ephemeral social feed</span>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            {TEMPLATE_MEDIA.map((post) => (
              <div key={post.handle} className="card p-5 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono font-semibold">{post.handle}</span>
                  <span className="text-muted">{post.time}</span>
                </div>
                <p className="text-sm text-foreground">{post.body}</p>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
