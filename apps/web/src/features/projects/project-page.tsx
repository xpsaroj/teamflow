import {
  ChevronRight,
  FolderKanban,
  History,
  LayoutDashboard,
  Kanban,
  ListChecks,
  Settings2,
  UsersRound,
} from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { SectionLink } from '../../components/layout/section-link';
import { projectPath, type Project } from './contracts';
import { ProjectStatus } from './project-visuals';

export function ProjectPage({
  project,
  teamName,
  children,
}: {
  project: Project;
  teamName: string;
  children: ReactNode;
}) {
  const parent = projectPath(project.teamId);
  const path = projectPath(project.teamId, project.id);
  const tabs = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard, href: path },
    { id: 'board', label: 'Board', icon: Kanban, href: path + '/board' },
    { id: 'tasks', label: 'Tasks', icon: ListChecks, href: path + '/tasks' },
    {
      id: 'members',
      label: 'Members',
      icon: UsersRound,
      href: path + '/members',
    },
    {
      id: 'activity',
      label: 'Activity',
      icon: History,
      href: path + '/activity',
    },
    ...(project.canManage
      ? [
          {
            id: 'settings',
            label: 'Project settings',
            icon: Settings2,
            href: path + '/settings',
          },
        ]
      : []),
  ];
  return (
    <div data-workspace-page className="@container grid min-w-0 gap-5">
      <header data-project-header className="min-w-0">
        <div className="pb-5">
          <nav aria-label="Project breadcrumb" className="min-w-0">
            <ol className="flex min-w-0 items-center gap-1 text-[.8125rem] font-semibold text-quiet sm:gap-2">
              <li className="shrink-0">
                <Link
                  className="inline-flex min-h-8 items-center rounded hover:text-ink hover:underline"
                  href="/teams"
                >
                  All teams
                </Link>
              </li>
              <li className="flex min-w-0 items-center gap-1 sm:gap-2">
                <ChevronRight
                  size={14}
                  className="shrink-0"
                  aria-hidden="true"
                />
                <Link
                  href={'/teams/' + project.teamId}
                  title={teamName}
                  className="min-w-0 max-w-64 truncate rounded py-1.5 hover:text-ink hover:underline"
                >
                  {teamName}
                </Link>
              </li>
              <li className="flex shrink-0 items-center gap-1 sm:gap-2">
                <ChevronRight size={14} aria-hidden="true" />
                <Link
                  className="inline-flex min-h-8 items-center rounded hover:text-ink hover:underline"
                  href={
                    project.status === 'ARCHIVED'
                      ? parent + '?view=archived'
                      : parent
                  }
                >
                  All projects
                </Link>
              </li>
            </ol>
          </nav>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2">
            <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-accent-soft text-accent">
              <FolderKanban aria-hidden="true" size={23} />
            </span>
            <h1 className="workspace-title min-w-0 [overflow-wrap:anywhere]">
              {project.name}
            </h1>
            <ProjectStatus status={project.status} />
          </div>
        </div>
        <nav aria-label="Project" className="flex min-w-0 flex-wrap gap-1">
          {tabs.map(({ id, label, icon: Icon, href }) => (
            <SectionLink
              key={id}
              href={href}
              exact={id === 'overview'}
              className="inline-flex min-h-10 shrink-0 items-center gap-2 rounded-lg px-3 text-sm font-semibold whitespace-nowrap -outline-offset-2 hover:bg-muted focus-visible:outline-2 focus-visible:outline-focus"
              activeClassName="bg-ink text-surface"
              inactiveClassName="text-secondary"
            >
              <Icon aria-hidden="true" size={16} className="hidden sm:block" />{' '}
              {label}
            </SectionLink>
          ))}
        </nav>
      </header>
      {children}
    </div>
  );
}
