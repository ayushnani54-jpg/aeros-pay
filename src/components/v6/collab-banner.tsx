"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  getCollabRemainingLabel,
  isPixelizedGemsCollabActive,
} from "@/lib/collab";

export function PixelizedGemsCollabBanner() {
  const [nowMs, setNowMs] = useState<number | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (dismissed) return;
    const sync = () => {
      const current = Date.now();
      setNowMs(current);
      return isPixelizedGemsCollabActive(current);
    };
    if (!sync()) return;
    const id = window.setInterval(() => {
      if (!sync()) window.clearInterval(id);
    }, 60_000);
    return () => window.clearInterval(id);
  }, [dismissed]);

  if (dismissed || nowMs === null || !isPixelizedGemsCollabActive(nowMs)) {
    return null;
  }

  const remaining = getCollabRemainingLabel(nowMs);

  return (
    <div className="border-b border-indigo-500/30 bg-gradient-to-r from-slate-950 via-indigo-950 to-emerald-950 px-3 py-2 text-xs text-slate-100">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-400/40 bg-emerald-500/20 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-emerald-300">
            14-Day Collab Event
          </span>
          <span className="font-medium text-slate-100">
            Aeros Pay × Pixelized Gems:
          </span>
          <span className="text-slate-300 sm:hidden">
            Win Diamonds &amp; Aeros promos!
          </span>
          <span className="hidden text-slate-300 sm:inline">
            Play games, win Diamonds every match &amp; unlock special-event Aeros promo codes!
          </span>
        </div>

        <div className="flex w-full items-center justify-between gap-2.5 sm:w-auto sm:justify-end">
          <span className="font-mono text-[11px] text-amber-300">{remaining}</span>
          <Link
            href="/games"
            className="inline-flex min-h-[44px] items-center justify-center rounded-md bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300 sm:min-h-[32px] sm:px-2.5 sm:py-1 sm:text-[11px]"
          >
            Play &amp; Win →
          </Link>
          <button
            type="button"
            onClick={() => setDismissed(true)}
            aria-label="Dismiss collaboration banner"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-md border border-white/20 text-slate-200 transition hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:h-8 sm:w-8"
          >
            <span aria-hidden="true">✕</span>
          </button>
        </div>
      </div>
    </div>
  );
}
