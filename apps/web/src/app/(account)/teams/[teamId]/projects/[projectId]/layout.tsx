import type { ReactNode } from 'react';
import { ProjectPage } from '../../../../../../features/projects/project-page';
import { projectDetail } from '../../../../../../features/projects/queries';

export default async function ProjectLayout({
  params,
  children,
}: {
  params: Promise<{ teamId: string; projectId: string }>;
  children: ReactNode;
}) {
  const { teamId, projectId } = await params;
  const project = await projectDetail(teamId, projectId);
  return <ProjectPage project={project}>{children}</ProjectPage>;
}
