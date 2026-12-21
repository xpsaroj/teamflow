-- Refuse direct SQL upgrades or late writes that bypassed the byte comparison.
LOCK TABLE user_avatars, task_attachments, task_attachment_contents IN ACCESS EXCLUSIVE MODE;
--> statement-breakpoint
DO $$
BEGIN
  IF EXISTS (SELECT FROM user_avatars WHERE image IS NOT NULL)
     OR EXISTS (SELECT FROM task_attachment_contents) THEN
    RAISE EXCEPTION 'Unverified upload data remains. Run the TeamFlow migration command with writers stopped.';
  END IF;
END $$;
--> statement-breakpoint
DROP TABLE "task_attachment_contents";--> statement-breakpoint
ALTER TABLE "task_attachments" DROP CONSTRAINT "task_attachments_storage_key_unique";--> statement-breakpoint
ALTER TABLE "user_avatars" DROP CONSTRAINT "user_avatar_has_content";--> statement-breakpoint
ALTER TABLE "user_avatars" DROP CONSTRAINT "user_avatar_size";--> statement-breakpoint
ALTER TABLE "user_avatars" ALTER COLUMN "object_key" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "task_attachments" ALTER COLUMN "object_key" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "user_avatars" DROP COLUMN "image";--> statement-breakpoint
ALTER TABLE "task_attachments" DROP COLUMN "storage_key";
