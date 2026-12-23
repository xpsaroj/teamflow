'use client';

import { use } from 'react';
import {
  useResources,
  collection,
} from '../../../../../../features/auth/queries';
import { notFound } from 'next/navigation';
import { activityPageSchema } from '../../../../../../features/tasks/contracts';
import { TaskActivity } from '../../../../../../features/tasks/task-activity';
import {
  pageNumber,
  teamDetail,
} from '../../../../../../features/teams/team-queries';

export default function TeamActivity({
  params,
  searchParams,
}: {
  params: Promise<{ teamId: string }>;
  searchParams: Promise<{ page?: string | string[] }>;
}) {
  const { teamId } = use(params);
  const { page } = use(searchParams);
  const path = '/teams/' + teamId + '/activity';
  const [team] = useResources(teamDetail(teamId));
  if (team.role !== 'ADMIN') notFound();
  const [history] = useResources(
    collection(
      '/api' + path + '?page=' + String(pageNumber(page)),
      activityPageSchema,
    ),
  );
  return <TaskActivity result={history} path={path} parameter="page" />;
}
