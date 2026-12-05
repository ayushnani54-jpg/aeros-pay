import { redirect } from "next/navigation";
import { getActingContext } from "@/lib/auth";
import { listNoticesForUserAndCompanies } from "@/lib/notices";
import { NoticesCenter } from "@/components/v6/notices-center";

export const dynamic = "force-dynamic";

export default async function NoticesPage() {
  const ctx = await getActingContext();
  if (!ctx) redirect("/login");

  const ownedCompanyIds = ctx.availableCompanies.map((c) => c.id);
  const { received, sent } = await listNoticesForUserAndCompanies({
    userId: ctx.user.id,
    ownedCompanyIds,
  });

  const serialize = (rows: typeof received) =>
    rows.map((r) => ({
      ...r,
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
      acknowledgedAt: r.acknowledgedAt ? r.acknowledgedAt.toISOString() : null,
      resolvedAt: r.resolvedAt ? r.resolvedAt.toISOString() : null,
    }));

  return (
    <NoticesCenter
      actingKind={ctx.company ? "COMPANY" : "USER"}
      actingLabel={ctx.company ? ctx.company.name : ctx.user.displayName}
      actingHandle={ctx.company ? ctx.company.username : ctx.user.username}
      received={serialize(received)}
      sent={serialize(sent)}
    />
  );
}
