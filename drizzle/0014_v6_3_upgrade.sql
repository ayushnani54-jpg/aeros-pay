-- V6.3 Safe Forward-Only Migration:
-- 1) Add configurable signup bonus cap columns to government
-- 2) Create friendships table for friend requests / follow-unfollow
-- 3) Flag legacy unverified users with email_migration_required = true
-- 4) Seed editable landing page content keys in government_public_content
-- Idempotent & zero destructive changes.

BEGIN;

-- 1. Government configurable signup bonus cap
ALTER TABLE "government"
  ADD COLUMN IF NOT EXISTS "signup_bonus_amount" integer NOT NULL DEFAULT 300,
  ADD COLUMN IF NOT EXISTS "signup_bonus_max_users" integer NOT NULL DEFAULT 10,
  ADD COLUMN IF NOT EXISTS "signup_bonus_awarded_count" integer NOT NULL DEFAULT 0;

-- 2. Friendships table
CREATE TABLE IF NOT EXISTS "friendships" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "requester_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "addressee_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "status" varchar(16) NOT NULL DEFAULT 'PENDING',
  "created_at" timestamp with time zone NOT NULL DEFAULT now(),
  "updated_at" timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "friendships_no_self" CHECK ("requester_id" <> "addressee_id"),
  CONSTRAINT "friendships_status_valid" CHECK ("status" IN ('PENDING', 'ACCEPTED', 'DECLINED'))
);

CREATE UNIQUE INDEX IF NOT EXISTS "friendships_pair_unique"
  ON "friendships" ("requester_id", "addressee_id");
CREATE INDEX IF NOT EXISTS "friendships_addressee_status_idx"
  ON "friendships" ("addressee_id", "status");
CREATE INDEX IF NOT EXISTS "friendships_requester_status_idx"
  ON "friendships" ("requester_id", "status");

-- 3. Flag legacy unverified users so they receive the mandatory email verification prompt
UPDATE "users"
SET "email_migration_required" = true
WHERE "status" <> 'BANNED'
  AND ("auth_email_verified" = false OR "auth_email" IS NULL);

-- 4. Seed editable landing page content keys
INSERT INTO "government_public_content" ("key", "value", "label", "enabled", "is_private", "sort_order", "updated_by", "updated_at")
VALUES
  ('landing_hero_badge', 'V6.3 Platform Upgrade Live • Verified Identity & Friends', 'Landing Hero Badge', true, false, 10, 'MIGRATION_0014', NOW()),
  ('landing_hero_title', 'A Sovereign Closed-Loop Virtual Economy.', 'Landing Hero Title', true, false, 11, 'MIGRATION_0014', NOW()),
  ('landing_hero_subtitle', 'Aeros Pay is a purpose-built digital economic platform governed by strict double-entry accounting invariants. Hold, transfer, and trade whole-number Aeros within a regulated community of verified citizens and registered enterprises.', 'Landing Hero Subtitle', true, false, 12, 'MIGRATION_0014', NOW()),
  ('landing_announcement_banner', '', 'Landing Top Announcement Banner (optional)', false, false, 13, 'MIGRATION_0014', NOW())
ON CONFLICT ("key") DO NOTHING;

COMMIT;
