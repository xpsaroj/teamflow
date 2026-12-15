import { cookies } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { withDestination } from './destinations';
import { z } from 'zod';
import { parseEnvelope, profileSchema, sessionListSchema } from './contracts';

export async function protectedResponse<T extends z.ZodType>(
  path: string,
  schema: T,
  destination: string,
): Promise<z.infer<T>> {
  const store = await cookies();
  const api = new URL(path, process.env.API_URL ?? 'http://server:4000');
  const response = await fetch(api, {
    headers: { cookie: store.toString() },
    cache: 'no-store',
    signal: AbortSignal.timeout(5_000),
  });
  if (response.status === 401) {
    if (store.has('teamflow-refresh') || store.has('__Host-teamflow-refresh')) {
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
