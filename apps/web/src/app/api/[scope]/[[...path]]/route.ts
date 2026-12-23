import { apiOrigin } from '../../../../features/auth/endpoints';
type RouteContext = { params: Promise<{ scope: string; path?: string[] }> };

async function forward(request: Request, context: RouteContext) {
  if (apiOrigin) return new Response(null, { status: 404 });
  const { scope, path = [] } = await context.params;
  if (
    ![
      'auth',
      'teams',
      'invitations',
      'notifications',
      'dashboard',
      'calendar',
    ].includes(scope) ||
    path.some((segment) => !/^[a-zA-Z0-9_-]+$/.test(segment))
  ) {
    return new Response(null, { status: 404 });
  }

  const readOnly = request.method === 'GET' || request.method === 'HEAD';
  const origin = process.env.WEB_URL ?? 'http://localhost:3000';
  if (
    !readOnly &&
    (request.headers.get('origin') !== origin ||
      request.headers.get('x-teamflow-csrf') !== '1')
  ) {
    return Response.json(
      { success: false, message: 'Request origin or CSRF header is invalid' },
      { status: 403 },
    );
  }
  const taskAttachmentUpload =
    scope === 'teams' &&
    request.method === 'POST' &&
    path.length === 6 &&
    path[1] === 'projects' &&
    path[3] === 'tasks' &&
    path[5] === 'attachments';
  const maxBytes = taskAttachmentUpload ? 5 * 1024 * 1024 + 16_384 : 1_100_000;
  if (Number(request.headers.get('content-length')) > maxBytes) {
    return Response.json(
      { success: false, message: 'File or request is too large' },
      { status: 413 },
    );
  }

  const headers = new Headers();
  for (const name of [
    'content-type',
    'cookie',
    'origin',
    'user-agent',
    'x-teamflow-csrf',
    'cf-connecting-ip',
    'x-teamflow-origin',
  ]) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }

  const options: RequestInit & { duplex: 'half' } = {
    method: request.method,
    headers,
    body: readOnly ? undefined : request.body,
    duplex: 'half',
    cache: 'no-store',
    redirect: 'manual',
    signal: AbortSignal.any([request.signal, AbortSignal.timeout(15_000)]),
  };

  try {
    const api = new URL(
      '/api/' + [scope, ...path].join('/'),
      process.env.API_URL ?? 'http://server:4000',
    );
    api.search = new URL(request.url).search;
    const upstream = await fetch(api, options);
    const responseHeaders = new Headers({ 'Cache-Control': 'no-store' });
    for (const name of [
      'content-type',
      'content-disposition',
      'retry-after',
      'x-content-type-options',
    ]) {
      const value = upstream.headers.get(name);
      if (value) responseHeaders.set(name, value);
    }
    for (const cookie of upstream.headers.getSetCookie()) {
      responseHeaders.append('Set-Cookie', cookie);
    }
    return new Response(upstream.body, {
      status: upstream.status,
      headers: responseHeaders,
    });
  } catch {
    return Response.json(
      { success: false, message: 'The API is temporarily unavailable' },
      { status: 503 },
    );
  }
}

export { forward as DELETE, forward as GET, forward as PATCH, forward as POST };
