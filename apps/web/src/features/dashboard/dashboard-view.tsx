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
    color: 'bg-slate-100 text-slate-700',
  },
  {
    key: 'activeProjects',
    label: 'Active projects',
    icon: Activity,
    color: 'bg-cyan-100 text-cyan-900',
  },
  {
    key: 'assignedTasks',
    label: 'Assigned to me',
    icon: ClipboardList,
    color: 'bg-sky-100 text-sky-900',
  },
  {
    key: 'completedTasks',
    label: 'Completed',
    icon: CircleCheck,
    color: 'bg-emerald-100 text-emerald-900',
  },
  {
    key: 'pendingTasks',
    label: 'Pending',
    icon: ListTodo,
    color: 'bg-indigo-100 text-indigo-900',
  },
  {
    key: 'overdueTasks',
    label: 'Overdue',
    icon: Clock3,
    color: 'bg-red-100 text-red-900',
  },
  {
    key: 'upcomingDeadlines',
    label: 'Due in 7 days',
    icon: CalendarClock,
    color: 'bg-amber-100 text-amber-900',
  },
] as const;

export function DashboardView({ data }: { data: Dashboard }) {
  return (
    <div data-workspace-page className="grid min-w-0 gap-5">
      <header className="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-cyan-950 p-5 text-white sm:p-7">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-white/10">
            <LayoutDashboard aria-hidden="true" size={22} />
          </span>
          <div>
            <h1 className="text-2xl font-semibold">Dashboard</h1>
            <p className="mt-1 text-sm text-cyan-100">
              Your work and team progress
            </p>
          </div>
        </div>
        <Link
          href="/calendar"
          className={primaryLink + ' gap-2 ring-1 ring-white/35'}
        >
          <CalendarDays aria-hidden="true" size={17} /> Open calendar
        </Link>
      </header>
      <dl
        aria-label="Workspace statistics"
        className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-7"
      >
        {stats.map(({ key, label, icon: Icon, color }) => (
          <div
            key={key}
            className="grid min-w-0 gap-2 rounded-xl border border-slate-200 bg-white p-3 sm:p-4"
          >
            <span
              className={'grid size-8 place-items-center rounded-md ' + color}
            >
              <Icon size={17} aria-hidden="true" />
            </span>
            <dt className="text-xs font-medium text-slate-600">{label}</dt>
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
        <DistributionChart
          title="Tasks by status"
          data={data.statuses.map(({ key, count }) => ({
            name: taskStatusNames[key],
            count,
          }))}
          color="#0e7490"
        />
        <DistributionChart
          title="Tasks by priority"
          data={data.priorities.map(({ key, count }) => ({
            name: taskPriorityNames[key],
            count,
          }))}
          color="#6d5ba0"
        />
      </div>
      <div className="grid min-w-0 items-start gap-4 lg:grid-cols-2">
        <section className="grid min-w-0 gap-4 rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
          <h2 className="flex items-center gap-2 font-semibold">
            <ClipboardList
              aria-hidden="true"
              size={18}
              className="text-cyan-800"
            />{' '}
            My tasks
          </h2>
          <DeadlineList
            tasks={data.myTasks}
            empty="You have no open assigned tasks."
          />
        </section>
        <section className="grid min-w-0 gap-4 rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
          <h2 className="flex items-center gap-2 font-semibold">
            <CalendarClock
              aria-hidden="true"
              size={18}
              className="text-cyan-800"
            />{' '}
            Upcoming deadlines
          </h2>
          <DeadlineList
            tasks={data.upcoming}
            empty="No open deadlines in the next seven days."
          />
        </section>
      </div>
      <div className="grid min-w-0 items-start gap-4 lg:grid-cols-2">
        <section className="grid min-w-0 gap-4 rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
          <h2 className="flex items-center gap-2 font-semibold">
            <FolderKanban
              aria-hidden="true"
              size={18}
              className="text-cyan-800"
            />{' '}
            Project progress
          </h2>
          {data.projectProgress.length ? (
            <ul className="grid gap-4">
              {data.projectProgress.map((project) => (
                <li
                  key={project.id}
                  className="grid min-w-0 gap-2 rounded-lg bg-slate-50 p-3"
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
                    className="h-2 w-full overflow-hidden rounded-full accent-cyan-800"
                  />
                  <p className="text-xs tabular-nums text-slate-700">
                    {project.completed} of {project.total} tasks complete ·{' '}
                    {project.percent}%
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-slate-600">
              Project progress will appear here when you join a project.
            </p>
          )}
        </section>
        <section className="grid min-w-0 gap-4 rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
          <h2 className="flex items-center gap-2 font-semibold">
            <Activity aria-hidden="true" size={18} className="text-cyan-800" />{' '}
            Recent activity
          </h2>
          {data.recent.length ? (
            <ol className="grid divide-y divide-slate-100">
              {data.recent.map((event) => (
                <li
                  key={event.id}
                  className="grid gap-1 py-2 text-sm first:pt-0"
                >
                  <span className="break-words">
                    <strong>{event.actor ?? 'Former member'}</strong>{' '}
                    {activityLabel(event.action)}
                  </span>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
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
            <p className="text-sm text-slate-600">
              There’s no project activity yet.
            </p>
          )}
        </section>
      </div>
      <section className="grid min-w-0 gap-4 rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
        <h2 className="flex flex-wrap items-center gap-2 font-semibold">
          <UsersRound size={18} aria-hidden="true" className="text-cyan-800" />{' '}
          Team contributions{' '}
          <span className="text-xs font-normal text-slate-600">
            Last 30 days
          </span>
        </h2>
        {data.contributions.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-96 border-collapse text-left text-sm">
              <thead className="bg-slate-50 text-xs text-slate-600">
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
              <tbody className="divide-y divide-slate-100">
                {data.contributions.map((row) => (
                  <tr key={row.teamId + row.userId}>
                    <th
                      scope="row"
                      className="min-w-28 p-2 text-left font-medium break-words"
                    >
                      {row.name}
                      <span className="block text-xs font-normal text-slate-600">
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
          <p className="text-sm text-slate-600">
            No contributions recorded in the last 30 days.
          </p>
        )}
      </section>
    </div>
  );
}
