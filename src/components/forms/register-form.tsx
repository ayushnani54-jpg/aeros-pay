"use client";

import { useState } from "react";
import {
  submitAccountApplicationAction,
  completeApplicationActivationAction,
} from "@/actions/auth";
import { OFFICIAL_SUPPORT_EMAIL } from "@/lib/constants";

const REFERRAL_SOURCES = [
  "Instagram (@aerospay)",
  "WhatsApp Community / Group",
  "Friend or Citizen Referral",
  "Pixelized Games / Interdream",
  "Google Search",
  "Other",
] as const;

const DISPOSABLE_EMAIL_DOMAINS = new Set([
  "mailinator.com",
  "guerrillamail.com",
  "guerrillamail.org",
  "sharklasers.com",
  "10minutemail.com",
  "10minutemail.net",
  "tempmail.com",
  "temp-mail.org",
  "yopmail.com",
  "yopmail.fr",
  "trashmail.com",
  "throwawaymail.com",
  "getnada.com",
  "dispostable.com",
  "maildrop.cc",
  "mohmal.com",
  "fakeinbox.com",
  "mintemail.com",
  "tempail.com",
]);

function isDisposableEmail(email: string): boolean {
  const domain = email.trim().toLowerCase().split("@")[1];
  if (!domain) return false;
  return DISPOSABLE_EMAIL_DOMAINS.has(domain);
}

