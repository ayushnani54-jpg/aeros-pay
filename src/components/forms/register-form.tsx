"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  v6InstantRegisterSendCodeAction,
  v6InstantRegisterVerifyAction,
  completeApplicationActivationAction,
} from "@/actions/auth";
import { getBlockedEmailDomainReason } from "@/lib/email-blocklist";
import { parseReferralLinkInput } from "@/lib/referral";

const IS_DEV = process.env.NODE_ENV !== "production";

function safeRedirectPath(raw: string | undefined): string {
  if (!raw || !/^\/(?:$|[^/\\\s\x00-\x1f])/.test(raw) || raw.includes("\\")) {
    return "/dashboard";
  }
  return raw;
}

export function RegisterForm({ initialRef = "" }: { initialRef?: string }) {
  const router = useRouter();
  const [mode, setMode] = useState<"INSTANT" | "INVITE_CODE">("INSTANT");
  const [step, setStep] = useState<"DETAILS" | "VERIFY">("DETAILS");

  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [refLinkInput, setRefLinkInput] = useState(() => {
    const cleaned = initialRef.toLowerCase().replace(/[^a-z0-9_]/g, "").slice(0, 24);
    return cleaned ? `/register?ref=${cleaned}` : "";
  });
  const parsedReferral = parseReferralLinkInput(refLinkInput);
  const refUsername = parsedReferral.ok ? parsedReferral.username : null;
  const refLinkError = !parsedReferral.ok ? parsedReferral.error : null;
  const codeInputRef = useRef<HTMLInputElement>(null);
  const [code, setCode] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [devCodeHint, setDevCodeHint] = useState<string | null>(null);

  // Secondary tab: Admin-issued 8-digit code
  const [adminEmail, setAdminEmail] = useState("");
  const [adminUsername, setAdminUsername] = useState("");
  const [adminCode, setAdminCode] = useState("");

  const emailBlockReason = mode === "INSTANT" ? getBlockedEmailDomainReason(email) : null;

  useEffect(() => {
    if (mode === "INSTANT" && step === "VERIFY") {
      codeInputRef.current?.focus();
    }
  }, [mode, step]);

  const handleSendInstantCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pending) return;
    setPending(true);
    setError(null);
    setInfoMsg(null);
    setDevCodeHint(null);

    const fd = new FormData();
    fd.set("username", username.trim().toLowerCase());
    fd.set("email", email.trim().toLowerCase());
    fd.set("password", password);

    const res = await v6InstantRegisterSendCodeAction(null, fd);
    setPending(false);

    if (!res.ok) {
      setError(res.error);
    } else {
      setStep("VERIFY");
      setInfoMsg(res.message ?? "8-digit verification code sent to your email.");
      if (IS_DEV && res.data.devCode) setDevCodeHint(res.data.devCode);
    }
  };

  const handleVerifyInstant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pending) return;
    setPending(true);
    setError(null);

    if (refLinkError) {
      setError(refLinkError);
      return;
    }

    const fd = new FormData();
    fd.set("username", username.trim().toLowerCase());
    fd.set("email", email.trim().toLowerCase());
    fd.set("password", password);
    fd.set("code", code.trim());
    fd.set("refLink", refLinkInput.trim());

    const res = await v6InstantRegisterVerifyAction(null, fd);
    setPending(false);

    if (!res.ok) {
      setError(res.error);
    } else {
      router.push(safeRedirectPath(res.data.redirectTo));
      router.refresh();
    }
  };

  const handleAdminActivate = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (pending) return;
    setPending(true);
    setError(null);

    const fd = new FormData(e.currentTarget);
    const res = await completeApplicationActivationAction(null, fd);
    setPending(false);

    if (!res.ok) {
      setError(res.error);
    } else {
      router.push(safeRedirectPath(res.data?.redirectTo));
      router.refresh();
    }
  };

  return (
    <div className="space-y-5">
      {refUsername && (
        <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300">
          Invited via referral link (<span className="font-mono font-bold">@{refUsername}</span>) — complete signup to
          unlock your invitation welcome allocation (when active).
        </div>
      )}

      <div className="flex gap-1.5 rounded-lg bg-surface p-1">
        <button
          type="button"
          aria-pressed={mode === "INSTANT"}
          onClick={() => {
            setMode("INSTANT");
            setError(null);
          }}
          className={`min-h-[44px] sm:min-h-[36px] flex-1 rounded-md py-1.5 text-xs font-semibold transition-colors ${
            mode === "INSTANT" ? "bg-foreground text-background" : "text-muted hover:text-foreground"
          }`}
        >
          Instant Email Signup
        </button>
        <button
          type="button"
          aria-pressed={mode === "INVITE_CODE"}
          onClick={() => {
            setMode("INVITE_CODE");
            setError(null);
          }}
          className={`min-h-[44px] sm:min-h-[36px] flex-1 rounded-md py-1.5 text-xs font-semibold transition-colors ${
            mode === "INVITE_CODE"
              ? "bg-foreground text-background"
              : "text-muted hover:text-foreground"
          }`}
        >
          Have an 8-Digit Code?
        </button>
      </div>

      {mode === "INSTANT" ? (
        step === "DETAILS" ? (
          <form onSubmit={handleSendInstantCode} className="space-y-4">
            <div>
              <label htmlFor="reg-username" className="block text-xs font-semibold uppercase text-muted mb-1">
                Username
              </label>
              <input
                id="reg-username"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))}
                placeholder="yourhandle"
                minLength={3}
                maxLength={24}
                className="input font-mono text-sm"
                required
              />
              <p className="mt-1 text-[11px] text-muted">3–24 lowercase letters, numbers, or underscores.</p>
            </div>

            <div>
              <label htmlFor="reg-email" className="block text-xs font-semibold uppercase text-muted mb-1">
                Email Address
              </label>
              <input
                id="reg-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@gmail.com"
                className="input text-sm"
                required
              />
              {emailBlockReason && (
                <p className="mt-1 text-xs text-danger">{emailBlockReason}</p>
              )}
            </div>

            <div>
              <label htmlFor="reg-password" className="block text-xs font-semibold uppercase text-muted mb-1">
                Password
              </label>
              <div className="relative">
                <input
                  id="reg-password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
                  minLength={8}
                  className="input pr-16 text-sm"
                  required
                />
                <button
                  type="button"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  aria-pressed={showPassword}
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-1 top-1/2 -translate-y-1/2 inline-flex min-h-[44px] min-w-[44px] items-center justify-center px-2 text-xs font-medium text-muted hover:text-foreground"
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="reg-ref" className="block text-xs font-semibold uppercase text-muted mb-1">
                Referral Link (Optional)
              </label>
              <input
                id="reg-ref"
                type="text"
                value={refLinkInput}
                onChange={(e) => setRefLinkInput(e.target.value)}
                placeholder="https://aerospay.vercel.app/register?ref=username"
                className="input font-mono text-sm"
              />
              {refLinkError ? (
                <p className="mt-1 text-xs text-danger">{refLinkError}</p>
              ) : (
                <p className="mt-1 text-[11px] text-muted">
                  Paste the full referral link shared by a citizen. Typing only a username will not grant the bonus.
                </p>
              )}
            </div>

            {error && (
              <p className="text-xs font-medium text-danger" role="alert">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={pending || Boolean(emailBlockReason) || Boolean(refLinkError)}
              className="btn btn-primary w-full text-sm"
            >
              {pending ? "Sending 8-Digit Code…" : "Send Instant Verification Code"}
            </button>
          </form>
        ) : (
          <form onSubmit={handleVerifyInstant} className="space-y-4">
            {infoMsg && (
              <div role="status" aria-live="polite" className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-300">
                {infoMsg}
                {IS_DEV && devCodeHint && (
                  <p className="mt-1 font-mono font-bold">Dev Code: {devCodeHint}</p>
                )}
              </div>
            )}

            <div>
              <label htmlFor="reg-code" className="block text-xs font-semibold uppercase text-muted mb-1">
                8-Digit Email Verification Code
              </label>
              <input
                ref={codeInputRef}
                id="reg-code"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 8))}
                placeholder="12345678"
                maxLength={8}
                minLength={8}
                className="input text-center font-mono text-lg tracking-widest"
                required
              />
              <p className="mt-1 text-[11px] text-muted">
                Expires in 10 minutes and is automatically erased after verification.
              </p>
            </div>

            {error && (
              <p className="text-xs font-medium text-danger" role="alert">
                {error}
              </p>
            )}

            <div className="flex gap-2">
              <button
                type="button"
                disabled={pending}
                onClick={() => {
                  setStep("DETAILS");
                  setError(null);
                }}
                className="btn btn-secondary flex-1 text-xs"
              >
                Back
              </button>
              <button
                type="submit"
                disabled={pending}
                className="btn btn-primary flex-1 text-xs"
              >
                {pending ? "Creating Account…" : "Verify & Create Account"}
              </button>
            </div>
          </form>
        )
      ) : (
        <form onSubmit={handleAdminActivate} className="space-y-4">
          <div>
            <label htmlFor="admin-email" className="block text-xs font-semibold uppercase text-muted mb-1">
              Email Address
            </label>
            <input
              id="admin-email"
              name="email"
              type="email"
              value={adminEmail}
              onChange={(e) => setAdminEmail(e.target.value)}
              placeholder="you@example.com"
              className="input text-sm"
              required
            />
          </div>
          <div>
            <label htmlFor="admin-username" className="block text-xs font-semibold uppercase text-muted mb-1">
              Desired Username
            </label>
            <input
              id="admin-username"
              name="username"
              type="text"
              value={adminUsername}
              onChange={(e) => setAdminUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))}
              placeholder="yourhandle"
              className="input font-mono text-sm"
              required
            />
          </div>
          <div>
            <label htmlFor="admin-code" className="block text-xs font-semibold uppercase text-muted mb-1">
              8-Digit Access Code
            </label>
            <input
              id="admin-code"
              name="code"
              type="text"
              inputMode="numeric"
              value={adminCode}
              onChange={(e) => setAdminCode(e.target.value.replace(/\D/g, "").slice(0, 8))}
              placeholder="12345678"
              maxLength={8}
              className="input text-center font-mono text-base tracking-widest"
              required
            />
          </div>
          <div>
            <label htmlFor="admin-password" className="block text-xs font-semibold uppercase text-muted mb-1">
              Password
            </label>
            <input
              id="admin-password"
              name="password"
              type="password"
              minLength={8}
              placeholder="Minimum 8 characters"
              className="input text-sm"
              required
            />
          </div>
          {error && (
            <p className="text-xs font-medium text-danger" role="alert">
              {error}
            </p>
          )}
          <button type="submit" disabled={pending} className="btn btn-primary w-full text-sm">
            {pending ? "Activating…" : "Activate Account"}
          </button>
        </form>
      )}
    </div>
  );
}
