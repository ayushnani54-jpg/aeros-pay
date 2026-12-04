"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { AerosLogo } from "./logo";
import { logoutAction } from "@/actions/auth";
import { APP_NAME } from "@/lib/constants";
import { ThemeToggle } from "./theme/theme-toggle";
import { HamburgerMenu } from "./v6/hamburger-menu";

/**
 * Navigation. Clean visual language supporting light & dark themes.
 * Reflects V6.3 feature governance with Notification Bell + Hamburger Menu.
 */

type NavItem = { href: string; label: string; icon: IconName };
type IconName = "home" | "send" | "people" | "list" | "updates" | "profile" | "company";

const PRIMARY: NavItem[] = [
  { href: "/dashboard", label: "Home", icon: "home" },
  { href: "/pay", label: "Pay", icon: "send" },
  { href: "/market", label: "Marketplace & Jobs", icon: "list" },
  { href: "/games", label: "Games", icon: "updates" },
  { href: "/media", label: "Aeros Media", icon: "updates" },
  { href: "/people", label: "People", icon: "people" },
  { href: "/companies", label: "Companies", icon: "company" },
  { href: "/transactions", label: "Activity", icon: "list" },
  { href: "/support", label: "Support", icon: "updates" },
];

const PRIMARY_HREFS = new Set(PRIMARY.map((item) => item.href));

const SECONDARY: NavItem[] = [
  { href: "/games", label: "Games", icon: "updates" },
  { href: "/market", label: "Goods & Jobs", icon: "list" },
  { href: "/media", label: "Aeros Media", icon: "updates" },
  { href: "/support", label: "Support Desk", icon: "updates" },
  { href: "/refunds", label: "Refunds", icon: "updates" },
  { href: "/market/orders", label: "My Orders", icon: "list" },
  { href: "/market/contracts", label: "Contracts", icon: "updates" },
  { href: "/market/wanted", label: "Wanted", icon: "updates" },
  { href: "/market/leaderboard", label: "Leaderboard", icon: "list" },
  { href: "/notifications", label: "Notifications", icon: "updates" },
  { href: "/updates", label: "Updates", icon: "updates" },
  { href: "/profile", label: "Profile & Settings", icon: "profile" },
];

const MOBILE: NavItem[] = [
  { href: "/dashboard", label: "Home", icon: "home" },
  { href: "/pay", label: "Pay", icon: "send" },
  { href: "/market", label: "Market", icon: "list" },
  { href: "/media", label: "Media", icon: "updates" },
  { href: "/profile", label: "Profile", icon: "profile" },
];

