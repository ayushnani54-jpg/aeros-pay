import type { Metadata } from "next";
import "./globals.css";
import { APP_NAME, getCanonicalBaseUrl } from "@/lib/constants";
import { PwaRegister } from "@/components/offline/pwa-register";
import { ThemeProvider } from "@/components/theme/theme-provider";
import { ReleaseUpdatePrompt } from "@/components/v6/release-update-prompt";

const baseUrl = getCanonicalBaseUrl();

export const metadata: Metadata = {
  metadataBase: new URL(baseUrl),
  title: {
    default: `${APP_NAME} (Aerospay) — Sovereign Virtual Economy & Digital Aeros Wallet`,
    template: `%s · ${APP_NAME}`,
  },
  description:
    "Aeros Pay (Aerospay) is a private, closed-loop sovereign virtual economy — hold and transfer whole-number Aeros, redeem Pixelized Games promo codes, manage corporate accounts, and settle marketplace orders.",
  keywords: [
    "Aeros Pay",
    "Aerospay",
    "Aeros",
    "Aeros wallet",
    "Pixelized Games promo codes",
    "sovereign virtual economy",
    "closed-loop digital ledger",
    "digital marketplace escrow",
  ],
  authors: [{ name: APP_NAME }],
  creator: APP_NAME,
  publisher: APP_NAME,
  category: "finance",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "/",
    siteName: APP_NAME,
    title: `${APP_NAME} (Aerospay) — Sovereign Virtual Economy & Digital Aeros Wallet`,
    description:
      "Hold and transfer integer Aeros, redeem Pixelized Games promo codes, run corporate accounts, and trade in a closed-loop sovereign virtual economy.",
  },
  twitter: {
    card: "summary_large_image",
    title: `${APP_NAME} (Aerospay) — Sovereign Virtual Economy`,
    description:
      "Hold and transfer integer Aeros, redeem Pixelized Games promo codes, and settle marketplace orders in Aeros Pay.",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  verification: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION
    ? { google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION }
    : undefined,
  manifest: "/manifest.json",
};

export const viewport = {
  themeColor: "#ffffff",
};

const themeScript = `
(function() {
  try {
    document.documentElement.classList.remove('dark');
    document.documentElement.removeAttribute('data-theme');
    localStorage.setItem('aeros-theme', 'light');
  } catch (e) {}
})();
`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="h-full antialiased" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-full flex flex-col bg-background text-foreground transition-colors duration-150">
        <ThemeProvider>
          <PwaRegister />
          <ReleaseUpdatePrompt />
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
