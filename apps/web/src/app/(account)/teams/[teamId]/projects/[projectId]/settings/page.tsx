import { notFound } from 'next/navigation';
import {
  ProjectActions,
  ProjectForm,
} from '../../../../../../../features/projects/project-form';
import { ProjectPage } from '../../../../../../../features/projects/project-page';
import { projectDetail } from '../../../../../../../features/projects/queries';

export default async function ProjectSettings({
  params,
}: {
  params: Promise<{ teamId: string; projectId: string }>;
}) {
  const { teamId, projectId } = await params;
  const project = await projectDetail(teamId, projectId, '/settings');
  if (!project.canManage) notFound();
  return (
    <ProjectPage project={project} tab="settings">
      {project.status !== 'ARCHIVED' && (
        <section className="grid gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
          <h2 className="text-lg font-semibold">Edit project</h2>
          <ProjectForm teamId={teamId} project={project} />
        </section>
      )}
      <ProjectActions project={project} />
    </ProjectPage>
  );
}
