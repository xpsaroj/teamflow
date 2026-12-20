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
