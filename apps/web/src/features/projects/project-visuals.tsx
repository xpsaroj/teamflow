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
import { useQueryClient } from '@tanstack/react-query';
import { prefetch } from '../auth/queries';
import { projectDetail, projectPeople } from './queries';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { EmptyState } from '../../components/ui/empty-state';
import { taskStatusNames } from '../tasks/contracts';
import { taskStatusStyles } from '../tasks/task-visuals';
import { formatDate } from '../teams/contracts';
import {
  statusLabels,
  type Progress,
  type Project,
  type ProjectMember,
} from './contracts';

const statusStyles = {
  PLANNING: { icon: CircleDashed, color: 'bg-violet-soft text-violet-ink' },
  ACTIVE: { icon: Play, color: 'bg-accent-soft text-accent' },
  ON_HOLD: { icon: Pause, color: 'bg-warning-soft text-warning' },
  COMPLETED: { icon: CircleCheck, color: 'bg-success-soft text-success' },
  ARCHIVED: { icon: Archive, color: 'bg-strong text-secondary' },
};
const taskSegments = [
  'DONE',
  'IN_REVIEW',
  'IN_PROGRESS',
  'TODO',
  'BACKLOG',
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
        <span className="text-sm font-medium text-secondary">
          Task progress
        </span>
        <span className="text-sm font-semibold tabular-nums text-ink">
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
          'flex overflow-hidden rounded-full bg-muted ' +
          (breakdown ? 'h-3' : 'h-2')
        }
      >
        {breakdown ? (
          taskSegments
            .filter((status) => progress.counts[status] > 0)
            .map((status) => (
              <span
                key={status}
                className={'min-w-0 basis-0 ' + taskStatusStyles[status].meter}
                style={{ flexGrow: progress.counts[status] }}
              />
            ))
        ) : (
          <span
            className="rounded-full bg-success"
            style={{ width: String(progress.percent) + '%' }}
          />
        )}
      </div>
      <p className="text-xs text-quiet">
        {progress.total ? (
          <>
            {progress.completed} of {progress.total} tasks complete
          </>
        ) : (
          'No tasks yet'
        )}
      </p>
      {breakdown && (
        <ul className="mt-3 flex flex-wrap gap-2">
          {taskSegments.map((status) => {
            const { icon: Icon, color } = taskStatusStyles[status];
            return (
              <li
                key={status}
                className="flex items-center gap-2 rounded-lg bg-subtle px-2.5 py-1.5 text-sm text-secondary"
              >
                <span
                  className={
                    'grid size-6 shrink-0 place-items-center rounded-md ' +
                    color
                  }
                >
                  <Icon size={14} aria-hidden="true" />
                </span>
                <span>{taskStatusNames[status]}</span>
                <strong className="tabular-nums text-ink">
                  {progress.counts[status]}
                </strong>
              </li>
            );
          })}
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
  const client = useQueryClient();
  function warmOverview() {
    prefetch(
      client,
      projectDetail(project.teamId, project.id),
      projectPeople(project.teamId, project.id, { page: 1, limit: 4 }),
    );
  }
  return (
    <article className="group relative flex min-w-0 flex-col rounded-xl border border-line bg-surface shadow-xs hover:border-control focus-within:border-focus">
      <div className="flex items-center justify-between gap-3 px-5 pt-5">
        <div className="grid size-10 shrink-0 place-items-center rounded-lg bg-accent-soft text-accent">
          <FolderKanban aria-hidden="true" size={21} />
        </div>
        <ProjectStatus status={project.status} />
      </div>
      <div className="flex flex-1 flex-col gap-4 p-5">
        <div className="flex-1">
          <Link
            href={path}
            onFocus={warmOverview}
            onMouseEnter={warmOverview}
            className="flex items-start justify-between gap-2 text-lg font-bold text-ink after:absolute after:inset-0 after:rounded-xl group-hover:text-accent focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-focus"
          >
            <span className="min-w-0 [overflow-wrap:anywhere]">
              {project.name}
            </span>
            <ArrowUpRight
              aria-hidden="true"
              size={18}
              className="mt-1 shrink-0 text-quiet group-hover:text-accent"
            />
          </Link>
          {project.description && (
            <p className="mt-2 line-clamp-2 break-words text-sm leading-5 text-quiet">
              {project.description}
            </p>
          )}
        </div>
        <ProjectProgress progress={project.progress} />
        <p className="flex items-center gap-2 text-xs text-quiet">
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
  return (
    <EmptyState
      icon={archived ? Archive : FolderKanban}
      title={archived ? 'No archived projects' : 'No projects on this page'}
      description={
        archived
          ? undefined
          : 'Projects appear here when you create or join them.'
      }
    />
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
      className="grid size-9 shrink-0 place-items-center rounded-full bg-accent-soft text-xs font-semibold text-accent"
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
