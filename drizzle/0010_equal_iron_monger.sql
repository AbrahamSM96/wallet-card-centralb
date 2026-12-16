CREATE TABLE "conversations" (
	"analysis_requested_at" timestamp with time zone,
	"analyzed_through_at" timestamp with time zone,
	"channel" text NOT NULL,
	"contact_name" text,
	"contact_phone" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"customer_id" uuid,
	"external_id" text NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"last_inbound_at" timestamp with time zone,
	"last_message_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "conversations_channel_check" CHECK ("conversations"."channel" IN ('whatsapp', 'instagram', 'facebook'))
);
--> statement-breakpoint
CREATE TABLE "integration_status" (
	"key" text PRIMARY KEY NOT NULL,
	"last_error" text,
	"last_sync_at" timestamp with time zone,
	"last_sync_count" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "messages" (
	"body" text NOT NULL,
	"channel" text NOT NULL,
	"conversation_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"direction" text NOT NULL,
	"external_id" text NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kind" text NOT NULL,
	"sent_at" timestamp with time zone NOT NULL,
	CONSTRAINT "messages_direction_check" CHECK ("messages"."direction" IN ('in', 'out')),
	CONSTRAINT "messages_kind_check" CHECK ("messages"."kind" IN ('text', 'media')),
	CONSTRAINT "messages_channel_check" CHECK ("messages"."channel" IN ('whatsapp', 'instagram', 'facebook'))
);
--> statement-breakpoint
CREATE TABLE "order_drafts" (
	"confidence" numeric(3, 2) NOT NULL,
	"conversation_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"extraction" jsonb NOT NULL,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"messages_from" timestamp with time zone NOT NULL,
	"messages_through" timestamp with time zone NOT NULL,
	"model" text NOT NULL,
	"order_id" uuid,
	"resolved_at" timestamp with time zone,
	"resolved_by_admin_id" uuid,
	"status" text DEFAULT 'pending' NOT NULL,
	"summary" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "order_drafts_status_check" CHECK ("order_drafts"."status" IN ('pending', 'accepted', 'dismissed')),
	CONSTRAINT "order_drafts_confidence_check" CHECK ("order_drafts"."confidence" >= 0 AND "order_drafts"."confidence" <= 1)
);
--> statement-breakpoint
ALTER TABLE "conversations" ADD CONSTRAINT "conversations_customer_id_customers_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "messages" ADD CONSTRAINT "messages_conversation_id_conversations_id_fk" FOREIGN KEY ("conversation_id") REFERENCES "public"."conversations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_drafts" ADD CONSTRAINT "order_drafts_conversation_id_conversations_id_fk" FOREIGN KEY ("conversation_id") REFERENCES "public"."conversations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_drafts" ADD CONSTRAINT "order_drafts_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_drafts" ADD CONSTRAINT "order_drafts_resolved_by_admin_id_admins_id_fk" FOREIGN KEY ("resolved_by_admin_id") REFERENCES "public"."admins"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "conversations_channel_external_id_unique" ON "conversations" USING btree ("channel","external_id");--> statement-breakpoint
CREATE INDEX "conversations_last_message_at_index" ON "conversations" USING btree ("last_message_at");--> statement-breakpoint
CREATE INDEX "conversations_customer_id_index" ON "conversations" USING btree ("customer_id");--> statement-breakpoint
CREATE UNIQUE INDEX "messages_channel_external_id_unique" ON "messages" USING btree ("channel","external_id");--> statement-breakpoint
CREATE INDEX "messages_conversation_sent_at_index" ON "messages" USING btree ("conversation_id","sent_at");--> statement-breakpoint
CREATE INDEX "messages_sent_at_index" ON "messages" USING btree ("sent_at");--> statement-breakpoint
CREATE INDEX "order_drafts_status_created_at_index" ON "order_drafts" USING btree ("status","created_at");--> statement-breakpoint
CREATE INDEX "order_drafts_conversation_id_index" ON "order_drafts" USING btree ("conversation_id");--> statement-breakpoint
CREATE UNIQUE INDEX "order_drafts_one_pending_per_conversation" ON "order_drafts" USING btree ("conversation_id") WHERE "order_drafts"."status" = 'pending';