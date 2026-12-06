import Image from "next/image";
import { PromoCodeRedeemCard } from "@/components/promo-code-redeem-card";
import { PixelizedGemsConnectCard } from "@/components/pixelized-gems-connect-card";
import { AerosLogo } from "@/components/logo";
import { getActingContext } from "@/lib/auth";
import { listPromoRedemptionsForUser } from "@/lib/promo-codes";
import { fetchPixelizedGemsGames } from "@/lib/pixelized-gems";
import { isPixelizedGemsLinkingConfigured } from "@/lib/pixelized-gems-bridge";
import {
  PIXELIZED_GEMS_PUBLIC_URL,
  getCollabRemainingLabel,
  isPixelizedGemsCollabActive,
} from "@/lib/collab";

export const dynamic = "force-dynamic";

export default async function CitizenGamesPage({
  searchParams,
}: {
  searchParams?: Promise<{ bridgeError?: string }>;
}) {
  const ctx = await getActingContext();
  const resolvedSearchParams = searchParams ? await searchParams : {};
  const bridgeError = resolvedSearchParams.bridgeError;
  const bridgeConfigured = isPixelizedGemsLinkingConfigured();
  const [games, recentRedemptions] = await Promise.all([
    fetchPixelizedGemsGames(),
    ctx ? listPromoRedemptionsForUser(ctx.user.id).catch(() => []) : Promise.resolve([]),
  ]);
  const collabActive = isPixelizedGemsCollabActive();
  const remainingLabel = getCollabRemainingLabel();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Games Hub</h1>
          <p className="mt-1 text-sm text-muted">
            Play partner browser games, earn Diamonds every round, and unlock special-event Æ
            promo rewards.
          </p>
        </div>
        {collabActive && (
          <span className="inline-flex items-center gap-2 rounded-full border border-emerald-500/40 bg-emerald-500/10 px-3 py-1 font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-400">
            <span>14-Day Collab Live</span>
            <span className="text-muted">•</span>
            <span>{remainingLabel}</span>
          </span>
        )}
      </div>

      {bridgeError && (
        <div
          role="alert"
          className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-700 dark:text-amber-300"
        >
          {bridgeError === "not_configured"
            ? "Pixelized Gems account linking is temporarily unavailable while bridge configuration is pending."
            : "Could not start Pixelized Gems account linking. Please try again."}
        </div>
      )}

      {/* Featured Pixelized Gems Card */}
      <section className="overflow-hidden rounded-2xl border border-indigo-500/30 bg-gradient-to-br from-[#0b1020] via-[#101935] to-[#0b2420] text-slate-100 shadow-xl">
        <div className="relative h-36 w-full overflow-hidden border-b border-white/10 sm:h-48">
          <Image
            src="/aeros-pixelized-collab-banner.png"
            alt="Aeros Pay × Pixelized Gems Collaboration"
            fill
            className="object-cover"
            priority
          />
        </div>
        <div className="flex flex-col gap-6 p-4 sm:p-6 md:flex-row md:items-center md:justify-between">
          <div className="space-y-4 md:max-w-2xl">
            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
              <div className="flex min-h-[52px] items-center gap-2.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2">
                <Image
                  src="/pixelized-gems-logo.png"
                  alt="Pixelized Gems"
                  width={36}
                  height={36}
                  className="h-9 w-9 rounded-lg object-contain"
                />
                <div>
                  <div className="text-sm font-bold tracking-wide text-white">
                    Pixelized Gems
                  </div>
                  <div className="font-mono text-[10px] uppercase tracking-wider text-emerald-300">
                    Official Gaming Partner
                  </div>
                </div>
              </div>

              <span className="text-slate-400">×</span>

              <div className="flex min-h-[52px] items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3 py-2">
                <AerosLogo size={24} />
                <span className="text-sm font-semibold text-white">Aeros Pay</span>
              </div>
            </div>

            <div className="space-y-2">
              <h2 className="text-xl font-bold tracking-tight text-white sm:text-2xl">
                Play Games. Win Diamonds Every Match. Unlock Special-Event Æ.
              </h2>
              <p className="text-sm leading-relaxed text-slate-300">
                Jump into Pixelized Gems directly from your browser. Every game you play rewards
                you with <strong className="text-cyan-300">Diamonds</strong>—and during special
                events and collaboration drops, you can win{" "}
                <strong className="text-emerald-300">Æ promo codes</strong> to redeem right
                here in Aeros Pay.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-white/10 bg-white/5 p-3">
                <div className="font-mono text-[11px] uppercase tracking-wider text-cyan-300">
                  Every Game
                </div>
                <div className="mt-1 text-sm font-semibold text-white">Win Diamonds</div>
                <p className="mt-0.5 text-xs text-slate-400">
                  Earn Diamonds on every completed game session.
                </p>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/5 p-3">
                <div className="font-mono text-[11px] uppercase tracking-wider text-emerald-300">
                  Special Events
                </div>
                <div className="mt-1 text-sm font-semibold text-white">Win Æ</div>
                <p className="mt-0.5 text-xs text-slate-400">
                  Special event drops &amp; limited-time promo codes credit Æ.
                </p>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/5 p-3">
                <div className="font-mono text-[11px] uppercase tracking-wider text-amber-300">
                  Live Now · 3× Æ
                </div>
                <div className="mt-1 text-sm font-semibold text-white">Mystery Boxes</div>
                <p className="mt-0.5 text-xs text-slate-400">
                  Unseal Copper, Astral, or Sovereign Boxes for Diamonds &amp; up to Æ60 codes.
                </p>
              </div>
            </div>
          </div>

          <div className="flex w-full shrink-0 flex-col gap-3 md:w-[360px] md:items-stretch">
            {ctx?.user && (
              <PixelizedGemsConnectCard
                aerosUsername={ctx.user.username}
                initialLinkedUsername={ctx.user.pixelizedGemsUsername ?? null}
                initialLinkedAt={
                  ctx.user.pixelizedGemsLinkedAt
                    ? ctx.user.pixelizedGemsLinkedAt.toISOString()
                    : null
                }
                bridgeConfigured={bridgeConfigured}
                pixelizedGemsUrl={PIXELIZED_GEMS_PUBLIC_URL}
              />
            )}
            <a
              href={`${PIXELIZED_GEMS_PUBLIC_URL}?ref=aerospay`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-6 py-3.5 text-sm font-bold text-slate-950 shadow-lg shadow-emerald-500/25 transition hover:bg-emerald-400"
            >
              <span>Play on Pixelized Gems</span>
              <span aria-hidden="true">↗</span>
            </a>
            <span className="text-center font-mono text-[11px] text-slate-400">
              1 Pixelized Gems account per Citizen • pixelizedgems.vercel.app
            </span>
          </div>
        </div>
      </section>

      {/* Live Games Grid from Pixelized Gems */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold tracking-tight">
            Featured Games &amp; Experiences ({games.length})
          </h2>
          <a
            href={`${PIXELIZED_GEMS_PUBLIC_URL}?ref=aerospay`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[44px] items-center text-xs font-medium text-muted hover:text-foreground sm:min-h-0"
          >
            View all on Pixelized Gems ↗
          </a>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {games.map((game) => (
            <div
              key={game.id}
              className="card flex flex-col justify-between overflow-hidden border border-border"
            >
              <div className="space-y-3 p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase text-indigo-600 dark:text-indigo-300">
                    {game.type === "site" ? "Experience" : "Game"}
                  </span>
                  <span className="font-mono text-[11px] text-cyan-600 dark:text-cyan-400">
                    ◆ Diamonds Reward
                  </span>
                </div>
                <div>
                  <h3 className="font-semibold text-foreground">{game.title}</h3>
                  <p className="mt-1 line-clamp-3 text-xs leading-relaxed text-muted">
                    {game.description}
                  </p>
                </div>
              </div>

              <div className="border-t border-border bg-surface/50 px-4 py-3">
                <a
                  href={game.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-primary inline-flex min-h-[44px] w-full items-center justify-center text-center text-xs"
                >
                  Launch {game.type === "site" ? "Experience" : "Game"} ↗
                </a>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Promo Code Redemption inside Aeros Pay */}
      <section className="space-y-2">
        <h2 className="text-lg font-semibold tracking-tight">Redeem Collaboration Promo Code</h2>
        <PromoCodeRedeemCard recentRedemptions={recentRedemptions} />
      </section>
    </div>
  );
}
