CREATE TABLE "ai_quota_status" (
	"key" text PRIMARY KEY NOT NULL,
	"limit_requests" integer,
	"limit_tokens" integer,
	"rate_limited_until" timestamp with time zone,
	"rate_limit_kind" text,
	"remaining_requests" integer,
	"remaining_tokens" integer,
	"requests_reset_at" timestamp with time zone,
	"tokens_reset_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
