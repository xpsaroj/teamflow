import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import type { z } from 'zod';
import { parseEnvelope, profileSchema, sessionListSchema } from './contracts';

export function accountPath(
  value?: string | string[],
): '/profile' | '/settings' {
  return value === '/settings' ? '/settings' : '/profile';
}

async function protectedRequest<T extends z.ZodType>(
  path: 'me' | 'sessions',
  schema: T,
  destination: '/profile' | '/settings',
): Promise<z.infer<T>> {
  const store = await cookies();
  const api = new URL(
    '/api/auth/' + path,
    process.env.API_URL ?? 'http://server:4000',
  );
  const response = await fetch(api, {
    headers: { cookie: store.toString() },
    cache: 'no-store',
    signal: AbortSignal.timeout(5_000),
  });
  if (response.status === 401) {
    if (store.has('teamflow-refresh') || store.has('__Host-teamflow-refresh')) {
      redirect('/session?next=' + encodeURIComponent(destination));
    }
    redirect('/login');
  }
  if (!response.ok) throw new Error('Account service unavailable');
  const result: unknown = await response.json();
  return parseEnvelope(result, schema);
}

export function requireProfile(destination: '/profile' | '/settings') {
  return protectedRequest('me', profileSchema, destination);
}

export function requireSessions() {
  return protectedRequest('sessions', sessionListSchema, '/settings');
}
