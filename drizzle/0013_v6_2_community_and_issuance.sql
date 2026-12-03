-- V6.2 Safe Forward-Only Migration:
-- 1) Update Government max_issuance_amount default & row to 100,000 Aeros
-- 2) Remove deprecated WhatsApp Community / Interdream public content keys
-- 3) Upsert official Instagram Community & Intridium Community URLs
-- Zero destructive table/user/ledger changes. Safe to re-run (idempotent).

BEGIN;

-- 1. Treasury max issuance cap -> 100,000 Aeros
ALTER TABLE "government" ALTER COLUMN "max_issuance_amount" SET DEFAULT 100000;

UPDATE "government"
SET "max_issuance_amount" = 100000,
    "max_issuance_amount_updated_at" = NOW()
WHERE "max_issuance_amount" < 100000;

-- 2. Replace deprecated WhatsApp Community / Interdream links with Instagram & Intridium
DELETE FROM "government_public_content"
WHERE "key" IN ('whatsapp_community_url', 'whatsapp_group_url', 'interdream_url');

INSERT INTO "government_public_content" (
  "key", "value", "label", "enabled", "is_private", "sort_order", "updated_by", "updated_at"
)
VALUES (
  'instagram_url',
  'https://ig.me/j/z4UsyUJYrbo8xeH3/',
  'Instagram Community',
  true,
  false,
  2,
  'MIGRATION_0013',
  NOW()
)
ON CONFLICT ("key") DO UPDATE
SET "value" = EXCLUDED."value",
    "label" = EXCLUDED."label",
    "enabled" = true,
    "updated_by" = 'MIGRATION_0013',
    "updated_at" = NOW();

INSERT INTO "government_public_content" (
  "key", "value", "label", "enabled", "is_private", "sort_order", "updated_by", "updated_at"
)
VALUES (
  'intridium_url',
  'https://intridium.com/d/aerospaypublic',
  'Intridium Community',
  true,
  false,
  3,
  'MIGRATION_0013',
  NOW()
)
ON CONFLICT ("key") DO UPDATE
SET "value" = EXCLUDED."value",
    "label" = EXCLUDED."label",
    "enabled" = true,
    "updated_by" = 'MIGRATION_0013',
    "updated_at" = NOW();

COMMIT;
