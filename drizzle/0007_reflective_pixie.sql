CREATE TABLE "products" (
	"active" boolean DEFAULT true NOT NULL,
	"category" text NOT NULL,
	"cost_cents" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"emoji" text,
	"featured" boolean DEFAULT false NOT NULL,
	"from_color" text,
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"price_cents" integer NOT NULL,
	"sort_order" integer NOT NULL,
	"to_color" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "products_category_check" CHECK ("products"."category" IN ('brownies', 'cheesecakes', 'cupcakes', 'pasteles', 'galletas')),
	CONSTRAINT "products_cost_cents_check" CHECK ("products"."cost_cents" IS NULL OR "products"."cost_cents" >= 0),
	CONSTRAINT "products_price_cents_check" CHECK ("products"."price_cents" >= 0)
);
--> statement-breakpoint
CREATE INDEX "products_active_sort_order_index" ON "products" USING btree ("active","sort_order");