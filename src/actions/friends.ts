"use server";

import { db } from "@/db/client";
import { friendships, notifications, users } from "@/db/schema";
import { requireActiveMember, requireUser } from "@/lib/auth";
import { and, asc, desc, eq, ilike, ne, or, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import type { ActionResult } from "./auth";
import type { FriendRelationState } from "@/components/v6/friend-action-button";

export async function sendFriendRequestAction(
  targetUserId: string,
): Promise<ActionResult<{ status: "PENDING" | "ACCEPTED" }>> {
  let me;
  try {
    me = await requireActiveMember();
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Active membership required.",
    };
  }

  if (!targetUserId || targetUserId === me.id) {
    return { ok: false, error: "Invalid target user." };
  }

  const [target] = await db
    .select({ id: users.id, username: users.username, status: users.status })
    .from(users)
    .where(eq(users.id, targetUserId))
    .limit(1);

  if (!target || target.status === "BANNED") {
    return { ok: false, error: "Citizen not found." };
  }

  const [existing] = await db
    .select()
    .from(friendships)
    .where(
      or(
        and(eq(friendships.requesterId, me.id), eq(friendships.addresseeId, target.id)),
        and(eq(friendships.requesterId, target.id), eq(friendships.addresseeId, me.id)),
      ),
    )
    .limit(1);

  if (existing) {
    if (existing.status === "ACCEPTED") {
      return { ok: true, data: { status: "ACCEPTED" }, message: "Already friends." };
    }
    // If the other user already sent us a request, accept it!
    if (existing.requesterId === target.id && existing.status === "PENDING") {
      await db
        .update(friendships)
        .set({ status: "ACCEPTED", updatedAt: new Date() })
        .where(eq(friendships.id, existing.id));

      await db.insert(notifications).values({
        userId: target.id,
        type: "FRIEND_ACCEPTED",
        message: `@${me.username} accepted your friend request. You are now connected as friends.`,
        href: "/people",
      });

      revalidatePath("/people");
      revalidatePath("/media");
      revalidatePath("/notifications");
      return { ok: true, data: { status: "ACCEPTED" }, message: "Friend request accepted!" };
    }
    if (existing.status === "PENDING") {
      return { ok: true, data: { status: "PENDING" }, message: "Friend request already sent." };
    }
    // Re-send if previously declined
    await db
      .update(friendships)
      .set({
        requesterId: me.id,
        addresseeId: target.id,
        status: "PENDING",
        updatedAt: new Date(),
      })
      .where(eq(friendships.id, existing.id));
  } else {
    await db.insert(friendships).values({
      requesterId: me.id,
      addresseeId: target.id,
      status: "PENDING",
    });
  }

  await db.insert(notifications).values({
    userId: target.id,
    type: "FRIEND_REQUEST",
    message: `New friend request from @${me.username} (${me.displayName}). Accept in People & Friends.`,
    href: "/people",
  });

  revalidatePath("/people");
  revalidatePath("/media");
  revalidatePath("/notifications");
  return { ok: true, data: { status: "PENDING" }, message: "Friend request sent." };
}

export async function respondFriendRequestAction(
  friendshipId: string,
  accept: boolean,
): Promise<ActionResult> {
  let me;
  try {
    me = await requireActiveMember();
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Active membership required.",
    };
  }

  const [row] = await db
    .select()
    .from(friendships)
    .where(and(eq(friendships.id, friendshipId), eq(friendships.addresseeId, me.id)))
    .limit(1);

  if (!row || row.status !== "PENDING") {
    return { ok: false, error: "Friend request not found." };
  }

  await db
    .update(friendships)
    .set({
      status: accept ? "ACCEPTED" : "DECLINED",
      updatedAt: new Date(),
    })
    .where(eq(friendships.id, row.id));

  if (accept) {
    await db.insert(notifications).values({
      userId: row.requesterId,
      type: "FRIEND_ACCEPTED",
      message: `@${me.username} accepted your friend request on Aeros Pay.`,
      href: "/people",
    });
  }

  revalidatePath("/people");
  revalidatePath("/media");
  revalidatePath("/notifications");
  return {
    ok: true,
    message: accept ? "Friend request accepted." : "Friend request declined.",
  };
}

export async function removeFriendAction(targetUserId: string): Promise<ActionResult> {
  const me = await requireUser();

  await db
    .delete(friendships)
    .where(
      or(
        and(eq(friendships.requesterId, me.id), eq(friendships.addresseeId, targetUserId)),
        and(eq(friendships.requesterId, targetUserId), eq(friendships.addresseeId, me.id)),
      ),
    );

  revalidatePath("/people");
  revalidatePath("/media");
  return { ok: true, message: "Connection removed." };
}

export interface DirectoryCitizenItem {
  id: string;
  username: string;
  displayName: string;
  isOfficial: boolean;
  isGovMember: boolean;
  isSelf: boolean;
  relation: FriendRelationState;
}

/**
 * Paginated Citizens directory for Aeros Media (name & username only,
 * Government members sorted first).
 */
export async function fetchCitizensDirectoryAction(input?: {
  offset?: number;
  limit?: number;
  query?: string;
}): Promise<
  ActionResult<{
    items: DirectoryCitizenItem[];
    totalCitizens: number;
    hasMore: boolean;
  }>
> {
  const me = await requireUser();
  const offset = Math.max(0, Math.floor(input?.offset ?? 0));
  const limit = Math.min(30, Math.max(1, Math.floor(input?.limit ?? 10)));
  const q = (input?.query ?? "").trim().replace(/^@/, "");

  const conditions = [ne(users.status, "BANNED")];
  if (q) {
    conditions.push(
      or(ilike(users.username, `%${q}%`), ilike(users.displayName, `%${q}%`))!,
    );
  }

  const [rows, countRows, myFriendships] = await Promise.all([
    db
      .select({
        id: users.id,
        username: users.username,
        displayName: users.displayName,
        isOfficial: users.isOfficialGovernmentUser,
        isGovMember: users.isGovernmentMember,
      })
      .from(users)
      .where(and(...conditions))
      .orderBy(
        desc(users.isOfficialGovernmentUser),
        desc(users.isGovernmentMember),
        asc(users.username),
      )
      .limit(limit + 1)
      .offset(offset),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(users)
      .where(ne(users.status, "BANNED")),
    db
      .select()
      .from(friendships)
      .where(
        or(eq(friendships.requesterId, me.id), eq(friendships.addresseeId, me.id)),
      ),
  ]);

  const hasMore = rows.length > limit;
  const pageRows = rows.slice(0, limit);

  const friendshipMap = new Map<string, (typeof myFriendships)[number]>();
  for (const row of myFriendships) {
    const otherId = row.requesterId === me.id ? row.addresseeId : row.requesterId;
    friendshipMap.set(otherId, row);
  }

  const items: DirectoryCitizenItem[] = pageRows.map((u) => {
    const f = friendshipMap.get(u.id);
    let relation: FriendRelationState = { state: "NONE" };
    if (f && f.status !== "DECLINED") {
      if (f.status === "ACCEPTED") relation = { state: "ACCEPTED" };
      else if (f.requesterId === me.id) relation = { state: "OUTGOING_PENDING" };
      else relation = { state: "INCOMING_PENDING", friendshipId: f.id };
    }
    return {
      id: u.id,
      username: u.username,
      displayName: u.displayName,
      isOfficial: u.isOfficial,
      isGovMember: u.isGovMember,
      isSelf: u.id === me.id,
      relation,
    };
  });

  return {
    ok: true,
    data: {
      items,
      totalCitizens: countRows[0]?.count ?? 0,
      hasMore,
    },
  };
}
