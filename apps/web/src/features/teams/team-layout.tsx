import {
  FolderKanban,
  History,
  LayoutDashboard,
  Mail,
  Settings2,
  UsersRound,
} from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { WorkspaceBreadcrumb } from '../../components/layout/workspace-breadcrumb';
import { SectionLink } from '../../components/layout/section-link';
import { textLink } from '../../components/ui/auth-button';
import { roleLabel, type PageMeta, type Team } from './contracts';

export function TeamHeading({
  team,
  children,
}: {
  team: Team;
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
      <header className="min-w-0">
        <div className="pb-5">
          <WorkspaceBreadcrumb
            teamPath={path}
            teamName={team.name}
            sections={navigation
              .filter(({ visible }) => visible)
              .map(({ id, label }) => ({ id, label }))}
          />
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2">
            <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-accent-soft text-accent">
              <UsersRound size={23} aria-hidden="true" />
            </span>
            <h1 className="workspace-title min-w-0 [overflow-wrap:anywhere]">
              {team.name}
            </h1>
            <span className="rounded-full bg-accent-soft px-2.5 py-1 text-xs font-semibold text-accent">
              {roleLabel[team.role]}
            </span>
          </div>
        </div>
        <nav aria-label="Team" className="flex flex-wrap gap-1">
          {navigation
            .filter(({ visible }) => visible)
            .map(({ id, label, icon: Icon }) => (
              <SectionLink
                key={id}
                href={id === 'overview' ? path : path + '/' + id}
                exact={id === 'overview'}
              >
                <Icon
                  size={16}
                  aria-hidden="true"
                  className="hidden sm:block"
                />{' '}
                {label}
              </SectionLink>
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
