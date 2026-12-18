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

export const taskStatusStyles = {
  BACKLOG: {
    icon: CircleDashed,
    color: 'bg-muted text-secondary',
    meter: 'bg-control',
  },
  TODO: { icon: ListTodo, color: 'bg-info-soft text-info', meter: 'bg-info' },
  IN_PROGRESS: {
    icon: Timer,
    color: 'bg-accent-soft text-accent',
    meter: 'bg-chart-primary',
  },
  IN_REVIEW: {
    icon: Eye,
    color: 'bg-violet-soft text-violet-ink',
    meter: 'bg-violet-ink',
  },
  DONE: {
    icon: CheckCircle2,
    color: 'bg-success-soft text-success',
    meter: 'bg-success',
  },
};
const priorityColor: Record<Task['priority'], string> = {
  LOW: 'text-quiet',
  MEDIUM: 'text-info',
  HIGH: 'text-warning',
  URGENT: 'text-danger',
};

export function TaskStatusPill({ status }: { status: Task['status'] }) {
  const { icon: Icon, color } = taskStatusStyles[status];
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
    <span className="inline-flex max-w-full items-center gap-1.5 rounded-md border border-line bg-subtle px-2 py-1 text-xs font-medium break-words text-secondary">
      <span
        aria-hidden="true"
        className="size-2.5 shrink-0 rounded-sm ring-1 ring-control/20"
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
      className="grid size-8 shrink-0 place-items-center rounded-full border border-surface bg-accent-soft text-xs font-semibold text-accent"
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
        (overdue ? 'font-semibold text-danger' : 'text-quiet')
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
    <li className="grid gap-3 px-4 py-4 hover:bg-subtle sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start sm:px-5">
      <div className="flex min-w-0 items-start gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-muted text-secondary">
          {task.parentTaskId ? (
            <GitBranch aria-hidden="true" size={17} />
          ) : (
            <ClipboardList aria-hidden="true" size={17} />
          )}
        </span>
        <div className="grid min-w-0 gap-1.5">
          <Link
            href={href}
            className="group inline-flex items-start gap-1.5 rounded-sm text-sm font-semibold break-words text-ink hover:text-accent focus-visible:outline-2 focus-visible:outline-focus"
          >
            <span className="min-w-0 break-words">{task.title}</span>
            <ArrowUpRight
              aria-hidden="true"
              size={14}
              className="mt-0.5 shrink-0 text-quiet group-hover:text-accent"
            />
          </Link>
          {task.description && (
            <p className="line-clamp-1 text-xs break-words text-quiet">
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
                <span className="grid size-8 place-items-center rounded-full border border-surface bg-muted text-xs text-secondary">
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
