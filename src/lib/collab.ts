/**
 * AEROS PAY × PIXELIZED GEMS — 3-Day Collaboration Window
 *
 * The collaboration tag/banner automatically activates at launch and
 * automatically removes itself after exactly 3 days (72 hours).
 */

export const PIXELIZED_GEMS_PUBLIC_URL =
  process.env.NEXT_PUBLIC_PIXELIZED_GEMS_URL || "https://pixelizedgems.vercel.app";

export const PIXELIZED_GEMS_COLLAB_DURATION_MS = 3 * 24 * 60 * 60 * 1000;

export function getCollabStartMs(): number {
  const raw =
    process.env.NEXT_PUBLIC_PIXELIZED_GEMS_COLLAB_START || "2026-12-04T12:00:00.000Z";
  const parsed = Date.parse(raw);
  return Number.isFinite(parsed) ? parsed : Date.parse("2026-12-04T12:00:00.000Z");
}

export function getCollabEndMs(): number {
  return getCollabStartMs() + PIXELIZED_GEMS_COLLAB_DURATION_MS;
}

export function isPixelizedGemsCollabActive(nowMs: number = Date.now()): boolean {
  const start = getCollabStartMs();
  const end = start + PIXELIZED_GEMS_COLLAB_DURATION_MS;
  return nowMs >= start && nowMs < end;
}

export function getCollabRemainingLabel(nowMs: number = Date.now()): string {
  const remaining = Math.max(0, getCollabEndMs() - nowMs);
  if (remaining <= 0) return "Ended";
  const totalMinutes = Math.floor(remaining / 60_000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;
  if (days > 0) return `${days}d ${hours}h left`;
  if (hours > 0) return `${hours}h ${minutes}m left`;
  return `${minutes}m left`;
}