function isActive(pathname: string, href: string): boolean {
  if (href === "/dashboard") return pathname === "/dashboard";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function UserNavbar({
  hasCompany = false,
  unreadCount = 0,
}: {
  hasCompany?: boolean;
  unreadCount?: number;
}) {
  const pathname = usePathname();

  const items = hasCompany
    ? [...PRIMARY, { href: "/my-company", label: "My Company", icon: "company" as IconName }]
    : PRIMARY;

  const mobileQuickLinks = hasCompany
    ? [{ href: "/my-company", label: "My Company", icon: "company" as IconName }, ...SECONDARY]
    : SECONDARY;

  const notificationsActive = isActive(pathname, "/notifications");

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-3 py-2 sm:px-6 sm:py-3">
        <Link href="/dashboard" className="flex min-w-0 shrink items-center gap-2">
          <span className="shrink-0">
            <AerosLogo size={26} />
          </span>
          <span className="truncate text-sm font-semibold tracking-tight sm:text-base">
            {APP_NAME}
          </span>
        </Link>

        <nav aria-label="Primary navigation" className="hidden items-center gap-1 overflow-x-auto lg:flex">
          {items.map((item) => {
            const active = isActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`whitespace-nowrap rounded-md px-2.5 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/50 ${
                  active
                    ? "bg-foreground text-background font-semibold"
                    : "text-muted hover:bg-surface hover:text-foreground"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <ThemeToggle />
          <Link
            href="/notifications"
            aria-label={unreadCount > 0 ? `Notifications (${unreadCount} unread)` : "Notifications"}
            aria-current={notificationsActive ? "page" : undefined}
            className={`relative inline-flex h-11 w-11 items-center justify-center rounded-lg border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/50 sm:h-9 sm:w-9 ${
              notificationsActive
                ? "border-foreground bg-foreground text-background"
                : "border-border bg-surface text-foreground hover:bg-surface/80"
            }`}
          >
            <svg
              width="17"
              height="17"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
              <path d="M13.73 21a2 2 0 0 1-3.46 0" />
            </svg>
            {unreadCount > 0 && (
              <span
                aria-hidden="true"
                className="absolute -right-1 -top-1 inline-flex min-w-[18px] items-center justify-center rounded-full bg-foreground px-1 py-0.5 text-[10px] font-bold leading-none text-background ring-2 ring-background"
              >
                {unreadCount > 99 ? "99+" : unreadCount}
              </span>
            )}
          </Link>
          <HamburgerMenu isAuthenticated hasCompany={hasCompany} />
          <form action={logoutAction} className="hidden sm:block">
            <button
              type="submit"
              className="btn btn-secondary px-2.5 py-1.5 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/50 sm:text-sm"
            >
              Log out
            </button>
          </form>
        </div>
      </div>

      {/* Scrollable sub-navigation row; hides duplicated primary links on lg desktop */}
      <nav
        aria-label="Quick links"
        className="mx-auto flex max-w-5xl gap-1.5 overflow-x-auto px-3 pb-2 sm:px-6"
      >
        {mobileQuickLinks.map((item) => {
          const active = isActive(pathname, item.href);
          const duplicatedOnDesktop = PRIMARY_HREFS.has(item.href);
          return (
            <Link
              key={item.href + item.label}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`inline-flex min-h-[36px] shrink-0 items-center whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/50 ${
                duplicatedOnDesktop ? "lg:hidden" : ""
              } ${
                active
                  ? "bg-foreground text-background font-semibold"
                  : "bg-surface text-muted hover:text-foreground"
              }`}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>
    </header>
  );
}

export function UserBottomNav({
  hasCompany = false,
  unreadCount = 0,
}: {
  hasCompany?: boolean;
  unreadCount?: number;
}) {
  const pathname = usePathname();
  void hasCompany;
  void unreadCount;

  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur sm:hidden"
    >
      <div className="grid grid-cols-5">
        {MOBILE.map((item) => {
          const active = isActive(pathname, item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`relative flex min-h-[52px] flex-col items-center justify-center gap-0.5 py-2 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-foreground/50 ${
                active ? "text-foreground font-semibold" : "text-muted hover:text-foreground"
              }`}
            >
              <NavIcon name={item.icon} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

function NavIcon({ name }: { name: IconName }) {
  const common = {
    width: 20,
    height: 20,
    viewBox: "0 0 24 24",
    fill: "none" as const,
    "aria-hidden": true as const,
  };

  switch (name) {
    case "home":
      return (
        <svg {...common}>
          <path d="M4 11.5 12 4l8 7.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M6 10v9h12v-9" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case "send":
      return (
        <svg {...common}>
          <path d="M4 12h15M13 6l6 6-6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case "people":
      return (
        <svg {...common}>
          <circle cx="9" cy="8" r="3" stroke="currentColor" strokeWidth="2" />
          <path d="M3 19c1.2-3.2 3.6-5 6-5s4.8 1.8 6 5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <path d="M16 6.5a3 3 0 0 1 0 5.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case "company":
      return (
        <svg {...common}>
          <path d="M4 20V8l6-3 6 3v12" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
          <path d="M16 20V11l4 2v7" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
          <path d="M8 12h4M8 16h4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case "list":
      return (
        <svg {...common}>
          <path d="M5 7h14M5 12h14M5 17h9" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case "updates":
      return (
        <svg {...common}>
          <path d="M6 4h9l4 4v12H6z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
          <path d="M9 12h6M9 16h6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    default:
      return (
        <svg {...common}>
          <circle cx="12" cy="8" r="3.2" stroke="currentColor" strokeWidth="2" />
          <path d="M5 20c1.5-4 4.5-6 7-6s5.5 2 7 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
  }
}
