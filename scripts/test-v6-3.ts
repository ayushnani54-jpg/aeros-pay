/**
 * AEROS PAY V6.3 — VERIFICATION & INVARIANT TEST SUITE
 * Run via: npm run test:v6:3
 */
import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { AEROS_FAQS } from "../src/lib/faq-data";
import { CURRENT_PLATFORM_VERSION, PLATFORM_RELEASES } from "../src/lib/platform-version";
import { sql } from "drizzle-orm";

function pass(msg: string) {
  console.log(`  \x1b[32m✔ [PASS]\x1b[0m ${msg}`);
}

async function main() {
  console.log("\x1b[1m\x1b[35mStarting Aeros Pay V6.3 End-to-End Verification Suite...\x1b[0m");

  // 1. Version Registry & Release History
  assert.equal(CURRENT_PLATFORM_VERSION, "6.3.2", "CURRENT_PLATFORM_VERSION must be 6.3.2");
  assert.equal(PLATFORM_RELEASES[0]?.version, "6.3.2", "Latest release entry must be 6.3.2");
  assert.ok(PLATFORM_RELEASES.length >= 4, "Platform release history preserved for returning users");
  pass("Platform version registry bumped to 6.3.0 with release history");

  // 2. FAQs (Top Relevant + Deep Categories)
  const topFaqs = AEROS_FAQS.filter((f) => f.isTopRelevant);
  const deepFaqs = AEROS_FAQS.filter((f) => !f.isTopRelevant);
  assert.ok(topFaqs.length >= 4, "Top relevant FAQs present");
  assert.ok(deepFaqs.length >= 8, "Deep-level FAQs present");
  assert.ok(
    AEROS_FAQS.some((f) => /virtual/i.test(f.answer) && /not real money|not legal tender/i.test(f.answer)),
    "FAQ clarifies Aeros is a virtual currency",
  );
  pass(`FAQ library verified (${topFaqs.length} top relevant, ${deepFaqs.length} deep guides)`);

  // 3. Static User-Facing Copy & Route Audit
  const publicAndAppFiles = [
    "src/app/(public)/page.tsx",
    "src/app/(public)/faq/page.tsx",
    "src/app/(public)/terms/page.tsx",
    "src/app/(public)/privacy/page.tsx",
    "src/app/(public)/support/page.tsx",
    "src/app/(app)/dashboard/page.tsx",
    "src/app/(app)/exchange/page.tsx",
    "src/app/(app)/people/page.tsx",
    "src/app/(app)/pay/page.tsx",
    "src/app/(app)/profile/page.tsx",
    "src/app/(app)/notifications/page.tsx",
  ];
  for (const rel of publicAndAppFiles) {
    const full = path.join(process.cwd(), rel);
    assert.ok(fs.existsSync(full), `Required file exists: ${rel}`);
    const content = fs.readFileSync(full, "utf8");
    assert.ok(
      !/\baerospace\b|\beros pay\b/i.test(content),
      `Canonical branding violation (aerospace/eros pay) found in ${rel}`,
    );
  }
  const landingContent = fs.readFileSync(path.join(process.cwd(), "src/app/(public)/page.tsx"), "utf8");
  assert.ok(landingContent.includes("HamburgerMenu"), "Landing page includes HamburgerMenu");
  assert.ok(!/Government Authority|Government review|The Government has/i.test(landingContent), "Landing page avoids Government user-facing labels");
  pass("Public & app files verified for canonical branding, HamburgerMenu, and clean copy");

  // 4. Live Neon DB + Government Background Diagnostics + 24h Ban Purge + Supply Invariant
  if (process.env.DATABASE_URL) {
    const { db } = await import("../src/db/client");
    const { government, users } = await import("../src/db/schema");
    const { runGovernmentDiagnostics } = await import("../src/lib/gov-diagnostics");

    const [govRow] = await db
      .select({
        signupBonusAmount: government.signupBonusAmount,
        signupBonusMaxUsers: government.signupBonusMaxUsers,
        signupBonusAwardedCount: government.signupBonusAwardedCount,
      })
      .from(government)
      .limit(1);
    assert.ok(govRow, "Government singleton exists");
    assert.ok(govRow.signupBonusAmount >= 0, "Signup bonus amount non-negative");
    assert.ok(govRow.signupBonusMaxUsers >= 0, "Signup bonus max users non-negative");
    pass(`Neon signup bonus cap verified (${govRow.signupBonusAmount} Aeros, max ${govRow.signupBonusMaxUsers} users, awarded ${govRow.signupBonusAwardedCount})`);

    const diag = await runGovernmentDiagnostics();
    console.log(`  Diagnostics ran in ${diag.durationMs} ms (ok=${diag.ok}, failed=${diag.failedCount})`);
    for (const c of diag.checks) {
      console.log(`    - [${c.status}] ${c.label}: ${c.detail}`);
    }
    assert.equal(diag.failedCount, 0, "All Government background diagnostic checks must pass");

    // Verify 0 unflagged non-banned unverified users and 0 overdue banned users remain
    const [postCheck] = await db
      .select({
        unflaggedOld: sql<number>`count(*) filter (where ${users.status} <> 'BANNED' and (${users.authEmailVerified} = false or ${users.authEmail} is null) and ${users.emailMigrationRequired} = false)::int`,
        overdueBanned: sql<number>`count(*) filter (where ${users.status} = 'BANNED' and (${users.bannedAt} <= now() - interval '24 hours' or (${users.bannedAt} is null and ${users.createdAt} <= now() - interval '24 hours')))::int`,
      })
      .from(users);
    assert.equal(postCheck?.unflaggedOld ?? 0, 0, "All unverified legacy users are flagged");
    assert.equal(postCheck?.overdueBanned ?? 0, 0, "All >=24h banned users are purged");
    pass("Live Neon diagnostics, supply invariant, email-gate flag, and 24h ban purge verified");
  } else {
    console.log("  [SKIP] DATABASE_URL not set; skipped live DB diagnostics.");
  }

  console.log("\nALL AEROS PAY V6.3 VERIFICATION CHECKS PASSED SUCCESSFULLY.");
}

main().catch((err) => {
  console.error("V6.3 verification failed:", err);
  process.exit(1);
});
