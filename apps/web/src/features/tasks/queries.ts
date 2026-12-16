import { notFound } from 'next/navigation';
import { z } from 'zod';
import { protectedRequest, protectedResponse } from '../auth/server-session';
import {
  activityPageSchema,
  labelSchema,
  taskDetailSchema,
  taskListSchema,
  taskPath,
  type TaskSearch,
} from './contracts';

export function taskList(path: string, page: number, filters: TaskSearch) {
  const query = new URLSearchParams({ page: String(page), limit: '12' });
  for (const [key, value] of Object.entries(filters))
    if (value) query.set(key, value);
  return protectedResponse(
    '/api' + path + '?' + query.toString(),
    taskListSchema,
    path,
  );
}

export function taskDetail(
  teamId: string,
  projectId: string,
  taskId: string,
  suffix = '',
) {
  if (!z.uuid().safeParse(taskId).success) notFound();
  const path = taskPath(teamId, projectId, taskId);
  return protectedRequest('/api' + path, taskDetailSchema, path + suffix);
}

export function taskLabels(path: string, destination = path) {
  return protectedRequest(
    '/api' + path + '/labels',
    z.array(labelSchema),
    destination,
  );
}

export function taskActivity(path: string, page: number) {
  return protectedResponse(
    '/api' + path + '/activity?page=' + String(page),
    activityPageSchema,
    path,
  );
}
