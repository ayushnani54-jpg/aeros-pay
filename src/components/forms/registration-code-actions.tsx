"use client";

import { useActionState, useEffect, useId, useRef, useState } from "react";
import {
  dismissPendingApplicationAction,
  generateCodeAction,
  revokeCodeAction,
} from "@/actions/government";

export function buildAccountCreationTemplate(code: string, username?: string): string {
  const greeting = username ? `Hi @${username},` : "Hello,";
  const stepTwo = username
    ? "2. Enter your application email and the 8-digit code above"
    : "2. Enter your email, desired username (if you haven't applied), and the 8-digit code above";

  return `${greeting}

Thanks for submitting an application for account creation on Aeros Pay!

Here is your 8-digit code to create your account:
${code}

How to complete your registration:
1. Open Aeros Pay -> Register -> "2. Enter 8-Digit Code"
${stepTwo}
3. Create your password and enter Aeros Pay

Welcome to Aeros Pay!`;
}

export function GenerateCodeButton({
  applicationId,
  applicantEmail,
  applicantUsername,
  buttonLabel = "Generate new code",
  compact = false,
}: {
  applicationId?: string;
  applicantEmail?: string;
  applicantUsername?: string;
  buttonLabel?: string;
  compact?: boolean;
}) {
  const templateFieldId = useId();
  const [pending, setPending] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedMsg, setCopiedMsg] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; code?: string; error?: string } | null>(null);
  const codeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const msgTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (codeTimerRef.current) clearTimeout(codeTimerRef.current);
      if (msgTimerRef.current) clearTimeout(msgTimerRef.current);
    };
  }, []);

  const template = result?.ok && result.code ? buildAccountCreationTemplate(result.code, applicantUsername) : "";

  const copyText = async (text: string, which: "code" | "msg") => {
    try {
      await navigator.clipboard.writeText(text);
      if (which === "code") {
        if (codeTimerRef.current) clearTimeout(codeTimerRef.current);
        setCopiedCode(true);
        codeTimerRef.current = setTimeout(() => setCopiedCode(false), 2000);
      } else {
        if (msgTimerRef.current) clearTimeout(msgTimerRef.current);
        setCopiedMsg(true);
        msgTimerRef.current = setTimeout(() => setCopiedMsg(false), 2000);
      }
    } catch {
      // Clipboard API unavailable; textarea remains selectable
    }
  };

  return (
    <div className="space-y-3">
      <button
        type="button"
        className={compact ? "btn btn-primary text-xs" : "btn btn-primary"}
        disabled={pending}
        onClick={async () => {
          if (pending) return;
          setPending(true);
          try {
            const res = await generateCodeAction({
              applicationId,
              applicantEmail,
              applicantUsername,
            });
            if (res.ok) {
              setResult({ ok: true, code: res.data.code });
            } else {
              setResult({ ok: false, error: res.error });
            }
          } catch {
            setResult({ ok: false, error: "Could not generate a registration code. Please try again." });
          } finally {
            setPending(false);
          }
        }}
      >
        {pending ? "Generating…" : buttonLabel}
      </button>

      {result?.ok && result.code && (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                8-Digit Account Creation Code {applicantUsername ? `for @${applicantUsername}` : ""}
              </p>
              <p className="font-mono text-2xl font-bold tracking-widest text-foreground mt-0.5">
                {result.code}
              </p>
            </div>
            <button
              type="button"
              onClick={() => copyText(result.code!, "code")}
              className="btn btn-secondary text-xs"
            >
              {copiedCode ? "Copied Code" : "Copy Code"}
            </button>
          </div>

          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor={templateFieldId} className="text-xs font-semibold text-foreground">
                Copy-Pastable Email Message Template
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => copyText(template, "msg")}
                  className="btn btn-primary text-xs"
                >
                  {copiedMsg ? "Copied Message!" : "Copy Message"}
                </button>
                {applicantEmail && (
                  <a
                    href={`mailto:${applicantEmail}?subject=${encodeURIComponent("Your Aeros Pay Account Creation Code")}&body=${encodeURIComponent(template)}`}
                    className="btn btn-secondary text-xs"
                  >
                    Open in Email
                  </a>
                )}
              </div>
            </div>
            <textarea
              id={templateFieldId}
              readOnly
              rows={8}
              value={template}
              onClick={(e) => e.currentTarget.select()}
              className="input font-mono text-xs leading-relaxed"
            />
          </div>
        </div>
      )}

      {result && !result.ok && (
        <p role="alert" className="text-sm text-danger">
          {result.error}
        </p>
      )}
    </div>
  );
}

export function CopyCodeTemplateButton({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  return (
    <button
      type="button"
      className="btn btn-secondary text-xs"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(buildAccountCreationTemplate(code));
          if (timerRef.current) clearTimeout(timerRef.current);
          setCopied(true);
          timerRef.current = setTimeout(() => setCopied(false), 2000);
        } catch {
          // Ignore clipboard errors
        }
      }}
    >
      {copied ? "Copied!" : "Copy Template"}
    </button>
  );
}

export function RevokeCodeButton({ codeId }: { codeId: string }) {
  const [state, formAction, pending] = useActionState(revokeCodeAction, null);
  return (
    <form action={formAction}>
      <input type="hidden" name="codeId" value={codeId} />
      <button type="submit" className="btn btn-secondary text-xs" disabled={pending}>
        {pending ? "Revoking…" : "Revoke"}
      </button>
      {state && !state.ok && (
        <p role="alert" className="mt-1 text-xs text-danger">
          {state.error}
        </p>
      )}
    </form>
  );
}

export function DismissApplicationButton({
  applicationId,
  username,
}: {
  applicationId: string;
  username: string;
}) {
  const [confirming, setConfirming] = useState(false);
  const [state, formAction, pending] = useActionState(dismissPendingApplicationAction, null);

  if (!confirming) {
    return (
      <div className="space-y-1">
        <button
          type="button"
          onClick={() => setConfirming(true)}
          className="btn btn-secondary text-xs"
          aria-label={`Dismiss application for @${username}`}
        >
          Dismiss
        </button>
        {state && !state.ok && (
          <p role="alert" className="text-xs text-danger">
            {state.error}
          </p>
        )}
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-1">
      <input type="hidden" name="applicationId" value={applicationId} />
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="submit"
          disabled={pending}
          className="btn btn-danger text-xs"
        >
          {pending ? "Dismissing…" : "Confirm Dismiss"}
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() => setConfirming(false)}
          className="btn btn-secondary text-xs"
        >
          Cancel
        </button>
      </div>
      {state && !state.ok && (
        <p role="alert" className="text-xs text-danger">
          {state.error}
        </p>
      )}
    </form>
  );
}
