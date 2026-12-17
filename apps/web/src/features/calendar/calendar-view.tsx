import {
  CalendarClock,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ListTodo,
} from 'lucide-react';
import { format, isSameMonth } from 'date-fns';
import Form from 'next/form';
import Link from 'next/link';
import { AuthButton, textLink } from '../../components/ui/auth-button';
import { taskPath } from '../tasks/contracts';
import { controlStyle } from '../tasks/task-visuals';
import { Pager } from '../teams/team-layout';
import {
  calendarKey,
  calendarLink,
  type calendarRange,
  type CalendarView as View,
} from './calendar-range';
import type { CalendarData, Deadline } from './contracts';
import { DeadlineList } from './deadline-list';

const priorityColor: Record<Deadline['priority'], string> = {
  LOW: 'border-slate-400 text-slate-800',
  MEDIUM: 'border-sky-500 text-sky-950',
  HIGH: 'border-amber-500 text-amber-950',
  URGENT: 'border-red-500 text-red-950',
};
const daysOfWeek = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];
const navButton =
  'grid size-9 place-items-center rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-cyan-800';

export function CalendarView({
  range,
  view,
  result,
  projectId,
}: {
  range: ReturnType<typeof calendarRange>;
  view: View;
  result: CalendarData;
  projectId?: string;
}) {
  const chosen = calendarKey(range.selected);
  const entries = new Map(result.days.map((entry) => [entry.date, entry]));
  const selected = entries.get(chosen);
  const filter: Record<string, string> = { view, date: chosen };
  if (projectId) filter.project = projectId;
  return (
    <div data-workspace-page className="grid min-w-0 gap-5">
      <header className="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-cyan-950 p-5 text-white sm:p-7">
        <div className="flex items-center gap-3">
          <span className="grid size-11 place-items-center rounded-lg bg-white/10">
            <CalendarDays size={22} aria-hidden="true" />
          </span>
          <div>
            <h1 className="text-2xl font-semibold">Calendar</h1>
            <p className="mt-1 text-sm text-cyan-100">
              Project task deadlines · UTC
            </p>
          </div>
        </div>
      </header>
      <section
        aria-labelledby="calendar-period"
        className="grid min-w-0 gap-4 rounded-xl border border-slate-200 bg-white p-3 sm:p-5"
      >
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={calendarLink(view, range.previous, projectId)}
              aria-label={'Previous ' + view}
              className={navButton}
            >
              <ChevronLeft size={18} aria-hidden="true" />
            </Link>
            <Link
              href={calendarLink(view, range.next, projectId)}
              aria-label={'Next ' + view}
              className={navButton}
            >
              <ChevronRight size={18} aria-hidden="true" />
            </Link>
            <Link
              href={calendarLink(view, result.today, projectId)}
              className={textLink + ' px-1.5'}
            >
              Today
            </Link>
            <h2 id="calendar-period" className="text-lg font-semibold">
              {range.title}
            </h2>
          </div>
          <nav
            aria-label="Calendar view"
            className="flex gap-1 rounded-lg border border-slate-200 bg-slate-50 p-1"
          >
            {(['month', 'week'] as const).map((mode) => (
              <Link
                key={mode}
                href={calendarLink(mode, chosen, projectId)}
                aria-current={view === mode ? 'page' : undefined}
                className={
                  'rounded-md px-3 py-1.5 text-sm font-medium capitalize focus-visible:outline-2 focus-visible:outline-cyan-800 ' +
                  (view === mode
                    ? 'bg-cyan-100 text-cyan-950'
                    : 'text-slate-700 hover:bg-slate-200')
                }
              >
                {mode}
              </Link>
            ))}
          </nav>
        </div>
        <Form action="/calendar" className="flex flex-wrap items-end gap-2">
          <input type="hidden" name="view" value={view} />
          <input type="hidden" name="date" value={chosen} />
          <div className="grid w-full min-w-0 gap-1 text-xs font-medium sm:max-w-xs">
            <label htmlFor="calendar-project">Project</label>
            <select
              id="calendar-project"
              key={projectId ?? 'all'}
              name="project"
              defaultValue={projectId ?? ''}
              className={controlStyle}
            >
              <option value="">All projects</option>
              {result.projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.name}
                </option>
              ))}
            </select>
          </div>
          <AuthButton>Apply project filter</AuthButton>
        </Form>
        <div
          className="grid min-w-0 grid-cols-7 gap-px overflow-hidden rounded-lg border border-slate-200 bg-slate-200"
          aria-label={view === 'month' ? 'Monthly calendar' : 'Weekly calendar'}
        >
          {daysOfWeek.map((label) => (
            <span
              aria-label={label}
              key={label}
              className="bg-slate-100 py-2 text-center text-xs font-semibold text-slate-700"
            >
              {label.slice(0, 3)}
            </span>
          ))}
          {range.days.map((date) => {
            const key = calendarKey(date);
            const item = entries.get(key);
            const inMonth =
              view === 'week' || isSameMonth(date, range.selected);
            const isSelected = key === chosen;
            const today = key === result.today;
            const dayLink = calendarLink(view, key, projectId) + '#agenda';
            return (
              <div
                key={key}
                className={
                  'grid min-w-0 content-start gap-1 p-0.5 sm:p-1.5 ' +
                  (isSelected
                    ? 'bg-cyan-50'
                    : inMonth
                      ? 'bg-white'
                      : 'bg-slate-50') +
                  (view === 'week'
                    ? ' min-h-28 sm:min-h-44'
                    : ' min-h-14 sm:min-h-24')
                }
              >
                <Link
                  href={dayLink}
                  aria-label={
                    format(date, 'EEEE, MMMM d, yyyy') +
                    (item ? ' · ' + String(item.total) + ' deadlines' : '')
                  }
                  aria-current={isSelected ? 'date' : undefined}
                  className={
                    'mx-auto grid size-7 place-items-center rounded-md text-xs font-medium tabular-nums focus-visible:outline-2 focus-visible:outline-cyan-800 sm:mx-0 ' +
                    (today
                      ? 'bg-cyan-900 text-white'
                      : isSelected
                        ? 'bg-cyan-200 text-cyan-950'
                        : inMonth
                          ? 'text-slate-900 hover:bg-slate-100'
                          : 'text-slate-500 hover:bg-slate-100')
                  }
                >
                  {format(date, 'd')}
                </Link>
                {item && (
                  <>
                    <Link
                      href={dayLink}
                      className="mx-auto rounded bg-cyan-100 px-1.5 py-0.5 text-xs font-medium tabular-nums text-cyan-950 sm:hidden"
                      aria-label={
                        format(date, 'MMM d') +
                        ', ' +
                        String(item.total) +
                        ' deadlines'
                      }
                    >
                      {item.total}
                    </Link>
                    <ul className="hidden min-w-0 gap-1 sm:grid">
                      {item.tasks.map((task) => (
                        <li className="min-w-0" key={task.id}>
                          <Link
                            href={taskPath(
                              task.teamId,
                              task.projectId,
                              task.id,
                            )}
                            title={task.title}
                            className={
                              'block truncate rounded-sm border-l-2 bg-slate-100 px-1.5 py-1 text-xs hover:bg-slate-200 focus-visible:outline-2 focus-visible:outline-cyan-800 ' +
                              priorityColor[task.priority] +
                              (task.overdue ? ' font-semibold' : '')
                            }
                          >
                            {task.overdue && (
                              <span aria-label="Overdue">! </span>
                            )}
                            {task.title}
                          </Link>
                        </li>
                      ))}
                    </ul>
                    {item.total > item.tasks.length && (
                      <Link
                        href={dayLink}
                        className="hidden text-xs font-medium text-cyan-900 hover:underline sm:block"
                      >
                        +{item.total - item.tasks.length} more
                      </Link>
                    )}
                  </>
                )}
              </div>
            );
          })}
        </div>
      </section>
      <div className="grid min-w-0 items-start gap-4 lg:grid-cols-2">
        <section
          id="agenda"
          className="grid min-w-0 scroll-mt-5 gap-4 rounded-xl border border-slate-200 bg-white p-4 sm:p-5"
        >
          <h2 className="flex flex-wrap items-center gap-2 font-semibold">
            <ListTodo aria-hidden="true" size={18} className="text-cyan-800" />{' '}
            {format(range.selected, 'EEEE, MMMM d')}
            {selected && (
              <span className="rounded-full bg-cyan-100 px-2 py-0.5 text-xs text-cyan-900">
                {selected.total} due
              </span>
            )}
          </h2>
          <DeadlineList
            tasks={result.agenda.data}
            empty="No deadlines on this date."
          />
          <Pager path="/calendar" page={result.agenda.meta} search={filter} />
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
            tasks={result.upcoming}
            empty="No open deadlines in the next 14 days."
          />
        </section>
      </div>
    </div>
  );
}
