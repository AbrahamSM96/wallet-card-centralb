CREATE TABLE "wallet_sync_status" (
	"provider" text PRIMARY KEY NOT NULL,
	"quota_reset_date" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "cards" ADD COLUMN "apple_wallet_serial" text;--> statement-breakpoint
ALTER TABLE "cards" ADD CONSTRAINT "cards_apple_wallet_serial_unique" UNIQUE("apple_wallet_serial");