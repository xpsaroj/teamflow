import { sql } from 'drizzle-orm';
import { utcDate } from '../common/calendar-date';
import type { DatabaseService } from '../database/database.service';
import {
  notifications,
  projects,
  taskAssignees,
  tasks,
} from '../database/schema';

export const deadlineQueue = 'task-deadline-notifications';
export const deadlineJobs = ['upcoming', 'overdue'] as const;
export type DeadlineJob = (typeof deadlineJobs)[number];

export async function createDeadlineNotifications(
  db: DatabaseService['db'],
  kind: DeadlineJob,
  leadDays: number,
  now = new Date(),
): Promise<number> {
  const today = new Date(utcDate(now) + 'T00:00:00Z');
  const end = new Date(today.getTime() + (leadDays + 1) * 86_400_000);
  const type = kind === 'upcoming' ? 'UPCOMING_DEADLINE' : 'OVERDUE_TASK';
  const title =
    kind === 'upcoming' ? 'Task deadline approaching' : 'Task overdue';
  const dueRange =
    kind === 'upcoming'
      ? sql`t.due_at >= ${today} and t.due_at < ${end}`
      : sql`t.due_at < ${today}`;
  const key = sql`${type} || ':' || t.id::text || ':' || to_char(t.due_at at time zone 'UTC', 'YYYY-MM-DD')`;

  // The assignment FK requires project membership. Hold shared row locks until
  // insertion so an edit, archive or removal cannot commit ahead of its notice.
  const result = await db.execute(sql`
    insert into ${notifications} (recipient_id, type, title, body, resource_type, resource_id, dedupe_key)
    select a.user_id, ${type}::notification_type, ${title}, t.title, 'task', t.id, ${key}
    from ${tasks} t
    join ${projects} p on p.id = t.project_id
    join ${taskAssignees} a on a.task_id = t.id
    where t.status <> 'DONE'
      and p.status <> 'ARCHIVED'
      and ${dueRange}
      and not exists (
        select 1 from ${notifications} n
        where n.recipient_id = a.user_id and n.dedupe_key = ${key}
      )
    order by t.due_at, t.id, a.user_id
    limit 500
    for share of t, p, a skip locked
    on conflict (recipient_id, dedupe_key) do nothing
  `);
  return result.rowCount ?? 0;
}
