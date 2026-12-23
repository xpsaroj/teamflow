import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { chromium } from 'playwright';
import { api, web } from './test-client.mjs';

assert.equal(web, 'https://teamflow.example.test');
assert.equal(api, 'https://api-teamflow.example.test');
const accessName = '__Host-teamflow-access';
const refreshName = '__Host-teamflow-refresh';

async function visit(t) {
  const browser = await chromium.launch({ args: ['--no-proxy-server'] });
  t.after(() => browser.close());
  const context = await browser.newContext({
    baseURL: web,
    ignoreHTTPSErrors: true,
  });
  context.setDefaultTimeout(15000);
  return context.newPage();
}

test('Traefik limits the API surface and browser writes require the trusted origin and CSRF header', async (t) => {
  const page = await visit(t);
  for (const path of [
    '/api/metrics',
    '/api/docs',
    '/api/docs-json',
    '/',
    '/api/authentic',
  ]) {
    assert.equal((await page.request.get(api + path)).status(), 404, path);
  }
  assert.equal((await page.request.get(web + '/api/auth/me')).status(), 404);
  assert.equal(
    (await page.request.get(api + '/api/health/ready')).status(),
    200,
  );
  await page.goto('/status');
  await page.getByText('Operational', { exact: true }).waitFor();
  const url = api + '/api/auth/login';
  const preflight = await page.request.fetch(url, {
    method: 'OPTIONS',
    headers: {
      Origin: web,
      'Access-Control-Request-Method': 'POST',
      'Access-Control-Request-Headers': 'content-type,x-teamflow-csrf',
    },
  });
  assert.equal(preflight.status(), 204);
  assert.equal(preflight.headers()['access-control-allow-origin'], web);
  assert.equal(preflight.headers()['access-control-allow-credentials'], 'true');
  assert.equal(preflight.headers()['access-control-max-age'], '600');
  for (const headers of [
    { Origin: 'https://other.example.test', 'X-Teamflow-CSRF': '1' },
    { Origin: web },
  ]) {
    const response = await page.request.post(url, { headers, data: {} });
    assert.equal(response.status(), 403);
    assert.notEqual(
      response.headers()['access-control-allow-origin'],
      'https://other.example.test',
    );
  }
});

