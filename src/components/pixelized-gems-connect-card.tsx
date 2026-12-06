"use client";

import { useActionState, useState } from "react";
import {
  connectPixelizedGemsAccountAction,
  disconnectPixelizedGemsAccountAction,
} from "@/actions/pixelized-gems";

interface PixelizedGemsConnectCardProps {
  aerosUsername: string;
  initialLinkedUsername: string | null;
  initialLinkedAt: string | null;
  bridgeConfigured: boolean;
  pixelizedGemsUrl: string;
}

export function PixelizedGemsConnectCard({
  aerosUsername,
  initialLinkedUsername,
  initialLinkedAt,
  bridgeConfigured,
  pixelizedGemsUrl,
}: PixelizedGemsConnectCardProps) {
  const [connectState, connectAction, connectPending] = useActionState(
    connectPixelizedGemsAccountAction,
    null,
  );
  const [disconnectState, disconnectAction, disconnectPending] = useActionState(
    disconnectPixelizedGemsAccountAction,
    null,
  );
  const [showPassword, setShowPassword] = useState(false);
  const [confirmDisconnect, setConfirmDisconnect] = useState(false);

  const wasDisconnected = Boolean(disconnectState?.ok && !connectState?.linkedUsername);
  const linkedUsername = wasDisconnected
    ? null
    : (connectState?.ok && connectState.linkedUsername
        ? connectState.linkedUsername
        : initialLinkedUsername) || null;

  if (linkedUsername) {
    return (
      <div className="w-full rounded-xl border border-emerald-400/35 bg-emerald-500/10 p-4 text-left">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-emerald-300">
            Account Connected (1-to-1)
          </span>
          <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-200">
            Synced
          </span>
        </div>
        <div className="mt-2 text-sm font-semibold text-white">
          @{aerosUsername} ↔ @{linkedUsername}
        </div>
        <p className="mt-1 text-xs text-slate-300">
          Your live Æ balance is synced with Pixelized Gems for Exclusive Store purchases.
          {initialLinkedAt
            ? ` Linked ${new Date(initialLinkedAt).toLocaleDateString()}.`
            : ""}
        </p>

        {connectState?.ok && connectState.message && (
          <p
            role="status"
            className="mt-2 rounded-lg border border-emerald-400/30 bg-emerald-500/15 px-3 py-2 text-xs text-emerald-200"
          >
            {connectState.message}
          </p>
        )}

        {disconnectState && !disconnectState.ok && disconnectState.message && (
          <p
            role="alert"
            className="mt-2 rounded-lg border border-rose-400/40 bg-rose-500/15 px-3 py-2 text-xs text-rose-200"
          >
            {disconnectState.message}
          </p>
        )}

        <div className="mt-3 border-t border-white/10 pt-3">
          {!confirmDisconnect ? (
            <button
              type="button"
              onClick={() => setConfirmDisconnect(true)}
              className="inline-flex min-h-[44px] w-full items-center justify-center rounded-xl border border-rose-400/40 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-200 transition hover:bg-rose-500/20"
            >
              Disconnect Pixelized Gems
            </button>
          ) : (
            <div className="space-y-2 rounded-lg border border-rose-400/35 bg-slate-950/70 p-3">
              <p className="text-xs leading-relaxed text-slate-200">
                Unlink <span className="font-mono text-white">@{linkedUsername}</span> from both
                Aeros Pay and Pixelized Gems? You can reconnect anytime.
              </p>
              <div className="flex gap-2">
                <form action={disconnectAction} className="flex-1">
                  <button
                    type="submit"
                    disabled={disconnectPending}
                    className="inline-flex min-h-[44px] w-full items-center justify-center rounded-lg bg-rose-600 px-3 py-2 text-xs font-bold text-white transition hover:bg-rose-500 disabled:opacity-60"
                  >
                    {disconnectPending ? "Disconnecting..." : "Confirm Disconnect"}
                  </button>
                </form>
                <button
                  type="button"
                  disabled={disconnectPending}
                  onClick={() => setConfirmDisconnect(false)}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-white/10"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="w-full rounded-xl border border-white/15 bg-white/5 p-4 text-left backdrop-blur-sm">
      <div className="space-y-1">
        <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-cyan-300">
          1-to-1 Account Link
        </div>
        <h3 className="text-sm font-bold text-white">
          Connect Your Pixelized Gems Account
        </h3>
        <p className="text-xs leading-relaxed text-slate-300">
          Enter your Pixelized Gems username and password to connect with{" "}
          <span className="font-mono text-white">@{aerosUsername}</span>. Your password is
          verified directly with Pixelized Gems and never stored here.
        </p>
      </div>

      {disconnectState?.ok && disconnectState.message && (
        <p
          role="status"
          className="mt-2 rounded-lg border border-cyan-400/35 bg-cyan-500/15 px-3 py-2 text-xs text-cyan-200"
        >
          {disconnectState.message}
        </p>
      )}

      <form action={connectAction} className="mt-3 space-y-2.5">
        <div>
          <label
            htmlFor="pg-connect-username"
            className="mb-1 block text-xs font-medium text-slate-200"
          >
            Pixelized Gems Username
          </label>
          <input
            id="pg-connect-username"
            name="pgUsername"
            type="text"
            required
            minLength={3}
            maxLength={40}
            autoComplete="username"
            disabled={!bridgeConfigured || connectPending}
            placeholder="Your Pixelized Gems username"
            className="min-h-[44px] w-full rounded-lg border border-white/20 bg-slate-950/70 px-3 py-2 text-sm text-white placeholder:text-slate-400 focus:border-cyan-400 focus:outline-none disabled:opacity-60"
          />
        </div>

        <div>
          <label
            htmlFor="pg-connect-password"
            className="mb-1 block text-xs font-medium text-slate-200"
          >
            Pixelized Gems Password
          </label>
          <div className="relative">
            <input
              id="pg-connect-password"
              name="pgPassword"
              type={showPassword ? "text" : "password"}
              required
              minLength={4}
              maxLength={100}
              autoComplete="current-password"
              disabled={!bridgeConfigured || connectPending}
              placeholder="Your Pixelized Gems password"
              className="min-h-[44px] w-full rounded-lg border border-white/20 bg-slate-950/70 py-2 pl-3 pr-14 text-sm text-white placeholder:text-slate-400 focus:border-cyan-400 focus:outline-none disabled:opacity-60"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded px-2 py-1 text-[11px] font-medium text-slate-300 hover:bg-white/10 hover:text-white"
            >
              {showPassword ? "Hide" : "Show"}
            </button>
          </div>
        </div>

        {connectState && !connectState.ok && connectState.message && (
          <p
            role="alert"
            className="rounded-lg border border-rose-400/40 bg-rose-500/15 px-3 py-2 text-xs text-rose-200"
          >
            {connectState.message}
          </p>
        )}

        <button
          type="submit"
          disabled={!bridgeConfigured || connectPending}
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-cyan-400/50 bg-cyan-500/25 px-4 py-2.5 text-sm font-bold text-cyan-50 shadow-lg shadow-cyan-500/15 transition hover:bg-cyan-500/35 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {connectPending ? "Verifying & Connecting..." : "Verify & Connect Account"}
        </button>
      </form>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
        <a
          href={`${pixelizedGemsUrl.replace(/\/+$/, "")}/profile.html`}
          target="_blank"
          rel="noopener noreferrer"
          className="hover:text-cyan-300"
        >
          Need a Pixelized Gems account? ↗
        </a>
        <a href="/api/pixelized-gems/connect" className="hover:text-cyan-300">
          Browser handoff →
        </a>
      </div>
    </div>
  );
}
