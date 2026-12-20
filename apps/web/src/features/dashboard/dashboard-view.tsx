import {
  Activity,
  ArrowUpRight,
  CalendarClock,
  CalendarDays,
  CircleCheck,
  ClipboardList,
  Clock3,
  FolderKanban,
  UsersRound,
} from 'lucide-react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { PaperFlight } from '../../components/layout/paper-flight';
import { primaryLink, textLink } from '../../components/ui/auth-button';
import { DeadlineList } from '../calendar/deadline-list';
import { projectPath } from '../projects/contracts';
import { ProjectStatus } from '../projects/project-visuals';
import { activityLabel } from '../tasks/task-activity';
import { taskPriorityNames, taskStatusNames } from '../tasks/contracts';
import { formatDate } from '../teams/contracts';
import type { Dashboard } from './contracts';

const DistributionChart = dynamic(
  () =>
    import('./distribution-chart').then((module) => module.DistributionChart),
  {
    loading: () => (
      <div
        role="status"
        aria-label="Loading chart"
        className="h-52 rounded-xl bg-subtle"
      />
    ),
  },
);
const statusColor = {
  BACKLOG: 'var(--ui-control)',
  TODO: 'var(--ui-chart-blue)',
  IN_PROGRESS: 'var(--ui-chart-primary)',
  IN_REVIEW: 'var(--ui-chart-secondary)',
  DONE: 'var(--ui-chart-green)',
};
const priorityColor = {
  LOW: 'var(--ui-control)',
  MEDIUM: 'var(--ui-chart-blue)',
  HIGH: 'var(--ui-chart-orange)',
  URGENT: 'var(--ui-chart-red)',
};

