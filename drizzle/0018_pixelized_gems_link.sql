-- V6.3.10: Pixelized Gems 1-to-1 Account Link Tracking on Users
-- Forward-only, idempotent migration. Never stores Pixelized Gems passwords.

ALTER TABLE "users"
  ADD COLUMN IF NOT EXISTS "pixelized_gems_username" varchar(64);

ALTER TABLE "users"
  ADD COLUMN IF NOT EXISTS "pixelized_gems_linked_at" timestamp with time zone;

CREATE UNIQUE INDEX IF NOT EXISTS "users_pixelized_gems_username_unique"
  ON "users" (lower("pixelized_gems_username"))
  WHERE "pixelized_gems_username" IS NOT NULL;
