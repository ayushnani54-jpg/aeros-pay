"use client";

import { formatAeros } from "@/lib/constants";
import { useActionState, useState } from "react";
import {
  createPixelizedGemsPromoAction,
  togglePixelizedGemsPromoAction,
  upsertPixelizedGemsMysteryBoxAction,
  type PixelizedActionState,
} from "@/actions/pixelized-gems";
import type { PixelizedGemsOverview } from "@/lib/pixelized-gems";

export function PixelizedGemsOperatorClient({
  overview,
}: {
  overview: PixelizedGemsOverview;
}) {
  const [rewardType, setRewardType] = useState<"diamonds" | "aeros" | "both">("diamonds");
  const [promoState, promoFormAction, promoPending] = useActionState<
    PixelizedActionState,
    FormData
  >(createPixelizedGemsPromoAction, null);

  const [toggleState, toggleFormAction, togglePending] = useActionState<
    PixelizedActionState,
    FormData
  >(togglePixelizedGemsPromoAction, null);

  const [boxState, boxFormAction, boxPending] = useActionState<
    PixelizedActionState,
    FormData
  >(upsertPixelizedGemsMysteryBoxAction, null);

  return (
    <div className="space-y-6">
      {/* Status Banner if Control API is not yet deployed on Pixelized Gems */}
      {!overview.controlApiReachable && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-xs text-amber-200">
          <div className="font-semibold text-amber-100">
            Pixelized Gems Control API Status
          </div>
          <p className="mt-1 text-amber-200/90">
            GitHub repo <span className="font-mono">{overview.repoFullName}</span> is{" "}
            {overview.githubReachable ? "connected via PAT" : "configured"}, while live Control
            API returned: <span className="font-mono">{overview.error || "Unavailable"}</span>.
            Sync &amp; deploy <span className="font-mono">api/control-room.js</span> on Pixelized
            Gems to enable instant live DB decryption &amp; promo execution.
          </p>
        </div>
      )}

      {/* KPI Cards (Phone-Friendly 2x2 grid) */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-4">
          <div className="font-mono text-[11px] uppercase tracking-wider text-slate-400">
            Total Players
          </div>
          <div className="mt-1 text-2xl font-bold text-white">{overview.userCount}</div>
          <div className="mt-0.5 text-[11px] text-emerald-400">Pixelized Gems DB</div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-4">
          <div className="font-mono text-[11px] uppercase tracking-wider text-slate-400">
            Live Games
          </div>
          <div className="mt-1 text-2xl font-bold text-white">{overview.games.length}</div>
          <div className="mt-0.5 text-[11px] text-cyan-400">Active catalog</div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-4">
          <div className="font-mono text-[11px] uppercase tracking-wider text-slate-400">
            Active Promos
          </div>
          <div className="mt-1 text-2xl font-bold text-emerald-400">
            {overview.activePromoCount}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-400">
            of {overview.promoCount} total
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-4">
          <div className="font-mono text-[11px] uppercase tracking-wider text-slate-400">
            Mystery Boxes
          </div>
          <div className="mt-1 text-2xl font-bold text-amber-400">
            {overview.mysteryBoxes.length}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-400">Configured tiers</div>
        </div>
      </div>

      {/* Create & Execute Live Promo Code */}
      <section className="rounded-2xl border border-emerald-500/30 bg-slate-900/95 p-4 sm:p-6">
        <div className="mb-4">
          <h2 className="text-lg font-semibold text-white">
            Create &amp; Execute Live Promo Code
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Executes immediately in Pixelized Gems. If Æ reward is included, it also syncs to
            Aeros Pay Treasury so Citizens can redeem it.
          </p>
        </div>

        <form action={promoFormAction} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">
                Promo Code (blank = auto-generate)
              </label>
              <input
                name="code"
                placeholder="e.g. PGEMS-DROP-2026"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 font-mono text-sm uppercase text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">
                Target Game
              </label>
              <select
                name="gameId"
                defaultValue="all"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
              >
                <option value="all">All Games on Pixelized Gems</option>
                {overview.games.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">
                Reward Type
              </label>
              <select
                name="rewardType"
                value={rewardType}
                onChange={(e) =>
                  setRewardType(e.target.value as "diamonds" | "aeros" | "both")
                }
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
              >
                <option value="diamonds">Diamonds Only (Pixelized Gems)</option>
                <option value="aeros">Æ Only (Special Event)</option>
                <option value="both">Both Diamonds + Æ</option>
              </select>
            </div>

            {(rewardType === "diamonds" || rewardType === "both") && (
              <div>
                <label className="mb-1 block text-xs font-medium text-cyan-300">
                  Diamonds Reward
                </label>
                <input
                  type="number"
                  name="diamondsAmount"
                  min={1}
                  defaultValue={25}
                  required
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>
            )}

            {(rewardType === "aeros" || rewardType === "both") && (
              <div>
                <label className="mb-1 block text-xs font-medium text-emerald-300">
                  Æ Reward (Treasury-Backed)
                </label>
                <input
                  type="number"
                  name="aerosAmount"
                  min={1}
                  defaultValue={50}
                  required
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">
                Expiration (Days)
              </label>
              <input
                type="number"
                name="expirationDays"
                min={1}
                max={365}
                defaultValue={3}
                required
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">
                Max People / Uses
              </label>
              <input
                type="number"
                name="maxUses"
                min={1}
                max={100000}
                defaultValue={50}
                required
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-300">
                Event Note (optional)
              </label>
              <input
                name="note"
                placeholder="e.g. 3-Day Launch Special Event"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          {promoState && (
            <div
              className={`rounded-lg border px-3 py-2 text-xs ${
                promoState.ok
                  ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-200"
                  : "border-rose-500/40 bg-rose-500/10 text-rose-200"
              }`}
            >
              {promoState.message}
            </div>
          )}

          <button
            type="submit"
            disabled={promoPending}
            className="min-h-[44px] w-full rounded-xl bg-emerald-500 px-5 py-3 text-sm font-bold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50 sm:w-auto"
          >
            {promoPending ? "Executing on Live App..." : "Execute Live Promo Code"}
          </button>
        </form>
      </section>

      {/* Active & Old Promo Codes + Winners */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/90 p-4 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-white">
              Promo Codes &amp; Winners ({overview.promos.length})
            </h2>
            <p className="text-xs text-slate-400">
              All active, paused, and historical promo codes from Pixelized Gems.
            </p>
          </div>
          {toggleState && (
            <span
              className={`text-xs ${toggleState.ok ? "text-emerald-400" : "text-rose-400"}`}
            >
              {toggleState.message}
            </span>
          )}
        </div>

        {overview.promos.length === 0 ? (
          <p className="text-xs text-slate-400">
            No promo codes recorded yet in Pixelized Gems DB.
          </p>
        ) : (
          <div className="space-y-2.5">
            {overview.promos.map((p) => {
              const refNowMs = Date.parse(overview.fetchedAt) || 0;
              const expired = p.expiresAt ? Date.parse(p.expiresAt) <= refNowMs : false;
              const exhausted = p.maxUses > 0 && p.usedCount >= p.maxUses;
              const live = p.active && !expired && !exhausted;

              return (
                <div
                  key={`${p.code}-${p.createdAt}`}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/80 p-3.5 sm:flex-row sm:items-center"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-bold text-white">{p.code}</span>
                      <span
                        className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                          live
                            ? "bg-emerald-500/20 text-emerald-300"
                            : "bg-slate-800 text-slate-400"
                        }`}
                      >
                        {live ? "ACTIVE" : expired ? "EXPIRED" : exhausted ? "MAXED" : "PAUSED"}
                      </span>
                      <span className="rounded bg-indigo-500/20 px-2 py-0.5 font-mono text-[10px] text-indigo-300">
                        {p.gameId || "all"}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-3 text-xs text-slate-400">
                      {p.diamondsAmount > 0 && (
                        <span className="text-cyan-300">◆ {p.diamondsAmount} Diamonds</span>
                      )}
                      {p.aerosAmount > 0 && (
                        <span className="text-emerald-300">{formatAeros(p.aerosAmount)}</span>
                      )}
                      <span>
                        Uses: {p.usedCount}/{p.maxUses || "∞"}
                      </span>
                      {p.username && <span>Winner: @{p.username}</span>}
                      {p.expiresAt && (
                        <span>Expires: {new Date(p.expiresAt).toLocaleDateString()}</span>
                      )}
                    </div>
                  </div>

                  <form action={toggleFormAction}>
                    <input type="hidden" name="code" value={p.code} />
                    <input type="hidden" name="active" value={String(!p.active)} />
                    <button
                      type="submit"
                      disabled={togglePending}
                      className="min-h-[44px] w-full rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-medium text-slate-200 transition hover:bg-slate-700 sm:min-h-[36px] sm:w-auto sm:py-1.5"
                    >
                      {p.active ? "Pause" : "Activate"}
                    </button>
                  </form>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Players & Winners Snapshot */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/90 p-4 sm:p-6">
        <h2 className="mb-3 text-lg font-semibold text-white">
          Pixelized Gems Players ({overview.users.length})
        </h2>
        {overview.users.length === 0 ? (
          <p className="text-xs text-slate-400">
            Player details will appear once the Control API is synced on Pixelized Gems.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {overview.users.map((u) => (
              <div
                key={u.username}
                className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/80 p-3"
              >
                <div className="min-w-0">
                  <div className="truncate font-semibold text-white">@{u.username}</div>
                  <div className="text-[11px] text-slate-400">
                    {u.gamesCompleted} games played
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <div className="font-mono text-sm font-bold text-cyan-300">
                    ◆ {u.diamonds}
                  </div>
                  <div className="font-mono text-[10px] text-slate-400">
                    Total: {u.totalEarned}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Mystery Boxes Config (Diamonds & Aeros — Ready for Launch) */}
      <section className="rounded-2xl border border-amber-500/30 bg-slate-900/90 p-4 sm:p-6">
        <div className="mb-4">
          <h2 className="text-lg font-semibold text-white">
            Mystery Boxes Control (Diamonds &amp; Æ)
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Configure Mystery Boxes bought with Diamonds. Rewards can include Diamonds and
            special-event Æ.
          </p>
        </div>

        <form action={boxFormAction} className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">Box Name</label>
            <input
              name="name"
              placeholder="e.g. Emerald Chest"
              required
              className="min-h-[44px] w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-amber-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">Tier</label>
            <input
              name="tier"
              placeholder="e.g. Rare"
              defaultValue="Rare"
              className="min-h-[44px] w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-amber-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">Cost (Diamonds)</label>
            <input
              type="number"
              name="diamondCost"
              min={1}
              step={1}
              defaultValue={50}
              placeholder="Cost (Diamonds)"
              className="min-h-[44px] w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-amber-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-cyan-300">Min Diamonds</label>
            <input
              type="number"
              name="minDiamonds"
              min={0}
              step={1}
              defaultValue={10}
              placeholder="Min Diamonds"
              className="min-h-[44px] w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-amber-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-cyan-300">Max Diamonds</label>
            <input
              type="number"
              name="maxDiamonds"
              min={0}
              step={1}
              defaultValue={100}
              placeholder="Max Diamonds"
              className="min-h-[44px] w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-amber-500 focus:outline-none"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-emerald-300">Min Æ</label>
              <input
                type="number"
                name="minAeros"
                min={0}
                step={1}
                defaultValue={0}
                placeholder="Min Æ"
                className="min-h-[44px] w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-amber-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-emerald-300">Max Æ</label>
              <input
                type="number"
                name="maxAeros"
                min={0}
                step={1}
                defaultValue={25}
                placeholder="Max Æ"
                className="min-h-[44px] w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-amber-500 focus:outline-none"
              />
            </div>
          </div>

          <label className="flex min-h-[44px] cursor-pointer items-center gap-2 text-xs text-slate-300">
            <input type="checkbox" name="active" defaultChecked className="h-5 w-5 accent-amber-500" />
            <span>Active on launch</span>
          </label>

          <div className="flex flex-col items-stretch justify-end gap-3 sm:col-span-2 sm:flex-row sm:items-center">
            {boxState && (
              <span
                className={`text-xs ${boxState.ok ? "text-emerald-400" : "text-rose-400"}`}
              >
                {boxState.message}
              </span>
            )}
            <button
              type="submit"
              disabled={boxPending}
              className="min-h-[44px] w-full rounded-xl bg-amber-500 px-5 py-2.5 text-xs font-bold text-slate-950 transition hover:bg-amber-400 disabled:opacity-50 sm:w-auto"
            >
              {boxPending ? "Saving..." : "Save Mystery Box"}
            </button>
          </div>
        </form>

        {overview.mysteryBoxes.length > 0 && (
          <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {overview.mysteryBoxes.map((b) => (
              <div
                key={b.id}
                className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/80 p-3 text-xs"
              >
                <div>
                  <div className="font-semibold text-white">
                    {b.name}{" "}
                    <span className="font-mono text-[10px] text-amber-300">({b.tier})</span>
                  </div>
                  <div className="mt-0.5 text-slate-400">
                    Cost: ◆ {b.diamondCost} • Drops: {b.minDiamonds}-{b.maxDiamonds} ◆ /{" "}
                    {formatAeros(b.minAeros)}–{formatAeros(b.maxAeros)}
                  </div>
                </div>
                <span
                  className={`rounded-full px-2 py-0.5 font-mono text-[10px] ${
                    b.active
                      ? "bg-emerald-500/20 text-emerald-300"
                      : "bg-slate-800 text-slate-400"
                  }`}
                >
                  {b.active ? "ACTIVE" : "DRAFT"}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
