import { z } from 'zod';
import { pageMeta, teamRole } from '../teams/contracts';

export const projectStatus = z.enum([
  'PLANNING',
  'ACTIVE',
  'ON_HOLD',
  'COMPLETED',
  'ARCHIVED',
]);
export const liveStatus = projectStatus.exclude(['ARCHIVED']);
export const statusLabels = {
  PLANNING: 'Planning',
  ACTIVE: 'Active',
  ON_HOLD: 'On hold',
  COMPLETED: 'Completed',
  ARCHIVED: 'Archived',
};
export const taskCounts = z.object({
  BACKLOG: z.number(),
  TODO: z.number(),
  IN_PROGRESS: z.number(),
  IN_REVIEW: z.number(),
  DONE: z.number(),
});
export const progressSchema = z.object({
  counts: taskCounts,
  total: z.number(),
  completed: z.number(),
  percent: z.number(),
});
export const projectSchema = z.object({
  id: z.uuid(),
  teamId: z.uuid(),
  ownerId: z.uuid().nullable(),
  name: z.string(),
  description: z.string().nullable(),
  status: projectStatus,
  startDate: z.iso.date().nullable(),
  dueDate: z.iso.date().nullable(),
  canManage: z.boolean(),
  progress: progressSchema,
});
export const projectMemberSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  email: z.email(),
  role: teamRole,
});
export const projectListSchema = z.object({
  success: z.literal(true),
  data: z.array(projectSchema),
  meta: pageMeta,
  permissions: z.object({ canCreate: z.boolean() }),
});
export const projectMembersSchema = z.object({
  success: z.literal(true),
  data: z.array(projectMemberSchema),
  meta: pageMeta,
});
const optionalDate = z.union([z.iso.date(), z.literal('')]);
export const projectInput = z
  .object({
    name: z.string().trim().min(1, 'Enter a project name').max(120),
    description: z.string().trim().max(2000),
    status: liveStatus,
    startDate: optionalDate,
    dueDate: optionalDate,
  })
  .refine(
    (fields) =>
      !fields.startDate ||
      !fields.dueDate ||
      fields.startDate <= fields.dueDate,
    { path: ['dueDate'], error: 'Deadline must be on or after the start date' },
  );

export type Project = z.infer<typeof projectSchema>;
export type ProjectMember = z.infer<typeof projectMemberSchema>;
export type Progress = z.infer<typeof progressSchema>;

export function projectPath(teamId: string, projectId?: string): string {
  return '/teams/' + teamId + '/projects' + (projectId ? '/' + projectId : '');
}
