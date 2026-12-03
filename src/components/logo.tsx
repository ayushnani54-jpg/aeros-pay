import { useId } from "react";

type AerosLogoProps = {
  className?: string;
  size?: number;
  title?: string;
};

/**
 * The Aeros Pay wordmark icon: a bold, geometric "A" with two thin
 * parallel "air line" cut-throughs — the Air/AR sovereign economy motif.
 * Uses `currentColor` and an SVG mask so it adapts cleanly to light and dark themes.
 */
export function AerosLogo({ className, size = 32, title = "Aeros Pay" }: AerosLogoProps) {
  const maskId = useId();

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      role="img"
      aria-label={title}
    >
      <title>{title}</title>
      <defs>
        <mask id={maskId}>
          <rect x="0" y="0" width="100" height="100" fill="white" />
          {/* Air / AR double-line cut-through */}
          <path
            d="M6 65 L94 53"
            stroke="black"
            strokeWidth="5.5"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M6 80 L94 68"
            stroke="black"
            strokeWidth="5.5"
            strokeLinecap="round"
            fill="none"
          />
        </mask>
      </defs>
      {/* The "A" — three bold monoline strokes */}
      <g mask={`url(#${maskId})`} stroke="currentColor" strokeWidth="13" strokeLinecap="round" fill="none">
        <path d="M50 14 L14 88" />
        <path d="M50 14 L86 88" />
        <path d="M27.5 60 L72.5 60" />
      </g>
    </svg>
  );
}
