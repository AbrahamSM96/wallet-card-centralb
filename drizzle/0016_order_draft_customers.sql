ALTER TABLE "customers" DROP CONSTRAINT "customers_registration_source_check";--> statement-breakpoint
ALTER TABLE "customers" ALTER COLUMN "birthday" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "customers" ADD CONSTRAINT "customers_registration_source_check" CHECK ("customers"."registration_source" IN ('admin', 'order', 'referral', 'public'));