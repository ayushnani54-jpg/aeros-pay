"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import {
  listPayeeDirectoryAction,
  payAction,
  quotePaymentAction,
  resolvePayeeAction,
  type PayeeDirectoryEntry,
  type PaymentQuote,
} from "@/actions/user";
import type { ResolvedPayee } from "@/lib/payments";
import { CURRENCY_NAME, MIN_TRANSACTION_AMOUNT } from "@/lib/constants";
import { PaymentSuccessSound } from "@/components/payment-sound";
import { PaymentBurstEffect } from "@/components/payment-burst";

type Step = "find" | "amount" | "confirm";
type FindMode = "search" | "browse";
type BrowseFilter = "all" | "people" | "companies";

/**
 * Pay screen — smooth Google Pay / Paytm / PhonePe style flow.
 *
 * - Auto-resolves `prefillRecipient` (from profile "Pay Now" links) directly
 *   into the centered Amount screen without forcing a redundant search step.
 * - Supports both "Search by @username" and "Browse manually" (scrollable
 *   Citizens & Companies directory).
 * - Shows Tax & Breakdown at the top of the Confirm screen.
 * - Plays the compact theme-aware Air-Burst animation and PaymentSuccessSound
 *   simultaneously the instant the server confirms the transaction.
 */
export function PayForm({
  walletLabel,
  walletHandle,
  balance,
  prefillRecipient,
}: {
  walletLabel: string;
  walletHandle: string;
  balance: number;
  prefillRecipient?: string;
}) {
  const normalizedPrefill = prefillRecipient?.trim().toLowerCase().replace(/^@/, "") ?? "";

  const [step, setStep] = useState<Step>("find");
  const [findMode, setFindMode] = useState<FindMode>("search");
  const [browseFilter, setBrowseFilter] = useState<BrowseFilter>("all");
  const [browseSearch, setBrowseSearch] = useState("");
  const [directory, setDirectory] = useState<PayeeDirectoryEntry[]>([]);
  const [directoryLoaded, setDirectoryLoaded] = useState(false);
  const [directoryLoading, setDirectoryLoading] = useState(false);

  const [recipient, setRecipient] = useState(normalizedPrefill);
  const [amount, setAmount] = useState<number | "">("");
  const [note, setNote] = useState("");
  const [toGovernment, setToGovernment] = useState(false);

  const [payee, setPayee] = useState<ResolvedPayee | null>(null);
  const [quote, setQuote] = useState<PaymentQuote | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [prefillResolving, setPrefillResolving] = useState(Boolean(normalizedPrefill));
  const [busy, startLookup] = useTransition();

  const [state, formAction, pending] = useActionState(payAction, null);
  const [dismissedTxRef, setDismissedTxRef] = useState<string | null>(null);
  const [attemptKey, setAttemptKey] = useState<string>(() =>
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random()}`,
  );

  const autoResolvedRef = useRef<string | null>(null);
  const parsedAmount = typeof amount === "number" && Number.isFinite(amount) ? amount : 0;

  // Auto-resolve when user tapped "Pay Now" on a citizen or company profile
  useEffect(() => {
    if (!normalizedPrefill || autoResolvedRef.current === normalizedPrefill) return;
    autoResolvedRef.current = normalizedPrefill;

    let cancelled = false;
    void resolvePayeeAction({ username: normalizedPrefill, toGovernment: false }).then((res) => {
      if (cancelled) return;
      setPrefillResolving(false);
      if (res.ok) {
        setPayee(res.data);
        setToGovernment(false);
        setRecipient(normalizedPrefill);
        setStep("amount");
      } else {
        setLookupError(res.error);
        setStep("find");
      }
    });
    return () => {
      cancelled = true;
    };
  }, [normalizedPrefill]);

  async function loadDirectory(filter: BrowseFilter, query: string) {
    setDirectoryLoading(true);
    try {
      const res = await listPayeeDirectoryAction({ filter, query });
      if (res.ok) {
        setDirectory(res.data);
        setDirectoryLoaded(true);
      }
    } finally {
      setDirectoryLoading(false);
    }
  }

  function switchFindMode(mode: FindMode) {
    setFindMode(mode);
    setLookupError(null);
    if (mode === "browse" && !directoryLoaded) {
      void loadDirectory(browseFilter, browseSearch);
    }
  }

  function reset() {
    if (state?.ok) {
      setDismissedTxRef(state.data.txRef);
    }
    setAttemptKey(
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random()}`,
    );
    setStep("find");
    setRecipient("");
    setAmount("");
    setNote("");
    setToGovernment(false);
    setPayee(null);
    setQuote(null);
    setLookupError(null);
  }

  function findPayee(asGovernment: boolean, overrideUsername?: string) {
    setLookupError(null);
    const targetUsername = (overrideUsername ?? recipient).trim().toLowerCase().replace(/^@/, "");
    startLookup(async () => {
      const result = await resolvePayeeAction({
        username: asGovernment ? "" : targetUsername,
        toGovernment: asGovernment,
      });
      if (result.ok) {
        setPayee(result.data);
        setToGovernment(asGovernment);
        if (!asGovernment) setRecipient(targetUsername);
        setStep("amount");
      } else {
        setPayee(null);
        setLookupError(result.error);
      }
    });
  }

  function getQuote() {
    setLookupError(null);
    startLookup(async () => {
      const result = await quotePaymentAction({
        username: toGovernment ? "" : recipient,
        toGovernment,
        amount: parsedAmount,
      });
      if (result.ok) {
        setQuote(result.data);
        setStep("confirm");
      } else {
        setQuote(null);
        setLookupError(result.error);
      }
    });
  }

  // --- receipt (server-confirmed only; air-burst + sound fire together) -----
  if (state?.ok && state.data.txRef !== dismissedTxRef) {
    return (
      <div className="card mx-auto max-w-md space-y-5 p-6 text-center" data-testid="payment-receipt">
        <PaymentSuccessSound key={state.data.txRef} />
        <PaymentBurstEffect key={`burst-${state.data.txRef}`} />

        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-success">
            Payment Successful
          </p>
          <p className="text-3xl font-bold tracking-tight tabular-nums text-foreground">
            {state.data.grossAmount.toLocaleString()}{" "}
            <span className="text-base font-medium text-muted">{CURRENCY_NAME}</span>
          </p>
          <p className="text-sm text-muted">
            Paid to <span className="font-medium text-foreground">{state.data.receiverLabel}</span>
            {state.data.receiverUsername ? ` (@${state.data.receiverUsername})` : ""}
          </p>
        </div>

        <div className="rounded-xl border border-border bg-surface p-4 text-left text-xs space-y-2">
          <div className="flex justify-between">
            <span className="text-muted">From</span>
            <span className="font-medium text-foreground">{state.data.senderLabel}</span>
          </div>
          {state.data.taxAmount > 0 && (
            <div className="flex justify-between">
              <span className="text-muted">Tax</span>
              <span className="font-medium text-foreground">
                {state.data.taxAmount.toLocaleString()} {CURRENCY_NAME}
              </span>
            </div>
          )}
          <div className="flex justify-between">
            <span className="text-muted">Recipient got</span>
            <span className="font-semibold text-foreground">
              {state.data.netAmount.toLocaleString()} {CURRENCY_NAME}
            </span>
          </div>
          <div className="flex justify-between border-t border-border pt-2">
            <span className="text-muted">Reference</span>
            <span className="font-mono text-foreground">{state.data.txRef}</span>
          </div>
        </div>

        <button className="btn btn-primary w-full py-2.5" onClick={reset}>
          Send another payment
        </button>
      </div>
    );
  }

  // --- resolving prefilled profile recipient --------------------------------
  if (prefillResolving) {
    return (
      <div className="card mx-auto max-w-md p-8 text-center space-y-2">
        <p className="text-sm font-medium text-foreground">Preparing payment for @{normalizedPrefill}…</p>
        <p className="text-xs text-muted">Loading recipient details</p>
      </div>
    );
  }

  // --- confirm (tax & breakdown shown at TOP) -------------------------------
  if (step === "confirm" && quote) {
    return (
      <form action={formAction} className="card mx-auto max-w-md space-y-5 p-6">
        <input type="hidden" name="recipientUsername" value={toGovernment ? "" : recipient} />
        <input type="hidden" name="amount" value={parsedAmount} />
        <input type="hidden" name="note" value={note} />
        <input type="hidden" name="toGovernment" value={toGovernment ? "1" : "0"} />
        <input type="hidden" name="idempotencyKey" value={attemptKey} />

        {/* Tax & Breakdown at the TOP */}
        <div className="rounded-xl border border-border bg-surface p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">
              Confirm &amp; Tax Summary
            </span>
            <span className="rounded-full border border-border bg-background px-2 py-0.5 text-[11px] font-medium text-foreground">
              Tax {(quote.taxRateBp / 100).toFixed(0)}%
            </span>
          </div>
          <dl className="space-y-1.5 text-sm pt-1">
            <div className="flex justify-between">
              <dt className="text-muted">You pay</dt>
              <dd className="font-semibold tabular-nums">
                {quote.grossAmount.toLocaleString()} {CURRENCY_NAME}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted">Tax ({(quote.taxRateBp / 100).toFixed(2)}%)</dt>
              <dd className="tabular-nums text-muted">
                {quote.taxAmount.toLocaleString()} {CURRENCY_NAME}
              </dd>
            </div>
            <div className="flex justify-between border-t border-border pt-2 font-semibold text-foreground">
              <dt>Recipient receives</dt>
              <dd className="tabular-nums">
                {quote.netAmount.toLocaleString()} {CURRENCY_NAME}
              </dd>
            </div>
          </dl>
        </div>

        {/* Recipient Summary */}
        <div className="flex items-center gap-3 rounded-xl border border-border/70 px-4 py-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-foreground text-background text-sm font-bold">
            {quote.payee.label.slice(0, 2).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold text-foreground">{quote.payee.label}</p>
            <p className="truncate text-xs text-muted">
              {quote.payee.kind === "GOVERNMENT"
                ? "Official Treasury"
                : `@${quote.payee.username} · ${quote.payee.what}`}
            </p>
          </div>
        </div>

        <p className="text-center text-xs text-muted">
          From {walletLabel} ({walletHandle}){note ? ` · Note: "${note}"` : ""}
        </p>

        {state && !state.ok && (
          <p className="text-center text-sm text-danger" role="alert">
            {state.error}
          </p>
        )}

        <div className="flex gap-3">
          <button
            type="button"
            className="btn btn-secondary flex-1 py-2.5"
            onClick={() => setStep("amount")}
            disabled={pending}
          >
            Back
          </button>
          <button type="submit" className="btn btn-primary flex-1 py-2.5 font-semibold" disabled={pending}>
            {pending ? "Paying…" : `Pay ${quote.grossAmount.toLocaleString()} ${CURRENCY_NAME}`}
          </button>
        </div>
      </form>
    );
  }

  // --- amount (GPay / Paytm / PhonePe centered payment input) ---------------
  if (step === "amount" && payee) {
    const quickAmounts = [10, 50, 100, 500];

    return (
      <div className="card mx-auto max-w-md space-y-5 p-6">
        {/* Recipient Header */}
        <div
          className="flex items-center justify-between gap-3 rounded-xl border border-border bg-surface px-3.5 py-2.5"
          data-testid="resolved-payee"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-foreground text-background text-xs font-bold">
              {payee.label.slice(0, 2).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-foreground">{payee.label}</p>
              <p className="truncate text-xs text-muted">
                {payee.kind === "GOVERNMENT" ? "Government Treasury" : `@${payee.username} · ${payee.what}`}
              </p>
            </div>
          </div>
          <button
            type="button"
            className="shrink-0 text-xs font-medium text-muted hover:text-foreground underline"
            onClick={() => {
              setPayee(null);
              setQuote(null);
              setStep("find");
            }}
          >
            Change
          </button>
        </div>

        {/* Centered Amount Input */}
        <div className="py-3 text-center space-y-2">
          <label htmlFor="amount" className="block text-xs font-medium uppercase tracking-wider text-muted">
            Enter Amount ({CURRENCY_NAME})
          </label>
          <div className="flex items-baseline justify-center gap-2">
            <input
              id="amount"
              type="number"
              inputMode="numeric"
              autoFocus
              className="w-44 bg-transparent text-center text-4xl font-bold tracking-tight tabular-nums text-foreground outline-none placeholder:text-muted/40"
              placeholder="0"
              min={MIN_TRANSACTION_AMOUNT}
              step={1}
              value={amount}
              onChange={(e) =>
                setAmount(e.target.value === "" ? "" : Math.floor(Number(e.target.value)))
              }
            />
          </div>
          <p className="text-xs text-muted">
            Balance: <span className="font-semibold text-foreground">{balance.toLocaleString()} {CURRENCY_NAME}</span>
          </p>

          {/* Quick-add chips */}
          <div className="flex flex-wrap justify-center gap-2 pt-2">
            {quickAmounts.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => setAmount((prev) => (typeof prev === "number" ? prev + chip : chip))}
                className="rounded-full border border-border bg-surface px-3 py-1 text-xs font-medium text-foreground hover:bg-surface-hover transition-colors"
              >
                +{chip}
              </button>
            ))}
          </div>
        </div>

        {/* Optional Note */}
        <div>
          <input
            id="note"
            className="input text-center text-sm"
            maxLength={200}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Add a note (optional)"
          />
        </div>

        {parsedAmount > balance && (
          <p className="text-center text-xs text-danger">That is more than this wallet holds.</p>
        )}
        {lookupError && (
          <p className="text-center text-sm text-danger" role="alert">
            {lookupError}
          </p>
        )}

        <button
          type="button"
          className="btn btn-primary w-full py-2.5 font-semibold"
          disabled={busy || parsedAmount < MIN_TRANSACTION_AMOUNT || parsedAmount > balance}
          onClick={getQuote}
        >
          {busy ? "Calculating…" : "Continue"}
        </button>
      </div>
    );
  }

  // --- find (Search by username OR Browse/Scroll manually) -----------------
  return (
    <div className="card mx-auto max-w-md space-y-4 p-6">
      <div className="flex items-center justify-between rounded-xl bg-surface px-3.5 py-2.5 text-xs">
        <span className="truncate text-muted">
          From <span className="font-medium text-foreground">{walletLabel}</span>
        </span>
        <span className="shrink-0 font-semibold text-foreground tabular-nums">
          {balance.toLocaleString()} {CURRENCY_NAME}
        </span>
      </div>

      {/* Mode Switch: Search vs Browse */}
      <div className="grid grid-cols-2 rounded-lg border border-border bg-surface p-1 text-xs font-medium">
        <button
          type="button"
          onClick={() => switchFindMode("search")}
          className={`rounded-md py-1.5 transition-colors ${
            findMode === "search"
              ? "bg-foreground text-background shadow-sm"
              : "text-muted hover:text-foreground"
          }`}
        >
          Find by Search
        </button>
        <button
          type="button"
          onClick={() => switchFindMode("browse")}
          className={`rounded-md py-1.5 transition-colors ${
            findMode === "browse"
              ? "bg-foreground text-background shadow-sm"
              : "text-muted hover:text-foreground"
          }`}
        >
          Scroll &amp; Select
        </button>
      </div>

      {findMode === "search" ? (
        <div className="space-y-3">
          <div>
            <label htmlFor="recipientUsername" className="mb-1.5 block text-sm font-medium">
              Who are you paying?
            </label>
            <input
              id="recipientUsername"
              className="input"
              placeholder="Enter @username (citizen or company)"
              value={recipient}
              onChange={(e) => setRecipient(e.target.value.trim().toLowerCase().replace(/^@/, ""))}
              onKeyDown={(e) => {
                if (e.key === "Enter" && recipient.length > 0) {
                  e.preventDefault();
                  findPayee(false);
                }
              }}
            />
          </div>

          {lookupError && (
            <p className="text-sm text-danger" role="alert">
              {lookupError}
            </p>
          )}

          <div className="flex gap-2">
            <button
              type="button"
              className="btn btn-primary flex-1"
              disabled={busy || recipient.length === 0}
              onClick={() => findPayee(false)}
            >
              {busy ? "Finding…" : "Continue"}
            </button>
            <button
              type="button"
              className="btn btn-secondary flex-1"
              disabled={busy}
              onClick={() => findPayee(true)}
            >
              Pay Government
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex gap-2">
            <input
              type="search"
              value={browseSearch}
              onChange={(e) => {
                setBrowseSearch(e.target.value);
                void loadDirectory(browseFilter, e.target.value);
              }}
              placeholder="Filter name or @username..."
              className="input min-w-0 flex-1 py-1.5 text-xs"
            />
          </div>

          <div className="flex gap-1.5 text-xs">
            {(["all", "people", "companies"] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => {
                  setBrowseFilter(f);
                  void loadDirectory(f, browseSearch);
                }}
                className={`rounded-full border px-3 py-1 capitalize transition-colors ${
                  browseFilter === f
                    ? "border-foreground bg-foreground text-background"
                    : "border-border bg-surface text-muted hover:text-foreground"
                }`}
              >
                {f === "all" ? "All" : f === "people" ? "Citizens" : "Companies"}
              </button>
            ))}
          </div>

          {lookupError && (
            <p className="text-sm text-danger" role="alert">
              {lookupError}
            </p>
          )}

          <div className="max-h-64 divide-y divide-border overflow-y-auto rounded-xl border border-border">
            {directoryLoading && directory.length === 0 ? (
              <p className="p-4 text-center text-xs text-muted">Loading recipients…</p>
            ) : directory.length === 0 ? (
              <p className="p-4 text-center text-xs text-muted">No matching recipients found.</p>
            ) : (
              directory.map((entry) => (
                <button
                  key={`${entry.kind}-${entry.username}`}
                  type="button"
                  disabled={busy}
                  onClick={() => findPayee(false, entry.username)}
                  className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left hover:bg-surface transition-colors"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-foreground">{entry.label}</p>
                    <p className="truncate text-xs text-muted">
                      @{entry.username} · {entry.sublabel}
                    </p>
                  </div>
                  <span className="shrink-0 text-xs font-medium text-muted">Select →</span>
                </button>
              ))
            )}
          </div>

          <button
            type="button"
            className="btn btn-secondary w-full text-xs"
            disabled={busy}
            onClick={() => findPayee(true)}
          >
            Pay the Government Treasury
          </button>
        </div>
      )}
    </div>
  );
}
