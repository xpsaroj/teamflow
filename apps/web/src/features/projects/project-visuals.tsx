import {
  Archive,
  ArrowUpRight,
  CalendarDays,
  CircleCheck,
  CircleDashed,
  FolderKanban,
  Pause,
  Play,
  UsersRound,
} from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { formatDate } from '../teams/contracts';
import {
  statusLabels,
  type Progress,
  type Project,
  type ProjectMember,
} from './contracts';

const statusStyles = {
  PLANNING: { icon: CircleDashed, color: 'bg-violet-100 text-violet-800' },
  ACTIVE: { icon: Play, color: 'bg-cyan-100 text-cyan-900' },
  ON_HOLD: { icon: Pause, color: 'bg-amber-100 text-amber-900' },
  COMPLETED: { icon: CircleCheck, color: 'bg-emerald-100 text-emerald-900' },
  ARCHIVED: { icon: Archive, color: 'bg-slate-200 text-slate-700' },
};
const taskSegments = [
  { status: 'DONE', label: 'Done', color: 'bg-emerald-600' },
  { status: 'IN_REVIEW', label: 'In review', color: 'bg-violet-500' },
  { status: 'IN_PROGRESS', label: 'In progress', color: 'bg-cyan-600' },
  { status: 'TODO', label: 'To do', color: 'bg-sky-300' },
  { status: 'BACKLOG', label: 'Backlog', color: 'bg-slate-300' },
] as const;

export function ProjectStatus({ status }: { status: Project['status'] }) {
  const { icon: Icon, color } = statusStyles[status];
  return (
    <span
      className={
        'inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ' +
        color
      }
    >
      <Icon aria-hidden="true" size={13} /> {statusLabels[status]}
    </span>
  );
}

export function ProjectProgress({
  progress,
  breakdown = false,
}: {
  progress: Progress;
  breakdown?: boolean;
}) {
  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-sm font-medium text-slate-700">
          Task progress
        </span>
        <span className="text-sm font-semibold tabular-nums text-slate-950">
          {progress.percent}%
        </span>
      </div>
      <div
        role="progressbar"
        aria-label="Task completion"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={progress.percent}
        aria-valuetext={
          String(progress.completed) +
          ' of ' +
          String(progress.total) +
          ' tasks complete'
        }
        className={
          'flex overflow-hidden rounded-full bg-slate-100 ' +
          (breakdown ? 'h-3' : 'h-2')
        }
      >
        {breakdown ? (
          taskSegments
            .filter(({ status }) => progress.counts[status] > 0)
            .map(({ status, color }) => (
              <span
                key={status}
                className={'min-w-0 basis-0 ' + color}
                style={{ flexGrow: progress.counts[status] }}
              />
            ))
        ) : (
          <span
            className="rounded-full bg-emerald-600"
            style={{ width: String(progress.percent) + '%' }}
          />
        )}
      </div>
      <p className="text-xs text-slate-600">
        {progress.total ? (
          <>
            {' '}
            {progress.completed} of {progress.total} tasks complete
          </>
        ) : (
          'No tasks yet'
        )}
      </p>
      {breakdown && (
        <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
          {taskSegments.map(({ status, color, label }) => (
            <li
              key={status}
              className="flex items-center gap-2 text-sm text-slate-700"
            >
              <span
                className={'size-2.5 shrink-0 rounded-sm ' + color}
                aria-hidden="true"
              />
              <span>{label}</span>
              <strong className="tabular-nums text-slate-900">
                {progress.counts[status]}
              </strong>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function ProjectCard({
  project,
  path,
}: {
  project: Project;
  path: string;
}) {
  return (
    <article className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm transition-shadow hover:shadow-md">
      <div className="flex items-start justify-between gap-3 border-b border-slate-100 bg-slate-50/80 px-5 py-4">
        <div className="grid size-10 shrink-0 place-items-center rounded-lg bg-cyan-100 text-cyan-900">
          <FolderKanban aria-hidden="true" size={21} />
        </div>
        <ProjectStatus status={project.status} />
      </div>
      <div className="flex flex-1 flex-col gap-4 p-5">
        <div className="flex-1">
          <Link
            href={path}
            className="group flex items-start justify-between gap-2 rounded-sm text-base font-semibold text-slate-950 hover:text-cyan-900 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cyan-800"
          >
            <span className="break-words">{project.name}</span>
            <ArrowUpRight
              aria-hidden="true"
              size={18}
              className="mt-1 shrink-0 text-slate-500 group-hover:text-cyan-900"
            />
          </Link>
          {project.description && (
            <p className="mt-2 line-clamp-2 break-words text-sm leading-5 text-slate-600">
              {project.description}
            </p>
          )}
        </div>
        <ProjectProgress progress={project.progress} />
        <p className="flex items-center gap-2 border-t border-slate-100 pt-3 text-xs text-slate-600">
          <CalendarDays aria-hidden="true" size={15} />
          {project.dueDate
            ? 'Due ' + formatDate(project.dueDate)
            : 'No deadline'}
        </p>
      </div>
    </article>
  );
}

export function EmptyProjects({ archived }: { archived: boolean }) {
  const Icon = archived ? Archive : FolderKanban;
  return (
    <div className="grid min-h-48 place-items-center rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center">
      <div className="grid justify-items-center gap-3">
        <span className="grid size-12 place-items-center rounded-xl bg-slate-100 text-slate-600">
          <Icon aria-hidden="true" size={24} />
        </span>
        <p className="font-medium text-slate-700">
          {archived ? 'No archived projects' : 'No projects on this page'}
        </p>
      </div>
    </div>
  );
}

export function ProjectAvatar({ member }: { member: ProjectMember }) {
  const initials = member.name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => Array.from(part)[0] ?? '')
    .join('')
    .toUpperCase();
  return (
    <span
      aria-hidden="true"
      className="grid size-9 shrink-0 place-items-center rounded-full bg-cyan-100 text-xs font-semibold text-cyan-900"
    >
      {initials}
    </span>
  );
}

export function PeopleLabel({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-2">
      <UsersRound aria-hidden="true" size={18} />
      {children}
    </span>
  );
}
