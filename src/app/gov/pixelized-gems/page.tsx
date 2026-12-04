import Link from "next/link";
import Image from "next/image";
import { GovPromoCodesPanel } from "@/components/gov-promo-codes-panel";
import { listPromoCodesForGovernment } from "@/lib/promo-codes";
import { fetchPixelizedGemsOverview } from "@/lib/pixelized-gems";
import {
  PIXELIZED_GEMS_PUBLIC_URL,
  getCollabRemainingLabel,
  isPixelizedGemsCollabActive,
} from "@/lib/collab";

export const dynamic = "force-dynamic";

export default async function GovPixelizedGemsPage() {
  const [promoData, overview] = await Promise.all([
    listPromoCodesForGovernment().catch(() => ({ promoCodes: [], nowMs: 0 })),
    fetchPixelizedGemsOverview().catch(() => null),
  ]);

  const collabActive = isPixelizedGemsCollabActive();
  const remainingLabel = getCollabRemainingLabel();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <Image
            src="/pixelized-gems-logo.png"
            alt="Pixelized Gems"
            width={40}
            height={40}
            className="h-10 w-10 rounded-xl border border-border object-contain"
          />
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">
              Pixelized Gems Control
            </h1>
            <p className="mt-0.5 text-sm text-muted">
              Manage Aeros Pay collaboration promo codes or open the dedicated Pixelized Gems
              Operator Control Room.
            </p>
          </div>
        </div>

        <Link
          href="/gov/pixelized-gems/operator"
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-slate-950 px-5 py-3 text-sm font-semibold text-white shadow-md transition hover:bg-slate-800 sm:w-auto dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400"
        >
          <span>Open Pixelized Gems Control Room</span>
          <span aria-hidden="true">→</span>
        </Link>
      </div>

      {/* Status Summary */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="card p-4">
          <div className="text-xs font-medium text-muted">14-Day Collab Event</div>
          <div className="mt-1 text-lg font-semibold">
            {collabActive ? `Active (${remainingLabel})` : "Completed"}
          </div>
          <p className="mt-1 text-xs text-muted">
            Top collaboration tag auto-removes after 14 days.
          </p>
        </div>

        <div className="card p-4">
          <div className="text-xs font-medium text-muted">Pixelized Gems Players</div>
          <div className="mt-1 text-lg font-semibold">
            {overview ? overview.userCount : "—"}
          </div>
          <p className="mt-1 text-xs text-muted">
            Repo: {overview?.repoFullName || "ayushnani54-jpg/pixelized-gems"}
          </p>
        </div>

        <div className="card min-w-0 p-4">
          <div className="text-xs font-medium text-muted">Direct Control Room URL</div>
          <div className="mt-1 truncate font-mono text-xs font-semibold">
            {PIXELIZED_GEMS_PUBLIC_URL}/control-room
          </div>
          <p className="mt-1 text-xs text-muted">
            Requires 8-digit security code when opened directly; no code needed from here.
          </p>
        </div>
      </div>

      {/* Aeros Pay Promo Codes for Citizens */}
      <GovPromoCodesPanel
        promoCodes={promoData.promoCodes}
        nowMs={promoData.nowMs}
      />
    </div>
  );
}
