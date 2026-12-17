import { randomUUID } from 'node:crypto';
import {
  ConflictException,
  GoneException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, count, desc, eq, gt, lte } from 'drizzle-orm';
import { paginated, type PaginationDto } from '../../common/pagination';
import { AuthConfig } from '../../config/auth';
import { DatabaseService } from '../../database/database.service';
import {
  teamInvitationEmails,
  teamInvitations,
  teamMembers,
  teams,
  users,
} from '../../database/schema';
import { recordActivity } from '../activity/activity-events';
import {
  lockInvitationInbox,
  notifyInvitation,
} from './invitation-notifications';
import { tokenDigest } from '../auth/auth-tokens';
import {
  lockTeam,
  lockTeamForMember,
  requireInvitePermission,
  requireMembership,
  type Transaction,
} from '../teams/team-access';
import { invitationToken } from './invitation-token';
import type {
  CreateInvitationDto,
  DecideInvitationDto,
} from './invitations.dto';

const invitationFields = {
  id: teamInvitations.id,
  email: teamInvitations.email,
  role: teamInvitations.role,
  expiresAt: teamInvitations.expiresAt,
  createdAt: teamInvitations.createdAt,
};

type Database = DatabaseService['db'];

@Injectable()
export class InvitationsService {
  constructor(
    private readonly database: DatabaseService,
    private readonly config: AuthConfig,
  ) {}

  async create(teamId: string, userId: string, input: CreateInvitationDto) {
    return this.database.db.transaction(async (tx) => {
      const role = await lockTeamForMember(tx, teamId, userId);
      requireInvitePermission(role, input.role);
      await lockInvitationInbox(tx, input.email);
      const [member] = await tx
        .select({ id: teamMembers.id })
        .from(teamMembers)
        .innerJoin(users, eq(users.id, teamMembers.userId))
        .where(
          and(eq(teamMembers.teamId, teamId), eq(users.email, input.email)),
        );
      if (member)
        throw new ConflictException('That account already belongs to the team');

      const now = new Date();
      await tx
        .update(teamInvitations)
        .set({ status: 'EXPIRED', resolvedAt: now })
        .where(
          and(
            eq(teamInvitations.teamId, teamId),
            eq(teamInvitations.email, input.email),
            eq(teamInvitations.status, 'PENDING'),
            lte(teamInvitations.expiresAt, now),
          ),
        );
      const id = randomUUID();
      const [invitation] = await tx
        .insert(teamInvitations)
        .values({
          id,
          teamId,
          email: input.email,
          role: input.role,
          invitedById: userId,
          tokenHash: tokenDigest(invitationToken(id, this.config.resetSecret)),
          expiresAt: new Date(now.getTime() + 7 * 86_400_000),
        })
        .onConflictDoNothing()
        .returning(invitationFields);
      if (!invitation)
        throw new ConflictException(
          'An active invitation already exists for that email',
        );

      await tx
        .insert(teamInvitationEmails)
        .values({ invitationId: invitation.id });
      await recordActivity(tx, {
        teamId,
        actorId: userId,
        action: 'INVITATION_CREATED',
        resourceType: 'invitation',
        resourceId: invitation.id,
        metadata: { role: invitation.role },
      });
      const [recipient] = await tx
        .select({ id: users.id })
        .from(users)
        .where(eq(users.email, input.email));
      if (recipient) await notifyInvitation(tx, recipient.id, invitation.id);
      return { ...invitation, delivery: 'queued' as const };
    });
  }

  async list(teamId: string, userId: string, page: PaginationDto) {
    return this.database.db.transaction(
      async (tx) => {
        const role = await requireMembership(tx, teamId, userId);
        requireInvitePermission(role);
        const filter = and(
          eq(teamInvitations.teamId, teamId),
          eq(teamInvitations.status, 'PENDING'),
          gt(teamInvitations.expiresAt, new Date()),
          role === 'PROJECT_MANAGER'
            ? eq(teamInvitations.role, 'TEAM_MEMBER')
            : undefined,
        );
        const rows = await tx
          .select({
            ...invitationFields,
            outboxId: teamInvitationEmails.id,
            sentAt: teamInvitationEmails.sentAt,
            failedAt: teamInvitationEmails.failedAt,
          })
          .from(teamInvitations)
          .leftJoin(
            teamInvitationEmails,
            eq(teamInvitationEmails.invitationId, teamInvitations.id),
          )
          .where(filter)
          .orderBy(desc(teamInvitations.createdAt), desc(teamInvitations.id))
          .limit(page.limit)
          .offset(page.offset);
        const [total] = await tx
          .select({ count: count() })
          .from(teamInvitations)
          .where(filter);
        const data = rows.map(
          ({ outboxId, sentAt, failedAt, ...invitation }) => ({
            ...invitation,
            delivery: sentAt
              ? 'sent'
              : failedAt || !outboxId
                ? 'failed'
                : 'queued',
          }),
        );
        return paginated(data, page, total?.count ?? 0);
      },
      { isolationLevel: 'repeatable read', accessMode: 'read only' },
    );
  }

