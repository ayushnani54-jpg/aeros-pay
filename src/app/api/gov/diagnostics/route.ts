import { NextResponse } from "next/server";
import { requireGovernment } from "@/lib/auth";
import { runGovernmentDiagnostics } from "@/lib/gov-diagnostics";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireGovernment();
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const report = await runGovernmentDiagnostics();
    return NextResponse.json(report);
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        failedCount: 1,
        warningCount: 0,
        ranAt: new Date().toISOString(),
        durationMs: 0,
        checks: [
          {
            id: "diagnostics_runner",
            label: "Diagnostics Runner",
            status: "FAIL",
            detail: err instanceof Error ? err.message : "Diagnostics runner crashed.",
            durationMs: 0,
          },
        ],
      },
      { status: 500 },
    );
  }
}
