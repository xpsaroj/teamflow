'use client';

import { use } from 'react';
import { useResources } from '../../../../../../features/auth/queries';
import type { ReactNode } from 'react';
import { ProjectPage } from '../../../../../../features/projects/project-page';
import { projectDetail } from '../../../../../../features/projects/queries';

import { teamDetail } from '../../../../../../features/teams/team-queries';
export default function ProjectLayout({
  params,
  children,
}: {
  params: Promise<{ teamId: string; projectId: string }>;
  children: ReactNode;
}) {
  const { teamId, projectId } = use(params);
  const [project, team] = useResources(
    projectDetail(teamId, projectId),
    teamDetail(teamId),
  );
  return (
    <ProjectPage project={project} teamName={team.name}>
      {children}
    </ProjectPage>
  );
}
