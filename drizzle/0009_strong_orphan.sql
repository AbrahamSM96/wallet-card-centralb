CREATE SEQUENCE "public"."order_number_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1;--> statement-breakpoint
CREATE TABLE "order_items" (
	"attributes" jsonb,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"order_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"product_id" text,
	"quantity" integer NOT NULL,
	"unit_cost_cents" integer,
	"unit_price_cents" integer NOT NULL,
	CONSTRAINT "order_items_quantity_check" CHECK ("order_items"."quantity" > 0),
	CONSTRAINT "order_items_unit_cost_cents_check" CHECK ("order_items"."unit_cost_cents" IS NULL OR ("order_items"."unit_cost_cents" >= 0 AND "order_items"."unit_cost_cents" <= 100000000)),
	CONSTRAINT "order_items_unit_price_cents_check" CHECK ("order_items"."unit_price_cents" >= 0 AND "order_items"."unit_price_cents" <= 100000000)
);
--> statement-breakpoint
CREATE TABLE "order_payments" (
	"amount_cents" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by_admin_id" uuid,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kind" text NOT NULL,
	"method" text NOT NULL,
	"order_id" uuid NOT NULL,
	"paid_at" timestamp with time zone NOT NULL,
	CONSTRAINT "order_payments_amount_cents_check" CHECK ("order_payments"."amount_cents" > 0 AND "order_payments"."amount_cents" <= 100000000),
	CONSTRAINT "order_payments_kind_check" CHECK ("order_payments"."kind" IN ('deposit', 'balance')),
	CONSTRAINT "order_payments_method_check" CHECK ("order_payments"."method" IN ('cash', 'transfer', 'card'))
);
--> statement-breakpoint
CREATE TABLE "orders" (
	"address" text,
	"cancelled_at" timestamp with time zone,
	"channel" text NOT NULL,
	"confirmed_at" timestamp with time zone,
	"contact_name" text NOT NULL,
	"contact_phone" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by_admin_id" uuid,
	"customer_id" uuid,
	"delivered_at" timestamp with time zone,
	"delivery_date" date NOT NULL,
	"delivery_time" text,
	"discount_cents" integer DEFAULT 0 NOT NULL,
	"fulfillment" text NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"notes" text,
	"order_number" text NOT NULL,
	"shipping_charged_cents" integer DEFAULT 0 NOT NULL,
	"shipping_cost_cents" integer DEFAULT 0 NOT NULL,
	"source_text" text,
	"stamped_at" timestamp with time zone,
	"status" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"zone" text,
	CONSTRAINT "orders_order_number_unique" UNIQUE("order_number"),
	CONSTRAINT "orders_channel_check" CHECK ("orders"."channel" IN ('whatsapp', 'instagram', 'facebook', 'web', 'in_person')),
	CONSTRAINT "orders_status_check" CHECK ("orders"."status" IN ('quote', 'confirmed', 'delivered', 'cancelled')),
	CONSTRAINT "orders_fulfillment_check" CHECK ("orders"."fulfillment" IN ('pickup', 'delivery')),
	CONSTRAINT "orders_discount_cents_check" CHECK ("orders"."discount_cents" >= 0 AND "orders"."discount_cents" <= 100000000),
	CONSTRAINT "orders_shipping_charged_cents_check" CHECK ("orders"."shipping_charged_cents" >= 0 AND "orders"."shipping_charged_cents" <= 100000000),
	CONSTRAINT "orders_shipping_cost_cents_check" CHECK ("orders"."shipping_cost_cents" >= 0 AND "orders"."shipping_cost_cents" <= 100000000)
);
--> statement-breakpoint
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_payments" ADD CONSTRAINT "order_payments_created_by_admin_id_admins_id_fk" FOREIGN KEY ("created_by_admin_id") REFERENCES "public"."admins"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_payments" ADD CONSTRAINT "order_payments_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_created_by_admin_id_admins_id_fk" FOREIGN KEY ("created_by_admin_id") REFERENCES "public"."admins"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_customer_id_customers_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "order_items_order_id_index" ON "order_items" USING btree ("order_id","position");--> statement-breakpoint
CREATE INDEX "order_items_product_id_index" ON "order_items" USING btree ("product_id");--> statement-breakpoint
CREATE INDEX "order_payments_order_id_index" ON "order_payments" USING btree ("order_id");--> statement-breakpoint
CREATE INDEX "orders_status_delivery_date_index" ON "orders" USING btree ("status","delivery_date");--> statement-breakpoint
CREATE INDEX "orders_customer_id_index" ON "orders" USING btree ("customer_id");--> statement-breakpoint
CREATE INDEX "orders_contact_phone_index" ON "orders" USING btree ("contact_phone");