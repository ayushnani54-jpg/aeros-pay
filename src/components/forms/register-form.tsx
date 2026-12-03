"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  submitAccountApplicationAction,
  completeApplicationActivationAction,
} from "@/actions/auth";
import { OFFICIAL_SUPPORT_EMAIL } from "@/lib/constants";
import {
  getBlockedEmailDomainReason,
  isBlockedEmailDomain,
} from "@/lib/email-blocklist";
import { submitToWeb3FormsClient } from "@/lib/web3forms-client";

const REFERRAL_SOURCES = [
  "Instagram (@aerospay)",
  "Intridium Community",
  "Friend or Citizen Referral",
  "Pixelized Games",
  "Google Search",
  "Other",
] as const;

function isNextRedirectError(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "digest" in err &&
    typeof (err as { digest?: unknown }).digest === "string" &&
    (err as { digest: string }).digest.startsWith("NEXT_REDIRECT")
  );
}

export function RegisterForm(props: { web3FormsKey?: string }) {
  const router = useRouter();
  const [tab, setTab] = useState<"APPLY" | "ACTIVATE">("APPLY");
  const [appliedEmail, setAppliedEmail] = useState("");
  const [emailInput, setEmailInput] = useState("");
  const [activateEmail, setActivateEmail] = useState("");
  const [activateUsername, setActivateUsername] = useState("");
  const [codeInput, setCodeInput] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedModal, setSubmittedModal] = useState<string | null>(null);

  const applyEmailBlockReason = getBlockedEmailDomainReason(emailInput);
  const activateEmailBlockReason = getBlockedEmailDomainReason(activateEmail);

  const handleApply = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (pending) return;

    const form = e.currentTarget;
    const formData = new FormData(form);
    const emailVal = String(formData.get("email") || "").trim().toLowerCase();
    const domainCheck = isBlockedEmailDomain(emailVal);
    if (domainCheck.blocked) {
      setError(
        domainCheck.reason ??
          "Disposable or burner email providers are not allowed. Please use a permanent email (Gmail, Outlook, iCloud, or custom domain).",
      );
      return;
    }

    setPending(true);
    setError(null);
    setSubmittedModal(null);

    try {
      const result = await submitAccountApplicationAction(null, formData);
      if (!result.ok) {
        setPending(false);
        setError(result.error);
      } else {
        if (props.web3FormsKey && result.data.web3Message) {
          await submitToWeb3FormsClient({
            accessKey: props.web3FormsKey,
            subject: result.data.web3Subject,
            fromName: result.data.web3FromName,
            email: result.data.email,
            message: result.data.web3Message,
          });
        }
        setPending(false);
        form.reset();
        setEmailInput("");
        setAppliedEmail(emailVal);
        setActivateEmail(emailVal);
        setSubmittedModal(
          result.message ??
            "Application submitted! You will receive your 8-digit access code within 24 hours (up to 48 hours if busy).",
        );
      }
    } catch {
      setPending(false);
      setError("Unable to submit your application right now. Please try again.");
    }
  };

  const handleActivate = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (pending) return;

    const formData = new FormData(e.currentTarget);
    const emailVal = String(formData.get("email") || "").trim().toLowerCase();
    const domainCheck = isBlockedEmailDomain(emailVal);
    if (domainCheck.blocked) {
      setError(domainCheck.reason ?? "Email domain is not permitted.");
      return;
    }

    setPending(true);
    setError(null);

    try {
      const result = await completeApplicationActivationAction(null, formData);
      if (!result.ok) {
        setPending(false);
        setError(result.error);
        return;
      }
      // Keep `pending` true during navigation to prevent button flicker or double-submit.
      router.push(result.data?.redirectTo ?? "/dashboard");
      router.refresh();
    } catch (err) {
      if (isNextRedirectError(err)) {
        throw err;
      }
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
          id="tab-apply"
          type="button"
          role="tab"
          aria-selected={tab === "APPLY"}
          aria-controls="panel-apply"
          disabled={pending}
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
          id="tab-activate"
          type="button"
          role="tab"
          aria-selected={tab === "ACTIVATE"}
          aria-controls="panel-activate"
          disabled={pending}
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
          2. Enter 8-Digit Code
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
            Once you receive your <strong>8-digit access code</strong> at{" "}
            <span className="font-mono font-semibold text-foreground break-all">{appliedEmail}</span>, switch
            to <strong>&ldquo;2. Enter 8-Digit Code&rdquo;</strong> to set your password and enter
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
            I Have My 8-Digit Code
          </button>
        </div>
      )}

      {tab === "APPLY" ? (
        <form
          id="panel-apply"
          role="tabpanel"
          aria-labelledby="tab-apply"
          onSubmit={handleApply}
          onChange={() => {
            if (error) setError(null);
          }}
          className="space-y-3.5"
        >
          <div className="rounded-lg border border-border bg-background p-3 text-xs text-muted">
            Disposable/burner email providers are blocked. No password is sent over email—you set
            your password after receiving your 8-digit access code.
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
              onChange={(e) => setEmailInput(e.target.value)}
              aria-invalid={Boolean(applyEmailBlockReason) || undefined}
              aria-describedby={applyEmailBlockReason ? "email-disposable-error" : undefined}
              className="input text-sm"
              placeholder="you@gmail.com"
              required
              autoComplete="email"
            />
            {applyEmailBlockReason && (
              <p id="email-disposable-error" role="alert" className="mt-1 text-xs font-medium text-danger">
                {applyEmailBlockReason}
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
              title="3 to 24 characters: letters, numbers, and underscores only"
              aria-describedby="apply-username-hint"
              autoComplete="username"
            />
            <p id="apply-username-hint" className="mt-0.5 text-[11px] text-muted">
              3–24 characters: letters, numbers, and underscores only.
            </p>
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
                autoComplete="tel"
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
            disabled={pending || Boolean(applyEmailBlockReason)}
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
        <form
          id="panel-activate"
          role="tabpanel"
          aria-labelledby="tab-activate"
          onSubmit={handleActivate}
          onChange={() => {
            if (error) setError(null);
          }}
          className="space-y-3.5"
        >
          <div>
            <label htmlFor="act-email" className="mb-1 block text-xs font-medium">
              Application / Account Email <span className="text-danger">*</span>
            </label>
            <input
              id="act-email"
              name="email"
              type="email"
              value={activateEmail}
              onChange={(e) => setActivateEmail(e.target.value)}
              aria-invalid={Boolean(activateEmailBlockReason) || undefined}
              aria-describedby={activateEmailBlockReason ? "act-email-blocked-error" : undefined}
              className="input text-sm"
              placeholder="you@gmail.com"
              required
              autoComplete="email"
            />
            {activateEmailBlockReason && (
              <p id="act-email-blocked-error" role="alert" className="mt-1 text-xs font-medium text-danger">
                {activateEmailBlockReason}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="act-username" className="mb-1 block text-xs font-medium">
              Desired Username{" "}
              <span className="text-muted">(Optional — only for direct codes without an application)</span>
            </label>
            <input
              id="act-username"
              name="username"
              value={activateUsername}
              onChange={(e) => setActivateUsername(e.target.value)}
              className="input text-sm"
              placeholder="citizen_name"
              minLength={3}
              maxLength={24}
              pattern="[a-zA-Z0-9_]+"
              title="3 to 24 characters: letters, numbers, and underscores only"
              aria-describedby="act-username-hint"
              autoComplete="username"
            />
            <p id="act-username-hint" className="mt-0.5 text-[11px] text-muted">
              Leave blank if you already submitted an application on Tab 1. 3–24 characters: letters, numbers, and underscores.
            </p>
          </div>

          <div>
            <label htmlFor="act-code" className="mb-1 block text-xs font-medium">
              8-Digit Access Code <span className="text-danger">*</span>
            </label>
            <input
              id="act-code"
              name="code"
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value.replace(/\D/g, "").slice(0, 8))}
              className="input font-mono text-center text-lg tracking-widest"
              placeholder="12345678"
              required
              minLength={8}
              maxLength={12}
              pattern="[0-9]{8}"
              inputMode="numeric"
              autoComplete="one-time-code"
            />
          </div>

          <div>
            <label htmlFor="act-password" className="mb-1 block text-xs font-medium">
              Create Your Password (min 8 chars) <span className="text-danger">*</span>
            </label>
            <div className="relative">
              <input
                id="act-password"
                name="password"
                type={showPassword ? "text" : "password"}
                className="input pr-14 text-sm"
                required
                minLength={8}
                autoComplete="new-password"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                aria-pressed={showPassword}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-medium text-muted hover:text-foreground"
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>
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
            disabled={pending || Boolean(activateEmailBlockReason)}
            className="btn btn-primary w-full text-sm"
          >
            {pending ? "Activating Account..." : "Activate & Enter Aeros Pay"}
          </button>
        </form>
      )}
    </div>
  );
}
