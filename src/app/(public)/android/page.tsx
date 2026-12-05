import type { Metadata } from "next";
import Link from "next/link";
import { AerosLogo } from "@/components/logo";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { HamburgerMenu } from "@/components/v6/hamburger-menu";
import { getCurrentUser } from "@/lib/auth";
import { APP_NAME, getCanonicalBaseUrl } from "@/lib/constants";
import { CURRENT_PLATFORM_VERSION } from "@/lib/platform-version";

export const metadata: Metadata = {
  title: `Android App (.APK) — ${APP_NAME} (Aerospay)`,
  description:
    "Download the official Aeros Pay Android app (.APK). Uses the live Aeros Pay platform with automatic updates, encrypted sessions, and whole-number Aeros transfers.",
  alternates: { canonical: "/android" },
};

/**
 * Single source of truth for the official signed Android APK release.
 * Remains null until the signed APK is uploaded to GitHub Releases and verified.
 */
const ANDROID_APK_RELEASE: {
  version: string;
  packageId: string;
  downloadUrl: string | null;
} = {
  version: CURRENT_PLATFORM_VERSION,
  packageId: "app.vercel.aerospay",
  downloadUrl: "/downloads/AerosPay.apk",
};

export default async function AndroidDownloadPage() {
  const user = await getCurrentUser().catch(() => null);
  const isAvailable = Boolean(ANDROID_APK_RELEASE.downloadUrl);
  const baseUrl = getCanonicalBaseUrl();
  const mobileAppJsonLd = {
    "@context": "https://schema.org",
    "@type": "MobileApplication",
    name: `${APP_NAME} (Aerospay)`,
    alternateName: ["Aerospay", "AerosPay"],
    operatingSystem: "Android",
    applicationCategory: "FinanceApplication",
    softwareVersion: ANDROID_APK_RELEASE.version,
    downloadUrl: `${baseUrl}/downloads/AerosPay.apk`,
    url: `${baseUrl}/android`,
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "USD",
    },
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(mobileAppJsonLd) }}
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

      <main className="mx-auto max-w-3xl space-y-6 px-4 py-8 sm:px-6">
        <div className="space-y-2">
          <span className="inline-flex rounded-full border border-border bg-surface px-3 py-1 text-xs font-medium text-muted">
            Official Android App
          </span>
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
            {APP_NAME} for Android
          </h1>
          <p className="text-sm text-muted">
            Install {APP_NAME} directly on your Android phone. The app connects directly to the live{" "}
            {APP_NAME} platform so your balance, messages, marketplace orders, and new features stay
            automatically up to date without needing frequent APK reinstalls.
          </p>
        </div>

        {/* App Card */}
        <section className="rounded-2xl border border-border bg-surface p-6 space-y-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-border bg-background p-2">
                <AerosLogo size={36} />
              </div>
              <div>
                <h2 className="text-lg font-bold tracking-tight">{APP_NAME}</h2>
                <p className="text-xs text-muted">
                  Version {ANDROID_APK_RELEASE.version} · Package{" "}
                  <span className="font-mono">{ANDROID_APK_RELEASE.packageId}</span>
                </p>
              </div>
            </div>

            {isAvailable && ANDROID_APK_RELEASE.downloadUrl ? (
              <a
                href={ANDROID_APK_RELEASE.downloadUrl}
                download="AerosPay.apk"
                className="inline-flex items-center justify-center rounded-xl bg-foreground px-5 py-3 text-sm font-semibold text-background transition hover:opacity-90 active:scale-[0.98]"
              >
                Download Android App (.APK)
              </a>
            ) : (
              <span className="inline-flex items-center justify-center rounded-xl border border-border bg-background px-4 py-2.5 text-xs font-semibold text-muted">
                Signed APK Pending Release
              </span>
            )}
          </div>

          <div className="rounded-xl border border-border bg-background p-4 text-xs text-muted space-y-1.5">
            <p className="font-semibold text-foreground">Important Requirements</p>
            <ul className="list-disc space-y-1 pl-4">
              <li>
                <strong>Internet connection required:</strong> {APP_NAME} operates live against the
                sovereign ledger and requires an active internet connection for logins, transfers,
                and marketplace activity.
              </li>
              <li>
                <strong>Android install permission:</strong> Because this APK is distributed
                directly rather than through Google Play, Android may ask you to allow
                installation from your browser or file manager (&ldquo;Install unknown apps&rdquo;).
              </li>
            </ul>
          </div>
        </section>

        {/* Installation Instructions */}
        <section className="rounded-2xl border border-border bg-surface p-6 space-y-3">
          <h2 className="text-base font-bold tracking-tight">How to Install on Android</h2>
          <ol className="list-decimal space-y-2 pl-5 text-sm text-muted">
            <li>
              Tap <strong>Download Android App (.APK)</strong> above when available to save the
              signed installer to your device.
            </li>
            <li>Open the downloaded `.apk` file from your browser downloads or Files app.</li>
            <li>
              If prompted, tap <strong>Settings</strong> and enable{" "}
              <strong>Allow from this source</strong> for your browser or file manager, then go
              back and tap <strong>Install</strong>.
            </li>
            <li>
              Launch <strong>{APP_NAME}</strong> from your home screen and sign in with your
              existing {APP_NAME} account.
            </li>
          </ol>
        </section>

        <div className="flex flex-wrap items-center gap-4 text-xs text-muted">
          <Link href="/" className="hover:text-foreground">
            &larr; Back to Home
          </Link>
          <Link href="/faq" className="hover:text-foreground">
            Read FAQs
          </Link>
          <Link href="/support" className="hover:text-foreground">
            Contact Support
          </Link>
        </div>
      </main>
    </div>
  );
}
