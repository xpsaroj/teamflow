CREATE TABLE "email_verifications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" text NOT NULL,
	"token_hash" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"email_sent_at" timestamp with time zone,
	"failed_at" timestamp with time zone,
	CONSTRAINT "email_verifications_email_unique" UNIQUE("email"),
	CONSTRAINT "email_verifications_token_hash_unique" UNIQUE("token_hash"),
	CONSTRAINT "email_verifications_normalized" CHECK ("email_verifications"."email" = lower(btrim("email_verifications"."email"))),
	CONSTRAINT "email_verifications_future_expiry" CHECK ("email_verifications"."expires_at" > "email_verifications"."created_at")
);
--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "email_verified_at" timestamp with time zone;--> statement-breakpoint
CREATE INDEX "email_verifications_expiry_idx" ON "email_verifications" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "email_verifications_pending_idx" ON "email_verifications" USING btree ("created_at") WHERE "email_verifications"."email_sent_at" is null and "email_verifications"."failed_at" is null;