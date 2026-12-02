import type { Metadata } from "next";
import "./globals.css";
import { APP_NAME } from "@/lib/constants";
import { PwaRegister } from "@/components/offline/pwa-register";
import { ThemeProvider } from "@/components/theme/theme-provider";
import { ReleaseUpdatePrompt } from "@/components/v6/release-update-prompt";

export const metadata: Metadata = {
  title: {
    default: APP_NAME,
    template: `%s · ${APP_NAME}`,
  },
  description:
    "Aeros Pay is a private, closed-loop virtual economy for a small community — hold and transfer Aeros digitally.",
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
