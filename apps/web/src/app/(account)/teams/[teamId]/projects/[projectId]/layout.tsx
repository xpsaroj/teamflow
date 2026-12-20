import type { ReactNode } from 'react';
import { ProjectPage } from '../../../../../../features/projects/project-page';
import { projectDetail } from '../../../../../../features/projects/queries';

import { teamDetail } from '../../../../../../features/teams/team-queries';
export default async function ProjectLayout({
  params,
  children,
}: {
  params: Promise<{ teamId: string; projectId: string }>;
  children: ReactNode;
}) {
  const { teamId, projectId } = await params;
  const [project, team] = await Promise.all([
    projectDetail(teamId, projectId),
    teamDetail(teamId),
  ]);
  return (
    <ProjectPage project={project} teamName={team.name}>
      {children}
    </ProjectPage>
  );
}