function Overview({ stats }: { stats: Dashboard['stats'] }) {
  const items = [
    {
      key: 'assignedTasks',
      label: 'Assigned to me',
      icon: ClipboardList,
      color: 'bg-accent-soft text-accent',
      detail: (
        <span>
          <span data-stat="pendingTasks">{stats.pendingTasks}</span> pending
        </span>
      ),
    },
    {
      key: 'completedTasks',
      label: 'Completed',
      icon: CircleCheck,
      color: 'bg-success-soft text-success',
      detail: stats.assignedTasks
        ? String(
            Math.round((stats.completedTasks / stats.assignedTasks) * 100),
          ) + '% of my tasks'
        : 'No assignments',
    },
    {
      key: 'overdueTasks',
      label: 'Overdue',
      icon: Clock3,
      color: stats.overdueTasks
        ? 'bg-danger-soft text-danger'
        : 'bg-muted text-secondary',
      detail: 'My tasks',
    },
    {
      key: 'upcomingDeadlines',
      label: 'Due in 7 days',
      icon: CalendarClock,
      color: 'bg-info-soft text-info',
      detail: 'All projects',
    },
  ] as const;
  return (
    <dl
      aria-label="Workspace statistics"
      className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4"
    >
      {items.map(({ key, label, icon: Icon, color, detail }) => (
        <div
          key={key}
          className="grid min-w-0 gap-2 rounded-xl border border-line bg-surface p-3 sm:p-4 xl:p-5"
        >
          <dt className="flex flex-wrap items-center gap-2 text-xs font-bold text-secondary xl:text-sm">
            <span
              className={'grid size-8 place-items-center rounded-lg ' + color}
            >
              <Icon size={17} aria-hidden="true" />
            </span>
            {label}
          </dt>
          <dd className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-xs text-quiet">
            <strong
              className="text-3xl font-extrabold tracking-tight text-ink tabular-nums"
              data-stat={key}
            >
              {stats[key]}
            </strong>{' '}
            {detail}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function DashboardView({ data }: { data: Dashboard }) {
  const { stats } = data;
  const hasTasks = data.statuses.some(({ count }) => count > 0);
  return (
    <div data-workspace-page className="grid min-w-0 gap-5">
      <header className="workspace-header">
        <div>
          <h1 className="workspace-title">Dashboard</h1>
          <p className="mt-1 text-sm text-quiet">
            <span data-stat="activeProjects">{stats.activeProjects}</span>{' '}
            active ·{' '}
            <span data-stat="totalProjects">{stats.totalProjects}</span>{' '}
            {stats.totalProjects === 1 ? 'project' : 'projects'} in total
          </p>
        </div>
        <Link href="/calendar" className={primaryLink + ' gap-2'}>
          <CalendarDays size={17} aria-hidden="true" /> Open calendar
        </Link>
      </header>
      {stats.totalProjects === 0 ? (
        <section className="grid items-center gap-5 rounded-2xl border border-line bg-surface px-6 py-7 sm:grid-cols-[1fr_30%] sm:px-9">
          <div>
            <h2 className="text-2xl font-extrabold">
              Start with <em className="editorial">your team.</em>
            </h2>
            <p className="mt-2 mb-5 max-w-md text-sm leading-6 text-secondary">
              Create a team or join one from your invitation email. Open your
              team to set up your first project.
            </p>
            <div className="flex flex-wrap items-center gap-4">
              <Link href="/teams" className={primaryLink}>
                Open teams
              </Link>
              <Link href="/playbooks" className={textLink}>
                Browse project playbooks
              </Link>
            </div>
          </div>
          <div className="hidden sm:block">
            <PaperFlight />
          </div>
        </section>
      ) : (
        <Overview stats={stats} />
      )}
      <div className="grid min-w-0 items-start gap-5 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <div className="grid min-w-0 gap-5">
          <section className="grid min-w-0 content-start gap-4 rounded-xl border border-line bg-surface p-4 sm:p-5">
            <h2 className="flex items-center gap-2 text-lg font-bold">
              <ClipboardList
                aria-hidden="true"
                size={18}
                className="text-accent"
              />{' '}
              My tasks
            </h2>
            <DeadlineList
              tasks={data.myTasks}
              empty="You have no open assigned tasks."
            />
          </section>
          <section className="grid min-w-0 content-start gap-4 rounded-xl border border-line bg-surface p-4 sm:p-5">
            <h2 className="flex items-center gap-2 text-lg font-bold">
              <CalendarClock
                aria-hidden="true"
                size={18}
                className="text-accent"
              />{' '}
              Upcoming deadlines
            </h2>
            <DeadlineList
              tasks={data.upcoming}
              empty="No open deadlines in the next seven days."
            />
          </section>

          {data.recent.length > 0 && (
            <section className="grid min-w-0 gap-4 rounded-xl border border-line bg-surface p-4 sm:p-5">
              <h2 className="flex items-center gap-2 text-lg font-bold">
                <Activity
                  aria-hidden="true"
                  size={18}
                  className="text-accent"
                />{' '}
                Recent activity
              </h2>

              <ol className="grid divide-y divide-line">
                {data.recent.map((event) => (
                  <li
                    key={event.id}
                    className="grid gap-1 py-2 text-sm first:pt-0"
                  >
                    <span className="break-words">
                      <strong>{event.actor ?? 'Former member'}</strong>{' '}
                      {activityLabel(event.action)}
                    </span>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-quiet">
                      <Link
                        href={
                          projectPath(event.teamId, event.projectId) +
                          '/activity'
                        }
                        className={textLink + ' break-words'}
                      >
                        {event.projectName}
                      </Link>
                      <time dateTime={event.at}>{formatDate(event.at)}</time>
                    </div>
                  </li>
                ))}
              </ol>
            </section>
          )}
        </div>
        <div className="grid min-w-0 gap-5">
          {hasTasks && (
            <section className="grid min-w-0 gap-4 rounded-xl border border-line bg-surface p-4 sm:p-5">
              <h2 className="text-lg font-bold">All project tasks</h2>
              <DistributionChart
                statuses={data.statuses.map(({ key, count }) => ({
                  name: taskStatusNames[key],
                  count,
                  fill: statusColor[key],
                }))}
                priorities={data.priorities.map(({ key, count }) => ({
                  name: taskPriorityNames[key],
                  count,
                  fill: priorityColor[key],
                }))}
              />
            </section>
          )}
          <section className="grid min-w-0 gap-4 rounded-xl border border-line bg-surface p-4 sm:p-5">
            <h2 className="flex items-center gap-2 text-lg font-bold">
              <FolderKanban
                aria-hidden="true"
                size={18}
                className="text-accent"
              />{' '}
              Project progress
            </h2>
            {data.projectProgress.length ? (
              <ul className="grid gap-4">
                {data.projectProgress.map((project) => (
                  <li
                    key={project.id}
                    className="grid min-w-0 gap-2 rounded-lg py-1"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Link
                        href={projectPath(project.teamId, project.id)}
                        className={textLink + ' break-words'}
                      >
                        {project.name}{' '}
                        <ArrowUpRight
                          size={13}
                          aria-hidden="true"
                          className="inline"
                        />
                      </Link>
                      <ProjectStatus status={project.status} />
                    </div>
                    <progress
                      aria-label={project.name + ' task progress'}
                      max={100}
                      value={project.percent}
                      className="h-2 w-full overflow-hidden rounded-full appearance-none bg-muted [&::-moz-progress-bar]:bg-chart-primary [&::-webkit-progress-bar]:bg-muted [&::-webkit-progress-value]:bg-chart-primary"
                    />
                    <p className="text-xs tabular-nums text-secondary">
                      {project.completed} of {project.total} tasks complete ·{' '}
                      {project.percent}%
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-quiet">
                Project progress will appear here when you join a project.
              </p>
            )}
          </section>
        </div>
      </div>
      {stats.totalProjects > 0 && (
        <section className="grid min-w-0 gap-4 rounded-xl border border-line bg-surface p-4 sm:p-5">
          <h2 className="flex flex-wrap items-center gap-2 font-semibold">
            <UsersRound size={18} aria-hidden="true" className="text-accent" />{' '}
            Team contributions{' '}
            <span className="text-xs font-normal text-quiet">Last 30 days</span>
          </h2>
          {data.contributions.length ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-96 border-collapse text-left text-sm">
                <thead className="bg-subtle text-xs text-quiet">
                  <tr>
                    <th scope="col" className="p-2">
                      Member / team
                    </th>
                    <th scope="col" className="p-2">
                      Tasks created
                    </th>
                    <th scope="col" className="p-2">
                      Tasks completed
                    </th>
                    <th scope="col" className="p-2">
                      Comments
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {data.contributions.map((row) => (
                    <tr key={row.teamId + row.userId}>
                      <th
                        scope="row"
                        className="min-w-28 p-2 text-left font-medium break-words"
                      >
                        {row.name}
                        <span className="block text-xs font-normal text-quiet">
                          {row.team}
                        </span>
                      </th>
                      <td className="p-2 tabular-nums">
                        {row.count - row.completed - row.comments}
                      </td>
                      <td className="p-2 tabular-nums">{row.completed}</td>
                      <td className="p-2 tabular-nums">{row.comments}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-sm text-quiet">
              No contributions recorded in the last 30 days.
            </p>
          )}
        </section>
      )}
    </div>
  );
}
