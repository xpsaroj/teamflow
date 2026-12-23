import assert from 'node:assert/strict';
import { test } from 'node:test';

const web = process.env.WEB_URL ?? 'http://web:3000';
const api = process.env.API_URL ?? 'http://server:4000';

function request(base, path, options) {
  return fetch(new URL(path, base), {
    signal: AbortSignal.timeout(15_000),
    ...options,
  });
}

test('API health responds under the global prefix without caching', async () => {
  const response = await request(api, '/api/health');
  assert.equal(response.status, 200);
  assert.match(response.headers.get('cache-control') ?? '', /no-store/);
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
  assert.deepEqual(await response.json(), {
    success: true,
    data: { status: 'ok' },
  });
  const unprefixed = await request(api, '/health');
  assert.equal(unprefixed.status, 404);
  assert.deepEqual(await unprefixed.json(), {
    success: false,
    statusCode: 404,
    message: 'Cannot GET /health',
  });
});

test('web health responds without caching', async () => {
  const response = await request(web, '/health');
  assert.equal(response.status, 200);
  assert.match(response.headers.get('cache-control') ?? '', /no-store/);
  assert.deepEqual(await response.json(), { status: 'ok' });
});

test('API readiness confirms the migrated database is reachable', async () => {
  const response = await request(api, '/api/health/ready');
  assert.equal(response.status, 200);
  assert.match(response.headers.get('cache-control') ?? '', /no-store/);
  assert.deepEqual(await response.json(), {
    success: true,
    data: { status: 'ready' },
  });
});

test('the API preflight returns the configured CORS origin', async () => {
  const origin = process.env.CORS_TEST_ORIGIN ?? web;
  const response = await request(api, '/api/health', {
    method: 'OPTIONS',
    headers: { Origin: origin, 'Access-Control-Request-Method': 'GET' },
  });
  assert.equal(response.status, 204);
  assert.equal(response.headers.get('access-control-allow-origin'), origin);
  assert.equal(
    response.headers.get('access-control-allow-credentials'),
    'true',
  );
});

test('the public status page checks API readiness using the Compose network', async () => {
  const response = await request(web, '/status');
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /<h1[^>]*>Service status<\/h1>/);
  const status = html.match(/<dd[^>]*>([\s\S]*?)<\/dd>/)?.[1];
  assert.equal(status?.replace(/<[^>]*>/g, '').trim(), 'Operational');
});

test('API reference documents client inputs and stays off the public proxy', async () => {
  const ui = await request(api, '/api/docs');
  assert.equal(ui.status, 200);
  assert.match(await ui.text(), /Swagger UI/);
  const spec = await (await request(api, '/api/docs-json')).json();
  assert.equal(spec.components.securitySchemes.session.in, 'cookie');
  assert.ok(spec.components.schemas.CreateProjectDto.required.includes('name'));
  assert.ok(spec.components.schemas.CreateTaskDto.required.includes('title'));
  for (const path of ['/api/docs', '/api/docs-json', '/api/metrics']) {
    assert.equal((await request(web, path)).status, 404, path);
  }
});

test('every documented workspace operation requires an access session', async () => {
  const spec = await (await request(api, '/api/docs-json')).json();
  const publicRoutes = new Set([
    'get /api/health',
    'get /api/health/ready',
    'get /api/metrics',
    'post /api/auth/verification',
    'post /api/auth/verification/preview',
    'post /api/auth/register',
    'post /api/auth/login',
    'post /api/auth/refresh',
    'post /api/auth/logout',
    'post /api/auth/forgot-password',
    'post /api/auth/reset-password',
  ]);
  assert.ok(spec.paths['/api/auth/me'].get);
  const id = '70f9d07b-5f5d-4cc1-84aa-32797828393c';
  for (const [path, routes] of Object.entries(spec.paths)) {
    assert.match(path, /^\/api\//);
    for (const [method, operation] of Object.entries(routes)) {
      const route = method + ' ' + path;
      if (publicRoutes.has(route)) continue;
      assert.deepEqual(operation.security, [{ session: [] }], route);
      for (const [, name] of path.matchAll(/\{(\w+)\}/g)) {
        assert.ok(
          operation.parameters.some(
            (p) => p.name === name && p.in === 'path' && p.required,
          ),
          route,
        );
      }
      const response = await request(api, path.replaceAll(/\{\w+\}/g, id), {
        method: method.toUpperCase(),
        headers: {
          Origin: process.env.CORS_TEST_ORIGIN ?? web,
          'X-Teamflow-CSRF': '1',
        },
      });
      assert.equal(response.status, 401, route);
      const body = await response.json();
      assert.equal(body.success, false, route);
      assert.equal(body.statusCode, 401, route);
      assert.equal(body.code, 'SESSION_REQUIRED', route);
    }
  }
});
