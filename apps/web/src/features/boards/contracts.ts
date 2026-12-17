import { z } from 'zod';
import { projectPath } from '../projects/contracts';
import { taskPriority, taskSchema, taskStatus } from '../tasks/contracts';

const columnSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  status: taskStatus,
  total: z.number().int().nonnegative(),
  matching: z.number().int().nonnegative(),
  page: z.number().int().positive(),
  lastPage: z.number().int().positive(),
  tasks: z.array(taskSchema),
});
export const boardSchema = z.object({
  id: z.uuid(),
  canEdit: z.boolean(),
  canManage: z.boolean(),
  limit: z.number().int().positive(),
  columns: z.array(columnSchema),
});
export const boardSearchSchema = z.object({
  search: z.string().trim().max(120).optional().catch(undefined),
  priority: taskPriority.optional().catch(undefined),
  label: z.uuid().optional().catch(undefined),
  overdue: z.literal('true').optional().catch(undefined),
});
export const boardPageKey = {
  BACKLOG: 'backlog',
  TODO: 'todo',
  IN_PROGRESS: 'inProgress',
  IN_REVIEW: 'inReview',
  DONE: 'done',
} as const;

export type Board = z.infer<typeof boardSchema>;
export type BoardColumn = z.infer<typeof columnSchema>;
export type BoardSearch = z.infer<typeof boardSearchSchema>;
export type ColumnStatus = BoardColumn['status'];
export type DropLocation = {
  targetStatus: ColumnStatus;
  anchorId?: string;
  placement?: 'before' | 'after';
};

export function boardPath(teamId: string, projectId: string) {
  return projectPath(teamId, projectId) + '/board';
}
