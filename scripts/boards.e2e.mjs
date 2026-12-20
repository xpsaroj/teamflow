import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chromium } from 'playwright';
import { web } from './test-client.mjs';

async function drag(page, handle, target, fraction = 0.5) {
  await handle.scrollIntoViewIfNeeded();
  await target.scrollIntoViewIfNeeded();
  const from = await handle.boundingBox();
  assert.ok(from);
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(
    from.x + from.width / 2 - 10,
    from.y + from.height / 2 + 4,
    { steps: 3 },
  );
  const to = await target.boundingBox();
  assert.ok(to);
  await page.mouse.move(to.x + to.width / 2, to.y + to.height * fraction, {
    steps: 14,
  });
  // The board can auto-scroll while dragging near the window edge.
  const current = await target.boundingBox();
  assert.ok(current);
  await page.mouse.move(
    current.x + current.width / 2,
    current.y + current.height * fraction,
  );
  await page.mouse.up();
}

async function apiTask(page, url, title, status) {
  const response = await page.request.post('/api' + url + '/tasks', {
    headers: { Origin: web, 'X-Teamflow-CSRF': '1' },
    data: { title, status },
  });
  assert.equal(response.status(), 201, await response.text());
  return (await response.json()).data;
}

test('Kanban dragging persists order, rejected moves roll back, and keyboard controls work at mobile width', async () => {
  const browser = await chromium.launch({ args: ['--no-proxy-server'] });
  try {
    const page = await browser.newPage({
      baseURL: web,
      viewport: { width: 1320, height: 1160 },
    });
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('/login?next=%2Fteams');
    await page.getByLabel('Email', { exact: true }).fill('sahana@example.test');
    await page
      .getByLabel('Password', { exact: true })
      .fill('Teamflow-Demo-2026!');
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await page
      .getByRole('link', { name: 'Campus Design Lab', exact: true })
      .click();
    await page
      .getByRole('navigation', { name: 'Team', exact: true })
      .getByRole('link', { name: 'Projects', exact: true })
      .click();
    await page.getByRole('link', { name: 'New project', exact: true }).click();
    await page.getByLabel('Project name').fill('Browser Kanban studio');
    await page
      .getByRole('button', { name: 'Create project', exact: true })
      .click();
    await page
      .getByRole('heading', { name: 'Browser Kanban studio', exact: true })
      .waitFor();
    const project = new URL(page.url()).pathname;
    const checklist = await apiTask(
      page,
      project,
      'Review the checklist',
      'TODO',
    );
    const brief = await apiTask(page, project, 'Write the brief', 'TODO');
    await apiTask(page, project, 'Collect references', 'BACKLOG');
    await page
      .getByRole('navigation', { name: 'Project', exact: true })
      .getByRole('link', { name: 'Board', exact: true })
      .click();
    await page
      .getByRole('heading', { name: 'Kanban board', exact: true })
      .waitFor();

    const toDo = page.getByRole('list', { name: 'To do cards', exact: true });
    const active = page.getByRole('list', {
      name: 'In progress cards',
      exact: true,
    });
    const dragBrief = page.getByRole('button', {
      name: 'Drag Write the brief',
      exact: true,
    });
    const checklistCard = page.locator('[data-task-id="' + checklist.id + '"]');
    if (process.env.BOARD_SCREENSHOT)
      await page.screenshot({
        path: process.env.BOARD_SCREENSHOT,
        fullPage: true,
      });
    const firstMove = page.waitForResponse(
      (response) =>
        response.request().method() === 'PATCH' &&
        response.url().endsWith('/board/tasks/' + brief.id),
    );
    await drag(page, dragBrief, checklistCard, 0.25);
    assert.deepEqual((await firstMove).request().postDataJSON(), {
      sourceStatus: 'TODO',
      targetStatus: 'TODO',
      anchorId: checklist.id,
      placement: 'before',
    });
    await page
      .getByText('Moved Write the brief in To do.', { exact: true })
      .waitFor();
    assert.deepEqual(await toDo.getByRole('link').allTextContents(), [
      'Write the brief',
      'Review the checklist',
    ]);

    await drag(page, dragBrief, page.locator('[data-drop-end="IN_PROGRESS"]'));
    await page
      .getByText('Moved Write the brief in In progress.', { exact: true })
      .waitFor();
    await page.reload();
    await active
      .getByRole('link', { name: 'Write the brief', exact: true })
      .waitFor();
    assert.deepEqual(await toDo.getByRole('link').allTextContents(), [
      'Review the checklist',
    ]);

    let release;
    const intercepted = new Promise((resolve) => {
      release = resolve;
    });
    await page.route('**/board/tasks/' + brief.id, async (route) => {
      await intercepted;
      await route.fulfill({
        status: 409,
        contentType: 'application/json',
        body: JSON.stringify({
          message: 'Test conflict: the card moved in another session.',
        }),
      });
    });
    try {
      await drag(page, dragBrief, page.locator('[data-drop-end="IN_REVIEW"]'));
      await page
        .getByRole('list', { name: 'In review cards', exact: true })
        .getByRole('link', { name: 'Write the brief', exact: true })
        .waitFor();
    } finally {
      release();
    }
    await page
      .getByRole('alert')
      .getByText('Test conflict: the card moved in another session.')
      .waitFor();
    await active
      .getByRole('link', { name: 'Write the brief', exact: true })
      .waitFor();
    await page.unroute('**/board/tasks/' + brief.id);

    await page
      .getByRole('button', { name: 'Manage columns', exact: true })
      .click();
    const settings = page.getByRole('dialog', { name: 'Manage columns' });
    const name = settings.getByLabel('In review column name', { exact: true });
    await name.fill('Peer review');
    await name
      .locator('..')
      .getByRole('button', { name: 'Rename', exact: true })
      .click();
    await settings.getByText('Column renamed.', { exact: true }).waitFor();
    await settings
      .getByRole('button', {
        name: 'Move Peer review column left',
        exact: true,
      })
      .click();
    await settings.getByText('Columns reordered.', { exact: true }).waitFor();
    await page.keyboard.press('Escape');
    await settings.waitFor({ state: 'hidden' });
    await page.reload();
    await page
      .getByRole('heading', { name: 'Peer review', exact: true })
      .waitFor();
    assert.deepEqual(
      await page.locator('[data-column-status] h3').allTextContents(),
      ['Backlog', 'To do', 'Peer review', 'In progress', 'Done'],
    );

    await page.setViewportSize({ width: 390, height: 844 });
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
      true,
    );
    const columns = page.getByRole('region', { name: 'Board columns' });
    await page
      .getByRole('combobox', { name: 'Jump to column' })
      .selectOption({ label: 'Done' });
    assert.ok(await columns.evaluate((element) => element.scrollLeft > 0));
    assert.equal(
      await page
        .locator('[data-column-status="DONE"]')
        .evaluate((element) => element === document.activeElement),
      true,
    );
    const move = page
      .locator('[data-task-id="' + brief.id + '"]')
      .locator('summary');
    await move.focus();
    await page.keyboard.press('Enter');
    const card = page.locator('[data-task-id="' + brief.id + '"]');
    await card
      .getByRole('combobox', { name: 'Move to column' })
      .selectOption('DONE');
    await card.getByRole('button', { name: 'Move card', exact: true }).focus();
    await page.keyboard.press('Enter');
    await page
      .getByText('Moved Write the brief in Done.', { exact: true })
      .waitFor();
    const filters = page.getByRole('button', {
      name: 'Search and filter',
      exact: true,
    });
    assert.equal(await filters.getAttribute('aria-expanded'), 'false');
    await filters.click();
    await page
      .getByLabel('Search board', { exact: true })
      .fill('Write the brief');
    await page
      .getByRole('button', { name: 'Apply filters', exact: true })
      .click();
    await page.waitForURL(
      (url) => url.searchParams.get('search') === 'Write the brief',
    );
    const done = page.getByRole('list', { name: 'Done cards', exact: true });
    await done
      .getByRole('link', { name: 'Write the brief', exact: true })
      .click();
    await page
      .getByRole('heading', { name: 'Write the brief', exact: true })
      .waitFor();
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});
