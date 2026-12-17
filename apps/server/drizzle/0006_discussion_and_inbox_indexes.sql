CREATE INDEX "team_invitations_pending_email_idx" ON "team_invitations" USING btree ("email") WHERE "team_invitations"."status" = 'PENDING';--> statement-breakpoint
CREATE INDEX "activities_comment_task_idx" ON "activities" USING btree ("project_id",("metadata" ->> 'taskId'),"created_at") WHERE "activities"."resource_type" = 'comment';
--> statement-breakpoint
UPDATE "activities" AS activity
SET "metadata" = activity."metadata" || jsonb_build_object('taskId', comment."task_id")
FROM "comments" AS comment
WHERE activity."resource_type" = 'comment'
  AND activity."project_id" = comment."project_id"
  AND activity."resource_id" = comment."id"
  AND NOT (activity."metadata" ? 'taskId');
--> statement-breakpoint
INSERT INTO "notifications" ("recipient_id", "type", "title", "resource_type", "resource_id", "dedupe_key")
SELECT account."id", 'TEAM_INVITATION', 'A team invitation was sent to your email',
       'invitation', invitation."id", 'invitation:' || invitation."id"
FROM "team_invitations" AS invitation
JOIN "users" AS account ON account."email" = invitation."email"
WHERE invitation."status" = 'PENDING' AND invitation."expires_at" > now()
ON CONFLICT ("recipient_id", "dedupe_key") DO NOTHING;
