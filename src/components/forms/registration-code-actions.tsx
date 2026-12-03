"use client";

import { useActionState, useState } from "react";
import { generateCodeAction, revokeCodeAction } from "@/actions/government";

export function buildAccountCreationTemplate(code: string, username?: string): string {
  const greeting = username ? `Hi @${username},` : "Hello,";
  return `${greeting}

Thanks for submitting an application for account creation on Aeros Pay!

Here is your 6-digit code to create your account:
${code}

How to complete your registration:
1. Open Aeros Pay -> Register -> "2. Enter 6-Digit Code"
2. Enter your application email and the 6-digit code above
3. Create your password and enter Aeros Pay

Welcome to Aeros Pay!`;
}

export function GenerateCodeButton({
  applicantEmail,
  applicantUsername,
  buttonLabel = "Generate new code",
  compact = false,
}: {
  applicantEmail?: string;
  applicantUsername?: string;
  buttonLabel?: string;
  compact?: boolean;
}) {
  const [pending, setPending] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedMsg, setCopiedMsg] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; code?: string; error?: string } | null>(null);

  const template = result?.ok && result.code ? buildAccountCreationTemplate(result.code, applicantUsername) : "";

  const copyText = async (text: string, which: "code" | "msg") => {
    try {
      await navigator.clipboard.writeText(text);
      if (which === "code") {
        setCopiedCode(true);
        setTimeout(() => setCopiedCode(false), 2000);
      } else {
        setCopiedMsg(true);
        setTimeout(() => setCopiedMsg(false), 2000);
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
          setPending(true);
          const res = await generateCodeAction();
          setPending(false);
          if (res.ok) {
            setResult({ ok: true, code: res.data.code });
          } else {
            setResult({ ok: false, error: res.error });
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
                6-Digit Account Creation Code {applicantUsername ? `for @${applicantUsername}` : ""}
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
              <label className="text-xs font-semibold text-foreground">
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
              readOnly
              rows={8}
              value={template}
              onClick={(e) => e.currentTarget.select()}
              className="input font-mono text-xs leading-relaxed"
            />
          </div>
        </div>
      )}

      {result && !result.ok && <p className="text-sm text-danger">{result.error}</p>}
    </div>
  );
}

export function CopyCodeTemplateButton({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);

  return (
    <button
      type="button"
      className="btn btn-secondary text-xs"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(buildAccountCreationTemplate(code));
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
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
      {state && !state.ok && <p className="mt-1 text-xs text-danger">{state.error}</p>}
    </form>
  );
}
