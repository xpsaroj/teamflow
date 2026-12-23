'use client';

import { use } from 'react';
import { useResources } from '../../../../../../features/auth/queries';
import { Archive, FolderOpen, Plus } from 'lucide-react';
import Link from 'next/link';
import { primaryLink } from '../../../../../../components/ui/auth-button';
import { projectPath } from '../../../../../../features/projects/contracts';
import {
  EmptyProjects,
  ProjectCard,
} from '../../../../../../features/projects/project-visuals';
import { projectList } from '../../../../../../features/projects/queries';
import { Pager } from '../../../../../../features/teams/team-layout';
import { pageNumber } from '../../../../../../features/teams/team-queries';

export default function ProjectsPage({
  params,
  searchParams,
}: {
  params: Promise<{ teamId: string }>;
  searchParams: Promise<{ page?: string; view?: string }>;
}) {
  const { teamId } = use(params);
  const query = use(searchParams);
  const view = query.view === 'archived' ? 'archived' : 'current';
  const [result] = useResources(
    projectList(teamId, pageNumber(query.page), view),
  );
  const path = projectPath(teamId);
  const tabs = [
    { view: 'current', label: 'Current', href: path, icon: FolderOpen },
    {
      view: 'archived',
      label: 'Archived',
      href: path + '?view=archived',
      icon: Archive,
    },
  ] as const;

  return (
    <section className="grid min-w-0 gap-4">
      <div className="grid grid-cols-[1fr_auto] items-center gap-3 sm:grid-cols-[1fr_auto_auto]">
        <div className="flex items-center gap-3">
          <h2 className="text-xl font-semibold">Projects</h2>
          <span
            className="rounded-full bg-strong px-2.5 py-0.5 text-xs font-medium tabular-nums text-secondary"
            aria-label={String(result.meta.totalItems) + ' projects'}
          >
            {result.meta.totalItems}
          </span>
        </div>

        <nav
          aria-label="Project status filter"
          className="col-span-2 row-start-2 flex w-fit flex-wrap gap-1 sm:col-span-1 sm:row-start-auto rounded-lg border border-line bg-surface p-1"
        >
          {tabs.map(({ view: tab, label, href, icon: Icon }) => (
            <Link
              key={tab}
              href={href}
              aria-current={tab === view ? 'page' : undefined}
              className={
                'inline-flex items-center gap-2 rounded-md px-3 py-2 min-h-9 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-focus ' +
                (tab === view
                  ? 'bg-accent-soft text-accent'
                  : 'text-quiet hover:bg-subtle')
              }
            >
              <Icon aria-hidden="true" size={16} /> {label}
            </Link>
          ))}
        </nav>
        {result.permissions.canCreate && (
          <Link href={path + '/new'} className={primaryLink + ' gap-2'}>
            <Plus aria-hidden="true" size={17} /> New project
          </Link>
        )}
      </div>

      {result.data.length ? (
        <div className="grid min-w-0 gap-4 sm:grid-cols-2">
          {result.data.map((project) => (
            <ProjectCard
              key={project.id}
              project={project}
              path={projectPath(teamId, project.id)}
            />
          ))}
        </div>
      ) : (
        <EmptyProjects archived={view === 'archived'} />
      )}
      <Pager
        path={path}
        page={result.meta}
        search={view === 'archived' ? { view } : undefined}
      />
    </section>
  );
}
