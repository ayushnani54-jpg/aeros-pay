-- Forward-only additive migration for Promo Codes (Pixelized Games & Government Rewards)
CREATE TABLE IF NOT EXISTS "promo_codes" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "code" varchar(64) NOT NULL UNIQUE,
  "reward_amount" integer NOT NULL,
  "max_uses" integer DEFAULT 1 NOT NULL,
  "used_count" integer DEFAULT 0 NOT NULL,
  "is_active" boolean DEFAULT true NOT NULL,
  "note" text,
  "expires_at" timestamp with time zone,
  "created_by" varchar(64) DEFAULT 'GOVERNMENT' NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "promo_codes_reward_positive" CHECK ("reward_amount" >= 1),
  CONSTRAINT "promo_codes_max_uses_positive" CHECK ("max_uses" >= 1),
  CONSTRAINT "promo_codes_used_count_valid" CHECK ("used_count" >= 0 AND "used_count" <= "max_uses")
);

CREATE INDEX IF NOT EXISTS "promo_codes_active_idx" ON "promo_codes" ("is_active", "created_at");

CREATE TABLE IF NOT EXISTS "promo_code_redemptions" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "promo_code_id" uuid NOT NULL REFERENCES "promo_codes"("id") ON DELETE RESTRICT,
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE RESTRICT,
  "code_snapshot" varchar(64) NOT NULL,
  "reward_amount" integer NOT NULL,
  "transaction_id" uuid REFERENCES "transactions"("id") ON DELETE SET NULL,
  "tx_ref" varchar(32) NOT NULL,
  "redeemed_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "promo_redemption_reward_positive" CHECK ("reward_amount" >= 1)
);

CREATE UNIQUE INDEX IF NOT EXISTS "promo_redemption_code_user_unique" ON "promo_code_redemptions" ("promo_code_id", "user_id");
CREATE INDEX IF NOT EXISTS "promo_redemption_user_idx" ON "promo_code_redemptions" ("user_id", "redeemed_at");
CREATE INDEX IF NOT EXISTS "promo_redemption_code_idx" ON "promo_code_redemptions" ("promo_code_id", "redeemed_at");

-- Update official support email & phone in existing rows
UPDATE "government"
SET "support_email" = 'aerospayofficial@gmail.com'
WHERE "support_email" IN ('aerospay.official@gmail.com', 'support@aerospay.com');

UPDATE "government_public_content"
SET "value" = 'aerospayofficial@gmail.com'
WHERE "key" = 'support_email' AND "value" IN ('aerospay.official@gmail.com', 'support@aerospay.com');

INSERT INTO "government_public_content" ("key", "value", "label", "enabled", "is_private", "sort_order")
VALUES ('support_phone', '919477081764', 'Official Support Phone / WhatsApp', true, false, 2)
ON CONFLICT ("key") DO UPDATE SET "value" = EXCLUDED."value";
