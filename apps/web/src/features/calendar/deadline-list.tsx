import Link from 'next/link';
import { CalendarDays } from 'lucide-react';
import { taskPath } from '../tasks/contracts';
import {
  TaskDue,
  TaskPriorityPill,
  TaskStatusPill,
} from '../tasks/task-visuals';
import type { Deadline } from './contracts';

export function DeadlineList({
  tasks,
  empty,
}: {
  tasks: Deadline[];
  empty: string;
}) {
  if (!tasks.length)
    return (
      <p className="flex items-center gap-2 rounded-lg bg-subtle p-3 text-sm text-quiet">
        <CalendarDays aria-hidden="true" size={17} /> {empty}
      </p>
    );
  return (
    <ul className="@container divide-y divide-line">
      {tasks.map((task) => (
        <li
          key={task.id}
          className="grid min-w-0 gap-2 py-4 first:pt-0 last:pb-0"
        >
          <div className="grid min-w-0 gap-1">
            <Link
              href={taskPath(task.teamId, task.projectId, task.id)}
              className="w-fit min-w-0 rounded-sm text-sm font-bold break-words text-ink hover:text-accent hover:underline focus-visible:outline-2 focus-visible:outline-focus"
            >
              {task.title}
            </Link>
            <p className="text-[.8125rem] break-words text-quiet">
              {task.projectName}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 @sm:[&>span:last-child]:ml-auto">
            <TaskStatusPill status={task.status} />
            <TaskPriorityPill priority={task.priority} />
            <TaskDue dueDate={task.dueDate} overdue={task.overdue} />
          </div>
        </li>
      ))}
    </ul>
  );
}
