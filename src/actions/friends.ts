"use server";

import { db } from "@/db/client";
import { friendships, notifications, users } from "@/db/schema";
import { requireActiveMember, requireUser } from "@/lib/auth";
import { and, eq, or } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import type { ActionResult } from "./auth";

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
  return { ok: true, message: "Connection removed." };
}
