-- V6.3.2 Safe Forward-Only Migration:
-- 1) Add referral_bonus_enabled & referral_bonus_amount to government
-- 2) Add invited_by_user_id to users
-- 3) Hard-disable exchange, market, and trading flags in DB
-- 4) Purge stale/consumed/expired email_verification_codes to keep Neon lean
-- Idempotent & zero destructive changes to active user/ledger data.

BEGIN;

ALTER TABLE "government"
  ADD COLUMN IF NOT EXISTS "referral_bonus_enabled" boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "referral_bonus_amount" integer NOT NULL DEFAULT 100;

ALTER TABLE "users"
  ADD COLUMN IF NOT EXISTS "invited_by_user_id" uuid;

UPDATE "government"
SET "exchange_enabled" = false,
    "exchange_live_payments_enabled" = false,
    "market_enabled" = false,
    "trading_enabled" = false;

UPDATE "platform_feature_flags"
SET "enabled" = false,
    "reason" = 'Disabled at application level in V6.3.2',
    "updated_at" = NOW()
WHERE "id" IN ('aeros_exchange', 'trading_terminal');

DELETE FROM "email_verification_codes"
WHERE "consumed_at" IS NOT NULL OR "expires_at" <= NOW();

COMMIT;
