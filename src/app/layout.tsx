import type { Metadata, Viewport } from "next";
import "./globals.css";
import { APP_NAME, getCanonicalBaseUrl } from "@/lib/constants";
import { PwaRegister } from "@/components/offline/pwa-register";
import { ThemeProvider } from "@/components/theme/theme-provider";
import { ReleaseUpdatePrompt } from "@/components/v6/release-update-prompt";

const baseUrl = getCanonicalBaseUrl();

export const metadata: Metadata = {
  metadataBase: new URL(baseUrl),
  applicationName: APP_NAME,
  title: {
    default: `${APP_NAME} (Aerospay) — Sovereign Virtual Economy & Digital Aeros Wallet`,
    template: `%s · ${APP_NAME} (Aerospay)`,
  },
  description:
    "Aeros Pay (Aerospay) is a private, closed-loop sovereign virtual economy — hold and transfer whole-number Aeros, redeem Pixelized Games promo codes, manage corporate accounts, and settle marketplace orders.",
  keywords: [
    "Aeros Pay",
    "Aerospay",
    "AerosPay",
    "AeroPay",
    "Aero pay",
    "Aeros wallet",
    "Aeros digital currency",
    "Aeros Pay app",
    "Aeros Pay APK",
    "Aerospay login",
    "Aerospay register",
    "Pixelized Games promo codes",
    "sovereign virtual economy",
    "closed-loop digital ledger",
    "digital marketplace escrow",
  ],
  authors: [{ name: APP_NAME }],
  creator: APP_NAME,
  publisher: APP_NAME,
  category: "finance",
  referrer: "origin-when-cross-origin",
  formatDetection: {
    telephone: false,
    email: false,
    address: false,
  },
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "/",
    siteName: `${APP_NAME} (Aerospay)`,
    title: `${APP_NAME} (Aerospay) — Sovereign Virtual Economy & Digital Aeros Wallet`,
    description:
      "Hold and transfer integer Aeros, redeem Pixelized Games promo codes, run corporate accounts, and trade in a closed-loop sovereign virtual economy.",
    images: [
      {
        url: "/icons/icon-512.png",
        width: 512,
        height: 512,
        alt: "Aeros Pay (Aerospay) Official Logo",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: `${APP_NAME} (Aerospay) — Sovereign Virtual Economy`,
    description:
      "Hold and transfer integer Aeros, redeem Pixelized Games promo codes, and settle marketplace orders in Aeros Pay.",
    images: ["/icons/icon-512.png"],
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
  appleWebApp: {
    capable: true,
    title: APP_NAME,
    statusBarStyle: "black-translucent",
  },
  other: {
    "mobile-web-app-capable": "yes",
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#09090b" },
  ],
};

const themeScript = `
(function() {
  try {
    var saved = localStorage.getItem('aeros-theme') || 'system';
    var prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    var isDark = saved === 'dark' || (saved === 'system' && prefersDark);
    if (isDark) {
      document.documentElement.classList.add('dark');
      document.documentElement.setAttribute('data-theme', 'dark');
      document.documentElement.style.colorScheme = 'dark';
    } else {
      document.documentElement.classList.remove('dark');
      document.documentElement.removeAttribute('data-theme');
      document.documentElement.style.colorScheme = 'light';
    }
  } catch (e) {}
})();
`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="h-full antialiased" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-full flex flex-col overscroll-y-contain bg-background text-foreground transition-colors duration-150">
        <ThemeProvider>
          <PwaRegister />
          <ReleaseUpdatePrompt />
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
