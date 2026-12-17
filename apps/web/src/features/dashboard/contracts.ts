import { z } from 'zod';
import { deadline } from '../calendar/contracts';
import { projectStatus } from '../projects/contracts';
import { taskPriority, taskStatus } from '../tasks/contracts';

const count = z.number().int().nonnegative();
export const dashboardSchema = z.object({
  stats: z.object({
    totalProjects: count,
    activeProjects: count,
    assignedTasks: count,
    completedTasks: count,
    pendingTasks: count,
    overdueTasks: count,
    upcomingDeadlines: count,
  }),
  statuses: z.array(z.object({ key: taskStatus, count })),
  priorities: z.array(z.object({ key: taskPriority, count })),
  projectProgress: z.array(
    z.object({
      id: z.uuid(),
      teamId: z.uuid(),
      name: z.string(),
      status: projectStatus,
      total: count,
      completed: count,
      percent: count.max(100),
    }),
  ),
  recent: z.array(
    z.object({
      id: z.uuid(),
      actor: z.string().nullable(),
      action: z.string(),
      at: z.iso.datetime(),
      teamId: z.uuid(),
      projectId: z.uuid(),
      projectName: z.string(),
    }),
  ),
  contributions: z.array(
    z.object({
      teamId: z.uuid(),
      team: z.string(),
      userId: z.uuid(),
      name: z.string(),
      count,
      completed: count,
      comments: count,
    }),
  ),
  myTasks: z.array(deadline),
  upcoming: z.array(deadline),
});
export type Dashboard = z.infer<typeof dashboardSchema>;
