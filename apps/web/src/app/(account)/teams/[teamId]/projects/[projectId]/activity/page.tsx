import { protectedResponse } from '../../../../../../../features/auth/server-session';
import { projectPath } from '../../../../../../../features/projects/contracts';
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
  const history = await protectedResponse(
    '/api' + path + '?page=' + String(pageNumber(page)),
    activityPageSchema,
    path,
  );
  return <TaskActivity result={history} path={path} parameter="page" />;
}
