"use client";

import { useActionState, useEffect, useRef } from "react";
import {
  createPromoCodeAction,
  togglePromoCodeStatusAction,
} from "@/actions/promo-codes";
import { CURRENCY_NAME } from "@/lib/constants";
import type { PromoCode } from "@/db/schema";

export function GovPromoCodesPanel({
  promoCodes,
  nowMs,
}: {
  promoCodes: PromoCode[];
  nowMs: number;
}) {
  const [createState, createAction, createPending] = useActionState(
    createPromoCodeAction,
    null,
  );
  const [toggleState, toggleAction, togglePending] = useActionState(
    togglePromoCodeStatusAction,
    null,
  );
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (createState?.ok) {
      formRef.current?.reset();
    }
  }, [createState]);

  return (
    <section className="card p-5 space-y-5" id="gov-promo-codes">
      <div>
        <h2 className="text-lg font-semibold tracking-tight">
          Promo Codes (Pixelized Games &amp; Rewards)
        </h2>
        <p className="mt-1 text-sm text-muted">
          Create promo codes funded from the Government Treasury. Each account can redeem a given
          promo code at most once, up to the total max uses you configure.
        </p>
      </div>

      <form ref={formRef} action={createAction} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label htmlFor="promoCodeInput" className="mb-1 block text-xs font-medium text-muted">
            Promo Code (optional — auto-generates if blank)
          </label>
          <input
            id="promoCodeInput"
            name="code"
            type="text"
            maxLength={64}
            placeholder="PIXEL-WIN-2026"
            className="input font-mono uppercase"
          />
        </div>

        <div>
          <label htmlFor="promoRewardInput" className="mb-1 block text-xs font-medium text-muted">
            Reward ({CURRENCY_NAME})
          </label>
          <input
            id="promoRewardInput"
            name="rewardAmount"
            type="number"
            min={1}
            step={1}
            required
            placeholder="100"
            className="input"
          />
        </div>

        <div>
          <label htmlFor="promoMaxUsesInput" className="mb-1 block text-xs font-medium text-muted">
            Max Total Uses
          </label>
          <input
            id="promoMaxUsesInput"
            name="maxUses"
            type="number"
            min={1}
            step={1}
            defaultValue={1}
            required
            className="input"
          />
        </div>

        <div>
          <label htmlFor="promoExpiresInput" className="mb-1 block text-xs font-medium text-muted">
            Expires At (optional)
          </label>
          <input
            id="promoExpiresInput"
            name="expiresAt"
            type="datetime-local"
            className="input"
          />
        </div>

        <div className="sm:col-span-2 lg:col-span-3">
          <label htmlFor="promoNoteInput" className="mb-1 block text-xs font-medium text-muted">
            Campaign / Game Note (optional)
          </label>
          <input
            id="promoNoteInput"
            name="note"
            type="text"
            maxLength={200}
            placeholder="e.g. Pixelized Games Tournament Winner"
            className="input"
          />
        </div>

        <div className="flex items-end">
          <button type="submit" disabled={createPending} className="btn btn-primary w-full">
            {createPending ? "Creating…" : "Create Promo Code"}
          </button>
        </div>
      </form>

      {createState?.ok && createState.message && (
        <p className="rounded-lg bg-[#eaf7ee] px-3 py-2 text-sm text-[#146c2e]">
          {createState.message}
        </p>
      )}
      {createState && !createState.ok && createState.error && (
        <p className="rounded-lg bg-[#fdecea] px-3 py-2 text-sm text-[#b3261e]">
          {createState.error}
        </p>
      )}
      {toggleState?.ok && toggleState.message && (
        <p className="rounded-lg bg-[#eaf7ee] px-3 py-2 text-sm text-[#146c2e]">
          {toggleState.message}
        </p>
      )}
      {toggleState && !toggleState.ok && toggleState.error && (
        <p className="rounded-lg bg-[#fdecea] px-3 py-2 text-sm text-[#b3261e]">
          {toggleState.error}
        </p>
      )}

      {promoCodes.length === 0 ? (
        <p className="text-sm text-muted">No promo codes created yet.</p>
      ) : (
        <div className="table-responsive">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-border text-xs uppercase tracking-wide text-muted">
                <th className="py-2 pr-3">Code</th>
                <th className="py-2 pr-3">Reward</th>
                <th className="py-2 pr-3">Usage</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 pr-3">Note</th>
                <th className="py-2 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {promoCodes.map((p) => {
                const isExhausted = p.usedCount >= p.maxUses;
                const isExpired = Boolean(p.expiresAt && new Date(p.expiresAt).getTime() <= nowMs);
                return (
                  <tr key={p.id}>
                    <td className="py-2.5 pr-3 font-mono font-semibold">{p.code}</td>
                    <td className="py-2.5 pr-3 whitespace-nowrap">
                      {p.rewardAmount.toLocaleString()} {CURRENCY_NAME}
                    </td>
                    <td className="py-2.5 pr-3 whitespace-nowrap">
                      {p.usedCount} / {p.maxUses}
                    </td>
                    <td className="py-2.5 pr-3">
                      {isExhausted ? (
                        <span className="badge badge-suspended">Exhausted</span>
                      ) : isExpired ? (
                        <span className="badge badge-banned">Expired</span>
                      ) : p.isActive ? (
                        <span className="badge badge-active">Active</span>
                      ) : (
                        <span className="badge badge-suspended">Paused</span>
                      )}
                    </td>
                    <td className="py-2.5 pr-3 text-muted">{p.note || "—"}</td>
                    <td className="py-2.5 text-right">
                      <form action={toggleAction} className="inline">
                        <input type="hidden" name="promoCodeId" value={p.id} />
                        <input
                          type="hidden"
                          name="isActive"
                          value={p.isActive ? "false" : "true"}
                        />
                        <button
                          type="submit"
                          disabled={togglePending}
                          className="btn btn-secondary px-2.5 py-1 text-xs"
                        >
                          {p.isActive ? "Pause" : "Activate"}
                        </button>
                      </form>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
