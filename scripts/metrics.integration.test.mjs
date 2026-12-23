import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';

const api = process.env.API_URL ?? 'http://server:4000';
const web = process.env.WEB_URL ?? 'http://web:3000';
const prometheus = 'http://prometheus:9090';
const grafana = 'http://grafana:3000';
const admin =
  'Basic ' + Buffer.from('admin:teamflow_metrics_test').toString('base64');

async function query(expression) {
  const url = new URL('/api/v1/query', prometheus);
  url.searchParams.set('query', expression);
  const response = await fetch(url);
  assert.equal(response.status, 200);
  const result = await response.json();
  assert.equal(result.status, 'success');
  return result.data.result;
}

async function waitForScrape(expression, value) {
  // Allow a full 60-second scrape cycle plus the scrape timeout and jitter.
  const deadline = Date.now() + 75_000;
  let samples;
  do {
    samples = await query(expression);
    if (Number(samples[0]?.value[1]) === value) return;
    await delay(500);
  } while (Date.now() < deadline);
  assert.fail(
    `Expected ${expression} to report ${value}, last samples ${JSON.stringify(samples)}`,
  );
}

test('API exports native metrics with route templates and no request data', async () => {
  const teamA = randomUUID();
  const teamB = randomUUID();
  const marker = randomUUID();
  const [first, second, unmatched, proxy] = await Promise.all([
    fetch(api + '/api/teams/' + teamA + '?search=' + marker),
    fetch(api + '/api/teams/' + teamB),
    fetch(api + '/api/missing/' + marker),
    fetch(web + '/api/metrics'),
  ]);
  assert.deepEqual(
    [first.status, second.status, unmatched.status, proxy.status],
    [401, 401, 404, 404],
  );

  const response = await fetch(api + '/api/metrics');
  assert.equal(response.status, 200);
  const contentType = response.headers.get('content-type') ?? '';
  assert.match(contentType, /^text\/plain\b/);
  assert.match(contentType, /;\s*version=0\.0\.4(?:;|$)/);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  const body = await response.text();
  for (const value of [teamA, teamB, marker]) assert.ok(!body.includes(value));
  const requests =
    /teamflow_http_requests_total\{[^\n]*route="\/api\/teams\/:teamId"[^\n]*status="401"[^\n]*\} (\d+)\n/.exec(
      body,
    );
  assert.ok(Number(requests?.[1]) >= 2);
  assert.match(body, /teamflow_http_errors_total\{[^\n]*status="404"/);
  assert.match(body, /teamflow_http_request_duration_seconds_bucket\{/);
  assert.match(body, /# TYPE teamflow_http_active_requests gauge/);
  assert.match(body, /teamflow_redis_up 1\n/);
  assert.match(body, /teamflow_redis_used_memory_bytes [1-9]\d*\n/);
  assert.match(body, /teamflow_cache_operations_total\{result="hit"\}/);
});

test('Prometheus scrapes the API and both workers, and Grafana provisions all dashboards', async () => {
  await Promise.all([
    waitForScrape('sum(up{job="teamflow-api"})', 1),
    waitForScrape('sum(up{job="teamflow-worker"})', 2),
    waitForScrape(
      'sum(teamflow_bullmq_attempts_total{queue="password-reset-email",outcome="failed"})',
      0,
    ),
  ]);
  await waitForScrape(
    'sum(teamflow_bullmq_attempts_total{queue="task-deadline-notifications",outcome="failed"}) > bool 0',
    1,
  );
  assert.ok(
    (
      await query(
        'teamflow_bullmq_processing_duration_seconds_count{queue="task-deadline-notifications"}',
      )
    ).length,
  );
  const headers = { Authorization: admin };
  const anonymous = await fetch(grafana + '/api/dashboards/uid/teamflow-app');
  assert.ok([401, 403].includes(anonymous.status));
  const source = await fetch(
    grafana + '/api/datasources/uid/teamflow-prometheus/health',
    { headers },
  );
  assert.equal(source.status, 200);
  for (const uid of [
    'teamflow-app',
    'teamflow-http',
    'teamflow-redis',
    'teamflow-bullmq',
  ]) {
    const response = await fetch(grafana + '/api/dashboards/uid/' + uid, {
      headers,
    });
    assert.equal(response.status, 200, uid);
    const { dashboard } = await response.json();
    assert.equal(dashboard.uid, uid);
    assert.ok(dashboard.panels.length >= 4);
    for (const panel of dashboard.panels) {
      for (const target of panel.targets) {
        assert.equal(target.datasource.uid, 'teamflow-prometheus');
        await query(target.expr.replaceAll('$__rate_interval', '1m'));
      }
    }
  }
});
