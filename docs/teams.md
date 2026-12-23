# Teams and invitations

A signed-in user can create a team and becomes its first admin. Team roles are scoped to membership in a single team.

| Role            | Permissions                                                                                                                              |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Admin           | View, edit, or delete the team. View members, change roles, and remove members. Invite any team role and manage all pending invitations. |
| Project manager | View the team and members. Invite team members and view or revoke pending invitations for that role.                                     |
| Team member     | View the team and members.                                                                                                               |

Team writes lock the team row and read the actor’s current membership before applying changes. This serializes role changes and preserves at least one admin. Removing a member also removes their project memberships, task assignments, and mentions through the database relationships. Team deletion cascades to its project and task data. See [OWASP authorization guidance](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html).

## Invitation lifecycle

Create an invitation from the team’s Invitations page. The invitation expires after seven days. PostgreSQL stores a digest of its credential and permits one pending invitation per team and normalized email address. When replacing an expired invitation, the API resolves the previous record in the same transaction that inserts the new invitation.

The email link opens an invitation preview. New users can register directly from a valid invitation without a second email. The API checks the invitation again during registration and locks the account address to its recipient. Existing users sign in. Both can then accept or decline. The preview and decision validate the emailed credential and the signed-in account. Acceptance records the invited role and consumes the invitation in one transaction. Declined, revoked, expired, and already-used links cannot be redeemed. The browser removes the credential from the address bar and retains it in the current tab for the sign-in or registration round trip.

## Email delivery

Creating an invitation also writes an outbox row in PostgreSQL. The worker checks for pending rows every five seconds and publishes one BullMQ job per invitation ID. The queue carries the ID. The worker reconstructs the credential using the existing reset key with a distinct invitation purpose. Rotating that key invalidates unsent links generated with the previous key.

The worker validates the invitation state before sending, retries SMTP failures with exponential backoff, and records the delivery result for the team. A retry after an interrupted SMTP handoff can deliver another copy with the same message ID and single-use link. See [BullMQ job schedulers](https://docs.bullmq.io/guide/job-schedulers/).

Development email is captured at http://localhost:8025. The test stack uses isolated PostgreSQL, Redis, and Mailpit containers. Run `make test-e2e` to exercise the invitation links, account registration, and decisions in Playwright inside Docker.
