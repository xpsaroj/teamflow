import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, asc, count, eq } from 'drizzle-orm';
import { paginated, type PaginationDto } from '../../common/pagination';
import { DatabaseService } from '../../database/database.service';
import {
  projectMembers,
  projects,
  teamMembers,
  teams,
  users,
} from '../../database/schema';
import { recordProjectMembership } from '../projects/project-membership-events';
import {
  lockTeamForMember,
  requireAdmin,
  requireMembership,
  type TeamRole,
  type Transaction,
} from './team-access';
import type { TeamInputDto } from './teams.dto';

const teamFields = {
  id: teams.id,
  name: teams.name,
  description: teams.description,
  createdAt: teams.createdAt,
};

@Injectable()
export class TeamsService {
  constructor(private readonly database: DatabaseService) {}

  async list(userId: string, page: PaginationDto) {
    const filter = eq(teamMembers.userId, userId);
    const [rows, [total]] = await Promise.all([
      this.database.db
        .select({ ...teamFields, role: teamMembers.role })
        .from(teamMembers)
        .innerJoin(teams, eq(teamMembers.teamId, teams.id))
        .where(filter)
        .orderBy(asc(teams.name), asc(teams.id))
        .limit(page.limit)
        .offset(page.offset),
      this.database.db
        .select({ count: count() })
        .from(teamMembers)
        .where(filter),
    ]);
    return paginated(rows, page, total?.count ?? 0);
  }

  async create(userId: string, input: TeamInputDto) {
    return this.database.db.transaction(async (tx) => {
      const [team] = await tx
        .insert(teams)
        .values({
          name: input.name,
          description: input.description || null,
          createdById: userId,
        })
        .returning(teamFields);
      if (!team) throw new Error('Team insert returned no row');
      await tx
        .insert(teamMembers)
        .values({ teamId: team.id, userId, role: 'ADMIN' });
      return { ...team, role: 'ADMIN' as const };
    });
  }

  async get(teamId: string, userId: string) {
    const [team] = await this.database.db
      .select({ ...teamFields, role: teamMembers.role })
      .from(teams)
      .innerJoin(teamMembers, eq(teamMembers.teamId, teams.id))
      .where(and(eq(teams.id, teamId), eq(teamMembers.userId, userId)));
    if (!team) throw new NotFoundException('Team not found');
    return team;
  }

  async update(teamId: string, userId: string, input: TeamInputDto) {
    return this.database.db.transaction(async (tx) => {
      const role = await lockTeamForMember(tx, teamId, userId);
      requireAdmin(role);
      const [team] = await tx
        .update(teams)
        .set({
          name: input.name,
          description:
            input.description === undefined
              ? undefined
              : input.description || null,
        })
        .where(eq(teams.id, teamId))
        .returning(teamFields);
      if (!team) throw new NotFoundException('Team not found');
      return { ...team, role };
    });
  }

  async delete(teamId: string, userId: string) {
    return this.database.db.transaction(async (tx) => {
      requireAdmin(await lockTeamForMember(tx, teamId, userId));
      await tx.delete(teams).where(eq(teams.id, teamId));
    });
  }

  async members(teamId: string, userId: string, page: PaginationDto) {
    return this.database.db.transaction(
      async (tx) => {
        await requireMembership(tx, teamId, userId);
        const filter = eq(teamMembers.teamId, teamId);
        const rows = await tx
          .select({
            id: teamMembers.id,
            userId: users.id,
            name: users.name,
            email: users.email,
            role: teamMembers.role,
            joinedAt: teamMembers.createdAt,
          })
          .from(teamMembers)
          .innerJoin(users, eq(teamMembers.userId, users.id))
          .where(filter)
          .orderBy(asc(users.name), asc(teamMembers.id))
          .limit(page.limit)
          .offset(page.offset);
        const [total] = await tx
          .select({ count: count() })
          .from(teamMembers)
          .where(filter);
        return paginated(rows, page, total?.count ?? 0);
      },
      { isolationLevel: 'repeatable read', accessMode: 'read only' },
    );
  }

  async setMemberRole(
    teamId: string,
    actorId: string,
    memberId: string,
    role: TeamRole,
  ) {
    await this.database.db.transaction(async (tx) => {
      const member = await this.adminTarget(tx, teamId, actorId, memberId);
      if (member.role === 'ADMIN' && role !== 'ADMIN')
        await this.requireAnotherAdmin(tx, teamId);
      await tx
        .update(teamMembers)
        .set({ role })
        .where(eq(teamMembers.id, member.id));
    });
  }

  async removeMember(teamId: string, actorId: string, memberId: string) {
    await this.database.db.transaction(async (tx) => {
      const member = await this.adminTarget(tx, teamId, actorId, memberId);
      if (member.role === 'ADMIN') await this.requireAnotherAdmin(tx, teamId);
      const memberships = await tx
        .select({
          id: projects.id,
          teamId: projects.teamId,
          name: projects.name,
        })
        .from(projectMembers)
        .innerJoin(projects, eq(projects.id, projectMembers.projectId))
        .where(
          and(
            eq(projectMembers.teamId, teamId),
            eq(projectMembers.userId, member.userId),
          ),
        );
      await tx.delete(teamMembers).where(eq(teamMembers.id, member.id));
      for (const project of memberships)
        await recordProjectMembership(
          tx,
          project,
          actorId,
          member.userId,
          false,
        );
    });
  }

  private async adminTarget(
    tx: Transaction,
    teamId: string,
    actorId: string,
    memberId: string,
  ) {
    requireAdmin(await lockTeamForMember(tx, teamId, actorId));
    const [member] = await tx
      .select({
        id: teamMembers.id,
        role: teamMembers.role,
        userId: teamMembers.userId,
      })
      .from(teamMembers)
      .where(and(eq(teamMembers.id, memberId), eq(teamMembers.teamId, teamId)));
    if (!member) throw new NotFoundException('Team member not found');
    return member;
  }

  private async requireAnotherAdmin(
    tx: Transaction,
    teamId: string,
  ): Promise<void> {
    const [adminCount] = await tx
      .select({ count: count() })
      .from(teamMembers)
      .where(
        and(eq(teamMembers.teamId, teamId), eq(teamMembers.role, 'ADMIN')),
      );
    if ((adminCount?.count ?? 0) < 2)
      throw new ConflictException('A team must keep at least one admin');
  }
}
