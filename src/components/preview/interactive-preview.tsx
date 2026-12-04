"use client";

import { useState } from "react";
import Link from "next/link";
import { AerosLogo } from "@/components/logo";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { APP_NAME, CURRENCY_NAME } from "@/lib/constants";

type PreviewTab = "dashboard" | "payments" | "marketplace" | "companies" | "stocks" | "media";

const NAV_TABS: { id: PreviewTab; label: string; shortLabel: string }[] = [
  { id: "dashboard", label: "Wallet", shortLabel: "Wallet" },
  { id: "payments", label: "Payments", shortLabel: "Pay" },
  { id: "marketplace", label: "Marketplace", shortLabel: "Market" },
  { id: "companies", label: "Companies & Jobs", shortLabel: "Jobs" },
  { id: "stocks", label: "Stocks (AMI)", shortLabel: "Stocks" },
  { id: "media", label: "Aeros Media", shortLabel: "Media" },
];

const TEMPLATE_TXS = [
  {
    ref: "TX-TMP-9041",
    party: "@template_studio",
    type: "MARKETPLACE_ESCROW",
    direction: "out" as const,
    amount: 450,
    tax: 22,
    note: "Template UI Kit Escrow Release",
    time: "2h ago",
  },
  {
    ref: "TX-TMP-9038",
    party: "@template_labs",
    type: "JOB_PAYOUT",
    direction: "in" as const,
    amount: 800,
    tax: 0,
    note: "Template Milestone Bounty Completed",
    time: "6h ago",
  },
  {
    ref: "TX-TMP-9032",
    party: "@template_alex",
    type: "P2P_TRANSFER",
    direction: "in" as const,
    amount: 250,
    tax: 12,
    note: "Template P2P Settlement",
    time: "1d ago",
  },
];

const TEMPLATE_LISTINGS = [
  {
    id: "LST-01",
    title: "Template Design System Pack",
    category: "Digital Assets",
    seller: "@template_studio",
    price: 450,
    escrow: "Atomic Escrow",
    duration: "14d listing",
  },
  {
    id: "LST-02",
    title: "Template Automation Script",
    category: "Engineering",
    seller: "@template_labs",
    price: 800,
    escrow: "Atomic Escrow",
    duration: "30d listing",
  },
  {
    id: "LST-03",
    title: "Template Motion Graphics Bundle",
    category: "Creator Assets",
    seller: "@template_media",
    price: 250,
    escrow: "Atomic Escrow",
    duration: "7d listing",
  },
];

const TEMPLATE_JOBS = [
  {
    title: "Template Frontend Engineer",
    company: "Template Labs Ltd.",
    pay: 1200,
    type: "Escrowed Bounty",
    applicants: 4,
  },
  {
    title: "Template Product Designer",
    company: "Template Studio Co.",
    pay: 750,
    type: "Milestone Contract",
    applicants: 7,
  },
];

const TEMPLATE_STOCKS = [
  { symbol: "AMI", name: "Aeros Market Index (Template)", price: 124, change: "+4%", up: true },
  { symbol: "TMP-LAB", name: "Template Labs Corp.", price: 86, change: "+2%", up: true },
  { symbol: "TMP-STU", name: "Template Studio Inc.", price: 54, change: "-1%", up: false },
];

const TEMPLATE_CANDLES = [
  { t: "09:00", o: 112, h: 116, l: 110, c: 115 },
  { t: "10:00", o: 115, h: 119, l: 113, c: 114 },
  { t: "11:00", o: 114, h: 120, l: 114, c: 119 },
  { t: "12:00", o: 119, h: 122, l: 117, c: 118 },
  { t: "13:00", o: 118, h: 125, l: 118, c: 124 },
];

