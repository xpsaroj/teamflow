import { notFound } from 'next/navigation';
import { z } from 'zod';
import { resource, collection } from '../auth/queries';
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
  return collection('/api' + path + '?' + query.toString(), taskListSchema);
}

export function taskDetail(teamId: string, projectId: string, taskId: string) {
  if (!z.uuid().safeParse(taskId).success) notFound();
  const path = taskPath(teamId, projectId, taskId);
  return resource('/api' + path, taskDetailSchema);
}

export function taskLabels(path: string) {
  return resource('/api' + path + '/labels', z.array(labelSchema));
}

export function taskActivity(path: string, page: number) {
  return collection(
    '/api' + path + '/activity?page=' + String(page),
    activityPageSchema,
  );
}
