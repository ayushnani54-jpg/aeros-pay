import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });
import crypto from "crypto";
import assert from "node:assert/strict";
import { NextRequest } from "next/server";
import { eq, sql } from "drizzle-orm";
import { db, ensureV5SchemaMigrated } from "../src/db/client";
import { government, notifications, transactions, users } from "../src/db/schema";
import {
  buildPixelizedGemsConnectUrl,
  signPixelizedGemsLinkToken,
  verifyBridgeSecret,
} from "../src/lib/pixelized-gems-bridge";
import { GET as walletGet } from "../src/app/api/pixelized-gems/wallet/route";
import { POST as spendPost } from "../src/app/api/pixelized-gems/spend/route";
import { linkCitizenToPixelizedGems } from "../src/lib/pixelized-gems-link";

async function main() {
  const testSecret = "test_pg_bridge_secret_1234567890abcdef";
  process.env.AEROS_PAY_BRIDGE_SECRET = testSecret;

  console.log("1. Testing verifyBridgeSecret...");
  assert.equal(verifyBridgeSecret(testSecret).ok, true);
  assert.equal(verifyBridgeSecret("wrong-secret").ok, false);
  assert.equal(verifyBridgeSecret(null).ok, false);

  console.log("2. Testing signPixelizedGemsLinkToken & buildPixelizedGemsConnectUrl...");
  const token = signPixelizedGemsLinkToken({
    aerosUserId: "00000000-0000-0000-0000-000000000001",
    aerosUsername: "testcitizen",
    aerosBalance: 250,
  });
  const parts = token.split(".");
  assert.equal(parts.length, 2, "Token must be base64url(payload).base64url(sig)");
  const [payloadB64, sigB64] = parts;
  const expectedSig = crypto
    .createHmac("sha256", testSecret)
    .update(payloadB64)
    .digest("base64url");
  assert.equal(sigB64, expectedSig, "HMAC-SHA256 signature must match");
  const decoded = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8"));
  assert.equal(decoded.aerosUserId, "00000000-0000-0000-0000-000000000001");
  assert.equal(decoded.aerosUsername, "testcitizen");
  assert.equal(decoded.aerosBalance, 250);
  assert.equal(decoded.returnUrl, "https://aerospay.vercel.app/games");
  assert.ok(decoded.exp > decoded.iat);

  const connectUrl = new URL(
    buildPixelizedGemsConnectUrl({
      aerosUserId: "00000000-0000-0000-0000-000000000001",
      aerosUsername: "testcitizen",
      aerosBalance: 250,
    }),
  );
  assert.equal(connectUrl.origin + connectUrl.pathname, "https://pixelizedgems.vercel.app/connect.html");
  assert.equal(connectUrl.searchParams.get("token"), token);
  assert.equal(connectUrl.searchParams.get("aeros_user"), "testcitizen");
  assert.equal(connectUrl.searchParams.get("balance"), "250");
  assert.equal(connectUrl.searchParams.get("return_url"), "https://aerospay.vercel.app/games");

  console.log("3. Testing Neon DB wallet & spend endpoints...");
  await ensureV5SchemaMigrated();

  const tempUsername = `pgtest_${crypto.randomBytes(4).toString("hex")}`;
  const tempPgUsername = `pglinked_${crypto.randomBytes(4).toString("hex")}`;
  const [govBefore] = await db.select().from(government).limit(1);
  assert.ok(govBefore, "Government singleton must exist in Neon DB");

  const [createdUser] = await db
    .insert(users)
    .values({
      username: tempUsername,
      passwordHash: "$2b$10$testplaceholderhashdonotuse000000000000000000000000000",
      displayName: "PG Bridge Test Citizen",
      balance: 100,
      status: "ACTIVE",
      accessLevel: "ACTIVE_MEMBER",
      authEmailVerified: true,
      pixelizedGemsUsername: tempPgUsername,
      pixelizedGemsLinkedAt: new Date(),
    })
    .returning();

  let createdTxId: string | null = null;
  try {
    // Unauthorized check
    const unauthReq = new NextRequest(
      `http://localhost/api/pixelized-gems/wallet?username=${tempUsername}`,
      { headers: { "x-pg-bridge-secret": "bad-secret" } },
    );
    const unauthRes = await walletGet(unauthReq);
    assert.equal(unauthRes.status, 401);

    // Valid wallet lookup
    const walletReq = new NextRequest(
      `http://localhost/api/pixelized-gems/wallet?username=${tempUsername}`,
      { headers: { "x-pg-bridge-secret": testSecret } },
    );
    const walletRes = await walletGet(walletReq);
    assert.equal(walletRes.status, 200);
    const walletJson = await walletRes.json();
    assert.equal(walletJson.balance, 100);

    // Insufficient balance -> 402
    const insuffReq = new NextRequest("http://localhost/api/pixelized-gems/spend", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-pg-bridge-secret": testSecret,
      },
      body: JSON.stringify({
        aerosUsername: tempUsername,
        amount: 500,
        reason: "Exclusive Store: Golden Crown",
      }),
    });
    const insuffRes = await spendPost(insuffReq);
    assert.equal(insuffRes.status, 402);

    // Valid spend -> 200, atomic debit + Treasury credit + ledger row
    const spendReq = new NextRequest("http://localhost/api/pixelized-gems/spend", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-pg-bridge-secret": testSecret,
      },
      body: JSON.stringify({
        aerosUsername: tempUsername,
        amount: 40,
        reason: "Exclusive Store: Neon Blade",
      }),
    });
    const spendRes = await spendPost(spendReq);
    assert.equal(spendRes.status, 200);
    const spendJson = await spendRes.json();
    assert.equal(spendJson.ok, true);
    assert.equal(spendJson.balance, 60);

    // Verify ledger row & Treasury balance
    const [txRow] = await db
      .select()
      .from(transactions)
      .where(eq(transactions.senderId, createdUser.id))
      .limit(1);
    assert.ok(txRow, "Ledger transaction must be recorded");
    createdTxId = txRow.id;
    assert.equal(txRow.type, "GOVERNMENT_RECEIPT");
    assert.equal(txRow.grossAmount, 40);
    assert.equal(txRow.netAmount, 40);
    assert.equal(txRow.reason, "Exclusive Store: Neon Blade");

    const [govAfter] = await db
      .select({ balance: government.balance })
      .from(government)
      .where(eq(government.id, govBefore.id))
      .limit(1);
    assert.equal(govAfter.balance, govBefore.balance + 40, "Treasury must receive spent Aeros");

    console.log("4. Testing linkCitizenToPixelizedGems (in-app username/password connect)...");
    const pgTestUsername = tempPgUsername;

    // Invalid credentials -> 401
    const badCredsRes = await linkCitizenToPixelizedGems({
      userId: createdUser.id,
      pgUsername: pgTestUsername,
      pgPassword: "wrong-password",
      fetchImpl: async () =>
        new Response(
          JSON.stringify({ error: "Invalid Pixelized Gems username or password." }),
          { status: 401, headers: { "Content-Type": "application/json" } },
        ),
    });
    assert.equal(badCredsRes.ok, false);

    // Valid credentials -> 200 & persisted on users
    const captured: { body: Record<string, unknown> | null } = { body: null };
    const goodCredsRes = await linkCitizenToPixelizedGems({
      userId: createdUser.id,
      pgUsername: `@${pgTestUsername}`,
      pgPassword: "secret-pg-password",
      fetchImpl: async (_url, init) => {
        captured.body = JSON.parse(String(init?.body || "{}")) as Record<string, unknown>;
        return new Response(
          JSON.stringify({
            ok: true,
            aerosLinked: true,
            username: pgTestUsername,
            aerosLink: { linkedAt: "2026-12-06T08:00:00.000Z" },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      },
    });
    assert.equal(goodCredsRes.ok, true);
    assert.equal(goodCredsRes.linkedUsername, pgTestUsername);
    assert.equal(captured.body?.action, "connect");
    assert.equal(captured.body?.username, pgTestUsername);
    assert.equal(captured.body?.password, "secret-pg-password");
    assert.equal(typeof captured.body?.linkToken, "string");

    const [linkedUser] = await db
      .select({
        pixelizedGemsUsername: users.pixelizedGemsUsername,
        pixelizedGemsLinkedAt: users.pixelizedGemsLinkedAt,
      })
      .from(users)
      .where(eq(users.id, createdUser.id))
      .limit(1);
    assert.equal(linkedUser.pixelizedGemsUsername, pgTestUsername);
    assert.ok(linkedUser.pixelizedGemsLinkedAt instanceof Date);

    // 1-to-1 limit: trying to link a different PG username must be rejected
    const secondLinkRes = await linkCitizenToPixelizedGems({
      userId: createdUser.id,
      pgUsername: "other_pg_user",
      pgPassword: "secret-pg-password",
    });
    assert.equal(secondLinkRes.ok, false);
    assert.ok(secondLinkRes.message.includes("1-to-1"));

    console.log("ALL PIXELIZED GEMS BRIDGE CHECKS PASSED (100% VERIFIED ON LIVE NEON DB).");
  } finally {
    // Clean up temporary test rows & restore Treasury balance
    if (createdTxId) {
      await db.delete(transactions).where(eq(transactions.id, createdTxId));
      await db
        .update(government)
        .set({ balance: sql`${government.balance} - 40` })
        .where(eq(government.id, govBefore.id));
    }
    await db.delete(notifications).where(eq(notifications.userId, createdUser.id));
    await db.delete(users).where(eq(users.id, createdUser.id));
  }
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("BRIDGE VERIFICATION FAILED:", err);
    process.exit(1);
  });
