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
      <p className="flex items-center gap-2 rounded-lg bg-slate-50 p-3 text-sm text-slate-600">
        <CalendarDays aria-hidden="true" size={17} /> {empty}
      </p>
    );
  return (
    <ul className="divide-y divide-slate-100">
      {tasks.map((task) => (
        <li
          key={task.id}
          className="grid min-w-0 gap-2 py-3 first:pt-0 last:pb-0"
        >
          <div className="grid min-w-0 gap-1">
            <Link
              href={taskPath(task.teamId, task.projectId, task.id)}
              className="w-fit min-w-0 rounded-sm text-sm font-semibold break-words text-cyan-950 hover:underline focus-visible:outline-2 focus-visible:outline-cyan-800"
            >
              {task.title}
            </Link>
            <p className="text-xs break-words text-slate-600">
              {task.projectName}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <TaskStatusPill status={task.status} />
            <TaskPriorityPill priority={task.priority} />
            <TaskDue dueDate={task.dueDate} overdue={task.overdue} />
          </div>
        </li>
      ))}
    </ul>
  );
}
