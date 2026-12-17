import Link from 'next/link';
import type { ReactNode } from 'react';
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
  return (
    <>
      <div>
        <Link className={textLink} href="/teams">
          All teams
        </Link>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold break-words">{team.name}</h1>
          <span className="rounded bg-slate-200 px-2 py-1 text-xs text-slate-800">
            {roleLabel[team.role]}
          </span>
        </div>
        <nav aria-label="Team" className="mt-4 flex flex-wrap gap-4">
          <Link className={textLink} href={path}>
            Overview
          </Link>
          <Link className={textLink} href={path + '/projects'}>
            Projects
          </Link>
          <Link className={textLink} href={path + '/members'}>
            Members
          </Link>
          {team.role !== 'TEAM_MEMBER' && (
            <Link className={textLink} href={path + '/invitations'}>
              Invitations
            </Link>
          )}
          {team.role === 'ADMIN' && (
            <Link className={textLink} href={path + '/activity'}>
              Activity
            </Link>
          )}
          {team.role === 'ADMIN' && (
            <Link className={textLink} href={path + '/settings'}>
              Team settings
            </Link>
          )}
        </nav>
      </div>
      {children}
    </>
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
      <span className="text-slate-600">Page {page.page}</span>
      {page.hasNextPage && (
        <Link className={textLink} href={href(page.page + 1)}>
          Next
        </Link>
      )}
    </nav>
  );
}
