import {
  Activity,
  ArrowUpRight,
  CalendarClock,
  CalendarDays,
  CircleCheck,
  ClipboardList,
  Clock3,
  FolderKanban,
  LayoutDashboard,
  ListTodo,
  UsersRound,
} from 'lucide-react';
import Link from 'next/link';
import { primaryLink, textLink } from '../../components/ui/auth-button';
import { DeadlineList } from '../calendar/deadline-list';
import { projectPath } from '../projects/contracts';
import { ProjectStatus } from '../projects/project-visuals';
import { activityLabel } from '../tasks/task-activity';
import { taskPriorityNames, taskStatusNames } from '../tasks/contracts';
import { formatDate } from '../teams/contracts';
import type { Dashboard } from './contracts';
import { DistributionChart } from './distribution-chart';

const stats = [
  {
    key: 'totalProjects',
    label: 'Total projects',
    icon: FolderKanban,
    color: 'bg-muted text-secondary',
  },
  {
    key: 'activeProjects',
    label: 'Active projects',
    icon: Activity,
    color: 'bg-accent-soft text-accent',
  },
  {
    key: 'assignedTasks',
    label: 'Assigned to me',
    icon: ClipboardList,
    color: 'bg-info-soft text-info',
  },
  {
    key: 'completedTasks',
    label: 'Completed',
    icon: CircleCheck,
    color: 'bg-success-soft text-success',
  },
  {
    key: 'pendingTasks',
    label: 'Pending',
    icon: ListTodo,
    color: 'bg-indigo-soft text-indigo-ink',
  },
  {
    key: 'overdueTasks',
    label: 'Overdue',
    icon: Clock3,
    color: 'bg-danger-soft text-danger',
  },
  {
    key: 'upcomingDeadlines',
    label: 'Due in 7 days',
    icon: CalendarClock,
    color: 'bg-warning-soft text-warning',
  },
] as const;

export function DashboardView({ data }: { data: Dashboard }) {
  return (
    <div data-workspace-page className="grid min-w-0 gap-5">
      <header className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-line bg-surface p-4 text-ink sm:p-6">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
            <LayoutDashboard aria-hidden="true" size={22} />
          </span>
          <div>
            <h1 className="workspace-title">Dashboard</h1>
            <p className="mt-1 text-sm text-secondary">
              Your work and team progress
            </p>
          </div>
        </div>
        <Link href="/calendar" className={primaryLink + ' gap-2'}>
          <CalendarDays aria-hidden="true" size={17} /> Open calendar
        </Link>
      </header>
      <dl
        aria-label="Workspace statistics"
        className="grid grid-cols-2 gap-1 min-[360px]:grid-cols-3 rounded-xl border border-line bg-surface p-1 sm:grid-cols-4 xl:grid-cols-7"
      >
        {stats.map(({ key, label, icon: Icon, color }) => (
          <div
            key={key}
            className="grid min-w-0 content-start gap-2 p-3 sm:p-4"
          >
            <span
              className={'grid size-8 place-items-center rounded-md ' + color}
            >
              <Icon size={17} aria-hidden="true" />
            </span>
            <dt className="text-xs font-medium text-quiet">{label}</dt>
            <dd
              className="text-2xl leading-none font-semibold tabular-nums"
              data-stat={key}
            >
              {data.stats[key]}
            </dd>
          </div>
        ))}
      </dl>
      <div className="grid min-w-0 gap-4 lg:grid-cols-2">
        <section className="grid min-w-0 content-start gap-4 rounded-xl border border-line bg-surface p-4 sm:p-5">
          <h2 className="flex items-center gap-2 font-semibold">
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
          <h2 className="flex items-center gap-2 font-semibold">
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
      </div>

      <div className="grid min-w-0 gap-4 lg:grid-cols-2">
        <DistributionChart
          title="Tasks by status"
          data={data.statuses.map(({ key, count }) => ({
            name: taskStatusNames[key],
            count,
          }))}
          color="var(--ui-chart-primary)"
        />
        <DistributionChart
          title="Tasks by priority"
          data={data.priorities.map(({ key, count }) => ({
            name: taskPriorityNames[key],
            count,
          }))}
          color="var(--ui-chart-secondary)"
        />
      </div>
      <div className="grid min-w-0 items-start gap-4 lg:grid-cols-2">
        <section className="grid min-w-0 gap-4 rounded-xl border border-line bg-surface p-4 sm:p-5">
          <h2 className="flex items-center gap-2 font-semibold">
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
                  className="grid min-w-0 gap-2 rounded-lg bg-subtle p-3"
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
                    className="h-2 w-full overflow-hidden rounded-full accent-primary"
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
        <section className="grid min-w-0 gap-4 rounded-xl border border-line bg-surface p-4 sm:p-5">
          <h2 className="flex items-center gap-2 font-semibold">
            <Activity aria-hidden="true" size={18} className="text-accent" />{' '}
            Recent activity
          </h2>
          {data.recent.length ? (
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
                        projectPath(event.teamId, event.projectId) + '/activity'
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
          ) : (
            <p className="text-sm text-quiet">
              There’s no project activity yet.
            </p>
          )}
        </section>
      </div>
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
    </div>
  );
}
