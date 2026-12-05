-- Aeros Pay V6.3.3 — Official Notices & Warnings System
-- Supports Government -> Citizen/Company, Company -> Citizen/Company, and Citizen -> Citizen/Company
-- Strictly separates issuer authority (GOVERNMENT vs COMPANY vs USER) server-side.

CREATE SEQUENCE IF NOT EXISTS "public"."notice_warning_number_seq" START WITH 1 INCREMENT BY 1;

CREATE TABLE IF NOT EXISTS "notices_warnings" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "reference_number" varchar(32) NOT NULL UNIQUE,
  "kind" varchar(16) NOT NULL,
  "severity" varchar(20) DEFAULT 'INFO' NOT NULL,
  "category" varchar(40) DEFAULT 'GENERAL' NOT NULL,
  "issuer_type" varchar(16) NOT NULL,
  "issuer_id" uuid,
  "issuer_username" varchar(64) NOT NULL,
  "issuer_label" varchar(120) NOT NULL,
  "recipient_type" varchar(16) NOT NULL,
  "recipient_id" uuid NOT NULL,
  "recipient_username" varchar(64) NOT NULL,
  "recipient_label" varchar(120) NOT NULL,
  "subject" varchar(140) NOT NULL,
  "body" text NOT NULL,
  "status" varchar(20) DEFAULT 'ACTIVE' NOT NULL,
  "acknowledged_at" timestamp with time zone,
  "acknowledged_by_user_id" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  "resolved_at" timestamp with time zone,
  "revoked_reason" text,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "notices_warnings_kind_valid" CHECK ("kind" IN ('NOTICE', 'WARNING')),
  CONSTRAINT "notices_warnings_severity_valid" CHECK ("severity" IN ('INFO', 'CAUTION', 'WARNING', 'FINAL_WARNING')),
  CONSTRAINT "notices_warnings_issuer_type_valid" CHECK ("issuer_type" IN ('GOVERNMENT', 'COMPANY', 'USER')),
  CONSTRAINT "notices_warnings_recipient_type_valid" CHECK ("recipient_type" IN ('USER', 'COMPANY')),
  CONSTRAINT "notices_warnings_status_valid" CHECK ("status" IN ('ACTIVE', 'ACKNOWLEDGED', 'RESOLVED', 'REVOKED')),
  CONSTRAINT "notices_warnings_body_size" CHECK (octet_length("body") <= 4096)
);

CREATE INDEX IF NOT EXISTS "notices_warnings_recipient_idx"
  ON "notices_warnings" ("recipient_type", "recipient_id", "status", "created_at");

CREATE INDEX IF NOT EXISTS "notices_warnings_issuer_idx"
  ON "notices_warnings" ("issuer_type", "issuer_id", "created_at");

CREATE INDEX IF NOT EXISTS "notices_warnings_status_idx"
  ON "notices_warnings" ("status", "created_at");

CREATE INDEX IF NOT EXISTS "notices_warnings_gov_active_idx"
  ON "notices_warnings" ("recipient_type", "recipient_id")
  WHERE "issuer_type" = 'GOVERNMENT' AND "status" = 'ACTIVE';

CREATE INDEX IF NOT EXISTS "notices_warnings_prune_eligible_idx"
  ON "notices_warnings" ("acknowledged_at")
  WHERE "issuer_type" <> 'GOVERNMENT' AND "status" = 'ACKNOWLEDGED';
