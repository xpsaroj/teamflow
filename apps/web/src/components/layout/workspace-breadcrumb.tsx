'use client';

import { ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

type Props = { teamPath: string; teamName: string } & (
  | { sections: { id: string; label: string }[]; projectList?: never }
  | { sections?: never; projectList: string }
);

const linkStyle =
  'rounded py-1.5 hover:text-accent hover:underline underline-offset-4';

export function WorkspaceBreadcrumb({
  teamPath,
  teamName,
  sections,
  projectList,
}: Props) {
  const pathname = usePathname();
  const section = sections?.find(({ id }) => pathname === teamPath + '/' + id);
  const projects =
    projectList ??
    (pathname === teamPath + '/projects/new'
      ? teamPath + '/projects'
      : undefined);
  return (
    <nav aria-label={sections ? 'Team breadcrumb' : 'Project breadcrumb'}>
      <ol className="flex min-h-8 min-w-0 items-center gap-1 text-[.8125rem] font-semibold text-quiet sm:gap-2">
        <li className="shrink-0">
          <Link href="/teams" className={linkStyle}>
            All teams
          </Link>
        </li>
        <li className="flex min-w-0 items-center gap-1 sm:gap-2">
          <ChevronRight size={14} className="shrink-0" aria-hidden="true" />
          {pathname === teamPath ? (
            <span
              aria-current="page"
              className="truncate text-ink"
              title={teamName}
            >
              {teamName}
            </span>
          ) : (
            <Link
              href={teamPath}
              title={teamName}
              className={linkStyle + ' min-w-0 max-w-64 truncate'}
            >
              {teamName}
            </Link>
          )}
        </li>
        {(section || projects) && (
          <li className="flex shrink-0 items-center gap-1 sm:gap-2">
            <ChevronRight size={14} aria-hidden="true" />
            {projects ? (
              <Link href={projects} className={linkStyle}>
                All projects
              </Link>
            ) : (
              <span aria-current="page" className="text-ink">
                {section?.label}
              </span>
            )}
          </li>
        )}
      </ol>
    </nav>
  );
}
