import { cookies, headers } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import {
  accountPath,
  withDestination,
  workspacePathHeader,
} from './destinations';
import { z } from 'zod';
import { parseEnvelope, profileSchema, sessionListSchema } from './contracts';

const accessCookies = ['teamflow-access', '__Host-teamflow-access'];
const refreshCookies = ['teamflow-refresh', '__Host-teamflow-refresh'];

async function requestAccountApi(
  path: string,
  cookie: string,
): Promise<Response> {
  const api = new URL(path, process.env.API_URL ?? 'http://server:4000');
  return fetch(api, {
    headers: { cookie },
    cache: 'no-store',
    signal: AbortSignal.timeout(5_000),
  });
}

export async function continueSignedIn(
  destination: string,
  restore = false,
): Promise<void> {
  const store = await cookies();
  const hasRefresh = refreshCookies.some((name) => !!store.get(name)?.value);
  if (!hasRefresh && !accessCookies.some((name) => !!store.get(name)?.value))
    return;

  let response: Response;
  try {
    response = await requestAccountApi('/api/auth/me', store.toString());
  } catch {
    return;
  }
  if (response.ok) redirect(destination);
  if (restore && response.status === 401 && hasRefresh) {
    redirect(withDestination('/session', destination));
  }
}

export async function requestedWorkspacePath(fallback: string) {
  const path = (await headers()).get(workspacePathHeader);
  return path === null ? fallback : accountPath(path);
}

export async function protectedResponse<T extends z.ZodType>(
  path: string,
  schema: T,
  destination: string,
): Promise<z.infer<T>> {
  const store = await cookies();
  const response = await requestAccountApi(path, store.toString());
  if (response.status === 401) {
    if (refreshCookies.some((name) => store.has(name))) {
      redirect('/session?next=' + encodeURIComponent(destination));
    }
    redirect(withDestination('/login', destination));
  }
  if (response.status === 404) notFound();
  if (!response.ok) throw new Error('Account or team service unavailable');
  const result: unknown = await response.json();
  return schema.parse(result);
}

export async function protectedRequest<T extends z.ZodType>(
  path: string,
  schema: T,
  destination: string,
): Promise<z.infer<T>> {
  return parseEnvelope(
    await protectedResponse(path, z.unknown(), destination),
    schema,
  );
}

export function requireProfile(destination: '/profile' | '/settings') {
  return protectedRequest('/api/auth/me', profileSchema, destination);
}

export function requireSessions() {
  return protectedRequest('/api/auth/sessions', sessionListSchema, '/settings');
}
