import { and, eq, gt, sql } from 'drizzle-orm';
import { teamInvitations } from '../../database/schema';
import { notifyUsers } from '../notifications/notification-events';
import type { Transaction } from '../teams/team-access';

export async function lockInvitationInbox(tx: Transaction, email: string) {
  await tx.execute(
    sql`select pg_advisory_xact_lock(hashtextextended(${'teamflow:invite-email:' + email}, 0))`,
  );
}

export function notifyInvitation(
  tx: Transaction,
  recipientId: string,
  invitationId: string,
) {
  return notifyUsers(
    tx,
    {
      type: 'TEAM_INVITATION',
      title: 'A team invitation was sent to your email',
      resourceType: 'invitation',
      resourceId: invitationId,
      dedupeKey: 'invitation:' + invitationId,
    },
    [recipientId],
  );
}

export async function notifyPendingInvitations(
  tx: Transaction,
  user: { id: string; email: string },
) {
  const pending = await tx
    .select({ id: teamInvitations.id })
    .from(teamInvitations)
    .where(
      and(
        eq(teamInvitations.email, user.email),
        eq(teamInvitations.status, 'PENDING'),
        gt(teamInvitations.expiresAt, new Date()),
      ),
    );
  for (const invitation of pending)
    await notifyInvitation(tx, user.id, invitation.id);
}
