import assert from "node:assert/strict";
import {
  extractUsernameFromReferralLink,
  parseReferralLinkInput,
} from "../src/lib/referral";

// 1. Bare usernames must be rejected
for (const bad of ["friend", "hii", "ayushfromgov", "admin", "friend_username"]) {
  assert.equal(
    extractUsernameFromReferralLink(bad),
    null,
    `Bare username "${bad}" must be rejected`,
  );
  const parsed = parseReferralLinkInput(bad);
  assert.equal(parsed.ok, false, `parseReferralLinkInput("${bad}") must fail`);
}

// 2. Non-register paths or malformed URLs must be rejected
for (const badUrl of [
  "https://aerospay.vercel.app/login?ref=ayushfromgov",
  "https://aerospay.vercel.app/u/ayushfromgov",
  "https://aerospay.vercel.app/register",
  "https://aerospay.vercel.app/register?ref=ab",
  "https://aerospay.vercel.app/register?ref=bad!name",
  "/dashboard?ref=ayushfromgov",
]) {
  assert.equal(
    extractUsernameFromReferralLink(badUrl),
    null,
    `Invalid referral URL "${badUrl}" must be rejected`,
  );
}

// 3. Valid full & relative referral links must be accepted
assert.equal(
  extractUsernameFromReferralLink("https://aerospay.vercel.app/register?ref=ayushfromgov"),
  "ayushfromgov",
);
assert.equal(
  extractUsernameFromReferralLink("http://localhost:3000/register?ref=Hii_1"),
  "hii_1",
);
assert.equal(
  extractUsernameFromReferralLink("/register?ref=innominate"),
  "innominate",
);

// 4. Empty input is valid (optional referral)
const emptyParsed = parseReferralLinkInput("   ");
assert.deepEqual(emptyParsed, { ok: true, username: null });

console.log("PASS: Referral link validation regression checks passed.");
