import Link from "next/link";
import Image from "next/image";
import { AerosLogo } from "@/components/logo";
import { fetchPixelizedGemsOverview } from "@/lib/pixelized-gems";
import { PIXELIZED_GEMS_PUBLIC_URL } from "@/lib/collab";
import { PixelizedGemsOperatorClient } from "@/components/v6/pixelized-gems-operator-client";

export const dynamic = "force-dynamic";

/**
 * Dedicated Dark-Themed Pixelized Gems Operator Control Room inside Aeros Pay.
 * Protected by /gov/layout.tsx server-side Government authentication — no extra
 * security code is prompted when navigated from the Government Panel.
 */
export default async function PixelizedGemsOperatorPage() {
  const overview = await fetchPixelizedGemsOverview(true);

  return (
    <div className="-mx-3 -my-5 min-h-[calc(100vh-5rem)] overflow-x-hidden bg-[#070b14] px-3 py-5 text-slate-100 sm:-mx-6 sm:-my-6 sm:rounded-2xl sm:px-6 sm:py-6">
      <div className="mx-auto max-w-5xl space-y-6">
        {/* Dual-Brand Dark Header */}
        <header className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900/90 p-4 sm:flex-row sm:items-center sm:p-5">
          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
            <div className="flex min-h-[48px] items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2">
              <Image
                src="/pixelized-gems-logo.png"
                alt="Pixelized Gems"
                width={32}
                height={32}
                className="h-8 w-8 rounded-lg object-contain"
              />
              <span className="text-sm font-bold text-white">Pixelized Gems</span>
            </div>

            <span className="text-slate-400">×</span>

            <div className="flex min-h-[48px] items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2">
              <AerosLogo size={24} />
              <span className="text-sm font-semibold text-white">Aeros Pay</span>
            </div>

            <span className="rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-emerald-300">
              Gov Operator Mode
            </span>
          </div>

          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            <a
              href={`${PIXELIZED_GEMS_PUBLIC_URL}/control-room`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-medium text-slate-200 transition hover:bg-slate-700 sm:flex-initial"
            >
              Direct Control URL ↗
            </a>
            <Link
              href="/gov/pixelized-gems"
              className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-medium text-slate-300 transition hover:bg-slate-800 sm:flex-initial"
            >
              ← Gov Panel
            </Link>
          </div>
        </header>

        <PixelizedGemsOperatorClient overview={overview} />
      </div>
    </div>
  );
}
