"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

const TRIGGER_THRESHOLD_PX = 72;
const MAX_PULL_PX = 104;

/**
 * Branded pull-to-refresh gesture for standalone Android / PWA mode.
 * Triggers a Next.js App Router soft refresh when the user pulls down
 * from the top of the page, without relying on Chrome's browser UI.
 */
export function PullToRefresh() {
  const router = useRouter();
  const [pullDistance, setPullDistance] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  const startYRef = useRef<number | null>(null);
  const pullingRef = useRef(false);
  const pullDistanceRef = useRef(0);
  const refreshingRef = useRef(false);

  useEffect(() => {
    function canStartPull(target: EventTarget | null): boolean {
      if (refreshingRef.current) return false;
      if (window.scrollY > 2) return false;
      if (target instanceof HTMLElement) {
        const scrollable = target.closest(
          "[data-no-pull-refresh], [role='dialog'], input, textarea, select",
        );
        if (scrollable) return false;
      }
      return true;
    }

    function onTouchStart(e: TouchEvent) {
      if (e.touches.length !== 1) return;
      if (!canStartPull(e.target)) {
        startYRef.current = null;
        return;
      }
      startYRef.current = e.touches[0].clientY;
      pullingRef.current = false;
    }

    function onTouchMove(e: TouchEvent) {
      if (startYRef.current === null || refreshingRef.current) return;
      if (window.scrollY > 2) {
        startYRef.current = null;
        pullingRef.current = false;
        pullDistanceRef.current = 0;
        setPullDistance(0);
        return;
      }

      const delta = e.touches[0].clientY - startYRef.current;
      if (delta <= 0) {
        if (pullingRef.current) {
          pullingRef.current = false;
          pullDistanceRef.current = 0;
          setPullDistance(0);
        }
        return;
      }

      // Only engage after a small dead-zone so normal taps/scrolls never flicker
      if (delta < 12 && !pullingRef.current) return;

      pullingRef.current = true;
      const damped = Math.min(MAX_PULL_PX, Math.round((delta - 12) * 0.55));
      pullDistanceRef.current = damped;
      setPullDistance(damped);
    }

    function onTouchEnd() {
      if (startYRef.current === null) return;
      startYRef.current = null;

      if (!pullingRef.current) return;
      pullingRef.current = false;

      if (pullDistanceRef.current >= TRIGGER_THRESHOLD_PX && !refreshingRef.current) {
        refreshingRef.current = true;
        setRefreshing(true);
        setPullDistance(TRIGGER_THRESHOLD_PX);
        router.refresh();
        window.setTimeout(() => {
          refreshingRef.current = false;
          pullDistanceRef.current = 0;
          setRefreshing(false);
          setPullDistance(0);
        }, 700);
      } else {
        pullDistanceRef.current = 0;
        setPullDistance(0);
      }
    }

    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: true });
    window.addEventListener("touchend", onTouchEnd, { passive: true });
    window.addEventListener("touchcancel", onTouchEnd, { passive: true });

    return () => {
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("touchend", onTouchEnd);
      window.removeEventListener("touchcancel", onTouchEnd);
    };
  }, [router]);

  if (pullDistance === 0 && !refreshing) return null;

  const progress = Math.min(1, pullDistance / TRIGGER_THRESHOLD_PX);
  const ready = pullDistance >= TRIGGER_THRESHOLD_PX;

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 top-3 z-50 flex justify-center transition-transform duration-150 ease-out"
      style={{
        transform: `translateY(${Math.max(0, pullDistance - 24)}px)`,
        opacity: Math.max(0.25, progress),
      }}
    >
      <div className="flex items-center gap-2 rounded-full border border-border bg-background/95 px-3.5 py-1.5 text-xs font-medium text-foreground shadow-lg backdrop-blur-md">
        <span
          className={`inline-block h-3.5 w-3.5 rounded-full border-2 border-foreground/25 border-t-foreground ${
            refreshing ? "animate-spin" : ""
          }`}
          style={
            refreshing
              ? undefined
              : { transform: `rotate(${Math.round(progress * 270)}deg)` }
          }
        />
        <span>
          {refreshing
            ? "Refreshing Aeros Pay…"
            : ready
              ? "Release to refresh"
              : "Pull to refresh"}
        </span>
      </div>
    </div>
  );
}
