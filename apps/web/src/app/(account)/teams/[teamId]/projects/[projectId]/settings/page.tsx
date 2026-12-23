'use client';

import { use } from 'react';
import { useResources } from '../../../../../../../features/auth/queries';
import { notFound } from 'next/navigation';
import {
  ProjectActions,
  ProjectForm,
} from '../../../../../../../features/projects/project-form';
import { projectDetail } from '../../../../../../../features/projects/queries';

export default function ProjectSettings({
  params,
}: {
  params: Promise<{ teamId: string; projectId: string }>;
}) {
  const { teamId, projectId } = use(params);
  const [project] = useResources(projectDetail(teamId, projectId));
  if (!project.canManage) notFound();
  return (
    <>
      {project.status !== 'ARCHIVED' && (
        <section className="grid gap-4 rounded-xl border border-line bg-surface p-5 sm:p-6">
          <h2 className="text-lg font-semibold">Edit project</h2>
          <ProjectForm teamId={teamId} project={project} />
        </section>
      )}
      <ProjectActions project={project} />
    </>
  );
}
