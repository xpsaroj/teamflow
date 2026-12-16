import { z } from 'zod';
import { projectPath } from '../projects/contracts';
import { pageMeta } from '../teams/contracts';

export const taskStatus = z.enum([
  'BACKLOG',
  'TODO',
  'IN_PROGRESS',
  'IN_REVIEW',
  'DONE',
]);
export const taskPriority = z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']);
export const taskSort = z.enum(['updated', 'due', 'priority', 'title']);

export const taskStatusNames: Record<z.infer<typeof taskStatus>, string> = {
  BACKLOG: 'Backlog',
  TODO: 'To do',
  IN_PROGRESS: 'In progress',
  IN_REVIEW: 'In review',
  DONE: 'Done',
};
export const taskPriorityNames: Record<z.infer<typeof taskPriority>, string> = {
  LOW: 'Low',
  MEDIUM: 'Medium',
  HIGH: 'High',
  URGENT: 'Urgent',
};

const person = z.object({ id: z.uuid(), name: z.string() });
export const labelSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  color: z.string().regex(/^#[a-f\d]{6}$/i),
});
const miniTask = z.object({ id: z.uuid(), title: z.string() });
const item = z.object({
  id: z.uuid(),
  text: z.string(),
  completed: z.boolean(),
});
const checklist = z.object({
  id: z.uuid(),
  title: z.string(),
  items: z.array(item),
});
const attachment = z.object({
  id: z.uuid(),
  fileName: z.string(),
  sizeBytes: z.number(),
  available: z.boolean(),
  canRemove: z.boolean(),
});
export const taskSchema = miniTask.extend({
  parentTaskId: z.uuid().nullable(),
  description: z.string().nullable(),
  status: taskStatus,
  priority: taskPriority,
  startDate: z.iso.date().nullable(),
  dueDate: z.iso.date().nullable(),
  overdue: z.boolean(),
  assignees: z.array(person),
  labels: z.array(labelSchema),
});
export const taskDetailSchema = taskSchema.extend({
  parent: miniTask.nullable(),
  subtasks: z.array(miniTask.extend({ status: taskStatus })),
  checklists: z.array(checklist),
  attachments: z.array(attachment),
  canEdit: z.boolean(),
  canDelete: z.boolean(),
});
export const taskListSchema = z.object({
  success: z.literal(true),
  data: z.array(taskSchema),
  meta: pageMeta,
});
export const activityPageSchema = z.object({
  success: z.literal(true),
  data: z.array(
    z.object({
      id: z.uuid(),
      actor: z.string().nullable(),
      action: z.string(),
      metadata: z.record(z.string(), z.unknown()),
      createdAt: z.iso.datetime(),
    }),
  ),
  meta: pageMeta,
});
const optionalDate = z.union([z.iso.date(), z.literal('')]);
export const taskInput = z
  .object({
    title: z.string().trim().min(1, 'Enter a task title').max(160),
    description: z.string().trim().max(8000),
    status: taskStatus,
    priority: taskPriority,
    startDate: optionalDate,
    dueDate: optionalDate,
    assigneeIds: z.array(z.uuid()).max(50, 'Choose up to 50 assignees'),
    labelIds: z.array(z.uuid()).max(30, 'Choose up to 30 labels'),
  })
  .refine(
    (input) =>
      !input.startDate || !input.dueDate || input.startDate <= input.dueDate,
    {
      path: ['dueDate'],
      error: 'Due date must be on or after the start date',
    },
  );
export const taskSearchSchema = z.object({
  search: z.string().trim().max(120).optional().catch(undefined),
  status: taskStatus.optional().catch(undefined),
  priority: taskPriority.optional().catch(undefined),
  assignee: z.uuid().optional().catch(undefined),
  label: z.uuid().optional().catch(undefined),
  overdue: z.literal('true').optional().catch(undefined),
  sort: taskSort.optional().catch(undefined),
});

export type Task = z.infer<typeof taskSchema>;
export type TaskDetail = z.infer<typeof taskDetailSchema>;
export type TaskLabel = z.infer<typeof labelSchema>;
export type TaskPerson = z.infer<typeof person>;
export type TaskSearch = z.infer<typeof taskSearchSchema>;
export type TaskFormValues = z.infer<typeof taskInput>;
export type ActivityPage = z.infer<typeof activityPageSchema>;

export function taskPath(teamId: string, projectId: string, taskId?: string) {
  return (
    projectPath(teamId, projectId) + '/tasks' + (taskId ? '/' + taskId : '')
  );
}
