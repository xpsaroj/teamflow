import {
  ArrowLeft,
  FolderKanban,
  History,
  LayoutDashboard,
  Mail,
  Settings2,
  UsersRound,
} from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { textLink } from '../../components/ui/auth-button';
import { roleLabel, type PageMeta, type Team } from './contracts';

type TeamTab =
  'overview' | 'projects' | 'members' | 'invitations' | 'activity' | 'settings';

export function TeamHeading({
  team,
  tab = 'overview',
  children,
}: {
  team: Team;
  tab?: TeamTab;
  children: ReactNode;
}) {
  const path = '/teams/' + team.id;
  const navigation = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard, visible: true },
    { id: 'projects', label: 'Projects', icon: FolderKanban, visible: true },
    { id: 'members', label: 'Members', icon: UsersRound, visible: true },
    {
      id: 'invitations',
      label: 'Invitations',
      icon: Mail,
      visible: team.role !== 'TEAM_MEMBER',
    },
    {
      id: 'activity',
      label: 'Activity',
      icon: History,
      visible: team.role === 'ADMIN',
    },
    {
      id: 'settings',
      label: 'Team settings',
      icon: Settings2,
      visible: team.role === 'ADMIN',
    },
  ] as const;
  return (
    <div data-workspace-page className="grid min-w-0 gap-5">
      <header className="overflow-hidden rounded-xl border border-line bg-surface">
        <div className="grid gap-4 bg-brand px-5 py-5 text-brand-ink sm:px-7">
          <Link
            className="inline-flex w-fit items-center gap-2 rounded-sm text-sm text-brand-muted hover:text-brand-ink"
            href="/teams"
          >
            <ArrowLeft size={16} aria-hidden="true" /> All teams
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-brand-ink/10">
              <UsersRound size={21} aria-hidden="true" />
            </span>
            <h1 className="min-w-0 text-2xl font-semibold break-words">
              {team.name}
            </h1>
            <span className="rounded-md bg-brand-ink/12 px-2 py-1 text-xs font-medium text-brand-ink">
              {roleLabel[team.role]}
            </span>
          </div>
        </div>
        <nav aria-label="Team" className="flex flex-wrap gap-1 px-3 sm:px-5">
          {navigation
            .filter(({ visible }) => visible)
            .map(({ id, label, icon: Icon }) => (
              <Link
                key={id}
                href={id === 'overview' ? path : path + '/' + id}
                aria-current={tab === id ? 'page' : undefined}
                className={
                  'inline-flex min-h-11 items-center gap-2 border-b-2 px-3 text-sm font-medium hover:text-accent ' +
                  (tab === id
                    ? 'border-focus text-accent'
                    : 'border-transparent text-quiet')
                }
              >
                <Icon size={16} aria-hidden="true" /> {label}
              </Link>
            ))}
        </nav>
      </header>
      {children}
    </div>
  );
}

export function Pager({
  path,
  page,
  parameter = 'page',
  search = {},
}: {
  path: string;
  page: PageMeta;
  parameter?: string;
  search?: Record<string, string>;
}) {
  if (!page.hasNextPage && !page.hasPreviousPage) return null;
  const href = (number: number) =>
    path +
    '?' +
    new URLSearchParams({ ...search, [parameter]: String(number) }).toString();
  return (
    <nav
      aria-label="Pagination"
      className="mt-4 flex flex-wrap items-center gap-4 text-sm"
    >
      {page.hasPreviousPage && (
        <Link className={textLink} href={href(page.page - 1)}>
          Previous
        </Link>
      )}
      <span className="text-quiet">Page {page.page}</span>
      {page.hasNextPage && (
        <Link className={textLink} href={href(page.page + 1)}>
          Next
        </Link>
      )}
    </nav>
  );
}
