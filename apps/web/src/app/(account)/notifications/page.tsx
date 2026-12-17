import {
  AtSign,
  Bell,
  CalendarClock,
  ClipboardCheck,
  Mail,
  MessageSquare,
  UsersRound,
} from 'lucide-react';
import Link from 'next/link';
import { textLink } from '../../../components/ui/auth-button';
import { protectedResponse } from '../../../features/auth/server-session';
import {
  inboxSchema,
  type InboxItem,
} from '../../../features/notifications/contracts';
import { InboxReadButton } from '../../../features/notifications/inbox-actions';
import { Pager } from '../../../features/teams/team-layout';
import { pageNumber } from '../../../features/teams/team-queries';

const endpoint = '/notifications';
const icons = {
  TASK_ASSIGNED: ClipboardCheck,
  TASK_REASSIGNED: ClipboardCheck,
  TASK_STATUS_CHANGED: ClipboardCheck,
  NEW_COMMENT: MessageSquare,
  COMMENT_MENTION: AtSign,
  UPCOMING_DEADLINE: CalendarClock,
  OVERDUE_TASK: CalendarClock,
  TEAM_INVITATION: Mail,
  PROJECT_MEMBERSHIP_CHANGED: UsersRound,
};
const when = new Intl.DateTimeFormat('en', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'UTC',
});

function NotificationCard({ entry }: { entry: InboxItem }) {
  const Icon = icons[entry.type];
  return (
    <li
      className={
        'grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-start gap-3 border-b border-slate-100 p-4 last:border-b-0 sm:grid-cols-[auto_minmax(0,1fr)_auto] ' +
        (entry.readAt ? 'bg-white' : 'bg-cyan-50/55')
      }
    >
      <span className="grid size-10 shrink-0 place-items-center rounded-lg border border-cyan-100 bg-white text-cyan-800">
        <Icon aria-hidden="true" size={18} />
      </span>
      <div className="grid min-w-0 gap-1.5">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          {entry.href ? (
            <Link
              href={entry.href}
              className="min-w-0 rounded-sm text-sm font-semibold break-words text-cyan-950 underline decoration-slate-300 underline-offset-3 hover:decoration-current focus-visible:outline-2 focus-visible:outline-cyan-800"
            >
              {entry.title}
            </Link>
          ) : (
            <span className="min-w-0 text-sm font-medium break-words text-slate-800">
              {entry.title}
            </span>
          )}
          {entry.readAt === null && (
            <span className="rounded bg-cyan-100 px-1.5 py-0.5 text-[11px] font-medium text-cyan-950">
              Unread
            </span>
          )}
        </div>
        {entry.body && (
          <p className="text-sm break-words text-slate-700">{entry.body}</p>
        )}
        <time dateTime={entry.createdAt} className="text-xs text-slate-600">
          {when.format(new Date(entry.createdAt))} UTC
        </time>
      </div>
      {!entry.readAt && (
        <div className="col-start-2 sm:col-start-3">
          <InboxReadButton id={entry.id} />
        </div>
      )}
    </li>
  );
}

export default async function NotificationsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string | string[]; view?: string | string[] }>;
}) {
  const query = await searchParams;
  const view = query.view === 'unread' ? 'unread' : 'all';
  const page = pageNumber(query.page);
  const result = await protectedResponse(
    '/api' + endpoint + '?view=' + view + '&page=' + String(page),
    inboxSchema,
    endpoint,
  );
  return (
    <section className="grid min-w-0 gap-4">
      <header className="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-cyan-950 p-5 text-white">
        <div className="flex items-center gap-3">
          <span className="grid size-11 place-items-center rounded-lg bg-white/10">
            <Bell aria-hidden="true" size={22} />
          </span>
          <div>
            <h1 className="text-xl font-semibold">Notifications</h1>
            <p className="text-sm text-cyan-100">{result.unreadCount} unread</p>
          </div>
        </div>
        {result.unreadCount > 0 && <InboxReadButton />}
      </header>
      <nav
        aria-label="Notification filter"
        className="flex items-center gap-4 rounded-lg border border-slate-200 bg-white px-4 py-3"
      >
        <Link
          href={endpoint}
          aria-current={view === 'all' ? 'page' : undefined}
          className={textLink + (view === 'all' ? ' font-semibold' : '')}
        >
          All updates
        </Link>
        <Link
          href={endpoint + '?view=unread'}
          aria-current={view === 'unread' ? 'page' : undefined}
          className={textLink + (view === 'unread' ? ' font-semibold' : '')}
        >
          Unread
        </Link>
      </nav>
      {result.data.length ? (
        <ul
          aria-label="Notification history"
          className="overflow-hidden rounded-xl border border-slate-200 bg-white"
        >
          {result.data.map((entry) => (
            <NotificationCard key={entry.id} entry={entry} />
          ))}
        </ul>
      ) : (
        <div className="grid min-h-40 place-content-center justify-items-center gap-3 rounded-xl border border-dashed border-slate-300 bg-white p-5 text-center">
          <Bell aria-hidden="true" size={25} className="text-cyan-800" />
          <p className="text-sm text-slate-700">
            {view === 'unread'
              ? 'You’re caught up.'
              : 'No notifications on this page.'}
          </p>
        </div>
      )}
      <Pager
        path={endpoint}
        page={result.meta}
        search={view === 'unread' ? { view } : undefined}
      />
    </section>
  );
}
