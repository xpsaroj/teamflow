import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import type { DatabaseService } from '../../database/database.service';
import { teamMembers, teamRole, teams } from '../../database/schema';

type Database = DatabaseService['db'];
export type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0];
export type TeamRole = (typeof teamRole.enumValues)[number];

export async function requireMembership(
  db: Database | Transaction,
  teamId: string,
  userId: string,
) {
  const [membership] = await db
    .select({ role: teamMembers.role })
    .from(teamMembers)
    .where(and(eq(teamMembers.teamId, teamId), eq(teamMembers.userId, userId)));
  if (!membership) throw new NotFoundException('Team not found');
  return membership.role;
}

export async function lockTeam(tx: Transaction, teamId: string) {
  const [team] = await tx
    .select()
    .from(teams)
    .where(eq(teams.id, teamId))
    .for('update');
  if (!team) throw new NotFoundException('Team not found');
  return team;
}

export async function lockTeamForMember(
  tx: Transaction,
  teamId: string,
  userId: string,
) {
  await requireMembership(tx, teamId, userId);
  await lockTeam(tx, teamId);
  return requireMembership(tx, teamId, userId);
}

export function requireAdmin(role: TeamRole): void {
  if (role !== 'ADMIN')
    throw new ForbiddenException('Only team admins can do this');
}

export function requireInvitePermission(
  actor: TeamRole,
  invitationRole?: TeamRole,
): void {
  if (
    actor === 'ADMIN' ||
    (actor === 'PROJECT_MANAGER' &&
      (!invitationRole || invitationRole === 'TEAM_MEMBER'))
  ) {
    return;
  }
  throw new ForbiddenException('Your team role cannot manage this invitation');
}
