import { Archive, FolderOpen, Plus } from 'lucide-react';
import Link from 'next/link';
import { primaryLink } from '../../../../../components/ui/auth-button';
import { projectPath } from '../../../../../features/projects/contracts';
import {
  EmptyProjects,
  ProjectCard,
} from '../../../../../features/projects/project-visuals';
import { projectList } from '../../../../../features/projects/queries';
import { Pager, TeamHeading } from '../../../../../features/teams/team-layout';
import {
  pageNumber,
  teamDetail,
} from '../../../../../features/teams/team-queries';

export default async function ProjectsPage({
  params,
  searchParams,
}: {
  params: Promise<{ teamId: string }>;
  searchParams: Promise<{ page?: string; view?: string }>;
}) {
  const { teamId } = await params;
  const query = await searchParams;
  const view = query.view === 'archived' ? 'archived' : 'current';
  const team = await teamDetail(teamId, '/projects');
  const result = await projectList(teamId, pageNumber(query.page), view);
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
    <TeamHeading team={team}>
      <section className="grid gap-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <h2 className="text-xl font-semibold">Projects</h2>
            <span
              className="rounded-full bg-slate-200 px-2.5 py-0.5 text-xs font-medium tabular-nums text-slate-700"
              aria-label={String(result.meta.totalItems) + ' projects'}
            >
              {result.meta.totalItems}
            </span>
          </div>
          {result.permissions.canCreate && (
            <Link href={path + '/new'} className={primaryLink + ' gap-2'}>
              <Plus aria-hidden="true" size={17} /> New project
            </Link>
          )}
        </div>
        <nav
          aria-label="Project status filter"
          className="flex w-fit flex-wrap gap-1 rounded-lg border border-slate-200 bg-white p-1"
        >
          {tabs.map(({ view: tab, label, href, icon: Icon }) => (
            <Link
              key={tab}
              href={href}
              aria-current={tab === view ? 'page' : undefined}
              className={
                'inline-flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium focus-visible:outline-2 focus-visible:outline-cyan-800 ' +
                (tab === view
                  ? 'bg-cyan-100 text-cyan-950'
                  : 'text-slate-600 hover:bg-slate-50')
              }
            >
              <Icon aria-hidden="true" size={16} /> {label}
            </Link>
          ))}
        </nav>
        {result.data.length ? (
          <div className="grid gap-4 sm:grid-cols-2">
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
    </TeamHeading>
  );
}
