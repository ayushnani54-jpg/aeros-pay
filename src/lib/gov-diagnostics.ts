import "server-only";
import { formatAeros } from "./constants";
import { db } from "@/db/client";
import {
  archiveRepositories,
  companies,
  government,
  pendingApplications,
  registrationCodes,
  supportRequests,
  users,
} from "@/db/schema";
import { and, eq, lte, or, sql } from "drizzle-orm";
import { purgeExpiredBannedAccounts } from "./ban-purge";

export interface DiagnosticCheck {
  id: string;
  label: string;
  status: "PASS" | "WARN" | "FAIL";
  detail: string;
  durationMs: number;
}

export interface GovernmentDiagnosticsReport {
  ok: boolean;
  ranAt: string;
  durationMs: number;
  failedCount: number;
  warningCount: number;
  checks: DiagnosticCheck[];
}

export async function runGovernmentDiagnostics(): Promise<GovernmentDiagnosticsReport> {
  const started = Date.now();
  const checks: DiagnosticCheck[] = [];

  // 1. Database Connectivity & Latency
  {
    const t0 = Date.now();
    try {
      await db.execute(sql`SELECT 1`);
      checks.push({
        id: "db_connectivity",
        label: "Neon PostgreSQL Connectivity",
        status: "PASS",
        detail: `Connected (${Date.now() - t0} ms)`,
        durationMs: Date.now() - t0,
      });
    } catch (err) {
      checks.push({
        id: "db_connectivity",
        label: "Neon PostgreSQL Connectivity",
        status: "FAIL",
        detail: err instanceof Error ? err.message : "Database ping failed.",
        durationMs: Date.now() - t0,
      });
    }
  }

  // 2. Monetary Supply Invariant (SUM(users) + SUM(companies) + gov.balance === gov.totalSupply)
  {
    const t0 = Date.now();
    try {
      const [govRow] = await db.select().from(government).limit(1);
      const [userAgg] = await db
        .select({
          total: sql<number>`coalesce(sum(${users.balance}), 0)::int`,
          neg: sql<number>`count(*) filter (where ${users.balance} < 0)::int`,
        })
        .from(users);
      const [compAgg] = await db
        .select({
          total: sql<number>`coalesce(sum(${companies.balance}), 0)::int`,
          neg: sql<number>`count(*) filter (where ${companies.balance} < 0)::int`,
        })
        .from(companies);

      if (!govRow) {
        checks.push({
          id: "supply_invariant",
          label: "Monetary Supply Invariant",
          status: "FAIL",
          detail: "Government Treasury singleton row is missing.",
          durationMs: Date.now() - t0,
        });
      } else {
        const computed = (userAgg?.total ?? 0) + (compAgg?.total ?? 0) + govRow.balance;
        const diff = computed - govRow.totalSupply;
        const negCount = (userAgg?.neg ?? 0) + (compAgg?.neg ?? 0);
        if (diff !== 0 || negCount > 0) {
          checks.push({
            id: "supply_invariant",
            label: "Monetary Supply Invariant",
            status: "FAIL",
            detail: `Supply mismatch: computed=${computed}, recorded=${govRow.totalSupply} (diff=${diff}), negativeWallets=${negCount}.`,
            durationMs: Date.now() - t0,
          });
        } else {
          checks.push({
            id: "supply_invariant",
            label: "Monetary Supply Invariant",
            status: "PASS",
            detail: `Exact match: ${formatAeros(computed)} conserved across users, companies, and Treasury.`,
            durationMs: Date.now() - t0,
          });
        }
      }
    } catch (err) {
      checks.push({
        id: "supply_invariant",
        label: "Monetary Supply Invariant",
        status: "FAIL",
        detail: err instanceof Error ? err.message : "Failed to verify supply invariant.",
        durationMs: Date.now() - t0,
      });
    }
  }

  // 3. Old-User Email Verification Anomaly Check
  {
    const t0 = Date.now();
    try {
      const [row] = await db
        .select({
          unflagged: sql<number>`count(*) filter (where ${users.status} <> 'BANNED' and (${users.authEmailVerified} = false or ${users.authEmail} is null) and ${users.emailMigrationRequired} = false)::int`,
          totalUnverified: sql<number>`count(*) filter (where ${users.status} <> 'BANNED' and (${users.authEmailVerified} = false or ${users.authEmail} is null))::int`,
        })
        .from(users);

      if ((row?.unflagged ?? 0) > 0) {
        // Auto-heal: ensure legacy unverified users are flagged so they get the pop-up
        await db
          .update(users)
          .set({ emailMigrationRequired: true })
          .where(
            and(
              sql`${users.status} <> 'BANNED'`,
              or(eq(users.authEmailVerified, false), sql`${users.authEmail} IS NULL`),
            ),
          );
      }
      checks.push({
        id: "legacy_email_verification",
        label: "Citizen Email Verification Gate",
        status: "PASS",
        detail: `${row?.totalUnverified ?? 0} citizen(s) pending email verification (all flagged for mandatory pop-up).`,
        durationMs: Date.now() - t0,
      });
    } catch (err) {
      checks.push({
        id: "legacy_email_verification",
        label: "Citizen Email Verification Gate",
        status: "FAIL",
        detail: err instanceof Error ? err.message : "Email verification check failed.",
        durationMs: Date.now() - t0,
      });
    }
  }

  // 4. 24-Hour Banned Account Purge Check
  {
    const t0 = Date.now();
    try {
      const purgeRes = await purgeExpiredBannedAccounts(24);
      if (purgeRes.skippedUsernames.length > 0) {
        checks.push({
          id: "ban_purge_24h",
          label: "24h Banned Account Purge",
          status: "FAIL",
          detail: `Could not purge expired banned user(s): ${purgeRes.skippedUsernames.join(", ")}.`,
          durationMs: Date.now() - t0,
        });
      } else {
        checks.push({
          id: "ban_purge_24h",
          label: "24h Banned Account Purge",
          status: "PASS",
          detail:
            purgeRes.purgedUsers > 0
              ? `Purged ${purgeRes.purgedUsers} expired banned account(s), swept ${formatAeros(purgeRes.sweptAeros)} to Treasury.`
              : "Zero overdue banned accounts in Neon.",
          durationMs: Date.now() - t0,
        });
      }
    } catch (err) {
      checks.push({
        id: "ban_purge_24h",
        label: "24h Banned Account Purge",
        status: "FAIL",
        detail: err instanceof Error ? err.message : "Ban purge check failed.",
        durationMs: Date.now() - t0,
      });
    }
  }

  // 5. Registration Codes & Pending Applications Health
  {
    const t0 = Date.now();
    try {
      const now = new Date();
      const [expiredApps] = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(pendingApplications)
        .where(lte(pendingApplications.expiresAt, now));
      const [unusedCodes] = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(registrationCodes)
        .where(eq(registrationCodes.status, "UNUSED"));

      checks.push({
        id: "codes_and_applications",
        label: "Registration Codes & Applications",
        status: (expiredApps?.count ?? 0) > 25 ? "WARN" : "PASS",
        detail: `${unusedCodes?.count ?? 0} active UNUSED code(s), ${expiredApps?.count ?? 0} expired application(s).`,
        durationMs: Date.now() - t0,
      });
    } catch (err) {
      checks.push({
        id: "codes_and_applications",
        label: "Registration Codes & Applications",
        status: "FAIL",
        detail: err instanceof Error ? err.message : "Codes & applications check failed.",
        durationMs: Date.now() - t0,
      });
    }
  }

  // 6. GitHub Archive Storage Capacity (900 MB cap)
  {
    const t0 = Date.now();
    try {
      const repos = await db.select().from(archiveRepositories);
      const critical = repos.filter((r) => r.estimatedBytesUsed >= 900 * 1024 * 1024);
      if (critical.length > 0) {
        checks.push({
          id: "archive_capacity",
          label: "15-Repo GitHub Archive Capacity",
          status: "FAIL",
          detail: `${critical.length} archive repository(s) reached >= 900 MB cap and need rollover.`,
          durationMs: Date.now() - t0,
        });
      } else {
        checks.push({
          id: "archive_capacity",
          label: "15-Repo GitHub Archive Capacity",
          status: "PASS",
          detail: `All ${repos.length} tracked archive repositories are below the 900 MB rollover threshold.`,
          durationMs: Date.now() - t0,
        });
      }
    } catch (err) {
      checks.push({
        id: "archive_capacity",
        label: "15-Repo GitHub Archive Capacity",
        status: "FAIL",
        detail: err instanceof Error ? err.message : "Archive capacity check failed.",
        durationMs: Date.now() - t0,
      });
    }
  }

  // 7. Support Delivery Queue
  {
    const t0 = Date.now();
    try {
      const [failedSupport] = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(supportRequests)
        .where(eq(supportRequests.deliveryStatus, "FAILED"));
      if ((failedSupport?.count ?? 0) > 0) {
        checks.push({
          id: "support_delivery",
          label: "Support & Contact Delivery Queue",
          status: "WARN",
          detail: `${failedSupport.count} support ticket(s) had email delivery failure (stored safely in Neon).`,
          durationMs: Date.now() - t0,
        });
      } else {
        checks.push({
          id: "support_delivery",
          label: "Support & Contact Delivery Queue",
          status: "PASS",
          detail: "No failed support deliveries.",
          durationMs: Date.now() - t0,
        });
      }
    } catch (err) {
      checks.push({
        id: "support_delivery",
        label: "Support & Contact Delivery Queue",
        status: "FAIL",
        detail: err instanceof Error ? err.message : "Support queue check failed.",
        durationMs: Date.now() - t0,
      });
    }
  }

  const failedCount = checks.filter((c) => c.status === "FAIL").length;
  const warningCount = checks.filter((c) => c.status === "WARN").length;

  return {
    ok: failedCount === 0,
    ranAt: new Date().toISOString(),
    durationMs: Date.now() - started,
    failedCount,
    warningCount,
    checks,
  };
}
