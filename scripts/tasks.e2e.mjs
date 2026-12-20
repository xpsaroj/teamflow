import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chromium } from 'playwright';
import { web } from './test-client.mjs';

test('task screens support creation, editing, assignment, checklists, files and filters at mobile and desktop widths', async () => {
  const browser = await chromium.launch({ args: ['--no-proxy-server'] });
  try {
    const page = await browser.newPage({
      baseURL: web,
      viewport: { width: 1200, height: 900 },
    });
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('/login?next=%2Fteams');
    await page.getByLabel('Email', { exact: true }).fill('sahana@example.test');
    await page
      .getByLabel('Password', { exact: true })
      .fill('Teamflow-Demo-2026!');
    const login = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === '/api/auth/login' &&
        response.request().method() === 'POST',
    );
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    const signedIn = await login;
    assert.equal(signedIn.status(), 200, 'Sign-in request failed');
    await page.waitForURL('**/teams');
    await page
      .getByRole('link', { name: 'Campus Design Lab', exact: true })
      .click();
    await page
      .getByRole('navigation', { name: 'Team', exact: true })
      .getByRole('link', { name: 'Projects', exact: true })
      .click();
    await page.getByRole('link', { name: 'New project', exact: true }).click();
    await page
      .getByRole('heading', { name: 'New project', exact: true })
      .waitFor();
    await page.getByLabel('Project name').fill('Task workflow studio');
    await page
      .getByRole('button', { name: 'Create project', exact: true })
      .click();
    await page
      .getByRole('heading', { name: 'Task workflow studio', exact: true })
      .waitFor();
    await page.getByRole('link', { name: 'View members', exact: true }).click();
    await page
      .getByRole('button', { name: 'Add Tashi Lama', exact: true })
      .click();
    await page
      .getByRole('heading', { name: 'Project members (2)', exact: true })
      .waitFor();
    await page
      .getByRole('navigation', { name: 'Project', exact: true })
      .getByRole('link', { name: 'Tasks', exact: true })
      .click();
    await page.getByRole('link', { name: 'New task', exact: true }).click();
    await page
      .getByRole('heading', { name: 'New task', exact: true })
      .waitFor();
    await page
      .getByRole('button', { name: 'Create task', exact: true })
      .click();
    await page.getByText('Enter a task title', { exact: true }).waitFor();
    await page
      .getByLabel('Task title', { exact: true })
      .fill('Prepare a library field report');
    await page
      .getByLabel('Description', { exact: true })
      .fill('Gather feedback and add the final notes.');
    await page
      .getByRole('combobox', { name: 'Status', exact: true })
      .selectOption('TODO');
    await page
      .getByRole('combobox', { name: 'Priority', exact: true })
      .selectOption('HIGH');
    await page.getByLabel('Due date', { exact: true }).fill('2028-05-20');
    await page
      .getByRole('checkbox', { name: 'Tashi Lama', exact: true })
      .check();
    await page.getByText('Create a project label', { exact: true }).click();
    await page.getByLabel('Label name').fill('Field research');
    await page.getByRole('button', { name: 'Add label', exact: true }).click();
    await page
      .getByRole('checkbox', { name: 'Field research', exact: true })
      .waitFor();
    await page
      .getByRole('button', { name: 'Create task', exact: true })
      .click();
    await page
      .getByRole('heading', {
        name: 'Prepare a library field report',
        exact: true,
      })
      .waitFor();
    await page.getByText('Tashi Lama', { exact: true }).waitFor();

    if (process.env.TASK_SCREENSHOT)
      await page.screenshot({
        path: process.env.TASK_SCREENSHOT,
        fullPage: true,
      });
    await page.setViewportSize({ width: 390, height: 844 });
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
      true,
    );
    await page
      .getByLabel('Checklist name', { exact: true })
      .fill('Field visit');
    await page
      .getByRole('button', { name: 'Add checklist', exact: true })
      .click();
    await page
      .getByRole('heading', { name: 'Field visit', exact: true })
      .waitFor();
    await page
      .getByLabel('New checklist item', { exact: true })
      .fill('Ask about the entrance');
    await page.getByRole('button', { name: 'Add item', exact: true }).click();
    await page
      .getByRole('checkbox', { name: 'Ask about the entrance', exact: true })
      .click();
    await page.getByText('1 of 1 complete', { exact: true }).waitFor();
    await page
      .getByLabel('Choose an attachment', { exact: true })
      .setInputFiles({
        name: 'fieldnotes.txt',
        mimeType: 'text/plain',
        buffer: Buffer.from('Field notes for the library'),
      });
    await page
      .getByRole('button', { name: 'Upload file', exact: true })
      .click();
    await page
      .getByRole('link', { name: 'Download fieldnotes.txt', exact: true })
      .waitFor();
    await page.getByRole('link', { name: 'Add subtask', exact: true }).click();
    await page
      .getByRole('heading', { name: 'New subtask', exact: true })
      .waitFor();
    await page
      .getByLabel('Task title', { exact: true })
      .fill('Summarize the interviews');
    await page
      .getByRole('button', { name: 'Create task', exact: true })
      .click();
    await page
      .getByRole('heading', { name: 'Summarize the interviews', exact: true })
      .waitFor();
    await page
      .getByRole('link', {
        name: 'Prepare a library field report',
        exact: true,
      })
      .click();
    await page.getByRole('link', { name: 'Edit task', exact: true }).click();
    await page
      .getByRole('heading', { name: 'Edit task', exact: true })
      .waitFor();
    await page
      .getByRole('combobox', { name: 'Status', exact: true })
      .selectOption('DONE');
    await page.getByRole('button', { name: 'Save task', exact: true }).click();
    await page.getByText('completed the task').waitFor();
    await page.getByRole('link', { name: 'All tasks', exact: true }).click();
    await page
      .getByRole('searchbox', { name: 'Search tasks', exact: true })
      .fill('field report');
    await page
      .getByRole('combobox', { name: 'Status', exact: true })
      .selectOption('DONE');
    await page
      .getByRole('button', { name: 'Apply filters', exact: true })
      .click();
    await page
      .getByRole('link', {
        name: 'Prepare a library field report',
        exact: true,
      })
      .waitFor();
    await page.waitForURL(
      (url) => url.searchParams.get('search') === 'field report',
    );
    assert.equal(
      await page
        .getByRole('list', { name: 'Tasks', exact: true })
        .getByRole('listitem')
        .count(),
      1,
    );
    const report = page.getByRole('link', {
      name: 'Prepare a library field report',
      exact: true,
    });
    const reportPath = await report.getAttribute('href');
    await report.click();
    const deletion = page.getByRole('button', {
      name: 'Delete task',
      exact: true,
    });
    await deletion.click();
    const dialog = page.getByRole('dialog', {
      name: 'Delete task',
      exact: true,
    });
    await dialog.waitFor();
    const cancel = dialog.getByRole('button', { name: 'Cancel', exact: true });
    assert.ok(
      await cancel.evaluate((button) => button === document.activeElement),
    );
    await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'hidden' });
    assert.ok(
      await deletion.evaluate((button) => button === document.activeElement),
    );
    await deletion.click();
    await dialog
      .getByRole('button', { name: 'Delete task', exact: true })
      .click();
    await page.waitForURL('**/tasks');
    await report.waitFor({ state: 'hidden' });
    assert.equal((await page.request.get('/api' + reportPath)).status(), 404);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});
