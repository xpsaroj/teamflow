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
import { EmptyState } from '../../../components/ui/empty-state';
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
        'grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-start gap-3 border-b border-line p-4 last:border-b-0 sm:grid-cols-[auto_minmax(0,1fr)_auto] ' +
        (entry.readAt ? 'bg-surface' : 'bg-accent-faint/55')
      }
    >
      <span className="grid size-10 shrink-0 place-items-center rounded-lg border border-focus bg-surface text-accent">
        <Icon aria-hidden="true" size={18} />
      </span>
      <div className="grid min-w-0 gap-1.5">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          {entry.href ? (
            <Link
              href={entry.href}
              className="min-w-0 rounded-sm text-sm font-semibold break-words text-accent underline decoration-control underline-offset-3 hover:decoration-current focus-visible:outline-2 focus-visible:outline-focus"
            >
              {entry.title}
            </Link>
          ) : (
            <span className="min-w-0 text-sm font-medium break-words text-secondary">
              {entry.title}
            </span>
          )}
          {entry.readAt === null && (
            <span className="rounded bg-accent-soft px-1.5 py-0.5 text-[11px] font-medium text-accent">
              Unread
            </span>
          )}
        </div>
        {entry.body && (
          <p className="text-sm break-words text-secondary">{entry.body}</p>
        )}
        <time dateTime={entry.createdAt} className="text-xs text-quiet">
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

export const metadata = { title: 'Notifications' };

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
      <header className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-line bg-surface p-4 text-ink sm:p-6">
        <div className="flex items-center gap-3">
          <span className="grid size-11 place-items-center rounded-lg bg-accent-soft text-accent">
            <Bell aria-hidden="true" size={22} />
          </span>
          <div>
            <h1 className="workspace-title">Notifications</h1>
            <p className="text-sm text-secondary">
              {result.unreadCount} unread
            </p>
          </div>
        </div>
        {result.unreadCount > 0 && <InboxReadButton />}
      </header>
      <nav
        aria-label="Notification filter"
        className="flex items-center gap-4 rounded-lg border border-line bg-surface px-4 py-3"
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
          className="overflow-hidden rounded-xl border border-line bg-surface"
        >
          {result.data.map((entry) => (
            <NotificationCard key={entry.id} entry={entry} />
          ))}
        </ul>
      ) : (
        <EmptyState
          icon={Bell}
          title={
            view === 'unread'
              ? 'You’re caught up.'
              : 'No notifications on this page.'
          }
        />
      )}
      <Pager
        path={endpoint}
        page={result.meta}
        search={view === 'unread' ? { view } : undefined}
      />
    </section>
  );
}
