import { protectedResponse } from '../../../../../../../features/auth/server-session';
import { projectPath } from '../../../../../../../features/projects/contracts';
import { ProjectPage } from '../../../../../../../features/projects/project-page';
import { projectDetail } from '../../../../../../../features/projects/queries';
import { activityPageSchema } from '../../../../../../../features/tasks/contracts';
import { TaskActivity } from '../../../../../../../features/tasks/task-activity';
import { pageNumber } from '../../../../../../../features/teams/team-queries';

export default async function ProjectActivity({
  params,
  searchParams,
}: {
  params: Promise<{ teamId: string; projectId: string }>;
  searchParams: Promise<{ page?: string | string[] }>;
}) {
  const { teamId, projectId } = await params;
  const { page } = await searchParams;
  const path = projectPath(teamId, projectId) + '/activity';
  const [project, history] = await Promise.all([
    projectDetail(teamId, projectId, '/activity'),
    protectedResponse(
      '/api' + path + '?page=' + String(pageNumber(page)),
      activityPageSchema,
      path,
    ),
  ]);
  return (
    <ProjectPage project={project} tab="activity">
      <TaskActivity result={history} path={path} parameter="page" />
    </ProjectPage>
  );
}
