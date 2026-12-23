import { z } from 'zod';
import { apiEndpoint } from './endpoints';
import { parseEnvelope } from './contracts';

const apiError = z.object({
  message: z.union([z.string(), z.array(z.string())]).optional(),
  code: z.string().optional(),
});

export class AuthRequestError extends Error {
  constructor(
    message: string,
    readonly status = 0,
    readonly code?: string,
  ) {
    super(message);
    this.name = 'AuthRequestError';
  }
}

async function request(
  path: string,
  method: string,
  data?: object,
): Promise<Response> {
  const form = data instanceof FormData;
  const headers = new Headers();
  if (method !== 'GET' && method !== 'HEAD')
    headers.set('X-Teamflow-CSRF', '1');
  if (data && !form) headers.set('Content-Type', 'application/json');
  return fetch(apiEndpoint(path), {
    credentials: 'include',
    redirect: 'error',
    method,
    headers,
    body: form ? data : data ? JSON.stringify(data) : undefined,
    cache: 'no-store',
  });
}

let pendingRefresh: Promise<boolean> | undefined;

export function renewSession(): Promise<boolean> {
  if (pendingRefresh) return pendingRefresh;

  const renew = async () => {
    const current = await request('/api/auth/me', 'GET');
    if (current.ok) return true;
    if (current.status !== 401)
      throw new AuthRequestError('Authentication is temporarily unavailable');
    const response = await request('/api/auth/refresh', 'POST');
    if (response.status === 401) return false;
    if (!response.ok)
      throw new AuthRequestError('Authentication is temporarily unavailable');
    return true;
  };

  const browser: { locks?: LockManager } = navigator;
  const refreshed = Promise.resolve(
    browser.locks ? browser.locks.request('teamflow-refresh', renew) : renew(),
  ).finally(() => {
    pendingRefresh = undefined;
  });
  pendingRefresh = refreshed;
  return refreshed;
}

export async function apiRequest<T extends z.ZodType>(
  path: string,
  method: string,
  schema: T,
  data?: object,
): Promise<z.infer<T>> {
  let response = await request(path, method, data);
  let result: unknown = await response.json();
  if (
    response.status === 401 &&
    apiError.safeParse(result).data?.code === 'SESSION_REQUIRED'
  ) {
    if (!(await renewSession()))
      throw new AuthRequestError(
        'Your session expired. Sign in to continue.',
        401,
      );
    response = await request(path, method, data);
    result = await response.json();
  }

  if (!response.ok) {
    const details = apiError.safeParse(result).data;
    const message = details?.message;
    throw new AuthRequestError(
      (Array.isArray(message) ? message[0] : message) ??
        'Unable to complete the request',
      response.status,
      details?.code,
    );
  }

  return parseEnvelope(result, schema);
}

export function authRequest<T extends z.ZodType>(
  path: string,
  method: string,
  schema: T,
  data?: object,
): Promise<z.infer<T>> {
  return apiRequest('/api/auth/' + path, method, schema, data);
}

export function errorMessage(error: unknown): string {
  return error instanceof AuthRequestError
    ? error.message
    : 'Something went wrong. Please try again.';
}
