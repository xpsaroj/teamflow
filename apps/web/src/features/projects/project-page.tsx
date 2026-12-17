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
    <>
      <header className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="bg-cyan-950 px-5 py-6 text-white sm:px-7">
          <Link
            href={
              project.status === 'ARCHIVED' ? parent + '?view=archived' : parent
            }
            className="inline-flex items-center gap-2 rounded-sm text-sm text-cyan-100 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4"
          >
            <ArrowLeft aria-hidden="true" size={16} /> All projects
          </Link>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-white/12">
              <FolderKanban aria-hidden="true" size={23} />
            </span>
            <h1 className="min-w-0 break-words text-2xl font-semibold sm:text-3xl">
              {project.name}
            </h1>
            <ProjectStatus status={project.status} />
          </div>
        </div>
        <nav aria-label="Project" className="flex flex-wrap gap-1 px-3 sm:px-5">
          {tabs.map(({ id, label, icon: Icon, href }) => (
            <Link
              key={id}
              href={href}
              aria-current={id === tab ? 'page' : undefined}
              className={
                'inline-flex min-h-12 items-center gap-2 border-b-2 px-3 text-sm font-medium hover:text-cyan-900 focus-visible:outline-2 focus-visible:outline-cyan-800 ' +
                (id === tab
                  ? 'border-cyan-700 text-cyan-900'
                  : 'border-transparent text-slate-600')
              }
            >
              <Icon aria-hidden="true" size={16} /> {label}
            </Link>
          ))}
        </nav>
      </header>
      {children}
    </>
  );
}