test('split HTTPS supports browser reads, direct mutations, WebSockets, refresh, private files and logout', async (t) => {
  const page = await visit(t);
  const context = page.context();
  const button = (name) => page.getByRole('button', { name, exact: true });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const viaFrontend = [];
  page.on('request', (request) => {
    if (request.url().startsWith(web + '/api/'))
      viaFrontend.push(request.url());
  });
  await page.goto('/profile');
  await page.waitForURL('**/login?next=%2Fprofile');
  await page.getByLabel('Email', { exact: true }).fill('sahana@example.test');
  await page
    .getByLabel('Password', { exact: true })
    .fill('Teamflow-Demo-2026!');
  const login = page.waitForResponse(api + '/api/auth/login');
  const socket = page.waitForEvent('websocket', {
    predicate: (s) =>
      s.url().startsWith('wss://api-teamflow.example.test/realtime/socket?'),
  });
  const connected = socket.then((s) =>
    s.waitForEvent('framereceived', {
      predicate: (frame) => String(frame.payload).startsWith('40'),
    }),
  );
  const profileRead = page.waitForResponse(
    (response) =>
      response.url() === api + '/api/auth/me' &&
      response.status() === 200 &&
      response.request().method() === 'GET',
  );
  await button('Sign in').click();
  await profileRead;
  assert.equal((await login).status(), 200);
  await page.getByText('sahana@example.test', { exact: true }).waitFor();
  await connected;
  const session = await context.cookies(api);
  const access = session.find((c) => c.name === accessName);
  const refresh = session.find((c) => c.name === refreshName);
  assert.equal(access?.domain, 'api-teamflow.example.test');
  assert.equal(refresh?.domain, 'api-teamflow.example.test');
  for (const cookie of [refresh, access]) {
    assert.ok(cookie.secure && cookie.httpOnly);
    assert.equal(cookie.sameSite, 'Lax');
  }
  assert.ok(
    !(await context.cookies(web)).some((c) =>
      [accessName, refreshName].includes(c.name),
    ),
  );
  const html = await (await page.request.get(web + '/profile')).text();
  assert.match(html, /Loading workspace/);
  assert.doesNotMatch(html, /sahana@example.test|id="profile-name"/);
  assert.equal((await context.cookies('https://other.example.test')).length, 0);
  assert.ok(
    !(await page.evaluate(() => document.cookie)).includes('teamflow-access'),
  );
  await page.getByLabel('Name', { exact: true }).fill('Split host student');
  const saved = page.waitForResponse(
    (r) => r.url() === api + '/api/auth/me' && r.request().method() === 'PATCH',
  );
  await button('Save profile').click();
  assert.equal((await saved).status(), 200);
  await page.getByText('Profile saved.').waitFor();
  await page.reload();
  await page.waitForFunction(
    () =>
      document.getElementById('profile-name')?.value === 'Split host student',
  );
  await page.getByLabel('Choose a photo').setInputFiles({
    name: 'profile.png',
    mimeType: 'image/png',
    buffer: Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAAEUlEQVQImWMQz6jCihiGlgQAOnA+QZfHh9MAAAAASUVORK5CYII=',
      'base64',
    ),
  });
  await button('Upload picture').click();
  await page.waitForFunction(() =>
    Array.from(document.images).some(
      (img) =>
        img.src.startsWith(
          'https://api-teamflow.example.test/api/auth/avatar',
        ) && img.naturalWidth > 0,
    ),
  );
  await context.clearCookies({ name: accessName });
  const rotated = page.waitForResponse(api + '/api/auth/refresh');
  await page.goto('/profile');
  assert.equal((await rotated).status(), 200);
  await page.getByText('sahana@example.test', { exact: true }).waitFor();
  assert.ok(
    (await context.cookies(api)).some(
      (c) => c.name === refreshName && c.value !== refresh.value,
    ),
  );
  const id = (n) => '7bdfa7b6-ef52-4d92-b795-' + String(n).padStart(12, '0');
  const path = '/teams/' + id(11) + '/projects/' + id(21) + '/tasks/' + id(41);
  await page.goto(path);
  const bytes = Buffer.alloc(5 * 1024 * 1024, 'a');
  await page.getByLabel('Choose an attachment').setInputFiles({
    name: 'limit.txt',
    mimeType: 'text/plain',
    buffer: bytes,
  });
  const uploaded = page.waitForResponse(api + '/api' + path + '/attachments');
  await button('Upload file').click();
  assert.equal((await uploaded).status(), 201);
  const download = page.waitForEvent('download');
  await page
    .getByRole('link', { name: 'Download limit.txt', exact: true })
    .click();
  const file = await download;
  assert.ok(file.url().startsWith(api + '/api/'));
  assert.equal(file.suggestedFilename(), 'limit.txt');
  assert.ok(bytes.equals(await readFile(await file.path())));
  await page.goto('/');
  await page.waitForURL('**/dashboard');
  const otherTab = await context.newPage();
  await otherTab.goto(web + '/profile');
  await otherTab.getByText('sahana@example.test', { exact: true }).waitFor();
  await button('Sign out').click();
  await page
    .getByRole('dialog', { name: 'Sign out', exact: true })
    .getByRole('button', { name: 'Sign out', exact: true })
    .click();
  await page.waitForURL('**/login*');
  assert.ok(!(await context.cookies(api)).some((c) => c.name.startsWith('__')));
  assert.equal((await page.request.get(api + '/api/auth/me')).status(), 401);
  await otherTab.waitForURL('**/login?next=%2Fprofile');
  await otherTab
    .getByLabel('Email', { exact: true })
    .fill('aarav@example.test');
  await otherTab
    .getByLabel('Password', { exact: true })
    .fill('Teamflow-Demo-2026!');
  await otherTab.getByRole('button', { name: 'Sign in', exact: true }).click();
  await otherTab.getByText('aarav@example.test', { exact: true }).waitFor();
  assert.equal(
    await otherTab.getByText('sahana@example.test', { exact: true }).count(),
    0,
  );
  assert.deepEqual(viaFrontend, []);
  assert.deepEqual(errors, []);
});

test('two tabs share one renewal and an anonymous visit never rotates tokens', async (t) => {
  const page = await visit(t);
  const context = page.context();
  const other = await context.newPage();
  const renewals = [];
  context.on('request', (request) => {
    if (
      request.method() === 'POST' &&
      request.url() === api + '/api/auth/refresh'
    )
      renewals.push(request.url());
  });
  await page.goto('/settings');
  await page.waitForURL('**/login?next=%2Fsettings');
  assert.equal(renewals.length, 0);

  const email = 'nima@example.test';
  const login = await context.request.post(api + '/api/auth/login', {
    headers: { Origin: web, 'X-Teamflow-CSRF': '1' },
    data: { email, password: 'Teamflow-Demo-2026!' },
  });
  assert.equal(login.status(), 200);
  await context.clearCookies({ name: accessName });
  await Promise.all(
    [page, other].map(async (tab) => {
      await tab.goto(web + '/profile');
      await tab.getByText(email, { exact: true }).waitFor();
    }),
  );
  assert.equal(renewals.length, 1);
  assert.equal((await context.request.get(api + '/api/auth/me')).status(), 200);
});