  async revoke(teamId: string, userId: string, invitationId: string) {
    await this.database.db.transaction(async (tx) => {
      const role = await lockTeamForMember(tx, teamId, userId);
      requireInvitePermission(role);
      const [invitation] = await tx
        .select()
        .from(teamInvitations)
        .where(
          and(
            eq(teamInvitations.id, invitationId),
            eq(teamInvitations.teamId, teamId),
          ),
        );
      if (!invitation) throw new NotFoundException('Invitation not found');
      requireInvitePermission(role, invitation.role);
      this.requirePending(invitation);
      await tx
        .update(teamInvitations)
        .set({ status: 'REVOKED', resolvedAt: new Date() })
        .where(eq(teamInvitations.id, invitationId));
      await recordActivity(tx, {
        teamId,
        actorId: userId,
        action: 'INVITATION_REVOKED',
        resourceType: 'invitation',
        resourceId: invitation.id,
        metadata: { role: invitation.role },
      });
    });
  }

  async preview(userId: string, token: string) {
    const invitation = await this.ownedInvitation(
      this.database.db,
      userId,
      token,
    );
    this.requirePending(invitation);
    return {
      teamName: invitation.teamName,
      role: invitation.role,
      expiresAt: invitation.expiresAt,
    };
  }

  async decide(userId: string, input: DecideInvitationDto) {
    return this.database.db.transaction(async (tx) => {
      const candidate = await this.ownedInvitation(tx, userId, input.token);
      await lockTeam(tx, candidate.teamId);
      const invitation = await this.ownedInvitation(tx, userId, input.token);
      this.requirePending(invitation);
      if (input.decision === 'ACCEPTED') {
        const [member] = await tx
          .insert(teamMembers)
          .values({ teamId: invitation.teamId, userId, role: invitation.role })
          .onConflictDoNothing({
            target: [teamMembers.teamId, teamMembers.userId],
          })
          .returning({ id: teamMembers.id });
        if (!member)
          throw new ConflictException('You already belong to the team');
      }
      await tx
        .update(teamInvitations)
        .set({ status: input.decision, resolvedAt: new Date() })
        .where(eq(teamInvitations.id, invitation.id));
      await recordActivity(tx, {
        teamId: invitation.teamId,
        actorId: userId,
        action: 'INVITATION_' + input.decision,
        resourceType: 'invitation',
        resourceId: invitation.id,
        metadata: { role: invitation.role },
      });
      return { teamId: invitation.teamId, status: input.decision };
    });
  }

  private async ownedInvitation(
    db: Database | Transaction,
    userId: string,
    token: string,
  ) {
    const [invitation] = await db
      .select({
        id: teamInvitations.id,
        teamId: teamInvitations.teamId,
        teamName: teams.name,
        role: teamInvitations.role,
        status: teamInvitations.status,
        expiresAt: teamInvitations.expiresAt,
      })
      .from(teamInvitations)
      .innerJoin(teams, eq(teams.id, teamInvitations.teamId))
      .innerJoin(users, eq(users.email, teamInvitations.email))
      .where(
        and(
          eq(users.id, userId),
          eq(teamInvitations.tokenHash, tokenDigest(token)),
        ),
      );
    if (!invitation)
      throw new NotFoundException(
        'This invitation is invalid for your account',
      );
    return invitation;
  }

  private requirePending(invitation: {
    status: string;
    expiresAt: Date;
  }): void {
    if (invitation.status !== 'PENDING' || invitation.expiresAt <= new Date()) {
      throw new GoneException(
        'This invitation has expired or is no longer active',
      );
    }
  }
}
