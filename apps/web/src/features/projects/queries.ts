import { notFound } from 'next/navigation';
import { z } from 'zod';
import { resource, collection } from '../auth/queries';
import {
  projectListSchema,
  projectMembersSchema,
  projectSchema,
  projectPath,
} from './contracts';

export function projectList(
  teamId: string,
  page: number,
  view: 'current' | 'archived',
) {
  const path = projectPath(teamId);
  const params = new URLSearchParams({ page: String(page), view });
  return collection('/api' + path + '?' + params.toString(), projectListSchema);
}

export function projectDetail(teamId: string, projectId: string) {
  if (!z.uuid().safeParse(projectId).success) notFound();
  const path = projectPath(teamId, projectId);
  return resource('/api' + path, projectSchema);
}

export function projectPeople(
  teamId: string,
  projectId: string,
  query: { page: number; limit?: number; search?: string },
) {
  const path = projectPath(teamId, projectId);
  const peoplePath = query.search === undefined ? '/members' : '/candidates';
  const params = new URLSearchParams({
    page: String(query.page),
    limit: String(query.limit ?? 20),
  });
  if (query.search) params.set('search', query.search);
  return collection(
    '/api' + path + peoplePath + '?' + params.toString(),
    projectMembersSchema,
  );
}
