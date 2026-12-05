"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AerosLogo } from "./logo";
import { govLogoutAction } from "@/actions/auth";

const PRIMARY_NAV = [
  { href: "/gov", label: "Dashboard" },
  { href: "/gov/users", label: "Citizens" },
  { href: "/gov/codes", label: "Codes & Apps" },
  { href: "/gov/treasury", label: "Treasury & Tax", matchPrefix: "/gov/tax" },
  { href: "/gov/companies", label: "Companies" },
  { href: "/gov/notices", label: "Notices & Warnings" },
  { href: "/gov/control-room", label: "Control Room" },
];

const MORE_GROUPS = [
  {
    title: "Commerce & Finance",
    items: [
      { href: "/gov/tax", label: "Tax & Policy" },
      { href: "/gov/issuance", label: "Issuance" },
      { href: "/gov/payments", label: "Payments" },
      { href: "/gov/transactions", label: "Transactions" },
      { href: "/gov/loans", label: "Loans" },
      { href: "/gov/sales", label: "Company Sales" },
      { href: "/gov/contracts", label: "Contracts" },
      { href: "/gov/promotions", label: "Promotions" },
      { href: "/gov/refunds", label: "Refunds" },
      { href: "/gov/ip", label: "IP Complaints" },
    ],
  },
  {
    title: "System & Integrations",
    items: [
      { href: "/gov/pixelized-gems", label: "Pixelized Gems" },
      { href: "/gov/notices", label: "Notices & Warnings" },
      { href: "/gov/support", label: "Support Desk" },
      { href: "/gov/updates", label: "Updates" },
      { href: "/gov/archive", label: "Archive Center" },
      { href: "/gov/retention", label: "Retention" },
      { href: "/gov/audit", label: "Audit Log" },
      { href: "/gov/health", label: "System Health" },
      { href: "/gov/exports", label: "Exports" },
    ],
  },
];

function isActive(pathname: string, href: string): boolean {
  if (href === "/gov") return pathname === "/gov";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function GovNavbar({ alerts = 0 }: { alerts?: number }) {
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);

  useEffect(() => {
    if (!moreOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMoreOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [moreOpen]);

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-2 min-w-0">
          <AerosLogo size={24} />
          <span className="font-semibold tracking-tight truncate">Government Panel</span>
          {alerts > 0 && (
            <span className="badge badge-suspended ml-1 shrink-0">{alerts} alerts</span>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => setMoreOpen((v) => !v)}
            className="btn btn-secondary min-h-[44px] sm:min-h-[36px] text-xs sm:text-sm"
            aria-expanded={moreOpen}
            aria-controls="gov-all-sections-drawer"
          >
            All Sections {moreOpen ? "▲" : "▾"}
          </button>
          <form action={govLogoutAction}>
            <button type="submit" className="btn btn-secondary text-xs sm:text-sm">
              Log out
            </button>
          </form>
        </div>
      </div>

      <nav aria-label="Government navigation" className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4 pb-2 sm:px-6">
        {PRIMARY_NAV.map((item) => {
          const active =
            isActive(pathname, item.href) ||
            (item.matchPrefix ? isActive(pathname, item.matchPrefix) : false);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`inline-flex min-h-[44px] sm:min-h-[32px] items-center whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium sm:text-sm ${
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

      {moreOpen && (
        <div id="gov-all-sections-drawer" className="max-h-[calc(100dvh-7rem)] overflow-y-auto border-t border-border bg-background px-4 py-4 shadow-lg sm:px-6">
          <div className="mx-auto grid max-w-6xl gap-5 sm:grid-cols-2">
            {MORE_GROUPS.map((group) => (
              <div key={group.title} className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-muted">
                  {group.title}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {group.items.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMoreOpen(false)}
                      aria-current={isActive(pathname, item.href) ? "page" : undefined}
                      className={`inline-flex min-h-[44px] sm:min-h-[32px] items-center rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                        isActive(pathname, item.href)
                          ? "border-foreground bg-foreground text-background"
                          : "border-border bg-surface text-foreground hover:border-foreground/40"
                      }`}
                    >
                      {item.label}
                    </Link>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </header>
  );
}
