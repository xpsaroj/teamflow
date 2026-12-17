import { sql } from 'drizzle-orm';
import { activities } from '../../database/schema';
import type { Transaction } from '../teams/team-access';

export async function recordActivity(
  tx: Transaction,
  event: typeof activities.$inferInsert,
) {
  const [row] = await tx
    .insert(activities)
    .values({
      ...event,
      createdAt: sql`clock_timestamp()`,
    })
    .returning({ id: activities.id });
  if (!row) throw new Error('Activity insert returned no row');
  return row.id;
}
