import { useSuspenseQueries, type QueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { apiRequest, apiResponse, AuthRequestError } from './auth-api';
import { profileSchema, sessionListSchema } from './contracts';

type Resource<T> = {
  queryKey: readonly [string];
  queryFn: (context: { signal: AbortSignal }) => Promise<T>;
};

export function resource<T extends z.ZodType>(
  path: string,
  schema: T,
): Resource<z.infer<T>> {
  return {
    queryKey: [path],
    queryFn: ({ signal }) => apiRequest(path, 'GET', schema, undefined, signal),
  };
}

export function collection<T extends z.ZodType>(
  path: string,
  schema: T,
): Resource<z.infer<T>> {
  return {
    queryKey: [path],
    queryFn: async ({ signal }) =>
      schema.parse(await apiResponse(path, 'GET', undefined, signal)),
  };
}

export function prefetch(client: QueryClient, ...items: Resource<unknown>[]) {
  for (const item of items) {
    // Navigation owns error handling if this speculative read fails.
    void client.query(item).catch(() => undefined);
  }
}

export const profileQuery = resource('/api/auth/me', profileSchema);
export const sessionsQuery = resource('/api/auth/sessions', sessionListSchema);

type Value<R> = R extends Resource<infer T> ? T : null;
type Results<T extends (Resource<unknown> | null)[]> = {
  [K in keyof T]: Value<T[K]>;
};

// Start independent requests together. A missing optional resource makes no HTTP request.
export function useResources<T extends (Resource<unknown> | null)[]>(
  ...items: T
): Results<T> {
  const results = useSuspenseQueries({
    queries: items.map(
      (item, index) =>
        item ?? {
          queryKey: ['skipped', index],
          queryFn: () => Promise.resolve(null),
        },
    ),
  });
  // Suspense retains the last successful result on background failures. Never
  // keep showing it when a resource or permission has gone away.
  return results.map(({ data, error }) => {
    if (
      error instanceof AuthRequestError &&
      [401, 403, 404].includes(error.status)
    )
      throw error;
    return data;
  }) as Results<T>;
}

export function invalidateWorkspace(client: QueryClient, path: string) {
  const team = path.match(/^\/api\/teams\/[^/?]+/)?.[0];
  const project = path.match(/^\/api\/teams\/[^/]+\/projects\/[^/?]+/)?.[0];
  void client.invalidateQueries({
    predicate: ({ queryKey }) => {
      const key = String(queryKey[0]);
      if (path.startsWith('/api/auth/')) return key.startsWith('/api/auth/');
      if (path.startsWith('/api/notifications'))
        return key.startsWith('/api/notifications');
      if (
        project &&
        (key.startsWith('/api/notifications') || key.startsWith('/api/auth/'))
      )
        return false;
      if (!key.startsWith('/api/teams'))
        return key.startsWith('/api/') && !key.startsWith('/api/auth/');
      if (!team || key.startsWith('/api/teams?')) return true;
      if (!key.startsWith(team)) return false;
      return !project || !key.includes('/projects/') || key.startsWith(project);
    },
  });
}
