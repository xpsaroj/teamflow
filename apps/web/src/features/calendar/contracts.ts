import { z } from 'zod';
import { taskPriority, taskStatus } from '../tasks/contracts';
import { pageMeta } from '../teams/contracts';

export const deadline = z.object({
  id: z.uuid(),
  title: z.string(),
  teamId: z.uuid(),
  projectId: z.uuid(),
  projectName: z.string(),
  priority: taskPriority,
  status: taskStatus,
  dueDate: z.iso.date().nullable(),
  overdue: z.boolean(),
});
const scheduled = deadline.extend({ dueDate: z.iso.date() });
export const calendarSchema = z.object({
  today: z.iso.date(),
  projects: z.array(
    z.object({ id: z.uuid(), name: z.string(), teamId: z.uuid() }),
  ),
  days: z.array(
    z.object({
      date: z.iso.date(),
      total: z.number().int().nonnegative(),
      tasks: z.array(scheduled),
    }),
  ),
  agenda: z.object({
    success: z.literal(true),
    data: z.array(scheduled),
    meta: pageMeta,
  }),
  upcoming: z.array(scheduled),
});
export type Deadline = z.infer<typeof deadline>;
export type CalendarData = z.infer<typeof calendarSchema>;
