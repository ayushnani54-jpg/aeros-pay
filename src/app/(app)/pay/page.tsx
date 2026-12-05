import { getActingContext } from "@/lib/auth";
import { PayForm } from "@/components/forms/pay-form";
import { effectiveUserStatus } from "@/lib/status";
import { getGovernmentSingleton } from "@/lib/queries";
import { OfflineQueuePanel } from "@/components/offline/offline-queue-panel";

export default async function PayPage({ searchParams }: PageProps<"/pay">) {
  const ctx = await getActingContext();
  if (!ctx) return null;

  const params = await searchParams;
  const prefill = typeof params.to === "string" ? params.to : undefined;

  const status = effectiveUserStatus(ctx.user);

  // Offline payments are personal-wallet only — a company acting-context
  // never sees the offline queue panel at all, matching that a company can
  // never obtain an offline authorization (src/lib/offline-auth.ts).
  const gov = ctx.company ? null : await getGovernmentSingleton();

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Pay</h1>
        <p className="mt-1 text-xs text-muted">
          2% tax on citizen transfers · 5% tax for companies
        </p>
      </div>

      {status === "SUSPENDED" ? (
        <div className="card p-6">
          <p className="font-medium">Payments are paused</p>
          <p className="mt-1 text-sm text-muted">
            Your account is suspended, so you cannot send Aeros right now. You can still receive
            payments and view your history.
          </p>
        </div>
      ) : (
        <PayForm
          walletLabel={ctx.displayLabel}
          walletHandle={ctx.handle}
          balance={ctx.balance}
          prefillRecipient={prefill}
        />
      )}

      {gov && (
        <OfflineQueuePanel offlinePolicyEnabled={gov.offlineTransactionsEnabled} showQueueForm />
      )}
    </div>
  );
}
