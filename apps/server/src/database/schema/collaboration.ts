import { sql } from 'drizzle-orm';
import {
  check,
  foreignKey,
  index,
  jsonb,
  pgEnum,
  pgTable,
  text,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';
import { createdAt, id, timestampWithZone, updatedAt } from './columns';
import { users } from './identity';
import { tasks } from './tasks';
import { projectMembers, projects, teams } from './workspaces';

export const notificationType = pgEnum('notification_type', [
  'TASK_ASSIGNED',
  'TASK_REASSIGNED',
  'TASK_STATUS_CHANGED',
  'NEW_COMMENT',
  'COMMENT_MENTION',
  'UPCOMING_DEADLINE',
  'OVERDUE_TASK',
  'TEAM_INVITATION',
  'PROJECT_MEMBERSHIP_CHANGED',
]);

export const comments = pgTable(
  'comments',
  {
    id: id(),
    taskId: uuid('task_id').notNull(),
    projectId: uuid('project_id').notNull(),
    authorId: uuid('author_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    body: text('body').notNull(),
    editedAt: timestampWithZone('edited_at'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    unique('comments_id_project_unique').on(table.id, table.projectId),
    index('comments_task_order_idx').on(
      table.taskId,
      table.createdAt,
      table.id,
    ),
    index('comments_author_idx').on(table.authorId),
    foreignKey({
      name: 'comments_task_project_fk',
      columns: [table.taskId, table.projectId],
      foreignColumns: [tasks.id, tasks.projectId],
    }).onDelete('cascade'),
    check('comments_body_present', sql`length(btrim(${table.body})) > 0`),
  ],
);

export const commentMentions = pgTable(
  'comment_mentions',
  {
    id: id(),
    commentId: uuid('comment_id').notNull(),
    projectId: uuid('project_id').notNull(),
    userId: uuid('user_id').notNull(),
    createdAt: createdAt(),
  },
  (table) => [
    unique('comment_mentions_comment_user_unique').on(
      table.commentId,
      table.userId,
    ),
    index('comment_mentions_project_user_idx').on(
      table.projectId,
      table.userId,
    ),
    foreignKey({
      name: 'comment_mentions_comment_project_fk',
      columns: [table.commentId, table.projectId],
      foreignColumns: [comments.id, comments.projectId],
    }).onDelete('cascade'),
    foreignKey({
      name: 'comment_mentions_project_user_fk',
      columns: [table.projectId, table.userId],
      foreignColumns: [projectMembers.projectId, projectMembers.userId],
    }).onDelete('cascade'),
  ],
);

export const notifications = pgTable(
  'notifications',
  {
    id: id(),
    recipientId: uuid('recipient_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    type: notificationType('type').notNull(),
    title: text('title').notNull(),
    body: text('body'),
    resourceType: text('resource_type').notNull(),
    resourceId: uuid('resource_id').notNull(),
    dedupeKey: text('dedupe_key').notNull(),
    readAt: timestampWithZone('read_at'),
    createdAt: createdAt(),
  },
  (table) => [
    unique('notifications_recipient_dedupe_unique').on(
      table.recipientId,
      table.dedupeKey,
    ),
    index('notifications_recipient_history_idx').on(
      table.recipientId,
      table.createdAt,
      table.id,
    ),
    index('notifications_recipient_unread_idx')
      .on(table.recipientId, table.createdAt, table.id)
      .where(sql`${table.readAt} is null`),
  ],
);

export const activities = pgTable(
  'activities',
  {
    id: id(),
    teamId: uuid('team_id')
      .notNull()
      .references(() => teams.id, { onDelete: 'cascade' }),
    projectId: uuid('project_id'),
    actorId: uuid('actor_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    action: text('action').notNull(),
    resourceType: text('resource_type').notNull(),
    resourceId: uuid('resource_id').notNull(),
    metadata: jsonb('metadata')
      .$type<Record<string, unknown>>()
      .default({})
      .notNull(),
    createdAt: createdAt(),
  },
  (table) => [
    index('activities_team_order_idx').on(
      table.teamId,
      table.createdAt,
      table.id,
    ),
    index('activities_project_order_idx').on(
      table.projectId,
      table.createdAt,
      table.id,
    ),
    index('activities_resource_idx').on(
      table.resourceType,
      table.resourceId,
      table.createdAt,
    ),
    index('activities_comment_task_idx')
      .on(
        table.projectId,
        sql`(${table.metadata} ->> 'taskId')`,
        table.createdAt,
      )
      .where(sql`${table.resourceType} = 'comment'`),
    index('activities_actor_idx').on(table.actorId),
    foreignKey({
      name: 'activities_project_team_fk',
      columns: [table.projectId, table.teamId],
      foreignColumns: [projects.id, projects.teamId],
    }).onDelete('cascade'),
  ],
);
