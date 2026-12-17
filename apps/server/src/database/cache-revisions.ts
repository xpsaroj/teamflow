import { asc, eq, sql } from 'drizzle-orm';
import type { Transaction } from '../modules/teams/team-access';
import { cacheRevisions, teamMembers } from './schema';

export async function teamCacheRevision(tx: Transaction, teamId: string) {
  const [row] = await tx
    .select({ revision: cacheRevisions.revision })
    .from(cacheRevisions)
    .where(eq(cacheRevisions.scope, 'team:' + teamId.toLowerCase()));
  return row?.revision;
}

export async function dashboardCacheRevisions(tx: Transaction, actor: string) {
  const [names] = await tx
    .select({ revision: cacheRevisions.revision })
    .from(cacheRevisions)
    .where(eq(cacheRevisions.scope, 'profile-names'));
  const memberships = await tx
    .select({ teamId: teamMembers.teamId, revision: cacheRevisions.revision })
    .from(teamMembers)
    .leftJoin(
      cacheRevisions,
      eq(cacheRevisions.scope, sql`'team:' || ${teamMembers.teamId}::text`),
    )
    .where(eq(teamMembers.userId, actor))
    .orderBy(asc(teamMembers.teamId));
  if (!names) return undefined;
  const revisions = [names.revision];
  for (const { teamId, revision } of memberships) {
    if (!revision) return undefined;
    revisions.push(`${teamId}:${revision}`);
  }
  return revisions;
}
