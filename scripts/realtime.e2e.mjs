import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chromium } from 'playwright';
import { web } from './test-client.mjs';

async function login(page, name, next = '/teams') {
  await page.goto('/login?next=' + encodeURIComponent(next));
  await page.getByLabel('Email', { exact: true }).fill(name + '@example.test');
  await page
    .getByLabel('Password', { exact: true })
    .fill('Teamflow-Demo-2026!');
  const signIn = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === '/api/auth/login' &&
      response.request().method() === 'POST',
  );
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  const response = await signIn;
  assert.equal(response.status(), 200, 'Sign in failed for ' + name);
  await page.waitForURL((url) => url.pathname === next);
}

function update(page, path, method, data) {
  return page.request.fetch('/api' + path, {
    method,
    headers: { Origin: web, 'X-Teamflow-CSRF': '1' },
    data,
  });
}

test('two signed-in browsers see committed board, discussion and inbox changes without manual refresh', async () => {
  const browser = await chromium.launch({ args: ['--no-proxy-server'] });
  try {
    const writer = await browser.newPage({
      baseURL: web,
      viewport: { width: 1200, height: 900 },
    });
    const reader = await browser.newPage({
      baseURL: web,
      viewport: { width: 1200, height: 900 },
    });
    const errors = [];
    for (const page of [writer, reader])
      page.on('pageerror', (error) => errors.push(error.message));
    await login(writer, 'aarav');
    await writer
      .getByRole('link', { name: 'Campus Design Lab', exact: true })
      .click();
    await writer
      .getByRole('navigation', { name: 'Team', exact: true })
      .getByRole('link', { name: 'Projects', exact: true })
      .click();
    await writer
      .getByRole('link', { name: 'New project', exact: true })
      .click();
    await writer.getByLabel('Project name').fill('Live collaboration demo');
    await writer
      .getByRole('button', { name: 'Create project', exact: true })
      .click();
    await writer
      .getByRole('heading', { name: 'Live collaboration demo', exact: true })
      .waitFor();
    await writer.waitForURL((url) =>
      /^\/teams\/[0-9a-f-]+\/projects\/[0-9a-f-]+$/.test(url.pathname),
    );
    const project = new URL(writer.url()).pathname;
    await writer
      .getByRole('link', { name: 'View members', exact: true })
      .click();
    await writer
      .getByRole('button', { name: 'Add Sahana Rai', exact: true })
      .click();
    await writer
      .getByRole('heading', { name: 'Project members (2)', exact: true })
      .waitFor();

    let liveConnection = false;
    reader.on('websocket', (ws) => {
      if (new URL(ws.url()).pathname !== '/realtime/socket') return;
      ws.on('framereceived', ({ payload }) => {
        if (typeof payload === 'string' && /^(?:40|43)/.test(payload))
          liveConnection = true;
      });
    });
    await login(reader, 'sahana', project + '/board');
    await reader
      .getByRole('heading', { name: 'Kanban board', exact: true })
      .waitFor();
    await reader.waitForFunction(
      () => document.querySelector('[data-column-status="TODO"]') !== null,
    );
    await writer
      .getByRole('navigation', { name: 'Project', exact: true })
      .getByRole('link', { name: 'Tasks', exact: true })
      .click();
    await writer.getByRole('link', { name: 'New task', exact: true }).click();
    await writer
      .getByLabel('Task title', { exact: true })
      .fill('Observe collaboration live');
    await writer
      .getByRole('combobox', { name: 'Status', exact: true })
      .selectOption('TODO');
    await writer
      .getByRole('button', { name: 'Create task', exact: true })
      .click();
    await writer
      .getByRole('heading', { name: 'Observe collaboration live', exact: true })
      .waitFor();
    const task = new URL(writer.url()).pathname;
    const card = reader
      .getByRole('list', { name: 'To do cards', exact: true })
      .getByRole('link', { name: 'Observe collaboration live', exact: true });
    await card.waitFor();
    assert.equal(liveConnection, true);
    const moved = await update(
      writer,
      project + '/board/tasks/' + task.slice(task.lastIndexOf('/') + 1),
      'PATCH',
      {
        sourceStatus: 'TODO',
        targetStatus: 'IN_PROGRESS',
      },
    );
    assert.equal(moved.status(), 200, await moved.text());
    await reader
      .getByRole('list', { name: 'In progress cards', exact: true })
      .getByRole('link', { name: 'Observe collaboration live', exact: true })
      .click();
    await reader
      .getByRole('heading', { name: 'Observe collaboration live', exact: true })
      .waitFor();
    await writer.getByRole('link', { name: 'Edit task', exact: true }).click();
    await writer
      .getByRole('checkbox', { name: 'Sahana Rai', exact: true })
      .check();
    await writer
      .getByRole('button', { name: 'Save task', exact: true })
      .click();
    await writer
      .getByLabel('Write a comment', { exact: true })
      .fill('This update should appear in the other session.');
    await writer
      .getByRole('button', { name: 'Post comment', exact: true })
      .click();
    await reader
      .getByText('This update should appear in the other session.', {
        exact: true,
      })
      .waitFor();
    await reader
      .getByRole('link', { name: /^Notifications, \d+ unread$/ })
      .click();
    await reader
      .getByRole('list', { name: 'Notification history', exact: true })
      .getByRole('link', { name: 'New comment on a task', exact: true })
      .first()
      .waitFor();
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});
