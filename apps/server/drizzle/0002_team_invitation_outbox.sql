CREATE TABLE "team_invitation_emails" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"invitation_id" uuid NOT NULL,
	"sent_at" timestamp with time zone,
	"failed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "team_invitation_emails_invitation_id_unique" UNIQUE("invitation_id"),
	CONSTRAINT "team_invitation_emails_single_outcome" CHECK ("team_invitation_emails"."sent_at" is null or "team_invitation_emails"."failed_at" is null)
);
--> statement-breakpoint
ALTER TABLE "team_invitation_emails" ADD CONSTRAINT "team_invitation_emails_invitation_id_team_invitations_id_fk" FOREIGN KEY ("invitation_id") REFERENCES "public"."team_invitations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "team_invitation_emails_pending_idx" ON "team_invitation_emails" USING btree ("created_at","id") WHERE "team_invitation_emails"."sent_at" is null and "team_invitation_emails"."failed_at" is null;