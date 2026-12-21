-- Keep free-text delivery times (e.g. "tarde") in the notes before the type change.
UPDATE "orders"
SET "notes" = CASE
  WHEN "notes" IS NULL OR "notes" = '' THEN 'Hora original: ' || "delivery_time"
  ELSE "notes" || E'\nHora original: ' || "delivery_time"
END
WHERE "delivery_time" IS NOT NULL AND "delivery_time" !~ '^([01]?\d|2[0-3]):[0-5]\d$';--> statement-breakpoint
ALTER TABLE "orders" ALTER COLUMN "delivery_time" SET DATA TYPE time USING (CASE WHEN "delivery_time" ~ '^([01]?\d|2[0-3]):[0-5]\d$' THEN "delivery_time"::time ELSE NULL END);--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "calendar_synced_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "google_event_id" text;
