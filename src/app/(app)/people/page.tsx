import Link from "next/link";
import { getActingContext } from "@/lib/auth";
import { searchUsers } from "@/lib/queries";
import { StatusBadge, UserBadges } from "@/components/status-badge";
import { db } from "@/db/client";
import { friendships, users } from "@/db/schema";
import { eq, or, sql } from "drizzle-orm";
import {
  FriendActionButton,
  type FriendRelationState,
} from "@/components/v6/friend-action-button";

export default async function PeoplePage({ searchParams }: PageProps<"/people">) {
  const ctx = await getActingContext();
  if (!ctx) return null;

  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.trim() : "";

  const [people, myFriendships, totalCountRows] = await Promise.all([
    searchUsers(q, ctx.user.id),
    db
      .select()
      .from(friendships)
      .where(
        or(
          eq(friendships.requesterId, ctx.user.id),
          eq(friendships.addresseeId, ctx.user.id),
        ),
      )
      .catch(() => []),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(users)
      .where(sql`${users.status} <> 'BANNED'`)
      .catch(() => [{ count: 0 }]),
  ]);

  const totalCitizens = totalCountRows[0]?.count ?? people.length;

  const friendshipMap = new Map<string, (typeof myFriendships)[number]>();
  for (const row of myFriendships) {
    const otherId = row.requesterId === ctx.user.id ? row.addresseeId : row.requesterId;
    friendshipMap.set(otherId, row);
  }

  const relationFor = (otherId: string): FriendRelationState => {
    const f = friendshipMap.get(otherId);
    if (!f || f.status === "DECLINED") return { state: "NONE" };
    if (f.status === "ACCEPTED") return { state: "ACCEPTED" };
    if (f.requesterId === ctx.user.id) return { state: "OUTGOING_PENDING" };
    return { state: "INCOMING_PENDING", friendshipId: f.id };
  };

  const incomingRequests = myFriendships.filter(
    (f) => f.addresseeId === ctx.user.id && f.status === "PENDING",
  );
  const friendsCount = myFriendships.filter((f) => f.status === "ACCEPTED").length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">People &amp; Friends</h1>
          <p className="mt-1 text-sm text-muted">
            {totalCitizens.toLocaleString()} active citizen{totalCitizens === 1 ? "" : "s"} •{" "}
            {friendsCount} friend{friendsCount === 1 ? "" : "s"}. Only display names and usernames
            are shown — phone numbers, emails, and balances are strictly private.
          </p>
        </div>
        {incomingRequests.length > 0 && (
          <Link
            href="/notifications"
            className="rounded-full border border-emerald-500/40 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-700 transition-colors hover:bg-emerald-500/20 dark:text-emerald-300"
          >
            {incomingRequests.length} Pending Friend Request
            {incomingRequests.length === 1 ? "" : "s"}
          </Link>
        )}
      </div>

      <form role="search" className="flex flex-wrap gap-2 sm:flex-nowrap">
        <label htmlFor="people-search" className="sr-only">
          Search people by display name or username
        </label>
        <input
          id="people-search"
          type="search"
          name="q"
          defaultValue={q}
          className="input min-w-0 flex-1"
          placeholder="Search by display name or @username"
        />
        <button type="submit" className="btn btn-secondary min-h-[40px] shrink-0">
          Search
        </button>
        {q && (
          <Link href="/people" className="btn btn-secondary inline-flex min-h-[40px] shrink-0 items-center">
            Clear
          </Link>
        )}
      </form>

      {people.length === 0 ? (
        <div className="card space-y-2 p-8 text-center">
          <p className="text-sm text-muted">
            {q ? `No citizens matched "${q}".` : "No citizens found."}
          </p>
          {q && (
            <Link href="/people" className="btn btn-secondary inline-flex text-xs">
              Show all citizens
            </Link>
          )}
        </div>
      ) : (
        <div className="card divide-y divide-border">
          {people.map((person) => (
            <div
              key={person.id}
              className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-2">
                  <Link
                    href={`/u/${encodeURIComponent(person.username)}`}
                    className="break-words font-medium hover:underline"
                  >
                    {person.displayName}
                  </Link>
                  <UserBadges official={person.badges.official} member={person.badges.member} />
                </span>
                <p className="truncate text-sm text-muted">@{person.username}</p>
                {person.companies.length > 0 && (
                  <p className="mt-1 truncate text-xs text-muted">
                    Runs{" "}
                    {person.companies.map((c, i) => (
                      <span key={c.username}>
                        {i > 0 && ", "}
                        <Link
                          href={`/c/${encodeURIComponent(c.username)}`}
                          className="hover:underline"
                        >
                          {c.name}
                        </Link>
                      </span>
                    ))}
                  </p>
                )}
              </div>
              <div className="flex w-full shrink-0 flex-wrap items-center gap-2 sm:w-auto sm:justify-end">
                {person.effectiveStatus !== "ACTIVE" && (
                  <StatusBadge status={person.effectiveStatus} />
                )}
                <FriendActionButton
                  targetUserId={person.id}
                  relation={relationFor(person.id)}
                />
                <Link
                  href={`/pay?to=${encodeURIComponent(person.username)}`}
                  className="btn btn-primary inline-flex min-h-[36px] items-center text-xs"
                >
                  Pay
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
