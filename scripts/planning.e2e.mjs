import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chromium } from 'playwright';
import { web } from './test-client.mjs';

async function create(page, path, data) {
  const response = await page.request.post('/api' + path, {
    headers: { Origin: web, 'X-Teamflow-CSRF': '1' },
    data,
  });
  assert.equal(response.status(), 201, await response.text());
  return (await response.json()).data;
}

test('dashboard charts and the responsive calendar use real deadlines and navigate between views', async () => {
  const browser = await chromium.launch({ args: ['--no-proxy-server'] });
  try {
    const page = await browser.newPage({
      baseURL: web,
      viewport: { width: 1280, height: 920 },
    });
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('/register');
    await page.getByLabel('Name', { exact: true }).fill('Planning browser');
    await page
      .getByLabel('Email', { exact: true })
      .fill('planning-' + crypto.randomUUID() + '@example.test');
    await page
      .getByLabel('Password', { exact: true })
      .fill('Teamflow-Planning-2026!');
    await page
      .getByRole('button', { name: 'Create account', exact: true })
      .click();
    await page
      .getByRole('heading', { name: 'Dashboard', exact: true })
      .waitFor();
    await page
      .getByText('You have no open assigned tasks.', { exact: true })
      .waitFor();

    const account = (await (await page.request.get('/api/auth/me')).json())
      .data;
    const team = await create(page, '/teams', {
      name: 'Planning browser team',
    });
    const path = '/teams/' + team.id + '/projects';
    const project = await create(page, path, {
      name: 'February lab',
      status: 'ACTIVE',
    });
    const other = await create(page, path, { name: 'Other lab' });
    const due = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
    await create(page, path + '/' + project.id + '/tasks', {
      title: 'Submit the lab report',
      dueDate: due,
      priority: 'URGENT',
      status: 'TODO',
      assigneeIds: [account.id],
    });
    await create(page, path + '/' + other.id + '/tasks', {
      title: 'Review the second lab',
      dueDate: due,
      status: 'DONE',
    });
    await page.reload();
    await page
      .getByRole('main')
      .getByRole('heading', { name: 'Dashboard', exact: true })
      .waitFor();
    assert.equal(
      await page.locator('[data-stat="totalProjects"]').textContent(),
      '2',
    );
    assert.equal(
      await page.locator('[data-stat="assignedTasks"]').textContent(),
      '1',
    );
    assert.equal(
      await page.locator('[data-stat="upcomingDeadlines"]').textContent(),
      '1',
    );
    await page
      .getByRole('region', { name: 'Tasks by status', exact: true })
      .locator('svg.recharts-surface')
      .waitFor();
    await page
      .getByRole('progressbar', { name: 'Other lab task progress' })
      .waitFor();
    await page
      .getByRole('tab', { name: 'Status', exact: true })
      .press('ArrowRight');
    const priorities = page.getByRole('region', { name: 'Tasks by priority' });
    await priorities.locator('svg.recharts-surface').waitFor();
    assert.match(
      await priorities
        .getByRole('listitem')
        .filter({ hasText: 'Urgent' })
        .textContent(),
      /Urgent\s*1/,
    );
    await page.getByRole('tab', { name: 'Status', exact: true }).click();
    await page.getByRole('region', { name: 'Tasks by status' }).waitFor();
    if (process.env.PLANNING_SCREENSHOT)
      await page.screenshot({
        path: process.env.PLANNING_SCREENSHOT + '/dashboard.png',
        fullPage: true,
      });

    await page
      .getByRole('link', { name: 'Open calendar', exact: true })
      .click();
    await page
      .getByRole('heading', { name: 'Calendar', exact: true })
      .waitFor();
    await page.goto('/calendar?view=month&date=' + due);
    const chooser = page.getByRole('combobox', {
      name: 'Project',
      exact: true,
    });
    await chooser.selectOption(project.id);
    await page.getByRole('button', { name: 'Apply project filter' }).click();
    await page.waitForURL(
      (url) => url.searchParams.get('project') === project.id,
    );
    await page
      .getByRole('heading', { name: 'Calendar', exact: true })
      .waitFor();
    const agenda = page.locator('#agenda');
    await agenda
      .getByRole('link', { name: 'Submit the lab report', exact: true })
      .waitFor();
    assert.equal(
      await agenda
        .getByRole('link', { name: 'Review the second lab', exact: true })
        .count(),
      0,
    );
    if (process.env.PLANNING_SCREENSHOT)
      await page.screenshot({
        path: process.env.PLANNING_SCREENSHOT + '/calendar.png',
        fullPage: true,
      });
    await page.getByRole('link', { name: /^week$/i }).click();
    await page.waitForURL((url) => url.searchParams.get('view') === 'week');
    await agenda
      .getByRole('link', { name: 'Submit the lab report', exact: true })
      .waitFor();
    await page.getByRole('link', { name: 'Next week', exact: true }).click();
    await agenda
      .getByText('No deadlines on this date.', { exact: true })
      .waitFor();
    await page
      .getByRole('link', { name: 'Previous week', exact: true })
      .click();
    await agenda
      .getByRole('link', { name: 'Submit the lab report', exact: true })
      .waitFor();
    await page.setViewportSize({ width: 390, height: 844 });
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
      true,
    );
    await agenda
      .getByRole('link', { name: 'Submit the lab report', exact: true })
      .click();
    await page
      .getByRole('heading', { name: 'Submit the lab report', exact: true })
      .waitFor();
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});
