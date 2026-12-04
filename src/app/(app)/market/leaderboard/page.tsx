import Link from "next/link";
import { getActingContext } from "@/lib/auth";
import { getLeaderboard, type LeaderboardSort } from "@/lib/leaderboard";
import { RatingStars } from "@/components/rating-stars";
import { CURRENCY_NAME } from "@/lib/constants";
import { formatDate } from "@/lib/datetime";

const TABS: { value: LeaderboardSort; label: string }[] = [
  { value: "orders", label: "Completed Orders" },
  { value: "sales", label: "Sales Value" },
  { value: "rating", label: "Top Rated" },
  { value: "activity", label: "Activity" },
];

const WINDOWS: { days: number; label: string }[] = [
  { days: 7, label: "7 Days" },
  { days: 30, label: "30 Days" },
  { days: 365, label: "All Time" },
];

export default async function LeaderboardPage({
  searchParams,
}: PageProps<"/market/leaderboard">) {
  const ctx = await getActingContext();
  if (!ctx) return null;

  const params = await searchParams;
  const rawSort = typeof params.sort === "string" ? params.sort : "";
  const sort: LeaderboardSort = TABS.some((t) => t.value === rawSort)
    ? (rawSort as LeaderboardSort)
    : "orders";

  const rawDays = Number.parseInt(typeof params.days === "string" ? params.days : "30", 10);
  const windowDays = WINDOWS.some((w) => w.days === rawDays) ? rawDays : 30;

  const board = await getLeaderboard({ sort, windowDays });
  const topThree = board.rows.slice(0, 3);
  const rest = board.rows.slice(3);

  const medalFor = (rank: number) => {
    if (rank === 1) return { badge: "1ST", ring: "border-amber-500/60 bg-amber-500/10" };
    if (rank === 2) return { badge: "2ND", ring: "border-slate-400/60 bg-slate-400/10" };
    return { badge: "3RD", ring: "border-orange-500/50 bg-orange-500/10" };
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Link href="/market" className="text-sm text-muted hover:text-foreground">
            ← Market
          </Link>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight">Top Performers Leaderboard</h1>
          <p className="mt-1 text-xs text-muted" data-testid="leaderboard-window">
            Live ranking over the last {board.windowDays === 365 ? "year" : `${board.windowDays} days`} (from {formatDate(board.windowStart)}). Ranked by real activity, never by wallet balance.
          </p>
        </div>

        <div className="flex gap-1.5 rounded-lg bg-surface p-1">
          {WINDOWS.map((w) => (
            <Link
              key={w.days}
              href={`/market/leaderboard?sort=${sort}&days=${w.days}`}
              aria-current={windowDays === w.days ? "page" : undefined}
              className={`inline-flex min-h-[44px] sm:min-h-[32px] items-center rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                windowDays === w.days
                  ? "bg-foreground text-background"
                  : "text-muted hover:text-foreground"
              }`}
            >
              {w.label}
            </Link>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {TABS.map((tab) => (
          <Link
            key={tab.value}
            href={`/market/leaderboard?sort=${tab.value}&days=${windowDays}`}
            aria-current={sort === tab.value ? "page" : undefined}
            className={
              sort === tab.value
                ? "btn btn-primary min-h-[44px] sm:min-h-[36px] text-xs"
                : "btn btn-secondary min-h-[44px] sm:min-h-[36px] text-xs"
            }
          >
            {tab.label}
          </Link>
        ))}
      </div>

      {board.rows.length === 0 ? (
        <div className="card p-6 text-center">
          <p className="text-sm text-muted">
            No ranked activity yet in this window. Complete marketplace orders or publish listings to climb the board.
          </p>
        </div>
      ) : (
        <>
          {/* Top 3 Podium Cards */}
          <section className="grid gap-3 sm:grid-cols-3">
            {topThree.map((row) => {
              const m = medalFor(row.rank);
              return (
                <Link
                  key={row.companyId}
                  href={`/c/${row.companyUsername}`}
                  className={`card p-4 space-y-2 transition-colors hover:border-foreground/40 ${m.ring}`}
                  data-testid="leaderboard-row"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full border border-border bg-background px-2.5 py-0.5 font-mono text-xs font-bold">
                      #{row.rank} · {m.badge}
                    </span>
                    {row.recentRating !== null && (
                      <span className="text-xs font-semibold">
                        ★ {row.recentRating.toFixed(1)} ({row.recentRatingCount})
                      </span>
                    )}
                  </div>
                  <div>
                    <p className="truncate text-base font-bold text-foreground">{row.companyName}</p>
                    <p className="truncate font-mono text-xs text-muted">
                      @{row.companyUsername} · {row.category}
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-2 border-t border-border/60 pt-2 text-xs">
                    <div>
                      <p className="text-[11px] text-muted">Orders</p>
                      <p className="font-mono font-bold">{row.completedOrders.toLocaleString()}</p>
                    </div>
                    <div>
                      <p className="text-[11px] text-muted">Sales</p>
                      <p className="font-mono font-bold">
                        {row.salesValue.toLocaleString()} {CURRENCY_NAME}
                      </p>
                    </div>
                  </div>
                </Link>
              );
            })}
          </section>

          {/* Remaining Ranked List */}
          {rest.length > 0 && (
            <div className="card divide-y divide-border">
              {rest.map((row) => (
                <div
                  key={row.companyId}
                  className="flex flex-wrap items-center gap-3 p-4"
                  data-testid="leaderboard-row"
                >
                  <span className="w-8 shrink-0 text-base font-semibold tabular-nums text-muted">
                    #{row.rank}
                  </span>
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/c/${row.companyUsername}`}
                      className="font-medium hover:underline"
                    >
                      {row.companyName}
                    </Link>
                    <p className="truncate text-xs text-muted">
                      @{row.companyUsername} · {row.category}
                      {row.governmentOwned ? " · Central Reserve stewardship" : ""}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                      <span>{row.completedOrders.toLocaleString()} orders</span>
                      <span>
                        {row.salesValue.toLocaleString()} {CURRENCY_NAME}
                      </span>
                      <span>{row.marketplaceActivity.toLocaleString()} activity</span>
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    {row.recentRating === null ? (
                      <span className="text-xs text-muted">No ratings</span>
                    ) : (
                      <span className="flex items-center justify-end gap-2 text-sm">
                        <RatingStars stars={row.recentRating} />
                        <span className="font-medium">{row.recentRating.toFixed(1)}</span>
                        <span className="text-xs text-muted">({row.recentRatingCount})</span>
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
