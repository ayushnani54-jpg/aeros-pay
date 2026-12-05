"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { APP_NAME } from "@/lib/constants";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { logoutAction } from "@/actions/auth";

export function HamburgerMenu({
  isAuthenticated,
  hasCompany = false,
}: {
  isAuthenticated: boolean;
  hasCompany?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const pathname = usePathname();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    void Promise.resolve().then(() => setMounted(true));
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => setOpen(false));
  }, [pathname]);

  useEffect(() => {
    if (!open) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setOpen(false);
        requestAnimationFrame(() => triggerRef.current?.focus());
        return;
      }

      if (e.key === "Tab" && drawerRef.current) {
        const focusables = drawerRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])',
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];

        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const closeDrawer = () => {
    setOpen(false);
    requestAnimationFrame(() => triggerRef.current?.focus());
  };

  const drawer =
    open && mounted
      ? createPortal(
          <div className="fixed inset-0 z-[100] flex h-[100dvh] justify-end bg-black/60 backdrop-blur-sm">
            <div
              className="fixed inset-0"
              onClick={closeDrawer}
              aria-hidden="true"
            />
            <aside
              ref={drawerRef}
              id="aeros-hamburger-drawer"
              role="dialog"
              aria-modal="true"
              aria-labelledby="aeros-hamburger-title"
              className="relative z-10 flex h-full w-[85vw] max-w-xs flex-col overflow-y-auto border-l border-border bg-background p-5 shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-border pb-3">
                <span
                  id="aeros-hamburger-title"
                  className="font-bold tracking-tight text-foreground"
                >
                  {APP_NAME} Menu
                </span>
                <div className="flex items-center gap-2">
                  <ThemeToggle />
                  <button
                    ref={closeRef}
                    type="button"
                    onClick={closeDrawer}
                    aria-label="Close menu"
                    className="inline-flex h-11 w-11 items-center justify-center rounded-md border border-border text-muted transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/50 sm:h-9 sm:w-9"
                  >
                    <svg
                      width="16"
                      height="16"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M18 6 6 18" />
                      <path d="m6 6 12 12" />
                    </svg>
                  </button>
                </div>
              </div>

              <nav aria-label="Menu navigation" className="mt-4 flex-1 space-y-5 text-sm">
                {isAuthenticated ? (
                  <div className="space-y-1">
                    <p className="px-2.5 text-[11px] font-bold uppercase tracking-wider text-muted">
                      Platform
                    </p>
                    <MenuLink href="/dashboard" label="Home & Wallet" onClose={closeDrawer} />
                    <MenuLink href="/pay" label="Send Payment" onClose={closeDrawer} />
                    <MenuLink href="/people" label="People & Friends" onClose={closeDrawer} />
                    <MenuLink href="/media" label="Aeros Media" onClose={closeDrawer} />
                    <MenuLink href="/market" label="Marketplace & Jobs" onClose={closeDrawer} />
                    <MenuLink href="/games" label="Games Hub" onClose={closeDrawer} />
                    <MenuLink href="/transactions" label="Activity & Ledger" onClose={closeDrawer} />
                    <MenuLink href="/notifications" label="Notifications & Updates" onClose={closeDrawer} />
                    <MenuLink href="/notices" label="Notices & Warnings" onClose={closeDrawer} />
                    {hasCompany && (
                      <MenuLink href="/my-company" label="My Company" onClose={closeDrawer} />
                    )}
                    <MenuLink href="/profile" label="Profile & Settings" onClose={closeDrawer} />
                  </div>
                ) : (
                  <div className="space-y-1">
                    <p className="px-2.5 text-[11px] font-bold uppercase tracking-wider text-muted">
                      Get Started
                    </p>
                    <MenuLink href="/" label="Home" onClose={closeDrawer} />
                    <MenuLink href="/preview" label="Interactive Preview" onClose={closeDrawer} />
                    <MenuLink href="/login" label="Sign In" onClose={closeDrawer} />
                    <MenuLink href="/register" label="Join Platform" onClose={closeDrawer} />
                  </div>
                )}

                <div className="space-y-1 border-t border-border pt-4">
                  <p className="px-2.5 text-[11px] font-bold uppercase tracking-wider text-muted">
                    Contact
                  </p>
                  <MenuLink href="/support?type=help" label="Help & Support" onClose={closeDrawer} />
                  <MenuLink href="/support?type=feedback" label="Feedback" onClose={closeDrawer} />
                  <MenuLink href="/support?type=improvement" label="Improvement Request" onClose={closeDrawer} />
                  <MenuLink href="/support?type=bug" label="Bug Issue" onClose={closeDrawer} />
                </div>

                <div className="space-y-1 border-t border-border pt-4">
                  <p className="px-2.5 text-[11px] font-bold uppercase tracking-wider text-muted">
                    FAQs &amp; Legal
                  </p>
                  <MenuLink href="/faq" label="FAQs (Top & Deep Guides)" onClose={closeDrawer} />
                  <MenuLink href="/terms" label="Terms & Conditions" onClose={closeDrawer} />
                  <MenuLink href="/privacy" label="Privacy & Policies" onClose={closeDrawer} />
                </div>

                {isAuthenticated && (
                  <div className="border-t border-border pt-4 sm:hidden">
                    <form action={logoutAction}>
                      <button
                        type="submit"
                        className="btn btn-secondary min-h-[44px] w-full text-sm"
                      >
                        Log out
                      </button>
                    </form>
                  </div>
                )}
              </nav>

              <div className="mt-6 border-t border-border pt-3 text-[11px] text-muted">
                {APP_NAME} • Closed-Loop Virtual Integer Economy
              </div>
            </aside>
          </div>,
          document.body,
        )
      : null;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open menu"
        aria-expanded={open}
        aria-controls="aeros-hamburger-drawer"
        aria-haspopup="dialog"
        className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-border bg-surface text-foreground transition-colors hover:bg-surface/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/50 sm:h-9 sm:w-9"
      >
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <line x1="3" y1="6" x2="21" y2="6" />
          <line x1="3" y1="12" x2="21" y2="12" />
          <line x1="3" y1="18" x2="21" y2="18" />
        </svg>
      </button>

      {drawer}
    </>
  );
}

function MenuLink({
  href,
  label,
  onClose,
}: {
  href: string;
  label: string;
  onClose: () => void;
}) {
  return (
    <Link
      href={href}
      onClick={onClose}
      className="flex min-h-[44px] items-center rounded-lg px-2.5 py-2 font-medium text-foreground transition-colors hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/50"
    >
      {label}
    </Link>
  );
}
