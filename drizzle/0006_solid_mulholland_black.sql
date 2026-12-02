ALTER TABLE "customers" ADD COLUMN "registration_source" text DEFAULT 'admin' NOT NULL;--> statement-breakpoint
UPDATE "customers"
SET "registration_source" = 'referral'
WHERE "id" IN (SELECT "referred_customer_id" FROM "referrals");--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "public_registration_enabled" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "customers" ADD CONSTRAINT "customers_registration_source_check" CHECK ("customers"."registration_source" IN ('admin', 'referral', 'public'));
