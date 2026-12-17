import { History } from 'lucide-react';
import { Pager } from '../teams/team-layout';
import {
  taskPriority,
  taskPriorityNames,
  taskStatus,
  taskStatusNames,
  type ActivityPage,
} from './contracts';

const actionLabels: Record<string, string> = {
  COMMENT_CREATED: 'posted a comment',
  COMMENT_UPDATED: 'edited a comment',
  COMMENT_DELETED: 'deleted a comment',
  PROJECT_CREATED: 'created the project',
  PROJECT_MEMBER_ADDED: 'added a project member',
  PROJECT_MEMBER_REMOVED: 'removed a project member',
  INVITATION_CREATED: 'sent a team invitation',
  INVITATION_ACCEPTED: 'accepted a team invitation',
  INVITATION_REJECTED: 'declined a team invitation',
  INVITATION_REVOKED: 'revoked a team invitation',
  TASK_DELETED: 'deleted a task',
  TASK_CREATED: 'created the task',
  TASK_UPDATED: 'edited the task',
  TASK_ASSIGNMENT_CHANGED: 'changed assignments',
  TASK_STATUS_CHANGED: 'changed the status',
  TASK_PRIORITY_CHANGED: 'changed the priority',
  TASK_COMPLETED: 'completed the task',
};
export function activityLabel(action: string) {
  return actionLabels[action] ?? 'recorded an update';
}
const formatter = new Intl.DateTimeFormat('en', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'UTC',
});

function details(action: string, metadata: Record<string, unknown>) {
  if (action === 'TASK_STATUS_CHANGED') {
    const from = taskStatus.safeParse(metadata.from);
    const to = taskStatus.safeParse(metadata.to);
    if (from.success && to.success)
      return taskStatusNames[from.data] + ' → ' + taskStatusNames[to.data];
  }
  if (action === 'TASK_PRIORITY_CHANGED') {
    const from = taskPriority.safeParse(metadata.from);
    const to = taskPriority.safeParse(metadata.to);
    if (from.success && to.success)
      return taskPriorityNames[from.data] + ' → ' + taskPriorityNames[to.data];
  }
  return null;
}

export function TaskActivity({
  result,
  path,
  query,
  parameter = 'activity',
}: {
  result: ActivityPage;
  path: string;
  query?: Record<string, string>;
  parameter?: string;
}) {
  return (
    <section className="grid gap-4 rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
      <h3 className="flex items-center gap-2 font-semibold">
        <History size={18} aria-hidden="true" className="text-cyan-800" />{' '}
        Activity
      </h3>
      {result.data.length ? (
        <ol className="grid divide-y divide-slate-100">
          {result.data.map((event) => {
            const note = details(event.action, event.metadata);
            return (
              <li
                key={event.id}
                className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-2.5 text-sm text-slate-700"
              >
                <p>
                  <span className="font-medium">
                    {event.actor ?? 'Former member'}
                  </span>{' '}
                  {activityLabel(event.action)}
                  {note && (
                    <span className="ml-2 text-xs font-medium text-cyan-900">
                      {note}
                    </span>
                  )}
                </p>
                <time
                  dateTime={event.createdAt}
                  className="text-xs text-slate-600"
                >
                  {formatter.format(new Date(event.createdAt))} UTC
                </time>
              </li>
            );
          })}
        </ol>
      ) : (
        <p className="text-sm text-slate-600">
          No activity recorded on this page.
        </p>
      )}
      <Pager
        path={path}
        page={result.meta}
        parameter={parameter}
        search={query}
      />
    </section>
  );
}
