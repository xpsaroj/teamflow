import {
  ArrowLeft,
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
  children,
}: {
  project: Project;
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
          <Link
            href={
              project.status === 'ARCHIVED' ? parent + '?view=archived' : parent
            }
            className="inline-flex items-center gap-2 rounded-sm text-sm text-secondary hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-4"
          >
            <ArrowLeft aria-hidden="true" size={16} /> All projects
          </Link>
          <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2">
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
