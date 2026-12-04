"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  v6SubmitExistingUserEmailAction,
  v6VerifyExistingUserEmailAction,
} from "@/actions/auth";

export function EmailVerificationModal({
  username,
  needsVerification,
}: {
  username: string;
  needsVerification: boolean;
}) {
  const router = useRouter();
  const dialogRef = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState<"EMAIL" | "VERIFY">("EMAIL");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const visible = needsVerification && !done;

  useEffect(() => {
    if (!visible) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const firstInput = dialogRef.current?.querySelector<HTMLElement>(
      'input:not([disabled]), button:not([disabled])',
    );
    firstInput?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Tab" && dialogRef.current) {
        const focusables = dialogRef.current.querySelectorAll<HTMLElement>(
          'input:not([disabled]), button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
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
  }, [visible, step]);

  if (!visible) return null;

  const handleSendCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pending) return;
    setPending(true);
    setError(null);
    setMessage(null);

    try {
      const formData = new FormData();
      formData.set("email", email.trim().toLowerCase());
      const res = await v6SubmitExistingUserEmailAction(null, formData);

      if (!res.ok) {
        setError(res.error);
      } else {
        setStep("VERIFY");
        setMessage(res.message ?? "8-digit verification code sent to your email.");
      }
    } catch {
      setError("Network error while sending code. Please try again.");
    } finally {
      setPending(false);
    }
  };

  const handleVerifyCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pending) return;
    setPending(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.set("email", email.trim().toLowerCase());
      formData.set("code", code.replace(/\D/g, "").trim());
      const res = await v6VerifyExistingUserEmailAction(null, formData);

      if (!res.ok) {
        setError(res.error);
      } else {
        setDone(true);
        router.refresh();
      }
    } catch {
      setError("Network error while verifying code. Please try again.");
    } finally {
      setPending(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="verify-email-modal-title"
      aria-describedby="verify-email-modal-desc"
    >
      <div
        ref={dialogRef}
        className="max-h-[90dvh] w-full max-w-md space-y-4 overflow-y-auto rounded-2xl border border-border bg-background p-5 shadow-2xl sm:p-6"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center rounded-full border border-amber-500/40 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
              Account Security Upgrade
            </span>
            <h2
              id="verify-email-modal-title"
              className="mt-2 text-lg font-bold text-foreground"
            >
              Verify Your Email to Unlock All Features
            </h2>
          </div>
        </div>

        <p id="verify-email-modal-desc" className="text-xs leading-relaxed text-muted">
          Welcome back,{" "}
          <span className="break-all font-mono font-semibold text-foreground">@{username}</span>.
          To enable payments, marketplace orders, and full wallet features on Aeros Pay, link and
          verify your email address. Your existing Aeros balance and history are completely safe.
        </p>

        {step === "EMAIL" ? (
          <form onSubmit={handleSendCode} className="space-y-3">
            <div>
              <label
                htmlFor="v6-verify-email"
                className="mb-1 block text-xs font-semibold uppercase text-muted"
              >
                Email Address
              </label>
              <input
                id="v6-verify-email"
                type="email"
                autoComplete="email"
                aria-invalid={Boolean(error)}
                aria-describedby={error ? "v6-verify-error" : undefined}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="input text-sm"
                required
              />
            </div>
            {error && (
              <p
                id="v6-verify-error"
                role="alert"
                aria-live="assertive"
                className="text-xs font-medium text-danger"
              >
                {error}
              </p>
            )}
            <button
              type="submit"
              disabled={pending}
              className="btn btn-primary min-h-[44px] w-full text-sm"
            >
              {pending ? "Sending 8-Digit Code…" : "Send Verification Code"}
            </button>
          </form>
        ) : (
          <form onSubmit={handleVerifyCode} className="space-y-3">
            {message && (
              <p
                role="status"
                aria-live="polite"
                className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-2.5 text-xs text-emerald-700 dark:text-emerald-300"
              >
                {message}
              </p>
            )}
            <div>
              <label
                htmlFor="v6-verify-code"
                className="mb-1 block text-xs font-semibold uppercase text-muted"
              >
                8-Digit Verification Code
              </label>
              <input
                id="v6-verify-code"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{8}"
                aria-invalid={Boolean(error)}
                aria-describedby={error ? "v6-verify-error" : undefined}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 8))}
                placeholder="12345678"
                maxLength={8}
                minLength={8}
                className="input text-center font-mono text-base tracking-widest"
                required
              />
            </div>
            {error && (
              <p
                id="v6-verify-error"
                role="alert"
                aria-live="assertive"
                className="text-xs font-medium text-danger"
              >
                {error}
              </p>
            )}
            <div className="flex flex-col-reverse gap-2 sm:flex-row">
              <button
                type="button"
                disabled={pending}
                onClick={() => {
                  setStep("EMAIL");
                  setError(null);
                }}
                className="btn btn-secondary min-h-[44px] flex-1 text-xs"
              >
                Change Email
              </button>
              <button
                type="submit"
                disabled={pending}
                className="btn btn-primary min-h-[44px] flex-1 text-xs"
              >
                {pending ? "Verifying…" : "Verify & Unlock"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
