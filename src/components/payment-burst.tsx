"use client";

/**
 * Compact, theme-aware air-burst animation rendered inside the payment
 * confirmation receipt at the exact moment `PaymentSuccessSound` plays.
 *
 * - Duration: ~1.25 seconds, non-blocking (`pointer-events-none`).
 * - Area: localized 112x112px ring around the confirmation check badge.
 * - Theme: crisp white burst on dark theme (`dark:text-white`),
 *   crisp black burst on light theme (`text-black`).
 */

const BURST_PARTICLES = [
  { angle: 0, dist: 38, size: 4, delay: "0ms" },
  { angle: 30, dist: 46, size: 3, delay: "30ms" },
  { angle: 60, dist: 36, size: 4.5, delay: "15ms" },
  { angle: 90, dist: 48, size: 3, delay: "40ms" },
  { angle: 120, dist: 37, size: 4, delay: "10ms" },
  { angle: 150, dist: 45, size: 3, delay: "35ms" },
  { angle: 180, dist: 38, size: 4.5, delay: "0ms" },
  { angle: 210, dist: 47, size: 3, delay: "25ms" },
  { angle: 240, dist: 36, size: 4, delay: "15ms" },
  { angle: 270, dist: 46, size: 3, delay: "45ms" },
  { angle: 300, dist: 39, size: 4.5, delay: "10ms" },
  { angle: 330, dist: 44, size: 3, delay: "30ms" },
];

export function PaymentBurstEffect() {
  return (
    <div
      aria-hidden="true"
      className="relative mx-auto flex h-24 w-24 items-center justify-center select-none"
    >
      {/* Expanding air-burst shockwave ring */}
      <span
        className="pointer-events-none absolute inset-2 rounded-full border-2 border-black/80 dark:border-white/85"
        style={{
          animation: "aeros-airburst-ring 1.15s cubic-bezier(0.16, 1, 0.3, 1) forwards",
        }}
      />
      <span
        className="pointer-events-none absolute inset-4 rounded-full border border-black/50 dark:border-white/60"
        style={{
          animation: "aeros-airburst-ring 1.3s cubic-bezier(0.16, 1, 0.3, 1) 80ms forwards",
          opacity: 0,
        }}
      />

      {/* 12 radial air-burst micro-sparks */}
      {BURST_PARTICLES.map((p, idx) => {
        const rad = (p.angle * Math.PI) / 180;
        const tx = Math.round(Math.cos(rad) * p.dist);
        const ty = Math.round(Math.sin(rad) * p.dist);
        return (
          <span
            key={idx}
            className="pointer-events-none absolute rounded-full bg-black dark:bg-white"
            style={
              {
                width: `${p.size}px`,
                height: `${p.size}px`,
                "--burst-tx": `${tx}px`,
                "--burst-ty": `${ty}px`,
                animation: `aeros-airburst-spark 1.1s cubic-bezier(0.16, 1, 0.3, 1) ${p.delay} forwards`,
              } as React.CSSProperties
            }
          />
        );
      })}

      {/* Center check badge */}
      <div
        className="relative z-10 flex h-14 w-14 items-center justify-center rounded-full bg-black text-white shadow-sm dark:bg-white dark:text-black"
        style={{
          animation: "aeros-airburst-pop 0.5s cubic-bezier(0.34, 1.56, 0.64, 1) forwards",
        }}
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2.75}
          strokeLinecap="round"
          strokeLinejoin="round"
          className="h-7 w-7"
        >
          <path d="M20 6 9 17l-5-5" />
        </svg>
      </div>
    </div>
  );
}
