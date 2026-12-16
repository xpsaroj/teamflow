import {
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  CircleDashed,
  ClipboardList,
  Eye,
  Flag,
  GitBranch,
  ListTodo,
  Timer,
} from 'lucide-react';
import Link from 'next/link';
import { formatDate } from '../teams/contracts';
import {
  taskPriorityNames,
  taskStatusNames,
  type Task,
  type TaskLabel,
  type TaskPerson,
} from './contracts';

const statusStyles = {
  BACKLOG: { icon: CircleDashed, color: 'bg-slate-100 text-slate-700' },
  TODO: { icon: ListTodo, color: 'bg-sky-100 text-sky-900' },
  IN_PROGRESS: { icon: Timer, color: 'bg-cyan-100 text-cyan-900' },
  IN_REVIEW: { icon: Eye, color: 'bg-violet-100 text-violet-900' },
  DONE: { icon: CheckCircle2, color: 'bg-emerald-100 text-emerald-900' },
};
const priorityColor: Record<Task['priority'], string> = {
  LOW: 'text-slate-600',
  MEDIUM: 'text-sky-800',
  HIGH: 'text-amber-800',
  URGENT: 'text-red-800',
};
export const controlStyle =
  'min-h-10 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-cyan-800';

export function TaskStatusPill({ status }: { status: Task['status'] }) {
  const { icon: Icon, color } = statusStyles[status];
  return (
    <span
      className={
        'inline-flex w-fit items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ' +
        color
      }
    >
      <Icon aria-hidden="true" size={14} /> {taskStatusNames[status]}
    </span>
  );
}

export function TaskPriorityPill({ priority }: { priority: Task['priority'] }) {
  return (
    <span
      className={
        'inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-semibold ' +
        priorityColor[priority]
      }
    >
      <Flag aria-hidden="true" size={14} /> {taskPriorityNames[priority]}
    </span>
  );
}

export function TaskTag({ label }: { label: TaskLabel }) {
  return (
    <span className="inline-flex max-w-full items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-medium break-words text-slate-700">
      <span
        aria-hidden="true"
        className="size-2.5 shrink-0 rounded-sm ring-1 ring-slate-900/20"
        style={{ backgroundColor: label.color }}
      />
      <span className="min-w-0 break-words">{label.name}</span>
    </span>
  );
}

export function TaskAvatar({ person }: { person: TaskPerson }) {
  const initials = person.name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => Array.from(part)[0])
    .join('')
    .toUpperCase();
  return (
    <span
      aria-hidden="true"
      className="grid size-8 shrink-0 place-items-center rounded-full border border-white bg-cyan-100 text-xs font-semibold text-cyan-950"
    >
      {initials}
    </span>
  );
}

export function TaskDue({
  dueDate,
  overdue,
}: Pick<Task, 'dueDate' | 'overdue'>) {
  return (
    <span
      className={
        'inline-flex items-center gap-1.5 text-xs ' +
        (overdue ? 'font-semibold text-red-800' : 'text-slate-600')
      }
    >
      <CalendarDays aria-hidden="true" size={15} />
      {dueDate
        ? (overdue ? 'Overdue · ' : '') + formatDate(dueDate)
        : 'No due date'}
    </span>
  );
}

export function TaskRow({ task, href }: { task: Task; href: string }) {
  return (
    <li className="grid gap-3 px-4 py-4 hover:bg-slate-50 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start sm:px-5">
      <div className="flex min-w-0 items-start gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-700">
          {task.parentTaskId ? (
            <GitBranch aria-hidden="true" size={17} />
          ) : (
            <ClipboardList aria-hidden="true" size={17} />
          )}
        </span>
        <div className="grid min-w-0 gap-1.5">
          <Link
            href={href}
            className="group inline-flex items-start gap-1.5 rounded-sm text-sm font-semibold break-words text-slate-950 hover:text-cyan-900 focus-visible:outline-2 focus-visible:outline-cyan-800"
          >
            <span className="min-w-0 break-words">{task.title}</span>
            <ArrowUpRight
              aria-hidden="true"
              size={14}
              className="mt-0.5 shrink-0 text-slate-500 group-hover:text-cyan-900"
            />
          </Link>
          {task.description && (
            <p className="line-clamp-1 text-xs break-words text-slate-600">
              {task.description}
            </p>
          )}
          {task.labels.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {task.labels.map((label) => (
                <TaskTag key={label.id} label={label} />
              ))}
            </div>
          )}
        </div>
      </div>
      <div className="ml-12 grid min-w-0 items-center gap-2 sm:ml-0 sm:justify-items-end">
        <div className="flex flex-wrap items-center gap-2">
          <TaskStatusPill status={task.status} />{' '}
          <TaskPriorityPill priority={task.priority} />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <TaskDue dueDate={task.dueDate} overdue={task.overdue} />
          {task.assignees.length > 0 && (
            <div
              className="flex -space-x-1"
              aria-label={task.assignees.map(({ name }) => name).join(', ')}
              role="img"
            >
              {task.assignees.slice(0, 3).map((person) => (
                <TaskAvatar key={person.id} person={person} />
              ))}
              {task.assignees.length > 3 && (
                <span className="grid size-8 place-items-center rounded-full border border-white bg-slate-100 text-xs text-slate-700">
                  +{task.assignees.length - 3}
                </span>
              )}
            </div>
          )}
        </div>
      </div>
    </li>
  );
}
