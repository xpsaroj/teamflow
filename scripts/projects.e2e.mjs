import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chromium } from 'playwright';
import { web } from './test-client.mjs';

test('project cards, progress, member assignment and archive controls work in the browser', async () => {
  const browser = await chromium.launch({ args: ['--no-proxy-server'] });
  try {
    const page = await browser.newPage({
      baseURL: web,
      viewport: { width: 1440, height: 900 },
    });
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('/login?next=%2Fteams', { waitUntil: 'networkidle' });
    await page.getByLabel('Email', { exact: true }).fill('sahana@example.test');
    await page
      .getByLabel('Password', { exact: true })
      .fill('Teamflow-Demo-2026!');
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await page
      .getByRole('link', { name: 'Campus Design Lab', exact: true })
      .click();
    const teamNav = page.getByRole('navigation', { name: 'Team', exact: true });
    const teamHeading = page.getByRole('heading', {
      name: 'Campus Design Lab',
      exact: true,
    });
    const teamTrail = page.getByRole('navigation', {
      name: 'Team breadcrumb',
      exact: true,
    });
    await teamTrail.waitFor();
    const teamPath = new URL(page.url()).pathname;
    assert.equal(
      await teamTrail.locator('[aria-current="page"]').textContent(),
      'Campus Design Lab',
    );
    const originalTeamHeading = await teamHeading.elementHandle();
    const originalTeamNav = await teamNav.elementHandle();
    await teamNav.getByRole('link', { name: 'Projects', exact: true }).click();
    const projectLink = page.getByRole('link', {
      name: 'Library Wayfinding',
      exact: true,
    });
    await projectLink.waitFor();
    assert.equal(
      await teamTrail.locator('[aria-current="page"]').textContent(),
      'Projects',
    );
    assert.equal(
      await teamTrail
        .getByRole('link', { name: 'Campus Design Lab' })
        .getAttribute('href'),
      teamPath,
    );
    assert.equal(
      await teamTrail
        .getByRole('link', { name: 'All teams' })
        .getAttribute('href'),
      '/teams',
    );
    assert.ok(
      await originalTeamHeading.evaluate((element) => element.isConnected),
    );
    assert.ok(await originalTeamNav.evaluate((element) => element.isConnected));
    const boardPath = (await projectLink.getAttribute('href')) + '/board';
    let releaseBoard;
    const boardGate = new Promise((resolve) => {
      releaseBoard = resolve;
    });
    let beginBoard;
    const boardStarted = new Promise((resolve) => {
      beginBoard = resolve;
    });
    const isBoard = (url) => url.pathname === boardPath;
    await page.route(isBoard, async (route) => {
      beginBoard();
      await boardGate;
      await route.continue();
    });
    // Clicking the card body opens the same project as its title.
    await page.getByRole('article').filter({ has: projectLink }).click();
    const progress = page
      .getByRole('region', { name: 'Project task progress' })
      .getByRole('progressbar', { name: 'Task completion' });
    await progress.waitFor();
    const breadcrumb = page.getByRole('navigation', {
      name: 'Project breadcrumb',
      exact: true,
    });
    assert.equal(
      await breadcrumb
        .getByRole('link', { name: 'All teams', exact: true })
        .getAttribute('href'),
      '/teams',
    );
    assert.equal(
      await breadcrumb
        .getByRole('link', { name: 'Campus Design Lab', exact: true })
        .getAttribute('href'),
      boardPath.split('/projects/')[0],
    );
    assert.equal(await progress.getAttribute('aria-valuenow'), '20');
    assert.equal(
      await progress.getAttribute('aria-valuetext'),
      '1 of 5 tasks complete',
    );

    if (process.env.PROJECT_SCREENSHOT)
      await page.screenshot({
        path: process.env.PROJECT_SCREENSHOT,
        fullPage: true,
      });
    const projectNav = page.getByRole('navigation', {
      name: 'Project',
      exact: true,
    });
    const header = page.locator('[data-project-header]');
    async function headerGeometry() {
      const { x, y, width } = await header.boundingBox();
      return { x, y, width };
    }
    const overviewGeometry = await headerGeometry();
    const originalHeader = await header.elementHandle();
    const originalProjectNav = await projectNav.elementHandle();
    try {
      await projectNav
        .getByRole('link', { name: 'Board', exact: true })
        .click();
      await boardStarted;
      assert.ok(
        await originalHeader.evaluate((element) => element.isConnected),
      );
      assert.ok(
        await originalProjectNav.evaluate((element) => element.isConnected),
      );
      assert.equal(
        await page
          .getByRole('heading', { name: 'Library Wayfinding', exact: true })
          .isVisible(),
        true,
      );
    } finally {
      releaseBoard();
    }
    const columns = page.getByRole('region', { name: 'Board columns' });
    await columns.waitFor();
    assert.ok(await originalHeader.evaluate((element) => element.isConnected));
    assert.ok(
      await originalProjectNav.evaluate((element) => element.isConnected),
    );
    await page.unroute(isBoard);
    assert.deepEqual(await headerGeometry(), overviewGeometry);
    assert.equal(
      await columns.evaluate(
        (element) => element.scrollWidth <= element.clientWidth,
      ),
      true,
      'all five columns fit in the wide project workspace',
    );
    await projectNav.getByRole('link', { name: 'Tasks', exact: true }).click();
    await projectNav
      .getByRole('link', { name: 'Tasks', exact: true })
      .and(page.locator('[aria-current=page]'))
      .waitFor();
    assert.deepEqual(await headerGeometry(), overviewGeometry);
    await projectNav
      .getByRole('link', { name: 'Overview', exact: true })
      .click();
    await progress.waitFor();
    assert.ok(await originalHeader.evaluate((element) => element.isConnected));
    await page.setViewportSize({ width: 390, height: 844 });
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
      true,
      'the project overview fits a mobile viewport',
    );
    await page.getByRole('link', { name: 'All projects', exact: true }).click();
    await page.getByRole('link', { name: 'New project', exact: true }).click();
    await page
      .getByRole('heading', { name: 'New project', exact: true })
      .waitFor();
    assert.equal(
      await teamTrail
        .getByRole('link', { name: 'All projects', exact: true })
        .getAttribute('href'),
      teamPath + '/projects',
    );
    await page.getByLabel('Project name').fill('Browser study group');
    await page
      .getByLabel('Description')
      .fill('Coordinate peer review and deliver the final report.');
    await page.getByLabel('Start date').fill('2027-01-01');
    await page.getByLabel('Deadline').fill('2027-01-30');
    await page.getByLabel('Status', { exact: true }).selectOption('ACTIVE');
    await page
      .getByRole('button', { name: 'Create project', exact: true })
      .click();
    await page
      .getByRole('heading', { name: 'Browser study group', exact: true })
      .waitFor();
    await page.getByRole('link', { name: 'View members', exact: true }).click();
    await page
      .getByRole('heading', { name: 'Add team members', exact: true })
      .waitFor();
    await page.getByLabel('Find a team member').fill('Tashi');
    await page.getByRole('button', { name: 'Search', exact: true }).click();
    await page.waitForURL((url) => url.searchParams.get('search') === 'Tashi');
    await page.getByRole('button', { name: 'Add Tashi Lama' }).click();
    await page
      .getByRole('heading', { name: 'Project members (2)', exact: true })
      .waitFor();

    await page
      .getByRole('link', { name: 'Project settings', exact: true })
      .click();
    await page
      .getByRole('button', { name: 'Archive project', exact: true })
      .click();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Archive project', exact: true })
      .click();
    await page
      .getByRole('button', { name: 'Restore project', exact: true })
      .waitFor();
    await page.getByRole('link', { name: 'All projects', exact: true }).click();
    await page.waitForURL((url) => url.searchParams.get('view') === 'archived');
    await page
      .getByRole('link', { name: 'Browser study group', exact: true })
      .click();
    await page
      .getByRole('link', { name: 'Project settings', exact: true })
      .click();
    await page
      .getByRole('button', { name: 'Restore project', exact: true })
      .click();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Restore project', exact: true })
      .click();
    await page
      .getByRole('heading', { name: 'Edit project', exact: true })
      .waitFor();
    assert.equal(
      await page.getByLabel('Status', { exact: true }).inputValue(),
      'ACTIVE',
    );
    await page.context().clearCookies({ name: 'teamflow-access' });
    await page.goto(boardPath);
    await page.getByRole('region', { name: 'Board columns' }).waitFor();
    assert.equal(new URL(page.url()).pathname, boardPath);

    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});
