import { Pool, type PoolClient } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import * as schema from "./schema";

// A single pooled connection, reused across server actions / route handlers.
// On serverless platforms (Vercel), the pool is scoped per lambda instance;
// keep max connections modest since Postgres connection limits are finite.
declare global {
  var __aerosPgPool: Pool | undefined;
  var __aerosV5SchemaReady: boolean | undefined;
  var __aerosV5SchemaPromise: Promise<void> | undefined;
}

const rawPool =
  global.__aerosPgPool ??
  new Pool({
    connectionString: process.env.DATABASE_URL,
    max: process.env.NODE_ENV === "production" ? 5 : 10,
    connectionTimeoutMillis: 10_000,
    idleTimeoutMillis: 30_000,
    query_timeout: 15_000,
  });

if (process.env.NODE_ENV !== "production") {
  global.__aerosPgPool = rawPool;
}

const origConnect = rawPool.connect.bind(rawPool) as () => Promise<PoolClient>;
const origQuery = rawPool.query.bind(rawPool) as (...args: unknown[]) => Promise<unknown>;

const V5_AUTO_MIGRATION_STATEMENTS: string[] = [
  // --- V4.1 safety checks (0009) ---
  `ALTER TYPE "public"."market_order_side" ADD VALUE IF NOT EXISTS 'SHORT'`,
  `ALTER TYPE "public"."market_order_side" ADD VALUE IF NOT EXISTS 'COVER'`,
  `ALTER TABLE "market_state" ADD COLUMN IF NOT EXISTS "short_selling_enabled" boolean DEFAULT true NOT NULL`,
  `ALTER TABLE "market_state" ADD COLUMN IF NOT EXISTS "short_collateral_ratio_bp" integer DEFAULT 10000 NOT NULL`,
  `ALTER TABLE "market_state" ADD COLUMN IF NOT EXISTS "max_short_units_per_user" integer DEFAULT 1000 NOT NULL`,
  `ALTER TABLE "market_positions" ADD COLUMN IF NOT EXISTS "short_units_held" integer DEFAULT 0 NOT NULL`,
  `ALTER TABLE "market_positions" ADD COLUMN IF NOT EXISTS "short_entry_notional" integer DEFAULT 0 NOT NULL`,
  `ALTER TABLE "market_positions" ADD COLUMN IF NOT EXISTS "short_collateral_locked" integer DEFAULT 0 NOT NULL`,
  `ALTER TABLE "market_positions" ADD COLUMN IF NOT EXISTS "total_shorted_units" integer DEFAULT 0 NOT NULL`,
  `ALTER TABLE "market_positions" ADD COLUMN IF NOT EXISTS "total_covered_units" integer DEFAULT 0 NOT NULL`,
  `CREATE TABLE IF NOT EXISTS "archive_repositories" (
    "repo_key" varchar(48) PRIMARY KEY NOT NULL,
    "repo_owner" varchar(120) DEFAULT '' NOT NULL,
    "repo_name" varchar(120) NOT NULL,
    "branch" varchar(64) DEFAULT 'main' NOT NULL,
    "shard_generation" integer DEFAULT 1 NOT NULL,
    "estimated_bytes_used" integer DEFAULT 0 NOT NULL,
    "warning_threshold_bytes" integer DEFAULT 419430400 NOT NULL,
    "hard_limit_bytes" integer DEFAULT 786432000 NOT NULL,
    "total_batches_pushed" integer DEFAULT 0 NOT NULL,
    "total_records_archived" integer DEFAULT 0 NOT NULL,
    "last_commit_sha" varchar(64),
    "last_push_at" timestamp with time zone,
    "last_verified_at" timestamp with time zone,
    "health_status" varchar(32) DEFAULT 'HEALTHY' NOT NULL,
    "last_error" text,
    "updated_at" timestamp with time zone DEFAULT now() NOT NULL
  )`,
  `ALTER TABLE "archive_batches" ADD COLUMN IF NOT EXISTS "repo_key" varchar(48) DEFAULT 'aeros-archive-ledger' NOT NULL`,
  `ALTER TABLE "archive_batches" ADD COLUMN IF NOT EXISTS "repo_name" varchar(120) DEFAULT 'aeros-archive-ledger' NOT NULL`,
  `ALTER TABLE "archive_batches" ADD COLUMN IF NOT EXISTS "shard_generation" integer DEFAULT 1 NOT NULL`,
  `ALTER TABLE "archive_batches" ADD COLUMN IF NOT EXISTS "state_machine_status" varchar(32) DEFAULT 'COMPLETED' NOT NULL`,
  `ALTER TABLE "archive_batches" ADD COLUMN IF NOT EXISTS "remote_commit_sha" varchar(64)`,
  `ALTER TABLE "archive_batches" ADD COLUMN IF NOT EXISTS "remote_batch_path" varchar(240)`,
  `ALTER TABLE "archive_batches" ADD COLUMN IF NOT EXISTS "remote_manifest_path" varchar(240)`,
  `ALTER TABLE "archive_batches" ADD COLUMN IF NOT EXISTS "remote_index_path" varchar(240)`,
  `ALTER TABLE "archive_batches" ADD COLUMN IF NOT EXISTS "verified_remote_sha256" varchar(64)`,
  `ALTER TABLE "archive_batches" ADD COLUMN IF NOT EXISTS "retry_count" integer DEFAULT 0 NOT NULL`,
  `ALTER TABLE "archive_batches" ADD COLUMN IF NOT EXISTS "last_error" text`,
  `ALTER TABLE "archive_batches" ADD COLUMN IF NOT EXISTS "next_retry_at" timestamp with time zone`,
  `ALTER TABLE "archive_batches" ADD COLUMN IF NOT EXISTS "is_download_all_bundle" boolean DEFAULT false NOT NULL`,
  `CREATE TABLE IF NOT EXISTS "archived_record_ledger" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
    "dataset_key" varchar(48) NOT NULL,
    "record_id" varchar(64) NOT NULL,
    "batch_id" uuid NOT NULL REFERENCES "archive_batches"("id"),
    "repo_key" varchar(48) NOT NULL,
    "remote_batch_path" varchar(240),
    "record_created_at" timestamp with time zone,
    "archived_at" timestamp with time zone DEFAULT now() NOT NULL,
    "cleared_from_neon_at" timestamp with time zone
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "archived_record_dataset_record_unique" ON "archived_record_ledger" USING btree ("dataset_key", "record_id")`,

  // --- V5 Upgrade (0010_v5_upgrade.sql) ---
  `DO $$ BEGIN
    CREATE TYPE "public"."trade_position_direction" AS ENUM('LONG', 'SHORT');
  EXCEPTION WHEN duplicate_object THEN NULL; END $$`,
  `DO $$ BEGIN
    CREATE TYPE "public"."trade_position_status" AS ENUM('OPEN', 'CLOSED');
  EXCEPTION WHEN duplicate_object THEN NULL; END $$`,
  `DO $$ BEGIN
    CREATE TYPE "public"."leverage_request_status" AS ENUM('PENDING', 'APPROVED', 'REJECTED');
  EXCEPTION WHEN duplicate_object THEN NULL; END $$`,
  `DO $$ BEGIN
    CREATE TYPE "public"."employer_type" AS ENUM('GOVERNMENT', 'COMPANY');
  EXCEPTION WHEN duplicate_object THEN NULL; END $$`,
  `DO $$ BEGIN
    CREATE TYPE "public"."job_status" AS ENUM('OPEN', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED', 'CLOSED');
  EXCEPTION WHEN duplicate_object THEN NULL; END $$`,
  `DO $$ BEGIN
    CREATE TYPE "public"."job_application_status" AS ENUM('PENDING', 'ACCEPTED', 'REJECTED', 'WITHDRAWN');
  EXCEPTION WHEN duplicate_object THEN NULL; END $$`,
  `DO $$ BEGIN
    CREATE TYPE "public"."partnership_status" AS ENUM('PROPOSED', 'ACCEPTED_BY_PARTNER', 'REJECTED_BY_PARTNER', 'APPROVED_BY_GOVERNMENT', 'REJECTED_BY_GOVERNMENT', 'TERMINATED');
  EXCEPTION WHEN duplicate_object THEN NULL; END $$`,
  `DO $$ BEGIN
    CREATE TYPE "public"."media_moderation_status" AS ENUM('ACTIVE', 'FLAGGED', 'MODERATED_HIDDEN');
  EXCEPTION WHEN duplicate_object THEN NULL; END $$`,
  `DO $$ BEGIN
    CREATE TYPE "public"."archive_job_status" AS ENUM('IDLE', 'RUNNING', 'COMPLETED', 'FAILED', 'PAUSED');
  EXCEPTION WHEN duplicate_object THEN NULL; END $$`,

  `ALTER TABLE "government" ADD COLUMN IF NOT EXISTS "market_update_interval_minutes" integer DEFAULT 1 NOT NULL`,
  `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "max_leverage" integer DEFAULT 2 NOT NULL`,
  `ALTER TABLE "archive_repositories" ADD COLUMN IF NOT EXISTS "continuation_repo_key" varchar(64)`,
  `ALTER TABLE "archive_repositories" ADD COLUMN IF NOT EXISTS "continuation_repo_name" varchar(120)`,
  `ALTER TABLE "archive_repositories" ADD COLUMN IF NOT EXISTS "is_active_for_writes" boolean DEFAULT true NOT NULL`,

  `INSERT INTO "archive_repositories" ("repo_key", "repo_owner", "repo_name", "branch", "warning_threshold_bytes", "hard_limit_bytes")
   VALUES
     ('aeros-archive-market-index', 'ayushnani54-jpg', 'aeros-archive-market-index', 'main', 838860800, 943718400),
     ('aeros-archive-trading-ledger', 'ayushnani54-jpg', 'aeros-archive-trading-ledger', 'main', 838860800, 943718400),
     ('aeros-archive-payments', 'ayushnani54-jpg', 'aeros-archive-payments', 'main', 838860800, 943718400),
     ('aeros-archive-exchange', 'ayushnani54-jpg', 'aeros-archive-exchange', 'main', 838860800, 943718400),
     ('aeros-archive-refunds', 'ayushnani54-jpg', 'aeros-archive-refunds', 'main', 838860800, 943718400),
     ('aeros-archive-marketplace-listings', 'ayushnani54-jpg', 'aeros-archive-marketplace-listings', 'main', 838860800, 943718400),
     ('aeros-archive-marketplace-orders', 'ayushnani54-jpg', 'aeros-archive-marketplace-orders', 'main', 838860800, 943718400),
     ('aeros-archive-jobs', 'ayushnani54-jpg', 'aeros-archive-jobs', 'main', 838860800, 943718400),
     ('aeros-archive-contracts', 'ayushnani54-jpg', 'aeros-archive-contracts', 'main', 838860800, 943718400),
     ('aeros-archive-company-partnerships', 'ayushnani54-jpg', 'aeros-archive-company-partnerships', 'main', 838860800, 943718400),
     ('aeros-archive-company-finances', 'ayushnani54-jpg', 'aeros-archive-company-finances', 'main', 838860800, 943718400),
     ('aeros-archive-loans', 'ayushnani54-jpg', 'aeros-archive-loans', 'main', 838860800, 943718400),
     ('aeros-archive-media', 'ayushnani54-jpg', 'aeros-archive-media', 'main', 838860800, 943718400),
     ('aeros-archive-government', 'ayushnani54-jpg', 'aeros-archive-government', 'main', 838860800, 943718400),
     ('aeros-archive-audit', 'ayushnani54-jpg', 'aeros-archive-audit', 'main', 838860800, 943718400)
   ON CONFLICT ("repo_key") DO UPDATE SET
     "warning_threshold_bytes" = EXCLUDED."warning_threshold_bytes",
     "hard_limit_bytes" = EXCLUDED."hard_limit_bytes"`,

  `CREATE TABLE IF NOT EXISTS "archive_job_runs" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
    "job_number" varchar(32) NOT NULL UNIQUE,
    "status" "archive_job_status" DEFAULT 'IDLE' NOT NULL,
    "current_phase" varchar(48) DEFAULT 'IDLE' NOT NULL,
    "current_category" varchar(64),
    "current_repo" varchar(120),
    "batches_total" integer DEFAULT 0 NOT NULL,
    "batches_completed" integer DEFAULT 0 NOT NULL,
    "records_processed" integer DEFAULT 0 NOT NULL,
    "records_verified" integer DEFAULT 0 NOT NULL,
    "records_retained_errors" integer DEFAULT 0 NOT NULL,
    "last_error" text,
    "initiated_by_gov_id" uuid REFERENCES "government"("id"),
    "is_locked" boolean DEFAULT false NOT NULL,
    "started_at" timestamp with time zone DEFAULT now() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
    "completed_at" timestamp with time zone
  )`,
  `CREATE INDEX IF NOT EXISTS "archive_job_runs_status_idx" ON "archive_job_runs" ("status", "started_at")`,
  `CREATE INDEX IF NOT EXISTS "archive_job_runs_locked_idx" ON "archive_job_runs" ("is_locked")`,

  `CREATE TABLE IF NOT EXISTS "market_trade_positions" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
    "position_number" varchar(32) NOT NULL UNIQUE,
    "user_id" uuid NOT NULL REFERENCES "users"("id"),
    "direction" "trade_position_direction" NOT NULL,
    "status" "trade_position_status" DEFAULT 'OPEN' NOT NULL,
    "quantity" integer NOT NULL,
    "entry_price" integer NOT NULL,
    "leverage" integer DEFAULT 2 NOT NULL,
    "margin_locked" integer NOT NULL,
    "cost_basis" integer NOT NULL,
    "close_price" integer,
    "realized_pnl" integer DEFAULT 0 NOT NULL,
    "open_tx_ref" varchar(32),
    "close_tx_ref" varchar(32),
    "opened_at" timestamp with time zone DEFAULT now() NOT NULL,
    "closed_at" timestamp with time zone,
    CONSTRAINT "market_trade_positions_quantity_positive" CHECK ("quantity" >= 1),
    CONSTRAINT "market_trade_positions_entry_price_positive" CHECK ("entry_price" >= 1),
    CONSTRAINT "market_trade_positions_margin_positive" CHECK ("margin_locked" >= 1),
    CONSTRAINT "market_trade_positions_leverage_valid" CHECK ("leverage" IN (2, 4, 8, 10))
  )`,
  `CREATE INDEX IF NOT EXISTS "market_trade_positions_user_status_idx" ON "market_trade_positions" ("user_id", "status")`,
  `CREATE INDEX IF NOT EXISTS "market_trade_positions_opened_at_idx" ON "market_trade_positions" ("opened_at")`,

  `CREATE TABLE IF NOT EXISTS "leverage_requests" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
    "user_id" uuid NOT NULL REFERENCES "users"("id"),
    "requested_leverage" integer NOT NULL,
    "current_leverage" integer DEFAULT 2 NOT NULL,
    "status" "leverage_request_status" DEFAULT 'PENDING' NOT NULL,
    "rejection_reason" text,
    "admin_notes" text,
    "user_stats_snapshot" jsonb,
    "reviewed_by_gov_id" uuid REFERENCES "government"("id"),
    "created_at" timestamp with time zone DEFAULT now() NOT NULL,
    "reviewed_at" timestamp with time zone,
    CONSTRAINT "leverage_requests_target_valid" CHECK ("requested_leverage" IN (4, 8, 10))
  )`,
  `CREATE INDEX IF NOT EXISTS "leverage_requests_user_status_idx" ON "leverage_requests" ("user_id", "status")`,
  `CREATE INDEX IF NOT EXISTS "leverage_requests_status_created_idx" ON "leverage_requests" ("status", "created_at")`,

  `CREATE TABLE IF NOT EXISTS "jobs" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
    "job_number" varchar(32) NOT NULL UNIQUE,
    "employer_type" "employer_type" NOT NULL,
    "employer_company_id" uuid REFERENCES "companies"("id"),
    "title" varchar(160) NOT NULL,
    "category" varchar(64) NOT NULL,
    "description" text NOT NULL,
    "requirements" text NOT NULL,
    "compensation_aeros" integer NOT NULL,
    "status" "job_status" DEFAULT 'OPEN' NOT NULL,
    "hired_user_id" uuid REFERENCES "users"("id"),
    "contract_id" uuid REFERENCES "marketplace_contracts"("id"),
    "created_at" timestamp with time zone DEFAULT now() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT "jobs_compensation_positive" CHECK ("compensation_aeros" >= 1)
  )`,
  `CREATE INDEX IF NOT EXISTS "jobs_status_category_idx" ON "jobs" ("status", "category")`,
  `CREATE INDEX IF NOT EXISTS "jobs_employer_idx" ON "jobs" ("employer_type", "employer_company_id")`,

  `CREATE TABLE IF NOT EXISTS "job_applications" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
    "job_id" uuid NOT NULL REFERENCES "jobs"("id"),
    "user_id" uuid NOT NULL REFERENCES "users"("id"),
    "cover_note" text NOT NULL,
    "status" "job_application_status" DEFAULT 'PENDING' NOT NULL,
    "created_at" timestamp with time zone DEFAULT now() NOT NULL,
    "reviewed_at" timestamp with time zone,
    CONSTRAINT "job_applications_user_job_unique" UNIQUE ("job_id", "user_id")
  )`,
  `CREATE INDEX IF NOT EXISTS "job_applications_job_status_idx" ON "job_applications" ("job_id", "status")`,

  `CREATE TABLE IF NOT EXISTS "company_partnerships" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
    "partnership_number" varchar(32) NOT NULL UNIQUE,
    "initiator_company_id" uuid NOT NULL REFERENCES "companies"("id"),
    "partner_company_id" uuid NOT NULL REFERENCES "companies"("id"),
    "title" varchar(160) NOT NULL,
    "terms_description" text NOT NULL,
    "initiator_share_bp" integer DEFAULT 5000 NOT NULL,
    "partner_share_bp" integer DEFAULT 5000 NOT NULL,
    "status" "partnership_status" DEFAULT 'PROPOSED' NOT NULL,
    "rejection_reason" text,
    "gov_tax_rate_bp" integer DEFAULT 500 NOT NULL,
    "total_settled_volume_aeros" integer DEFAULT 0 NOT NULL,
    "created_at" timestamp with time zone DEFAULT now() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT "company_partnerships_not_self" CHECK ("initiator_company_id" <> "partner_company_id"),
    CONSTRAINT "company_partnerships_share_sum" CHECK ("initiator_share_bp" + "partner_share_bp" = 10000),
    CONSTRAINT "company_partnerships_tax_valid" CHECK ("gov_tax_rate_bp" >= 0 AND "gov_tax_rate_bp" <= 5000)
  )`,
  `CREATE INDEX IF NOT EXISTS "company_partnerships_initiator_idx" ON "company_partnerships" ("initiator_company_id", "status")`,
  `CREATE INDEX IF NOT EXISTS "company_partnerships_partner_idx" ON "company_partnerships" ("partner_company_id", "status")`,

  `CREATE TABLE IF NOT EXISTS "partnership_settlements" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
    "settlement_number" varchar(32) NOT NULL UNIQUE,
    "partnership_id" uuid NOT NULL REFERENCES "company_partnerships"("id"),
    "gross_amount" integer NOT NULL,
    "initiator_payout" integer NOT NULL,
    "partner_payout" integer NOT NULL,
    "gov_tax_deducted" integer NOT NULL,
    "reference_note" text NOT NULL,
    "initiator_tx_ref" varchar(32) NOT NULL,
    "partner_tx_ref" varchar(32) NOT NULL,
    "gov_tx_ref" varchar(32) NOT NULL,
    "created_at" timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT "partnership_settlements_gross_positive" CHECK ("gross_amount" >= 1),
    CONSTRAINT "partnership_settlements_balanced" CHECK ("initiator_payout" + "partner_payout" + "gov_tax_deducted" = "gross_amount")
  )`,
  `CREATE INDEX IF NOT EXISTS "partnership_settlements_partnership_idx" ON "partnership_settlements" ("partnership_id", "created_at")`,

  `CREATE TABLE IF NOT EXISTS "media_posts" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
    "post_number" varchar(32) NOT NULL UNIQUE,
    "author_id" uuid NOT NULL REFERENCES "users"("id"),
    "content" text NOT NULL,
    "moderation_status" "media_moderation_status" DEFAULT 'ACTIVE' NOT NULL,
    "moderator_reason" text,
    "moderated_at" timestamp with time zone,
    "likes_count" integer DEFAULT 0 NOT NULL,
    "comments_count" integer DEFAULT 0 NOT NULL,
    "shares_count" integer DEFAULT 0 NOT NULL,
    "is_expired" boolean DEFAULT false NOT NULL,
    "archived_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT "media_posts_likes_nonnegative" CHECK ("likes_count" >= 0),
    CONSTRAINT "media_posts_comments_nonnegative" CHECK ("comments_count" >= 0),
    CONSTRAINT "media_posts_shares_nonnegative" CHECK ("shares_count" >= 0)
  )`,
  `CREATE INDEX IF NOT EXISTS "media_posts_feed_idx" ON "media_posts" ("moderation_status", "is_expired", "created_at")`,
  `CREATE INDEX IF NOT EXISTS "media_posts_author_idx" ON "media_posts" ("author_id", "created_at")`,

  `CREATE TABLE IF NOT EXISTS "media_comments" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
    "post_id" uuid NOT NULL REFERENCES "media_posts"("id"),
    "author_id" uuid NOT NULL REFERENCES "users"("id"),
    "content" text NOT NULL,
    "created_at" timestamp with time zone DEFAULT now() NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS "media_comments_post_idx" ON "media_comments" ("post_id", "created_at")`,

  `CREATE TABLE IF NOT EXISTS "media_likes" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
    "post_id" uuid NOT NULL REFERENCES "media_posts"("id"),
    "user_id" uuid NOT NULL REFERENCES "users"("id"),
    "created_at" timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT "media_likes_post_user_unique" UNIQUE ("post_id", "user_id")
  )`,

  `CREATE TABLE IF NOT EXISTS "media_shares" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
    "post_id" uuid NOT NULL REFERENCES "media_posts"("id"),
    "user_id" uuid NOT NULL REFERENCES "users"("id"),
    "created_at" timestamp with time zone DEFAULT now() NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS "media_shares_post_user_idx" ON "media_shares" ("post_id", "user_id")`,

  // --- V6 Upgrade Statements ---
  `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "auth_email" varchar(255)`,
  `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "auth_email_verified" boolean DEFAULT false NOT NULL`,
  `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "auth_email_verified_at" timestamp with time zone`,
  `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "public_contact_email" varchar(255)`,
  `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "phone_number" varchar(32)`,
  `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "phone_verified" boolean DEFAULT false NOT NULL`,
  `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "phone_verified_at" timestamp with time zone`,
  `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "whatsapp_consent" boolean DEFAULT false NOT NULL`,
  `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "whatsapp_consent_at" timestamp with time zone`,
  `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "phone_reminder_last_dismissed_at" timestamp with time zone`,
  `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "phone_reminder_opt_out" boolean DEFAULT false NOT NULL`,
  `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "access_level" varchar(32) DEFAULT 'VERIFIED_LIMITED' NOT NULL`,
  `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "email_migration_required" boolean DEFAULT false NOT NULL`,
  `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "theme_preference" varchar(16) DEFAULT 'system' NOT NULL`,
  `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "bio" text`,
  `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "avatar_url" text`,
  `ALTER TABLE "users" ALTER COLUMN "registration_code_id" DROP NOT NULL`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "users_auth_email_idx" ON "users" ("auth_email") WHERE "auth_email" IS NOT NULL`,

  `ALTER TABLE "government" ADD COLUMN IF NOT EXISTS "access_path_code" varchar(32) DEFAULT '2027' NOT NULL`,
  `ALTER TABLE "government" ADD COLUMN IF NOT EXISTS "support_email" varchar(255) DEFAULT 'aerospayofficial@gmail.com' NOT NULL`,

  `CREATE TABLE IF NOT EXISTS "email_verification_codes" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
    "email" varchar(255) NOT NULL,
    "user_id" uuid REFERENCES "users"("id") ON DELETE CASCADE,
    "username" varchar(32),
    "password_hash" text,
    "code_hash" varchar(128) NOT NULL,
    "expires_at" timestamp with time zone NOT NULL,
    "attempts" integer DEFAULT 0 NOT NULL,
    "max_attempts" integer DEFAULT 5 NOT NULL,
    "consumed_at" timestamp with time zone,
    "ip_address" varchar(45),
    "created_at" timestamp with time zone DEFAULT now() NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS "email_verif_email_idx" ON "email_verification_codes" ("email")`,
  `CREATE INDEX IF NOT EXISTS "email_verif_user_idx" ON "email_verification_codes" ("user_id")`,

  `CREATE TABLE IF NOT EXISTS "government_activation_codes" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
    "code_hash" varchar(128) NOT NULL UNIQUE,
    "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
    "generated_by" varchar(64) DEFAULT 'GOVERNMENT' NOT NULL,
    "expires_at" timestamp with time zone NOT NULL,
    "consumed_at" timestamp with time zone,
    "consumed_by_user_id" uuid REFERENCES "users"("id") ON DELETE SET NULL,
    "status" varchar(20) DEFAULT 'ACTIVE' NOT NULL,
    "admin_notes" text,
    "created_at" timestamp with time zone DEFAULT now() NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS "gov_activation_user_idx" ON "government_activation_codes" ("user_id")`,
  `CREATE INDEX IF NOT EXISTS "gov_activation_status_idx" ON "government_activation_codes" ("status")`,

  `CREATE TABLE IF NOT EXISTS "platform_feature_flags" (
    "id" varchar(64) PRIMARY KEY NOT NULL,
    "enabled" boolean DEFAULT true NOT NULL,
    "display_name" varchar(120) NOT NULL,
    "description" text NOT NULL,
    "reason" text,
    "updated_by" varchar(64) DEFAULT 'GOVERNMENT' NOT NULL,
    "updated_at" timestamp with time zone DEFAULT now() NOT NULL
  )`,
  `INSERT INTO "platform_feature_flags" ("id", "enabled", "display_name", "description", "reason")
   VALUES
    ('aeros_exchange', false, 'Aeros Exchange', 'INR-to-Æ purchases and package policies', 'Temporarily paused for V6 rollout'),
    ('trading_terminal', false, 'Synthetic Trading Terminal', 'AMI spot trading and hedge-style leverage positions', 'Temporarily paused for V6 rollout'),
    ('marketplace', true, 'Public Marketplace', 'Goods, services, and order escrow', 'Active'),
    ('aeros_media', true, 'Aeros Media', 'Text-only community feed and social posts', 'Active'),
    ('jobs', true, 'Citizen Jobs & Employment', 'Corporate and government job bounties', 'Active'),
    ('partnerships', true, 'Corporate Partnerships', 'Inter-company joint ventures and 50/50 revenue sharing', 'Active'),
    ('companies', true, 'Corporate Accounts & Invoicing', 'Company registration, invoicing, and corporate balances', 'Active')
   ON CONFLICT ("id") DO NOTHING`,

  `CREATE TABLE IF NOT EXISTS "government_public_content" (
    "key" varchar(64) PRIMARY KEY NOT NULL,
    "value" text NOT NULL,
    "label" varchar(120) NOT NULL,
    "enabled" boolean DEFAULT true NOT NULL,
    "is_private" boolean DEFAULT false NOT NULL,
    "sort_order" integer DEFAULT 0 NOT NULL,
    "updated_by" varchar(64) DEFAULT 'GOVERNMENT' NOT NULL,
    "updated_at" timestamp with time zone DEFAULT now() NOT NULL
  )`,
  `INSERT INTO "government_public_content" ("key", "value", "label", "enabled", "is_private", "sort_order")
   VALUES
    ('support_email', 'aerospayofficial@gmail.com', 'Official Support Email', true, false, 1),
    ('support_phone', '919477081764', 'Official Support Phone / WhatsApp', true, false, 2),
    ('instagram_url', 'https://ig.me/j/z4UsyUJYrbo8xeH3/', 'Instagram Community', true, false, 2),
    ('intridium_url', 'https://intridium.com/d/aerospaypublic', 'Intridium Community', true, false, 3),
    ('public_dock_url', 'https://docs.aerospay.com', 'Public Documentation & Dock', true, false, 6),
    ('private_dock_url', 'https://docs.aerospay.com/members', 'Member Private Updates Dock', true, true, 7)
   ON CONFLICT ("key") DO NOTHING`,

  `CREATE TABLE IF NOT EXISTS "support_requests" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
    "ticket_number" varchar(32) NOT NULL UNIQUE,
    "user_id" uuid REFERENCES "users"("id") ON DELETE SET NULL,
    "username" varchar(32),
    "email" varchar(255) NOT NULL,
    "category" varchar(32) NOT NULL,
    "subject" varchar(200) NOT NULL,
    "description" text NOT NULL,
    "severity" varchar(20) DEFAULT 'NORMAL' NOT NULL,
    "relevant_module" varchar(64),
    "steps_to_reproduce" text,
    "expected_behaviour" text,
    "actual_behaviour" text,
    "delivery_status" varchar(32) DEFAULT 'PENDING' NOT NULL,
    "web3forms_message_id" varchar(120),
    "delivery_error" text,
    "retry_count" integer DEFAULT 0 NOT NULL,
    "user_agent" text,
    "ip_address" varchar(45),
    "created_at" timestamp with time zone DEFAULT now() NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS "support_req_ticket_idx" ON "support_requests" ("ticket_number")`,
  `CREATE INDEX IF NOT EXISTS "support_req_user_idx" ON "support_requests" ("user_id")`,
  `CREATE INDEX IF NOT EXISTS "support_req_status_idx" ON "support_requests" ("delivery_status")`,

  // --- Promo Codes (0012_promo_codes.sql) ---
  `CREATE TABLE IF NOT EXISTS "promo_codes" (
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
  )`,
  `CREATE INDEX IF NOT EXISTS "promo_codes_active_idx" ON "promo_codes" ("is_active", "created_at")`,
  `CREATE TABLE IF NOT EXISTS "promo_code_redemptions" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
    "promo_code_id" uuid NOT NULL REFERENCES "promo_codes"("id") ON DELETE RESTRICT,
    "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE RESTRICT,
    "code_snapshot" varchar(64) NOT NULL,
    "reward_amount" integer NOT NULL,
    "transaction_id" uuid REFERENCES "transactions"("id") ON DELETE SET NULL,
    "tx_ref" varchar(32) NOT NULL,
    "redeemed_at" timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT "promo_redemption_reward_positive" CHECK ("reward_amount" >= 1)
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "promo_redemption_code_user_unique" ON "promo_code_redemptions" ("promo_code_id", "user_id")`,
  `CREATE INDEX IF NOT EXISTS "promo_redemption_user_idx" ON "promo_code_redemptions" ("user_id", "redeemed_at")`,
  `CREATE INDEX IF NOT EXISTS "promo_redemption_code_idx" ON "promo_code_redemptions" ("promo_code_id", "redeemed_at")`,
  `UPDATE "government" SET "support_email" = 'aerospayofficial@gmail.com' WHERE "support_email" IN ('aerospay.official@gmail.com', 'support@aerospay.com')`,
  `UPDATE "government_public_content" SET "value" = 'aerospayofficial@gmail.com' WHERE "key" = 'support_email' AND "value" IN ('aerospay.official@gmail.com', 'support@aerospay.com')`,
  `INSERT INTO "government_public_content" ("key", "value", "label", "enabled", "is_private", "sort_order") VALUES ('support_phone', '919477081764', 'Official Support Phone / WhatsApp', true, false, 2) ON CONFLICT ("key") DO UPDATE SET "value" = EXCLUDED."value"`,

  // --- V6.2: Unified 8-digit registration codes + bound application metadata ---
  `ALTER TABLE "registration_codes" ALTER COLUMN "code" TYPE varchar(8)`,
  `ALTER TABLE "registration_codes" DROP CONSTRAINT IF EXISTS "registration_code_format"`,
  `ALTER TABLE "registration_codes" ADD CONSTRAINT "registration_code_format" CHECK ("code" ~ '^[0-9]{4,8}$')`,
  `ALTER TABLE "registration_codes" ADD COLUMN IF NOT EXISTS "recipient_email" varchar(255)`,
  `ALTER TABLE "registration_codes" ADD COLUMN IF NOT EXISTS "pending_application_id" uuid`,
  `ALTER TABLE "registration_codes" ADD COLUMN IF NOT EXISTS "expires_at" timestamp with time zone`,
  `CREATE TABLE IF NOT EXISTS "pending_applications" (
    "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
    "email" varchar(255) NOT NULL UNIQUE,
    "username" varchar(32) NOT NULL UNIQUE,
    "phone_number" varchar(32),
    "instagram_handle" varchar(64),
    "referral_source" varchar(80) NOT NULL,
    "referral_detail" text,
    "status" varchar(24) DEFAULT 'PENDING' NOT NULL,
    "created_at" timestamp with time zone DEFAULT now() NOT NULL,
    "expires_at" timestamp with time zone NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS "pending_applications_expires_idx" ON "pending_applications" ("expires_at")`,
  `CREATE INDEX IF NOT EXISTS "pending_applications_status_idx" ON "pending_applications" ("status")`,
  `ALTER TABLE "marketplace_offers" ADD COLUMN IF NOT EXISTS "image_data_url" text`,
  `ALTER TABLE "marketplace_offers" ADD COLUMN IF NOT EXISTS "image_expires_at" timestamp with time zone`,
  `ALTER TABLE "marketplace_offers" ADD COLUMN IF NOT EXISTS "duration_days" integer DEFAULT 30 NOT NULL`,
  `ALTER TABLE "marketplace_offers" ADD COLUMN IF NOT EXISTS "expires_at" timestamp with time zone`,
  `CREATE SEQUENCE IF NOT EXISTS "public"."notice_warning_number_seq" START WITH 1 INCREMENT BY 1`,
  `CREATE TABLE IF NOT EXISTS "notices_warnings" (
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
    "updated_at" timestamp with time zone DEFAULT now() NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS "notices_warnings_recipient_idx" ON "notices_warnings" ("recipient_type", "recipient_id", "status", "created_at")`,
  `CREATE INDEX IF NOT EXISTS "notices_warnings_issuer_idx" ON "notices_warnings" ("issuer_type", "issuer_id", "created_at")`,
  `CREATE INDEX IF NOT EXISTS "notices_warnings_status_idx" ON "notices_warnings" ("status", "created_at")`,
  `CREATE INDEX IF NOT EXISTS "notices_warnings_gov_active_idx" ON "notices_warnings" ("recipient_type", "recipient_id") WHERE "issuer_type" = 'GOVERNMENT' AND "status" = 'ACTIVE'`,
  `CREATE INDEX IF NOT EXISTS "notices_warnings_prune_eligible_idx" ON "notices_warnings" ("acknowledged_at") WHERE "issuer_type" <> 'GOVERNMENT' AND "status" = 'ACKNOWLEDGED'`,
  `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "pixelized_gems_username" varchar(64)`,
  `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "pixelized_gems_linked_at" timestamp with time zone`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "users_pixelized_gems_username_unique" ON "users" (lower("pixelized_gems_username")) WHERE "pixelized_gems_username" IS NOT NULL`,
];

async function runV5AutoMigrationInternal(): Promise<void> {
  if (global.__aerosV5SchemaReady) {
    return;
  }
  if (!process.env.DATABASE_URL) {
    return;
  }

  let client: PoolClient | null = null;
  try {
    client = await origConnect();
    const colCheck = await client.query<{ cnt: string }>(`
      SELECT count(*)::text AS cnt
      FROM information_schema.columns
      WHERE table_schema = 'public'
        AND (
          (table_name = 'users' AND column_name = 'max_leverage')
          OR (table_name = 'users' AND column_name = 'auth_email')
          OR (table_name = 'users' AND column_name = 'pixelized_gems_username')
          OR (table_name = 'government' AND column_name = 'access_path_code')
          OR (table_name = 'registration_codes' AND column_name = 'code' AND COALESCE(character_maximum_length, 0) >= 8)
        )
    `);
    const tblCheck = await client.query<{ cnt: string }>(`
      SELECT count(*)::text AS cnt
      FROM information_schema.tables
      WHERE table_schema = 'public'
        AND table_name IN ('archive_job_runs', 'market_trade_positions', 'jobs', 'company_partnerships', 'media_posts', 'email_verification_codes', 'government_activation_codes', 'platform_feature_flags', 'support_requests', 'promo_codes', 'promo_code_redemptions', 'pending_applications', 'notices_warnings')
    `);

    const hasCols = Number(colCheck.rows[0]?.cnt ?? 0) >= 5;
    const hasTables = Number(tblCheck.rows[0]?.cnt ?? 0) >= 13;

    if (!hasCols || !hasTables) {
      try {
        await client.query(V5_AUTO_MIGRATION_STATEMENTS.join(";\n"));
      } catch {
        for (const stmt of V5_AUTO_MIGRATION_STATEMENTS) {
          try {
            await client.query(stmt);
          } catch (stmtErr) {
            console.warn("[AerosPay V5 Auto-Migrate] Non-fatal DDL statement notice:", stmtErr);
          }
        }
      }
    }
    global.__aerosV5SchemaReady = true;
  } catch (err) {
    console.error("[AerosPay V5 Auto-Migrate] Schema check error:", err);
  } finally {
    if (client) {
      client.release();
    }
  }
}

export async function ensureV5SchemaMigrated(): Promise<void> {
  if (global.__aerosV5SchemaReady) return;
  if (!global.__aerosV5SchemaPromise) {
    global.__aerosV5SchemaPromise = runV5AutoMigrationInternal().finally(() => {
      if (!global.__aerosV5SchemaReady) {
        global.__aerosV5SchemaPromise = undefined;
      }
    });
  }
  await global.__aerosV5SchemaPromise;
}

// Wrap pool.query and pool.connect so that the very first Drizzle query on any
// serverless cold start automatically ensures the V5 schema is present in Neon.
rawPool.query = (async (...args: unknown[]) => {
  if (!global.__aerosV5SchemaReady) {
    await ensureV5SchemaMigrated();
  }
  return origQuery(...args);
}) as typeof rawPool.query;

rawPool.connect = (async (...args: unknown[]) => {
  if (!global.__aerosV5SchemaReady && args.length === 0) {
    await ensureV5SchemaMigrated();
  }
  return (origConnect as (...a: unknown[]) => Promise<PoolClient>)(...args);
}) as typeof rawPool.connect;

export const pool = rawPool;
export const db = drizzle(pool, { schema });
