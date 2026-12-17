import { sql } from 'drizzle-orm';
import {
  check,
  foreignKey,
  index,
  pgEnum,
  pgTable,
  text,
  unique,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { createdAt, id, timestampWithZone, updatedAt } from './columns';
import { users } from './identity';

export const teamRole = pgEnum('team_role', [
  'ADMIN',
  'PROJECT_MANAGER',
  'TEAM_MEMBER',
]);
export const invitationStatus = pgEnum('invitation_status', [
  'PENDING',
  'ACCEPTED',
  'REJECTED',
  'REVOKED',
  'EXPIRED',
]);
export const projectStatus = pgEnum('project_status', [
  'PLANNING',
  'ACTIVE',
  'ON_HOLD',
  'COMPLETED',
  'ARCHIVED',
]);

export const teams = pgTable(
  'teams',
  {
    id: id(),
    name: text('name').notNull(),
    description: text('description'),
    createdById: uuid('created_by_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    index('teams_creator_idx').on(table.createdById),
    check('teams_name_present', sql`length(btrim(${table.name})) > 0`),
  ],
);

export const teamMembers = pgTable(
  'team_members',
  {
    id: id(),
    teamId: uuid('team_id')
      .notNull()
      .references(() => teams.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    role: teamRole('role').default('TEAM_MEMBER').notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    unique('team_members_team_user_unique').on(table.teamId, table.userId),
    index('team_members_user_idx').on(table.userId),
  ],
);

export const teamInvitations = pgTable(
  'team_invitations',
  {
    id: id(),
    teamId: uuid('team_id')
      .notNull()
      .references(() => teams.id, { onDelete: 'cascade' }),
    email: text('email').notNull(),
    role: teamRole('role').default('TEAM_MEMBER').notNull(),
    status: invitationStatus('status').default('PENDING').notNull(),
    tokenHash: text('token_hash').notNull().unique(),
    invitedById: uuid('invited_by_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    expiresAt: timestampWithZone('expires_at').notNull(),
    resolvedAt: timestampWithZone('resolved_at'),
    createdAt: createdAt(),
  },
  (table) => [
    uniqueIndex('team_invitations_one_pending_per_email')
      .on(table.teamId, table.email)
      .where(sql`${table.status} = 'PENDING'`),
    index('team_invitations_team_status_idx').on(table.teamId, table.status),
    index('team_invitations_inviter_idx').on(table.invitedById),
    index('team_invitations_pending_email_idx')
      .on(table.email)
      .where(sql`${table.status} = 'PENDING'`),
    index('team_invitations_expiry_idx')
      .on(table.expiresAt)
      .where(sql`${table.status} = 'PENDING'`),
    check(
      'team_invitations_email_normalized',
      sql`${table.email} = lower(btrim(${table.email}))`,
    ),
    check(
      'team_invitations_future_expiry',
      sql`${table.expiresAt} > ${table.createdAt}`,
    ),
    check(
      'team_invitations_resolution',
      sql`(${table.status} = 'PENDING') = (${table.resolvedAt} is null)`,
    ),
  ],
);

export const teamInvitationEmails = pgTable(
  'team_invitation_emails',
  {
    id: id(),
    invitationId: uuid('invitation_id')
      .notNull()
      .unique()
      .references(() => teamInvitations.id, { onDelete: 'cascade' }),
    sentAt: timestampWithZone('sent_at'),
    failedAt: timestampWithZone('failed_at'),
    createdAt: createdAt(),
  },
  (table) => [
    index('team_invitation_emails_pending_idx')
      .on(table.createdAt, table.id)
      .where(sql`${table.sentAt} is null and ${table.failedAt} is null`),
    check(
      'team_invitation_emails_single_outcome',
      sql`${table.sentAt} is null or ${table.failedAt} is null`,
    ),
  ],
);

export const projects = pgTable(
  'projects',
  {
    id: id(),
    teamId: uuid('team_id')
      .notNull()
      .references(() => teams.id, { onDelete: 'cascade' }),
    createdById: uuid('created_by_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    name: text('name').notNull(),
    description: text('description'),
    status: projectStatus('status').default('PLANNING').notNull(),
    statusBeforeArchive: projectStatus('status_before_archive'),
    startAt: timestampWithZone('start_at'),
    dueAt: timestampWithZone('due_at'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    unique('projects_id_team_unique').on(table.id, table.teamId),
    index('projects_team_status_idx').on(table.teamId, table.status),
    index('projects_creator_idx').on(table.createdById),
    check('projects_name_present', sql`length(btrim(${table.name})) > 0`),
    check('projects_date_order', sql`${table.startAt} <= ${table.dueAt}`),
    check(
      'projects_archive_status_valid',
      sql`${table.statusBeforeArchive} is null or (${table.status} = 'ARCHIVED' and ${table.statusBeforeArchive} <> 'ARCHIVED')`,
    ),
  ],
);

export const projectMembers = pgTable(
  'project_members',
  {
    id: id(),
    projectId: uuid('project_id').notNull(),
    teamId: uuid('team_id').notNull(),
    userId: uuid('user_id').notNull(),
    createdAt: createdAt(),
  },
  (table) => [
    unique('project_members_project_user_unique').on(
      table.projectId,
      table.userId,
    ),
    index('project_members_team_user_idx').on(table.teamId, table.userId),
    index('project_members_user_idx').on(table.userId),
    foreignKey({
      name: 'project_members_project_team_fk',
      columns: [table.projectId, table.teamId],
      foreignColumns: [projects.id, projects.teamId],
    }).onDelete('cascade'),
    foreignKey({
      name: 'project_members_team_user_fk',
      columns: [table.teamId, table.userId],
      foreignColumns: [teamMembers.teamId, teamMembers.userId],
    }).onDelete('cascade'),
  ],
);
