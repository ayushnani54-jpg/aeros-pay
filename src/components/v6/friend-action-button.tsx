"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  removeFriendAction,
  respondFriendRequestAction,
  sendFriendRequestAction,
} from "@/actions/friends";

export type FriendRelationState =
  | { state: "NONE" }
  | { state: "ACCEPTED" }
  | { state: "OUTGOING_PENDING" }
  | { state: "INCOMING_PENDING"; friendshipId: string };

type PendingAction = "add" | "remove" | "accept" | "decline" | null;

export function FriendActionButton({
  targetUserId,
  relation,
}: {
  targetUserId: string;
  relation: FriendRelationState;
}) {
  const router = useRouter();
  const [optimistic, setOptimistic] = useState<FriendRelationState>(relation);
  const [pendingAction, setPendingAction] = useState<PendingAction>(null);
  const [confirmUnfriend, setConfirmUnfriend] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void Promise.resolve().then(() => {
      setOptimistic(relation);
      setConfirmUnfriend(false);
    });
  }, [relation]);

  const busy = pendingAction !== null;

  const handleAdd = async () => {
    if (busy) return;
    setError(null);
    setPendingAction("add");
    setOptimistic({ state: "OUTGOING_PENDING" });
    try {
      const res = (await sendFriendRequestAction(targetUserId)) as
        | { ok?: boolean; error?: string }
        | void;
      if (res && res.ok === false) {
        setOptimistic(relation);
        setError(res.error ?? "Could not send request.");
        return;
      }
      router.refresh();
    } catch {
      setOptimistic(relation);
      setError("Network error. Try again.");
    } finally {
      setPendingAction(null);
    }
  };

  const handleRemove = async () => {
    if (busy) return;
    setError(null);
    setPendingAction("remove");
    setConfirmUnfriend(false);
    setOptimistic({ state: "NONE" });
    try {
      const res = (await removeFriendAction(targetUserId)) as
        | { ok?: boolean; error?: string }
        | void;
      if (res && res.ok === false) {
        setOptimistic(relation);
        setError(res.error ?? "Could not update friend status.");
        return;
      }
      router.refresh();
    } catch {
      setOptimistic(relation);
      setError("Network error. Try again.");
    } finally {
      setPendingAction(null);
    }
  };

  const handleRespond = async (friendshipId: string, accept: boolean) => {
    if (busy) return;
    setError(null);
    setPendingAction(accept ? "accept" : "decline");
    setOptimistic(accept ? { state: "ACCEPTED" } : { state: "NONE" });
    try {
      const res = (await respondFriendRequestAction(friendshipId, accept)) as
        | { ok?: boolean; error?: string }
        | void;
      if (res && res.ok === false) {
        setOptimistic(relation);
        setError(res.error ?? "Could not respond to request.");
        return;
      }
      router.refresh();
    } catch {
      setOptimistic(relation);
      setError("Network error. Try again.");
    } finally {
      setPendingAction(null);
    }
  };

  return (
    <div className="inline-flex flex-col items-end gap-1">
      {optimistic.state === "ACCEPTED" ? (
        confirmUnfriend ? (
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={busy}
              aria-busy={pendingAction === "remove"}
              onClick={() => void handleRemove()}
              className="btn btn-danger min-h-[36px] text-xs"
            >
              {pendingAction === "remove" ? "Removing…" : "Unfriend?"}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => setConfirmUnfriend(false)}
              className="btn btn-secondary min-h-[36px] text-xs"
            >
              Cancel
            </button>
          </div>
        ) : (
          <button
            type="button"
            disabled={busy}
            aria-busy={busy}
            aria-label="Friends — activate to unfriend"
            onClick={() => setConfirmUnfriend(true)}
            className="btn btn-secondary min-h-[36px] text-xs"
          >
            Friends <span aria-hidden="true">✓</span>
          </button>
        )
      ) : optimistic.state === "OUTGOING_PENDING" ? (
        <button
          type="button"
          disabled={busy}
          aria-busy={pendingAction === "remove"}
          aria-label="Friend request sent — activate to cancel"
          onClick={() => void handleRemove()}
          className="btn btn-secondary min-h-[36px] text-xs text-muted"
        >
          {pendingAction === "remove" ? "Canceling…" : "Requested"}
        </button>
      ) : optimistic.state === "INCOMING_PENDING" ? (
        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={busy}
            aria-busy={pendingAction === "accept"}
            onClick={() => void handleRespond(optimistic.friendshipId, true)}
            className="btn btn-primary min-h-[36px] text-xs"
          >
            {pendingAction === "accept" ? "Accepting…" : "Accept"}
          </button>
          <button
            type="button"
            disabled={busy}
            aria-busy={pendingAction === "decline"}
            onClick={() => void handleRespond(optimistic.friendshipId, false)}
            className="btn btn-secondary min-h-[36px] text-xs"
          >
            {pendingAction === "decline" ? "Declining…" : "Decline"}
          </button>
        </div>
      ) : (
        <button
          type="button"
          disabled={busy}
          aria-busy={pendingAction === "add"}
          onClick={() => void handleAdd()}
          className="btn btn-secondary min-h-[36px] text-xs"
        >
          {pendingAction === "add" ? "Sending…" : "+ Add Friend"}
        </button>
      )}

      {error && (
        <span role="alert" aria-live="assertive" className="text-[11px] font-medium text-danger">
          {error}
        </span>
      )}
    </div>
  );
}
