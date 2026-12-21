CREATE TABLE "stored_objects" (
	"key" text PRIMARY KEY NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "user_avatars" ALTER COLUMN "image" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "user_avatars" ADD COLUMN "object_key" text;--> statement-breakpoint
ALTER TABLE "task_attachments" ADD COLUMN "object_key" text;--> statement-breakpoint
CREATE INDEX "stored_objects_created_idx" ON "stored_objects" USING btree ("created_at");--> statement-breakpoint
ALTER TABLE "user_avatars" ADD CONSTRAINT "user_avatars_object_key_stored_objects_key_fk" FOREIGN KEY ("object_key") REFERENCES "public"."stored_objects"("key") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task_attachments" ADD CONSTRAINT "task_attachments_object_key_stored_objects_key_fk" FOREIGN KEY ("object_key") REFERENCES "public"."stored_objects"("key") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_avatars" ADD CONSTRAINT "user_avatars_object_key_unique" UNIQUE("object_key");--> statement-breakpoint
ALTER TABLE "task_attachments" ADD CONSTRAINT "task_attachments_object_key_unique" UNIQUE("object_key");--> statement-breakpoint
ALTER TABLE "user_avatars" ADD CONSTRAINT "user_avatar_has_content" CHECK ("user_avatars"."image" is not null or "user_avatars"."object_key" is not null);