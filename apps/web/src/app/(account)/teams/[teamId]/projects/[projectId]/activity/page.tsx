'use client';

import { use } from 'react';
import {
  useResources,
  collection,
} from '../../../../../../../features/auth/queries';
import { projectPath } from '../../../../../../../features/projects/contracts';
import { activityPageSchema } from '../../../../../../../features/tasks/contracts';
import { TaskActivity } from '../../../../../../../features/tasks/task-activity';
import { pageNumber } from '../../../../../../../features/teams/team-queries';

export default function ProjectActivity({
  params,
  searchParams,
}: {
  params: Promise<{ teamId: string; projectId: string }>;
  searchParams: Promise<{ page?: string | string[] }>;
}) {
  const { teamId, projectId } = use(params);
  const { page } = use(searchParams);
  const path = projectPath(teamId, projectId) + '/activity';
  const [history] = useResources(
    collection(
      '/api' + path + '?page=' + String(pageNumber(page)),
      activityPageSchema,
    ),
  );
  return <TaskActivity result={history} path={path} parameter="page" />;
}
