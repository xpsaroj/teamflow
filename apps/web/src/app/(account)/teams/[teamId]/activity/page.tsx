import { notFound } from 'next/navigation';
import { protectedResponse } from '../../../../../features/auth/server-session';
import { activityPageSchema } from '../../../../../features/tasks/contracts';
import { TaskActivity } from '../../../../../features/tasks/task-activity';
import { TeamHeading } from '../../../../../features/teams/team-layout';
import {
  pageNumber,
  teamDetail,
} from '../../../../../features/teams/team-queries';

export default async function TeamActivity({
  params,
  searchParams,
}: {
  params: Promise<{ teamId: string }>;
  searchParams: Promise<{ page?: string | string[] }>;
}) {
  const { teamId } = await params;
  const { page } = await searchParams;
  const path = '/teams/' + teamId + '/activity';
  const team = await teamDetail(teamId, '/activity');
  if (team.role !== 'ADMIN') notFound();
  const history = await protectedResponse(
    '/api' + path + '?page=' + String(pageNumber(page)),
    activityPageSchema,
    path,
  );
  return (
    <TeamHeading team={team} tab="activity">
      <TaskActivity result={history} path={path} parameter="page" />
    </TeamHeading>
  );
}
