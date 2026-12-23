import { cookies, headers } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import {
  accountPath,
  withDestination,
  workspacePathHeader,
} from './destinations';
import { z } from 'zod';
import { parseEnvelope, profileSchema, sessionListSchema } from './contracts';

import { apiOrigin, accessCookieNames, renewalCookieNames } from './endpoints';

function accountCookies(store: Awaited<ReturnType<typeof cookies>>) {
  const access = accessCookieNames
    .map((name) => store.get(name))
    .find((item) => item?.value);
  return {
    hasRefresh: renewalCookieNames.some((name) => !!store.get(name)?.value),
    cookie: access ? access.name + '=' + encodeURIComponent(access.value) : '',
  };
}

async function requestAccountApi(
  path: string,
  cookie: string,
): Promise<Response> {
  const api = new URL(
    path,
    apiOrigin || process.env.API_URL || 'http://server:4000',
  );
  return fetch(api, {
    headers: { cookie },
    redirect: 'error',
    cache: 'no-store',
    signal: AbortSignal.timeout(5_000),
  });
}

export async function continueSignedIn(
  destination: string,
  restore = false,
): Promise<void> {
  const { cookie, hasRefresh } = accountCookies(await cookies());
  if (!cookie) {
    if (restore && hasRefresh)
      redirect(withDestination('/session', destination));
    return;
  }

  let response: Response;
  try {
    response = await requestAccountApi('/api/auth/me', cookie);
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
  const { cookie, hasRefresh } = accountCookies(await cookies());
  const response = cookie ? await requestAccountApi(path, cookie) : null;
  if (!response || response.status === 401) {
    if (hasRefresh) {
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
