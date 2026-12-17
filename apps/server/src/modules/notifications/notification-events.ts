import { notifications } from '../../database/schema';
import type { Transaction } from '../teams/team-access';

type Notification = typeof notifications.$inferInsert;
type Event = Omit<Notification, 'id' | 'createdAt' | 'readAt' | 'recipientId'>;

export async function notifyUsers(
  tx: Transaction,
  event: Event,
  recipients: string[],
  actorId?: string,
) {
  const ids = [...new Set(recipients)].filter((id) => id !== actorId);
  if (!ids.length) return;
  await tx
    .insert(notifications)
    .values(ids.map((recipientId) => ({ ...event, recipientId })))
    .onConflictDoNothing({
      target: [notifications.recipientId, notifications.dedupeKey],
    });
}
