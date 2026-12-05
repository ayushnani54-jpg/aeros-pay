import type { Metadata } from "next";
import Link from "next/link";
import { AEROS_FAQS } from "@/lib/faq-data";
import { APP_NAME, getCanonicalBaseUrl } from "@/lib/constants";
import { AerosLogo } from "@/components/logo";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { HamburgerMenu } from "@/components/v6/hamburger-menu";
import { getCurrentUser } from "@/lib/auth";

export const metadata: Metadata = {
  title: `Frequently Asked Questions — ${APP_NAME} (Aerospay)`,
  description:
    "Top answers and deep-level guides covering Aeros Pay (Aerospay): whole-number virtual integer Aeros, Friends, Notifications, Email Verification, Aeros Media, Marketplace, and Synthetic Market.",
  keywords: [
    "Aeros Pay FAQ",
    "Aerospay help",
    "AerosPay questions",
    "Aeros wallet guide",
    "Pixelized Games promo codes",
  ],
  alternates: { canonical: "/faq" },
  openGraph: {
    type: "website",
    url: "/faq",
    title: `Frequently Asked Questions — ${APP_NAME} (Aerospay)`,
    description:
      "Answers covering Aeros Pay (Aerospay): integer Aeros, instant signup, Friends, Marketplace, Android app, and security.",
  },
};

export default async function FaqPage() {
  const user = await getCurrentUser().catch(() => null);
  const topFaqs = AEROS_FAQS.filter((f) => f.isTopRelevant);
  const categories = Array.from(
    new Set(AEROS_FAQS.filter((f) => !f.isTopRelevant).map((f) => f.category)),
  );
  const baseUrl = getCanonicalBaseUrl();
  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    url: `${baseUrl}/faq`,
    mainEntity: AEROS_FAQS.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.answer,
      },
    })),
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />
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

      <main className="mx-auto max-w-4xl space-y-8 px-4 py-8 sm:px-6">
        <div className="space-y-2">
          <span className="inline-flex rounded-full border border-border bg-surface px-3 py-1 text-xs font-medium text-muted">
            Help Center &amp; Knowledge Base
          </span>
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
            Frequently Asked Questions
          </h1>
          <p className="text-sm text-muted">
            Most relevant answers at the top, followed by deep-level guides covering every feature
            of {APP_NAME}.
          </p>
        </div>

        {/* Top Relevant FAQs */}
        <section className="space-y-3">
          <h2 className="text-sm font-bold uppercase tracking-wider text-muted">
            Top Relevant Questions
          </h2>
          <div className="space-y-3">
            {topFaqs.map((faq, index) => (
              <details
                key={faq.id}
                open={index === 0}
                className="card group p-4 open:border-foreground/30"
              >
                <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-3 rounded-md font-semibold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/50 [&::-webkit-details-marker]:hidden">
                  <span>{faq.question}</span>
                  <span
                    aria-hidden="true"
                    className="shrink-0 text-xs text-muted transition-transform group-open:rotate-180"
                  >
                    ▼
                  </span>
                </summary>
                <p className="mt-2.5 text-sm leading-relaxed text-muted">{faq.answer}</p>
              </details>
            ))}
          </div>
        </section>

        {/* Deep-Level FAQs by Category */}
        <section className="space-y-6">
          <h2 className="text-sm font-bold uppercase tracking-wider text-muted">
            In-Depth Feature Guides
          </h2>
          {categories.map((cat) => (
            <div key={cat} className="space-y-2.5">
              <h3 className="text-base font-bold text-foreground">{cat}</h3>
              <div className="space-y-2">
                {AEROS_FAQS.filter((f) => !f.isTopRelevant && f.category === cat).map((faq) => (
                  <details key={faq.id} className="card group p-4">
                    <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-3 rounded-md text-sm font-semibold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/50 [&::-webkit-details-marker]:hidden">
                      <span>{faq.question}</span>
                      <span
                        aria-hidden="true"
                        className="shrink-0 text-xs text-muted transition-transform group-open:rotate-180"
                      >
                        ▼
                      </span>
                    </summary>
                    <p className="mt-2 text-sm leading-relaxed text-muted">{faq.answer}</p>
                  </details>
                ))}
              </div>
            </div>
          ))}
        </section>

        <div className="card flex flex-wrap items-center justify-between gap-4 bg-surface/60 p-5">
          <div>
            <p className="font-semibold">Still have a question or found a bug?</p>
            <p className="text-xs text-muted">
              Reach out for Help &amp; Support, Feedback, Improvement Requests, or Bug Reports.
            </p>
          </div>
          <Link
            href="/support"
            className="btn btn-primary inline-flex min-h-[44px] items-center text-sm"
          >
            Contact &amp; Support
          </Link>
        </div>
      </main>
    </div>
  );
}
