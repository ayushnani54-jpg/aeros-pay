import { redirect } from "next/navigation";
import { getCurrentGovernment } from "@/lib/auth";
import { listAllNoticesForGovernment } from "@/lib/notices";
import { GovNoticesPanel } from "@/components/v6/gov-notices-panel";

export const dynamic = "force-dynamic";

export default async function GovNoticesPage() {
  const gov = await getCurrentGovernment();
  if (!gov) redirect("/government/login");

  const rows = await listAllNoticesForGovernment(200);
  const serialized = rows.map((r) => ({
    ...r,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
    acknowledgedAt: r.acknowledgedAt ? r.acknowledgedAt.toISOString() : null,
    resolvedAt: r.resolvedAt ? r.resolvedAt.toISOString() : null,
  }));

  return <GovNoticesPanel notices={serialized} />;
}
