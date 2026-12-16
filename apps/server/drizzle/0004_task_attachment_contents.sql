CREATE TABLE "task_attachment_contents" (
	"attachment_id" uuid PRIMARY KEY NOT NULL,
	"content" "bytea" NOT NULL,
	CONSTRAINT "task_attachment_content_size" CHECK (octet_length("task_attachment_contents"."content") between 1 and 5242880)
);
--> statement-breakpoint
ALTER TABLE "task_attachment_contents" ADD CONSTRAINT "task_attachment_contents_attachment_id_task_attachments_id_fk" FOREIGN KEY ("attachment_id") REFERENCES "public"."task_attachments"("id") ON DELETE cascade ON UPDATE no action;