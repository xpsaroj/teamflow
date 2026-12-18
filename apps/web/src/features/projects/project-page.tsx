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
import { projectPath, type Project } from './contracts';
import { ProjectStatus } from './project-visuals';

export function ProjectPage({
  project,
  tab,
  children,
}: {
  project: Project;
  tab: 'overview' | 'tasks' | 'board' | 'members' | 'settings' | 'activity';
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
    <div className="grid min-w-0 gap-5">
      <header
        data-project-header
        className="min-w-0 rounded-2xl bg-surface p-2.5 ring-1 ring-line sm:p-3"
      >
        <div className="px-3 pt-2 pb-4 sm:px-4 sm:pt-3 sm:pb-5">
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
            <h1 className="min-w-0 text-2xl font-bold tracking-tight [overflow-wrap:anywhere] sm:text-3xl">
              {project.name}
            </h1>
            <ProjectStatus status={project.status} />
          </div>
        </div>
        <nav
          aria-label="Project"
          className="flex min-w-0 flex-wrap gap-1 rounded-xl bg-subtle p-1.5"
        >
          {tabs.map(({ id, label, icon: Icon, href }) => (
            <Link
              key={id}
              href={href}
              aria-current={id === tab ? 'page' : undefined}
              className={
                'inline-flex min-h-10 shrink-0 items-center gap-2 rounded-lg px-3 text-sm font-medium whitespace-nowrap -outline-offset-2 hover:bg-muted focus-visible:outline-2 focus-visible:outline-focus ' +
                (id === tab ? 'bg-accent-soft text-accent' : 'text-secondary')
              }
            >
              <Icon aria-hidden="true" size={16} className="hidden sm:block" />{' '}
              {label}
            </Link>
          ))}
        </nav>
      </header>
      {children}
    </div>
  );
}
