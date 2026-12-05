"use client";

import { useActionState, useRef, useEffect } from "react";
import { redeemPromoCodeAction } from "@/actions/promo-codes";
import { formatAeros, CURRENCY_SYMBOL } from "@/lib/constants";
import type { PromoCodeRedemption } from "@/db/schema";

export function PromoCodeRedeemCard({
  recentRedemptions,
}: {
  recentRedemptions: PromoCodeRedemption[];
}) {
  const [state, formAction, pending] = useActionState(redeemPromoCodeAction, null);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state?.ok) {
      formRef.current?.reset();
    }
  }, [state]);

  return (
    <section className="card p-5" id="promo-codes">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-medium">Redeem Promo Code</h2>
          <p className="mt-1 text-sm text-muted">
            Won a promo code on Pixelized Games or a community event? Enter it below to claim{" "}
            {CURRENCY_SYMBOL} into your personal wallet. Each code can only be used once per account.
          </p>
        </div>
      </div>

      <form ref={formRef} action={formAction} className="mt-4 flex flex-col gap-2 sm:flex-row">
        <input
          type="text"
          name="code"
          required
          minLength={4}
          maxLength={64}
          placeholder="e.g. PIXEL-A1B2-C3D4"
          className="input font-mono uppercase tracking-wider sm:flex-1"
          aria-label="Promo code"
          autoComplete="off"
        />
        <button type="submit" disabled={pending} className="btn btn-primary whitespace-nowrap">
          {pending ? "Redeeming…" : "Redeem code"}
        </button>
      </form>

      {state?.ok && state.message && (
        <p className="mt-3 rounded-lg bg-[#eaf7ee] px-3 py-2 text-sm text-[#146c2e]">
          {state.message}
        </p>
      )}
      {state && !state.ok && state.error && (
        <p className="mt-3 rounded-lg bg-[#fdecea] px-3 py-2 text-sm text-[#b3261e]">
          {state.error}
        </p>
      )}

      {recentRedemptions.length > 0 && (
        <div className="mt-4 border-t border-border pt-3">
          <p className="text-xs font-medium uppercase tracking-wide text-muted">
            Your redeemed promo codes
          </p>
          <ul className="mt-2 divide-y divide-border text-sm">
            {recentRedemptions.slice(0, 5).map((item) => (
              <li key={item.id} className="flex items-center justify-between gap-3 py-2">
                <div>
                  <span className="font-mono font-medium">{item.codeSnapshot}</span>
                  <span className="ml-2 text-xs text-muted">Ref {item.txRef}</span>
                </div>
                <span className="font-medium text-[#146c2e]">
                  {formatAeros(item.rewardAmount, { signed: true })}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
