CREATE TABLE "user_avatars" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"image" "bytea" NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "user_avatars_user_id_unique" UNIQUE("user_id"),
	CONSTRAINT "user_avatar_size" CHECK (octet_length("user_avatars"."image") between 1 and 262144)
);
--> statement-breakpoint
ALTER TABLE "user_avatars" ADD CONSTRAINT "user_avatars_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "refresh_sessions_single_active_token" ON "refresh_sessions" USING btree ("family_id") WHERE "refresh_sessions"."rotated_at" is null and "refresh_sessions"."revoked_at" is null;