import { getAllRegistrationCodes, getPendingAccountApplications } from "@/lib/queries";
import { CodeStatusBadge } from "@/components/status-badge";
import {
  CopyCodeTemplateButton,
  DismissApplicationButton,
  GenerateCodeButton,
  RevokeCodeButton,
} from "@/components/forms/registration-code-actions";
import { formatDateTime } from "@/lib/datetime";

export default async function GovCodesPage() {
  const [codes, pendingResult] = await Promise.all([
    getAllRegistrationCodes(),
    getPendingAccountApplications().then(
      (apps) => ({ apps, error: null as string | null }),
      (err) => {
        console.error("[GovCodesPage] Failed to load pending_applications:", err);
        return {
          apps: [],
          error: "Could not load pending account applications from the database. Refresh to retry.",
        };
      },
    ),
  ]);
  const pendingApps = pendingResult.apps;
  const pendingAppsError = pendingResult.error;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Registration Codes &amp; Applications</h1>
          <p className="text-xs text-muted mt-0.5">
            Review incoming citizen applications, generate 8-digit account creation codes, and copy the email template.
          </p>
        </div>
      </div>

      <section className="card p-5 space-y-3">
        <div>
          <h2 className="text-sm font-semibold">Quick Generate Account Creation Code</h2>
          <p className="text-xs text-muted">
            Generates a single-use 8-digit registration code along with a copy-pastable email message template.
          </p>
        </div>
        <GenerateCodeButton />
      </section>

      <section className="card overflow-x-auto">
        <div className="border-b border-border px-4 py-3 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold">Pending Account Applications ({pendingApps.length})</h2>
            <p className="text-xs text-muted">
              Submitted via /register (auto-expires after 7 days if unactivated).
            </p>
          </div>
        </div>
        {pendingAppsError && (
          <div
            role="alert"
            className="mx-4 mt-3 rounded-lg border border-danger/30 bg-[var(--danger-bg)] p-2.5 text-xs font-medium text-danger"
          >
            {pendingAppsError}
          </div>
        )}
        <table className="w-full text-left text-sm">
          <thead className="border-b border-border text-xs uppercase tracking-wide text-muted">
            <tr>
              <th className="px-4 py-3">Applicant</th>
              <th className="px-4 py-3">Email</th>
              <th className="px-4 py-3">Referral / Social</th>
              <th className="px-4 py-3">Submitted</th>
              <th className="px-4 py-3">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {pendingApps.map((app) => (
              <tr key={app.id} className="align-top hover:bg-surface">
                <td className="px-4 py-3 font-medium">@{app.username}</td>
                <td className="px-4 py-3 font-mono text-xs">{app.email}</td>
                <td className="px-4 py-3 text-xs text-muted space-y-0.5">
                  <div>{app.referralSource}</div>
                  {app.instagramHandle && <div>IG: {app.instagramHandle}</div>}
                  {app.phoneNumber && <div>Phone: {app.phoneNumber}</div>}
                  {app.referralDetail && <div className="italic">{app.referralDetail}</div>}
                </td>
                <td className="px-4 py-3 text-xs text-muted">{formatDateTime(app.createdAt)}</td>
                <td className="px-4 py-3 min-w-[260px] space-y-2">
                  <GenerateCodeButton
                    applicationId={app.id}
                    applicantEmail={app.email}
                    applicantUsername={app.username}
                    buttonLabel={app.status === "CODE_ISSUED" ? "Re-issue Code & Template" : "Generate Code & Template"}
                    compact
                  />
                  <DismissApplicationButton
                    applicationId={app.id}
                    username={app.username}
                  />
                </td>
              </tr>
            ))}
            {pendingApps.length === 0 && !pendingAppsError && (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-muted">
                  No pending account applications right now.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </section>

      <div className="card overflow-x-auto">
        <div className="border-b border-border px-4 py-3">
          <h2 className="text-sm font-semibold">Issued Registration Codes ({codes.length})</h2>
        </div>
        <table className="w-full text-left text-sm">
          <thead className="border-b border-border text-xs uppercase tracking-wide text-muted">
            <tr>
              <th className="px-4 py-3">Code</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Created</th>
              <th className="px-4 py-3">Used at</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {codes.map((c) => (
              <tr key={c.id} className="hover:bg-surface">
                <td className="px-4 py-3 font-mono text-base font-semibold">{c.code}</td>
                <td className="px-4 py-3">
                  <CodeStatusBadge status={c.status} />
                </td>
                <td className="px-4 py-3 text-muted">{formatDateTime(c.createdAt)}</td>
                <td className="px-4 py-3 text-muted">
                  {c.usedAt ? formatDateTime(c.usedAt) : "—"}
                </td>
                <td className="px-4 py-3">
                  {c.status === "UNUSED" && (
                    <div className="flex items-center gap-2">
                      <CopyCodeTemplateButton code={c.code} />
                      <RevokeCodeButton codeId={c.id} />
                    </div>
                  )}
                </td>
              </tr>
            ))}
            {codes.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-muted">
                  No registration codes yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
