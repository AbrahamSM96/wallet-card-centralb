-- Two rewards per card: one after each row of purchases (default 4 + 4).
ALTER TABLE "settings" RENAME COLUMN "stamps_required" TO "stamps_per_reward";--> statement-breakpoint
ALTER TABLE "settings" ALTER COLUMN "stamps_per_reward" SET DEFAULT 4;--> statement-breakpoint
UPDATE "settings" SET "stamps_per_reward" = 4, "reward_text" = '2 brownies clásicos gratis';--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "first_reward_text" text DEFAULT '15% de descuento' NOT NULL;--> statement-breakpoint
ALTER TABLE "settings" ALTER COLUMN "first_reward_text" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "cards" ADD COLUMN "first_reward_redeemed" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "redemptions" ADD COLUMN "reward_level" integer DEFAULT 2 NOT NULL;
