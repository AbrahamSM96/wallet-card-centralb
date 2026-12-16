ALTER TABLE "conversations" ADD COLUMN "analysis_claimed_until" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "conversations" ADD COLUMN "analysis_failed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "conversations" ADD COLUMN "analysis_failures" integer DEFAULT 0 NOT NULL;