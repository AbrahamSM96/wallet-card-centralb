CREATE TABLE "preparation_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"preparation_id" uuid NOT NULL,
	"quantity" numeric(12, 3) NOT NULL,
	"supply_id" uuid NOT NULL,
	CONSTRAINT "preparation_items_quantity_check" CHECK ("preparation_items"."quantity" > 0 AND "preparation_items"."quantity" <= 999999999.999)
);
--> statement-breakpoint
CREATE TABLE "preparations" (
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"notes" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"waste_percent" numeric(5, 2) DEFAULT 0 NOT NULL,
	"yield_label" text NOT NULL,
	"yield_quantity" numeric(12, 3) NOT NULL,
	"yield_unit" text NOT NULL,
	CONSTRAINT "preparations_name_unique" UNIQUE("name"),
	CONSTRAINT "preparations_waste_percent_check" CHECK ("preparations"."waste_percent" >= 0 AND "preparations"."waste_percent" <= 90),
	CONSTRAINT "preparations_yield_quantity_check" CHECK ("preparations"."yield_quantity" > 0 AND "preparations"."yield_quantity" <= 999999999.999),
	CONSTRAINT "preparations_yield_unit_check" CHECK ("preparations"."yield_unit" IN ('g', 'ml', 'pc'))
);
--> statement-breakpoint
CREATE TABLE "product_recipe_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"preparation_id" uuid,
	"product_id" text NOT NULL,
	"quantity" numeric(12, 3) NOT NULL,
	"supply_id" uuid,
	CONSTRAINT "product_recipe_items_one_reference_check" CHECK ((CASE WHEN "product_recipe_items"."supply_id" IS NOT NULL THEN 1 ELSE 0 END + CASE WHEN "product_recipe_items"."preparation_id" IS NOT NULL THEN 1 ELSE 0 END) = 1),
	CONSTRAINT "product_recipe_items_quantity_check" CHECK ("product_recipe_items"."quantity" > 0 AND "product_recipe_items"."quantity" <= 999999999.999)
);
--> statement-breakpoint
CREATE TABLE "supplies" (
	"active" boolean DEFAULT true NOT NULL,
	"base_unit" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kind" text NOT NULL,
	"name" text NOT NULL,
	"notes" text,
	"purchase_price_cents" integer NOT NULL,
	"purchase_quantity" numeric(12, 3) NOT NULL,
	"purchase_unit" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "supplies_name_unique" UNIQUE("name"),
	CONSTRAINT "supplies_base_unit_check" CHECK ("supplies"."base_unit" IN ('g', 'ml', 'pc')),
	CONSTRAINT "supplies_kind_check" CHECK ("supplies"."kind" IN ('ingredient', 'packaging', 'decoration', 'other')),
	CONSTRAINT "supplies_purchase_price_cents_check" CHECK ("supplies"."purchase_price_cents" >= 0 AND "supplies"."purchase_price_cents" <= 100000000),
	CONSTRAINT "supplies_purchase_quantity_check" CHECK ("supplies"."purchase_quantity" > 0 AND "supplies"."purchase_quantity" <= 999999999.999),
	CONSTRAINT "supplies_purchase_unit_check" CHECK ("supplies"."purchase_unit" IN ('kg', 'g', 'l', 'ml', 'pc')),
	CONSTRAINT "supplies_unit_compatibility_check" CHECK (("supplies"."base_unit" = 'g' AND "supplies"."purchase_unit" IN ('kg', 'g')) OR ("supplies"."base_unit" = 'ml' AND "supplies"."purchase_unit" IN ('l', 'ml')) OR ("supplies"."base_unit" = 'pc' AND "supplies"."purchase_unit" = 'pc'))
);
--> statement-breakpoint
CREATE TABLE "supply_price_history" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"purchase_price_cents" integer NOT NULL,
	"purchase_quantity" numeric(12, 3) NOT NULL,
	"purchase_unit" text NOT NULL,
	"recorded_at" timestamp with time zone DEFAULT now() NOT NULL,
	"supply_id" uuid NOT NULL
);
--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "min_margin_percent" numeric(5, 2) DEFAULT 40 NOT NULL;--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "overhead_percent" numeric(5, 2) DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "preparation_items" ADD CONSTRAINT "preparation_items_preparation_id_preparations_id_fk" FOREIGN KEY ("preparation_id") REFERENCES "public"."preparations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "preparation_items" ADD CONSTRAINT "preparation_items_supply_id_supplies_id_fk" FOREIGN KEY ("supply_id") REFERENCES "public"."supplies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_recipe_items" ADD CONSTRAINT "product_recipe_items_preparation_id_preparations_id_fk" FOREIGN KEY ("preparation_id") REFERENCES "public"."preparations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_recipe_items" ADD CONSTRAINT "product_recipe_items_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_recipe_items" ADD CONSTRAINT "product_recipe_items_supply_id_supplies_id_fk" FOREIGN KEY ("supply_id") REFERENCES "public"."supplies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "supply_price_history" ADD CONSTRAINT "supply_price_history_supply_id_supplies_id_fk" FOREIGN KEY ("supply_id") REFERENCES "public"."supplies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "preparation_items_supply_id_index" ON "preparation_items" USING btree ("supply_id");--> statement-breakpoint
CREATE UNIQUE INDEX "preparation_items_preparation_supply_unique" ON "preparation_items" USING btree ("preparation_id","supply_id");--> statement-breakpoint
CREATE INDEX "product_recipe_items_product_id_index" ON "product_recipe_items" USING btree ("product_id");--> statement-breakpoint
CREATE INDEX "product_recipe_items_supply_id_index" ON "product_recipe_items" USING btree ("supply_id");--> statement-breakpoint
CREATE INDEX "product_recipe_items_preparation_id_index" ON "product_recipe_items" USING btree ("preparation_id");--> statement-breakpoint
CREATE UNIQUE INDEX "product_recipe_items_product_supply_unique" ON "product_recipe_items" USING btree ("product_id","supply_id") WHERE "product_recipe_items"."supply_id" IS NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "product_recipe_items_product_preparation_unique" ON "product_recipe_items" USING btree ("product_id","preparation_id") WHERE "product_recipe_items"."preparation_id" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "supplies_kind_name_index" ON "supplies" USING btree ("kind","name");--> statement-breakpoint
CREATE INDEX "supply_price_history_supply_recorded_index" ON "supply_price_history" USING btree ("supply_id","recorded_at");--> statement-breakpoint
ALTER TABLE "settings" ADD CONSTRAINT "settings_min_margin_percent_check" CHECK ("settings"."min_margin_percent" >= 0 AND "settings"."min_margin_percent" <= 100);--> statement-breakpoint
ALTER TABLE "settings" ADD CONSTRAINT "settings_overhead_percent_check" CHECK ("settings"."overhead_percent" >= 0 AND "settings"."overhead_percent" <= 100);