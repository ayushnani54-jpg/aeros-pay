-- Aeros Pay V6.3.9 — Official Æ Currency Symbol Standardization
-- Safe, forward-only, 100% idempotent data text migration.
-- Standardizes stored user-facing currency amounts & unit labels in Neon
-- to use the official Æ currency symbol (matching ₹ notation, e.g. Æ1,000),
-- while preserving proper brand/module names (Aeros Pay, Aeros Exchange, etc.).

BEGIN;

-- 1. Platform feature flags description
UPDATE "platform_feature_flags"
SET "description" = regexp_replace("description", '\yINR-to-Aeros\y', 'INR-to-Æ', 'g'),
    "updated_at" = NOW()
WHERE "description" ~ '\yINR-to-Aeros\y';

-- 2. Government public content (announcement banner & landing subtitle)
UPDATE "government_public_content"
SET "value" = regexp_replace(
      regexp_replace("value", '([+-]?)([0-9][0-9,]*) (?:Aeros|A)\y', '\1Æ\2', 'g'),
      '\ywhole-number Aeros\y', 'whole-number Æ', 'g'
    ),
    "updated_at" = NOW()
WHERE "value" ~ '([+-]?)([0-9][0-9,]*) (?:Aeros|A)\y'
   OR "value" ~ '\ywhole-number Aeros\y';

-- 3. Exchange package policies (descriptions & disclosures)
UPDATE "exchange_package_policies"
SET "description" = regexp_replace("description", '\yvirtual Aeros\y', 'virtual Æ', 'g'),
    "disclosure_text" = regexp_replace("disclosure_text", '^Aeros is ', 'Aeros (Æ) is ', 'g')
WHERE "description" ~ '\yvirtual Aeros\y'
   OR "disclosure_text" ~ '^Aeros is ';

-- 4. Platform updates feed (historical issuance announcements)
UPDATE "updates"
SET "title" = regexp_replace("title", '([+-]?)([0-9][0-9,]*) (?:Aeros|A)\y', '\1Æ\2', 'g'),
    "content" = regexp_replace("content", '([+-]?)([0-9][0-9,]*) (?:Aeros|A)\y', '\1Æ\2', 'g')
WHERE "title" ~ '([+-]?)([0-9][0-9,]*) (?:Aeros|A)\y'
   OR "content" ~ '([+-]?)([0-9][0-9,]*) (?:Aeros|A)\y';

-- 5. User notifications
UPDATE "notifications"
SET "message" = regexp_replace("message", '([+-]?)([0-9][0-9,]*) (?:Aeros|A)\y', '\1Æ\2', 'g')
WHERE "message" ~ '([+-]?)([0-9][0-9,]*) (?:Aeros|A)\y';

-- 6. Transaction ledger reasons (if any contain numeric Aeros/A unit)
UPDATE "transactions"
SET "reason" = regexp_replace("reason", '([+-]?)([0-9][0-9,]*) (?:Aeros|A)\y', '\1Æ\2', 'g')
WHERE "reason" ~ '([+-]?)([0-9][0-9,]*) (?:Aeros|A)\y';

-- 7. Audit logs reason / previous_value / new_value
UPDATE "audit_logs"
SET "reason" = CASE
      WHEN "reason" IS NOT NULL THEN regexp_replace("reason", '([+-]?)([0-9][0-9,]*) (?:Aeros|A)\y', '\1Æ\2', 'g')
      ELSE NULL
    END,
    "previous_value" = CASE
      WHEN "previous_value" IS NOT NULL THEN regexp_replace("previous_value", '([+-]?)([0-9][0-9,]*) (?:Aeros|A)\y', '\1Æ\2', 'g')
      ELSE NULL
    END,
    "new_value" = CASE
      WHEN "new_value" IS NOT NULL THEN regexp_replace("new_value", '([+-]?)([0-9][0-9,]*) (?:Aeros|A)\y', '\1Æ\2', 'g')
      ELSE NULL
    END
WHERE ("reason" ~ '([+-]?)([0-9][0-9,]*) (?:Aeros|A)\y')
   OR ("previous_value" ~ '([+-]?)([0-9][0-9,]*) (?:Aeros|A)\y')
   OR ("new_value" ~ '([+-]?)([0-9][0-9,]*) (?:Aeros|A)\y');

COMMIT;
