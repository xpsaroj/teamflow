import {
  FolderKanban,
  History,
  LayoutDashboard,
  Kanban,
  ListChecks,
  Settings2,
  UsersRound,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { WorkspaceBreadcrumb } from '../../components/layout/workspace-breadcrumb';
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
          <WorkspaceBreadcrumb
            teamPath={'/teams/' + project.teamId}
            teamName={teamName}
            projectList={
              project.status === 'ARCHIVED' ? parent + '?view=archived' : parent
            }
          />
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
            <SectionLink key={id} href={href} exact={id === 'overview'}>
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