const TEMPLATE_POSTS = [
  {
    author: "@template_builder",
    tag: "Milestone",
    time: "1h ago",
    body: "Settled a template milestone contract in whole-number Aeros with atomic escrow protection.",
    likes: 14,
    tips: 25,
  },
  {
    author: "@template_designer",
    tag: "Marketplace",
    time: "4h ago",
    body: "Published a new template asset pack on the Marketplace. All settlements run through row-locked double-entry ledgers.",
    likes: 9,
    tips: 10,
  },
];

export function InteractivePreview({ activeCitizensCount }: { activeCitizensCount: number }) {
  const [tab, setTab] = useState<PreviewTab>("dashboard");
  const [demoBalance, setDemoBalance] = useState(2450);
  const [payTo, setPayTo] = useState("@template_studio");
  const [payAmount, setPayAmount] = useState("100");
  const [payNotice, setPayNotice] = useState<string | null>(null);
  const [selectedStock, setSelectedStock] = useState("AMI");
  const [marketNotice, setMarketNotice] = useState<string | null>(null);

  const handleDemoPay = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Math.floor(Number(payAmount));
    if (!Number.isFinite(amt) || amt < 1 || amt > demoBalance) {
      setPayNotice("Enter a valid whole-number Aeros amount within your template balance.");
      return;
    }
    setDemoBalance((b) => b - amt);
    setPayNotice(`Template preview: simulated sending ${amt.toLocaleString()} ${CURRENCY_NAME} to ${payTo}. Sign up to transact on the live ledger.`);
  };

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      {/* Top Banner */}
      <div className="border-b border-border bg-surface px-4 py-2 text-center text-xs">
        <span className="font-semibold">Interactive Template Preview</span> — Explore every Aeros Pay
        screen with sample template data ({activeCitizensCount.toLocaleString()} registered citizens on live platform).{" "}
        <Link href="/register" className="font-semibold underline text-foreground">
          Apply for Full Access →
        </Link>
      </div>

      {/* App-Parity Header */}
      <header className="sticky top-0 z-40 border-b border-border bg-background/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-3 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <Link href="/" className="flex shrink-0 items-center gap-2">
              <AerosLogo size={28} />
              <span className="text-base font-bold tracking-tight whitespace-nowrap">
                {APP_NAME}
              </span>
            </Link>
            <span className="badge badge-active hidden sm:inline-flex">TEMPLATE MODE</span>
          </div>

          <nav className="hidden md:flex items-center gap-1">
            {NAV_TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  tab === t.id
                    ? "bg-foreground text-background"
                    : "text-muted hover:bg-surface hover:text-foreground"
                }`}
              >
                {t.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Link href="/login" className="btn btn-secondary text-xs px-2.5 py-1.5">
              Sign In
            </Link>
            <Link href="/register" className="btn btn-primary text-xs px-3 py-1.5">
              Apply
            </Link>
          </div>
        </div>
      </header>

      {/* Main App-Parity Container */}
      <main className="mx-auto w-full max-w-5xl flex-1 px-3 pb-24 pt-5 sm:px-6 sm:pb-12 space-y-6">
        {/* Sub-nav pills for tablet/mobile */}
        <div className="flex md:hidden items-center gap-1.5 overflow-x-auto pb-1">
          {NAV_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium border ${
                tab === t.id
                  ? "bg-foreground text-background border-foreground"
                  : "bg-surface text-muted border-border"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* 1. WALLET / DASHBOARD */}
        {tab === "dashboard" && (
          <div className="space-y-6">
            <section className="card p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono text-muted">@template_citizen</span>
                  <span className="badge badge-active">ACTIVE MEMBER (TEMPLATE)</span>
                </div>
                <p className="text-3xl font-bold font-mono tracking-tight">
                  {demoBalance.toLocaleString()} {CURRENCY_NAME}
                </p>
                <p className="text-xs text-muted">
                  Whole-number integer balance · Zero decimals · Atomic double-entry ledger
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => setTab("payments")} className="btn btn-primary text-xs">
                  Send {CURRENCY_NAME}
                </button>
                <button type="button" onClick={() => setTab("marketplace")} className="btn btn-secondary text-xs">
                  Browse Marketplace
                </button>
                <button type="button" onClick={() => setTab("stocks")} className="btn btn-secondary text-xs">
                  Explore Stocks (AMI)
                </button>
              </div>
            </section>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="card p-4 space-y-1">
                <p className="text-xs text-muted uppercase tracking-wider">Template Company</p>
                <p className="text-base font-semibold">Template Studio Co.</p>
                <p className="text-xs text-muted">Corporate Wallet: 4,200 {CURRENCY_NAME}</p>
              </div>
              <div className="card p-4 space-y-1">
                <p className="text-xs text-muted uppercase tracking-wider">Template Index (AMI)</p>
                <p className="text-base font-semibold font-mono">124 {CURRENCY_NAME}</p>
                <p className="text-xs text-emerald-600 dark:text-emerald-400">+4% sample trend</p>
              </div>
              <div className="card p-4 space-y-1">
                <p className="text-xs text-muted uppercase tracking-wider">Escrow &amp; Contracts</p>
                <p className="text-base font-semibold">2 Active Templates</p>
                <p className="text-xs text-muted">Row-locked atomic settlement</p>
              </div>
            </div>

            <section className="card overflow-hidden">
              <div className="border-b border-border px-5 py-3 flex items-center justify-between">
                <h2 className="text-sm font-semibold">Recent Wallet Activity (Template)</h2>
                <button type="button" onClick={() => setTab("payments")} className="text-xs underline text-muted hover:text-foreground">
                  View all →
                </button>
              </div>
              <div className="divide-y divide-border">
                {TEMPLATE_TXS.map((tx) => (
                  <div key={tx.ref} className="px-5 py-3.5 flex items-center justify-between gap-4">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-sm">{tx.party}</span>
                        <span className="font-mono text-[10px] text-muted">{tx.ref}</span>
                      </div>
                      <p className="text-xs text-muted">{tx.note} · {tx.time}</p>
                    </div>
                    <div className="text-right">
                      <p className={`font-mono text-sm font-semibold ${tx.direction === "in" ? "text-emerald-600 dark:text-emerald-400" : "text-foreground"}`}>
                        {tx.direction === "in" ? "+" : "-"}{tx.amount.toLocaleString()} {CURRENCY_NAME}
                      </p>
                      {tx.tax > 0 && (
                        <p className="text-[10px] text-muted">Tax: {tx.tax} {CURRENCY_NAME}</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* 2. PAYMENTS & TRANSFERS */}
        {tab === "payments" && (
          <div className="grid gap-6 md:grid-cols-2">
            <section className="card p-5 space-y-4">
              <div>
                <h2 className="text-base font-semibold">Send {CURRENCY_NAME} (Template Simulator)</h2>
                <p className="text-xs text-muted">
                  Try a simulated instant transfer. Real transfers use atomic transaction locks and idempotency protection.
                </p>
              </div>
              <form onSubmit={handleDemoPay} className="space-y-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Recipient Handle</label>
                  <input
                    type="text"
                    value={payTo}
                    onChange={(e) => setPayTo(e.target.value)}
                    className="input text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Amount (Whole-number {CURRENCY_NAME})
                  </label>
                  <input
                    type="number"
                    min={1}
                    step={1}
                    value={payAmount}
                    onChange={(e) => setPayAmount(e.target.value)}
                    className="input text-sm font-mono"
                  />
                </div>
                <button type="submit" className="btn btn-primary w-full text-sm">
                  Simulate Instant Transfer
                </button>
              </form>
              {payNotice && (
                <p className="rounded-lg border border-border bg-surface p-3 text-xs text-foreground">
                  {payNotice}
                </p>
              )}
            </section>

            <section className="card p-5 space-y-3">
              <h2 className="text-base font-semibold">Ledger Statement (Template)</h2>
              <div className="divide-y divide-border">
                {TEMPLATE_TXS.map((tx) => (
                  <div key={tx.ref} className="py-3 flex items-center justify-between text-xs">
                    <div>
                      <p className="font-semibold text-foreground">{tx.party}</p>
                      <p className="text-muted font-mono">{tx.type} · {tx.ref}</p>
                    </div>
                    <span className="font-mono font-semibold">
                      {tx.direction === "in" ? "+" : "-"}{tx.amount} {CURRENCY_NAME}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* 3. MARKETPLACE & ESCROW */}
        {tab === "marketplace" && (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-semibold">Public Marketplace (Template Listings)</h2>
                <p className="text-xs text-muted">
                  Buyers lock {CURRENCY_NAME} in atomic escrow; funds release to the seller upon verified delivery.
                </p>
              </div>
              <Link href="/register" className="btn btn-primary text-xs">
                Join to Trade &amp; List
              </Link>
            </div>
            <div className="grid gap-4 md:grid-cols-3">
              {TEMPLATE_LISTINGS.map((item) => (
                <div key={item.id} className="card p-5 flex flex-col justify-between space-y-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs text-muted">
                      <span>{item.category}</span>
                      <span>{item.duration}</span>
                    </div>
                    <h3 className="font-semibold text-foreground">{item.title}</h3>
                    <p className="text-xs text-muted">Seller: {item.seller}</p>
                  </div>
                  <div className="flex items-center justify-between pt-3 border-t border-border">
                    <span className="font-mono font-bold text-sm">
                      {item.price.toLocaleString()} {CURRENCY_NAME}
                    </span>
                    <span className="badge badge-active">{item.escrow}</span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 4. COMPANIES & JOBS */}
        {tab === "companies" && (
          <div className="grid gap-6 md:grid-cols-2">
            <section className="card p-5 space-y-3">
              <h2 className="text-base font-semibold">Registered Companies (Template)</h2>
              <p className="text-xs text-muted">
                Citizens can register companies, manage multi-member corporate wallets, and issue itemized invoices.
              </p>
              <div className="rounded-lg border border-border p-4 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-sm">Template Studio Co.</span>
                  <span className="badge badge-active">VERIFIED</span>
                </div>
                <p className="text-xs text-muted">@template_studio · Corporate Balance: 4,200 {CURRENCY_NAME}</p>
              </div>
              <div className="rounded-lg border border-border p-4 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-sm">Template Labs Ltd.</span>
                  <span className="badge badge-active">VERIFIED</span>
                </div>
                <p className="text-xs text-muted">@template_labs · Corporate Balance: 9,150 {CURRENCY_NAME}</p>
              </div>
            </section>

            <section className="card p-5 space-y-3">
              <h2 className="text-base font-semibold">Citizen Jobs &amp; Bounties (Template)</h2>
              <p className="text-xs text-muted">
                Wages are escrowed upfront by the hiring company and paid out automatically upon completion.
              </p>
              {TEMPLATE_JOBS.map((job) => (
                <div key={job.title} className="rounded-lg border border-border p-4 flex items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-sm">{job.title}</p>
                    <p className="text-xs text-muted">{job.company} · {job.type}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-mono font-bold text-sm">{job.pay} {CURRENCY_NAME}</p>
                    <p className="text-[10px] text-muted">{job.applicants} applicants</p>
                  </div>
                </div>
              ))}
            </section>
          </div>
        )}

        {/* 5. STOCKS / SYNTHETIC MARKET (TEMPLATE) */}
        {tab === "stocks" && (
          <div className="space-y-6">
            <section className="card p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="text-[10px] font-mono uppercase tracking-wider text-muted">
                    Template Market Preview
                  </span>
                  <h2 className="text-lg font-semibold">
                    {TEMPLATE_STOCKS.find((s) => s.symbol === selectedStock)?.name}
                  </h2>
                </div>
                <div className="flex gap-2">
                  {TEMPLATE_STOCKS.map((s) => (
                    <button
                      key={s.symbol}
                      type="button"
                      onClick={() => setSelectedStock(s.symbol)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-mono border ${
                        selectedStock === s.symbol
                          ? "bg-foreground text-background border-foreground"
                          : "bg-surface text-muted border-border"
                      }`}
                    >
                      {s.symbol} · {s.price}
                    </button>
                  ))}
                </div>
              </div>

              {/* Clean SVG Candlestick Chart Preview */}
              <div className="rounded-xl border border-border bg-surface/40 p-4">
                <svg viewBox="0 0 500 160" className="w-full h-44" role="img" aria-label="Template Candlestick Chart">
                  {TEMPLATE_CANDLES.map((c, idx) => {
                    const x = 60 + idx * 90;
                    const scaleY = (v: number) => 145 - (v - 105) * 6;
                    const top = scaleY(Math.max(c.o, c.c));
                    const bottom = scaleY(Math.min(c.o, c.c));
                    const isUp = c.c >= c.o;
                    return (
                      <g key={c.t}>
                        <line
                          x1={x}
                          y1={scaleY(c.h)}
                          x2={x}
                          y2={scaleY(c.l)}
                          stroke="currentColor"
                          strokeOpacity={0.45}
                          strokeWidth={2}
                        />
                        <rect
                          x={x - 14}
                          y={top}
                          width={28}
                          height={Math.max(6, bottom - top)}
                          rx={3}
                          fill={isUp ? "#10b981" : "#ef4444"}
                        />
                        <text
                          x={x}
                          y={156}
                          textAnchor="middle"
                          fontSize="10"
                          fill="currentColor"
                          opacity={0.6}
                        >
                          {c.t}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <p className="text-xs text-muted">
                  Whole-number synthetic index preview. Independent LONG &amp; SHORT positions with structured leverage.
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setMarketNotice(`Template preview: simulated LONG order on ${selectedStock}. Create an account to access the live terminal.`)}
                    className="btn btn-primary text-xs"
                  >
                    Simulate LONG
                  </button>
                  <button
                    type="button"
                    onClick={() => setMarketNotice(`Template preview: simulated SHORT order on ${selectedStock}. Create an account to access the live terminal.`)}
                    className="btn btn-secondary text-xs"
                  >
                    Simulate SHORT
                  </button>
                </div>
              </div>
              {marketNotice && (
                <p className="rounded-lg border border-border bg-surface p-3 text-xs text-foreground">
                  {marketNotice}
                </p>
              )}
            </section>
          </div>
        )}

        {/* 6. AEROS MEDIA */}
        {tab === "media" && (
          <section className="space-y-4">
            <div>
              <h2 className="text-lg font-semibold">Aeros Media Stream (Template Posts)</h2>
              <p className="text-xs text-muted">
                Text-only citizen discourse with mentions, threading, and direct {CURRENCY_NAME} tips.
              </p>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              {TEMPLATE_POSTS.map((post) => (
                <div key={post.author} className="card p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-semibold">{post.author}</span>
                    <span className="text-xs text-muted">{post.tag} · {post.time}</span>
                  </div>
                  <p className="text-sm text-foreground leading-relaxed">{post.body}</p>
                  <div className="flex items-center gap-4 pt-2 border-t border-border text-xs text-muted">
                    <span>♥ {post.likes} Likes</span>
                    <span>⚡ {post.tips} {CURRENCY_NAME} Tipped</span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>

      {/* Mobile App-Parity Bottom Nav */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 flex md:hidden items-center justify-around border-t border-border bg-background/95 backdrop-blur-md px-2 py-2">
        {NAV_TABS.slice(0, 5).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-2 py-1 text-[11px] font-medium rounded-md ${
              tab === t.id ? "text-foreground font-bold bg-surface" : "text-muted"
            }`}
          >
            {t.shortLabel}
          </button>
        ))}
      </nav>
    </div>
  );
}

