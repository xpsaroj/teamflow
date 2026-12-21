import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  foreignKey,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';
import { bytea, createdAt, id, timestampWithZone, updatedAt } from './columns';
import { storedObjects } from './storage';
import { users } from './identity';
import { projectMembers, projects } from './workspaces';

export const taskStatus = pgEnum('task_status', [
  'BACKLOG',
  'TODO',
  'IN_PROGRESS',
  'IN_REVIEW',
  'DONE',
]);
export const taskPriority = pgEnum('task_priority', [
  'LOW',
  'MEDIUM',
  'HIGH',
  'URGENT',
]);

export const boards = pgTable('boards', {
  id: id(),
  projectId: uuid('project_id')
    .notNull()
    .unique()
    .references(() => projects.id, { onDelete: 'cascade' }),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const boardColumns = pgTable(
  'board_columns',
  {
    id: id(),
    boardId: uuid('board_id')
      .notNull()
      .references(() => boards.id, { onDelete: 'cascade' }),
    status: taskStatus('status').notNull(),
    name: text('name').notNull(),
    position: integer('position').notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    unique('board_columns_board_status_unique').on(table.boardId, table.status),
    index('board_columns_order_idx').on(
      table.boardId,
      table.position,
      table.id,
    ),
    check('board_columns_position_nonnegative', sql`${table.position} >= 0`),
  ],
);

export const tasks = pgTable(
  'tasks',
  {
    id: id(),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    parentTaskId: uuid('parent_task_id'),
    createdById: uuid('created_by_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    title: text('title').notNull(),
    description: text('description'),
    status: taskStatus('status').default('BACKLOG').notNull(),
    priority: taskPriority('priority').default('MEDIUM').notNull(),
    position: integer('position').default(0).notNull(),
    startAt: timestampWithZone('start_at'),
    dueAt: timestampWithZone('due_at'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    unique('tasks_id_project_unique').on(table.id, table.projectId),
    index('tasks_board_order_idx').on(
      table.projectId,
      table.status,
      table.position,
      table.id,
    ),
    index('tasks_project_due_idx').on(table.projectId, table.dueAt),
    index('tasks_open_due_idx')
      .on(table.dueAt)
      .where(sql`${table.dueAt} is not null and ${table.status} <> 'DONE'`),
    index('tasks_parent_idx').on(table.parentTaskId),
    index('tasks_creator_idx').on(table.createdById),
    foreignKey({
      name: 'tasks_parent_project_fk',
      columns: [table.parentTaskId, table.projectId],
      foreignColumns: [table.id, table.projectId],
    }).onDelete('cascade'),
    check('tasks_title_present', sql`length(btrim(${table.title})) > 0`),
    check('tasks_parent_not_self', sql`${table.parentTaskId} <> ${table.id}`),
    check('tasks_position_nonnegative', sql`${table.position} >= 0`),
    check('tasks_date_order', sql`${table.startAt} <= ${table.dueAt}`),
  ],
);

export const taskAssignees = pgTable(
  'task_assignees',
  {
    id: id(),
    taskId: uuid('task_id').notNull(),
    projectId: uuid('project_id').notNull(),
    userId: uuid('user_id').notNull(),
    createdAt: createdAt(),
  },
  (table) => [
    unique('task_assignees_task_user_unique').on(table.taskId, table.userId),
    index('task_assignees_project_user_idx').on(table.projectId, table.userId),
    index('task_assignees_user_idx').on(table.userId),
    foreignKey({
      name: 'task_assignees_task_project_fk',
      columns: [table.taskId, table.projectId],
      foreignColumns: [tasks.id, tasks.projectId],
    }).onDelete('cascade'),
    foreignKey({
      name: 'task_assignees_project_user_fk',
      columns: [table.projectId, table.userId],
      foreignColumns: [projectMembers.projectId, projectMembers.userId],
    }).onDelete('cascade'),
  ],
);

export const labels = pgTable(
  'labels',
  {
    id: id(),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    color: text('color').notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    unique('labels_id_project_unique').on(table.id, table.projectId),
    unique('labels_project_name_unique').on(table.projectId, table.name),
    check('labels_color_hex', sql`${table.color} ~ '^#[0-9A-Fa-f]{6}$'`),
  ],
);

export const taskLabels = pgTable(
  'task_labels',
  {
    id: id(),
    taskId: uuid('task_id').notNull(),
    labelId: uuid('label_id').notNull(),
    projectId: uuid('project_id').notNull(),
    createdAt: createdAt(),
  },
  (table) => [
    unique('task_labels_task_label_unique').on(table.taskId, table.labelId),
    index('task_labels_label_idx').on(table.labelId),
    foreignKey({
      name: 'task_labels_task_project_fk',
      columns: [table.taskId, table.projectId],
      foreignColumns: [tasks.id, tasks.projectId],
    }).onDelete('cascade'),
    foreignKey({
      name: 'task_labels_label_project_fk',
      columns: [table.labelId, table.projectId],
      foreignColumns: [labels.id, labels.projectId],
    }).onDelete('cascade'),
  ],
);

export const taskChecklists = pgTable(
  'task_checklists',
  {
    id: id(),
    taskId: uuid('task_id')
      .notNull()
      .references(() => tasks.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    position: integer('position').default(0).notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    index('task_checklists_order_idx').on(
      table.taskId,
      table.position,
      table.id,
    ),
  ],
);

export const taskChecklistItems = pgTable(
  'task_checklist_items',
  {
    id: id(),
    checklistId: uuid('checklist_id')
      .notNull()
      .references(() => taskChecklists.id, { onDelete: 'cascade' }),
    text: text('text').notNull(),
    completed: boolean('completed').default(false).notNull(),
    position: integer('position').default(0).notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    index('task_checklist_items_order_idx').on(
      table.checklistId,
      table.position,
      table.id,
    ),
  ],
);

export const taskAttachments = pgTable(
  'task_attachments',
  {
    id: id(),
    taskId: uuid('task_id')
      .notNull()
      .references(() => tasks.id, { onDelete: 'cascade' }),
    uploadedById: uuid('uploaded_by_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    fileName: text('file_name').notNull(),
    mediaType: text('media_type').notNull(),
    sizeBytes: integer('size_bytes').notNull(),
    storageKey: text('storage_key').notNull().unique(),
    objectKey: text('object_key')
      .unique()
      .references(() => storedObjects.key),
    createdAt: createdAt(),
  },
  (table) => [
    index('task_attachments_task_idx').on(table.taskId),
    index('task_attachments_uploader_idx').on(table.uploadedById),
    check('task_attachments_size_positive', sql`${table.sizeBytes} > 0`),
  ],
);

export const taskAttachmentContents = pgTable(
  'task_attachment_contents',
  {
    attachmentId: uuid('attachment_id')
      .primaryKey()
      .references(() => taskAttachments.id, { onDelete: 'cascade' }),
    content: bytea('content').notNull(),
  },
  (table) => [
    check(
      'task_attachment_content_size',
      sql`octet_length(${table.content}) between 1 and 5242880`,
    ),
  ],
);