export function RegisterForm() {
  const [tab, setTab] = useState<"APPLY" | "ACTIVATE">("APPLY");
  const [appliedEmail, setAppliedEmail] = useState("");
  const [emailInput, setEmailInput] = useState("");
  const [codeInput, setCodeInput] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedModal, setSubmittedModal] = useState<string | null>(null);

  const disposableEmailBlocked = isDisposableEmail(emailInput);

  const handleApply = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const emailVal = String(formData.get("email") || "").trim().toLowerCase();
    if (isDisposableEmail(emailVal)) {
      setError("Disposable or burner email providers are not allowed. Please use a permanent email (Gmail, Outlook, iCloud, or custom domain).");
      return;
    }

    setPending(true);
    setError(null);
    setSubmittedModal(null);

    try {
      const result = await submitAccountApplicationAction(null, formData);
      setPending(false);
      if (!result.ok) {
        setError(result.error);
      } else {
        setAppliedEmail(emailVal);
        setSubmittedModal(
          result.message ??
            "Application submitted! You will receive your 6-digit access code within 24 hours (up to 48 hours if busy).",
        );
      }
    } catch {
      setPending(false);
      setError("Unable to submit your application right now. Please try again.");
    }
  };

  const handleActivate = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setPending(true);
    setError(null);

    const formData = new FormData(e.currentTarget);
    try {
      const result = await completeApplicationActivationAction(null, formData);
      if (result && !result.ok) {
        setPending(false);
        setError(result.error);
      }
    } catch {
      setPending(false);
      setError("Unable to activate your account right now. Please verify your code and try again.");
    }
  };

  return (
    <div className="space-y-4">
      <div
        role="tablist"
        aria-label="Registration steps"
        className="grid grid-cols-2 gap-2 rounded-lg border border-border bg-background p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={tab === "APPLY"}
          onClick={() => {
            setTab("APPLY");
            setError(null);
          }}
          className={`rounded-md px-2.5 py-2 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground ${
            tab === "APPLY"
              ? "bg-foreground text-background shadow-xs"
              : "text-muted hover:text-foreground"
          }`}
        >
          1. Apply for Account
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "ACTIVATE"}
          onClick={() => {
            setTab("ACTIVATE");
            setError(null);
          }}
          className={`rounded-md px-2.5 py-2 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground ${
            tab === "ACTIVATE"
              ? "bg-foreground text-background shadow-xs"
              : "text-muted hover:text-foreground"
          }`}
        >
          2. Enter 6-Digit Code
        </button>
      </div>

      {submittedModal && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-4 text-xs space-y-2"
        >
          <p className="font-bold text-emerald-700 dark:text-emerald-300 text-sm">
            Application Submitted
          </p>
          <p className="text-foreground leading-relaxed">{submittedModal}</p>
          <p className="text-muted">
            Once you receive your <strong>6-digit access code</strong> at{" "}
            <span className="font-mono font-semibold text-foreground break-all">{appliedEmail}</span>, switch
            to <strong>&ldquo;2. Enter 6-Digit Code&rdquo;</strong> to set your password and enter
            Aeros Pay.
          </p>
          <button
            type="button"
            onClick={() => {
              setSubmittedModal(null);
              setTab("ACTIVATE");
            }}
            className="btn btn-primary text-xs px-3 py-1.5"
          >
            I Have My 6-Digit Code
          </button>
        </div>
      )}

      {tab === "APPLY" ? (
        <form onSubmit={handleApply} className="space-y-3.5">
          <div className="rounded-lg border border-border bg-background p-3 text-xs text-muted">
            Disposable/burner email providers are blocked. No password is sent over email—you set
            your password after receiving your 6-digit access code.
          </div>

          <div>
            <label htmlFor="email" className="mb-1 block text-xs font-medium">
              Working Email (Gmail / Outlook / iCloud) <span className="text-danger">*</span>
            </label>
            <input
              id="email"
              name="email"
              type="email"
              value={emailInput}
              onChange={(e) => {
                setEmailInput(e.target.value);
                if (error) setError(null);
              }}
              aria-invalid={disposableEmailBlocked || undefined}
              aria-describedby={disposableEmailBlocked ? "email-disposable-error" : undefined}
              className="input text-sm"
              placeholder="you@gmail.com"
              required
              autoComplete="email"
            />
            {disposableEmailBlocked && (
              <p id="email-disposable-error" role="alert" className="mt-1 text-xs font-medium text-danger">
                Disposable email domains are blocked. Please use a permanent email address.
              </p>
            )}
          </div>

          <div>
            <label htmlFor="username" className="mb-1 block text-xs font-medium">
              Desired Username <span className="text-danger">*</span>
            </label>
            <input
              id="username"
              name="username"
              className="input text-sm"
              placeholder="citizen_name"
              required
              minLength={3}
              maxLength={24}
              pattern="[a-zA-Z0-9_]+"
              autoComplete="username"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="phoneNumber" className="mb-1 block text-xs font-medium">
                Phone / WhatsApp <span className="text-muted">(Optional)</span>
              </label>
              <input
                id="phoneNumber"
                name="phoneNumber"
                type="tel"
                className="input text-sm"
                placeholder="+91..."
              />
              <p className="mt-0.5 text-[11px] text-muted">For Aeros Pay event &amp; group updates.</p>
            </div>
            <div>
              <label htmlFor="instagramHandle" className="mb-1 block text-xs font-medium">
                Instagram Handle <span className="text-muted">(Optional)</span>
              </label>
              <input
                id="instagramHandle"
                name="instagramHandle"
                className="input text-sm"
                placeholder="@yourhandle"
              />
            </div>
          </div>

          <div>
            <label htmlFor="referralSource" className="mb-1 block text-xs font-medium">
              What led you here? <span className="text-danger">*</span>
            </label>
            <select id="referralSource" name="referralSource" className="input text-sm" required>
              <option value="">Select an option...</option>
              {REFERRAL_SOURCES.map((src) => (
                <option key={src} value={src}>
                  {src}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="referralDetail" className="mb-1 block text-xs font-medium">
              Tell us a bit more <span className="text-muted">(Optional)</span>
            </label>
            <textarea
              id="referralDetail"
              name="referralDetail"
              rows={2}
              maxLength={400}
              className="input text-sm"
              placeholder="Who invited you or what you want to build/trade on Aeros Pay..."
            />
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-lg border border-danger/30 bg-[var(--danger-bg)] p-2.5 text-xs font-medium text-danger"
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={pending || disposableEmailBlocked}
            className="btn btn-primary w-full text-sm"
          >
            {pending ? "Submitting Application..." : "Submit Application"}
          </button>

          <p className="text-center text-[11px] text-muted">
            Questions? Email{" "}
            <a href={`mailto:${OFFICIAL_SUPPORT_EMAIL}`} className="underline text-foreground">
              {OFFICIAL_SUPPORT_EMAIL}
            </a>
          </p>
        </form>
      ) : (
        <form onSubmit={handleActivate} className="space-y-3.5">
          <div>
            <label htmlFor="act-email" className="mb-1 block text-xs font-medium">
              Application Email
            </label>
            <input
              id="act-email"
              name="email"
              type="email"
              defaultValue={appliedEmail}
              className="input text-sm"
              placeholder="you@gmail.com"
              required
              autoComplete="email"
            />
          </div>

          <div>
            <label htmlFor="act-code" className="mb-1 block text-xs font-medium">
              6-Digit Access Code
            </label>
            <input
              id="act-code"
              name="code"
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value.replace(/\D/g, "").slice(0, 6))}
              className="input font-mono text-center text-lg tracking-widest"
              placeholder="123456"
              required
              minLength={6}
              maxLength={6}
              pattern="[0-9]{6}"
              inputMode="numeric"
              autoComplete="one-time-code"
            />
          </div>

          <div>
            <label htmlFor="act-password" className="mb-1 block text-xs font-medium">
              Create Your Password (min 8 chars)
            </label>
            <input
              id="act-password"
              name="password"
              type="password"
              className="input text-sm"
              required
              minLength={8}
              autoComplete="new-password"
            />
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-lg border border-danger/30 bg-[var(--danger-bg)] p-2.5 text-xs font-medium text-danger"
            >
              {error}
            </p>
          )}

          <button type="submit" disabled={pending} className="btn btn-primary w-full text-sm">
            {pending ? "Activating Account..." : "Activate & Enter Aeros Pay"}
          </button>
        </form>
      )}
    </div>
  );
}
