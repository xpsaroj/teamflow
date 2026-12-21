import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chromium } from 'playwright';
import { web } from './test-client.mjs';

async function login(page, name, next) {
  await page.goto('/login?next=' + encodeURIComponent(next));
  await page.getByLabel('Email', { exact: true }).fill(name + '@example.test');
  await page
    .getByLabel('Password', { exact: true })
    .fill('Teamflow-Demo-2026!');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
}

test('project teammates collaborate in comments and follow mention links from the notification inbox', async () => {
  const browser = await chromium.launch({ args: ['--no-proxy-server'] });
  try {
    const author = await browser.newPage({
      baseURL: web,
      viewport: { width: 1200, height: 900 },
    });
    const errors = [];
    author.on('pageerror', (error) => errors.push(error.message));
    await login(author, 'aarav', '/teams');
    await author
      .getByRole('link', { name: 'Campus Design Lab', exact: true })
      .click();
    await author
      .getByRole('navigation', { name: 'Team', exact: true })
      .getByRole('link', { name: 'Projects', exact: true })
      .click();
    await author
      .getByRole('link', { name: 'Library Wayfinding', exact: true })
      .click();
    await author
      .getByRole('navigation', { name: 'Project', exact: true })
      .getByRole('link', { name: 'Tasks', exact: true })
      .click();
    await author
      .getByRole('link', {
        name: 'Summarize the observation notes',
        exact: true,
      })
      .click();
    const draft = author.getByRole('textbox', {
      name: 'Write a comment',
      exact: true,
    });
    await draft.waitFor();
    await draft.fill('Please review the browser discussion @Tashi');
    await author
      .getByRole('button', { name: 'Tashi Lama tashi@example.test' })
      .click();
    await author
      .getByRole('button', { name: 'Post comment', exact: true })
      .click();
    await author.waitForURL((url) => url.hash.startsWith('#comment-'));
    const id = new URL(author.url()).hash;
    const authored = author.locator(id);
    await authored.getByText('@Tashi Lama', { exact: true }).waitFor();
    if (process.env.DISCUSSION_SCREENSHOT)
      await author.screenshot({
        path: process.env.DISCUSSION_SCREENSHOT,
        fullPage: true,
      });

    const recipient = await browser.newPage({
      baseURL: web,
      viewport: { width: 390, height: 844 },
    });
    recipient.on('pageerror', (error) => errors.push(error.message));
    await login(recipient, 'tashi', '/notifications');
    await recipient
      .getByRole('heading', { name: 'Notifications', exact: true })
      .waitFor();
    await recipient.setViewportSize({ width: 1120, height: 750 });
    const sidebar = recipient.getByRole('complementary', {
      name: 'Workspace sidebar',
    });
    await sidebar.getByRole('button', { name: 'Collapse sidebar' }).click();
    const bell = sidebar.getByRole('link', {
      name: /^Notifications, \d+ unread$/,
    });
    await bell.waitFor();
    const count = bell.getByText(/^\d+\+?$/);
    await count.waitFor();
    const badge = await count.boundingBox();
    assert.ok(
      badge.x >= 0 &&
        badge.x + badge.width <= (await sidebar.boundingBox()).width,
    );
    await recipient.setViewportSize({ width: 390, height: 844 });
    const menu = recipient.getByRole('button', {
      name: 'Workspace menu',
      exact: true,
    });
    const drawer = recipient.getByRole('dialog', {
      name: 'Workspace menu',
      exact: true,
    });
    await menu.click();
    await drawer
      .getByRole('link', { name: /^Notifications, \d+ unread$/ })
      .waitFor();
    await drawer.getByRole('button', { name: 'Close workspace menu' }).click();
    const entry = recipient.locator('a[href$="' + id + '"]');
    await entry.waitFor();
    assert.equal(await entry.textContent(), 'You were mentioned in a comment');
    assert.equal(
      await recipient.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
      true,
    );
    await entry.click();
    await recipient
      .locator(id)
      .getByText('@Tashi Lama', { exact: true })
      .waitFor();
    assert.equal(
      await recipient
        .locator(id)
        .getByRole('button', { name: 'Edit comment', exact: true })
        .count(),
      0,
    );
    await menu.click();
    await drawer.getByRole('link', { name: /Notifications/ }).click();
    const row = recipient
      .locator('li')
      .filter({ has: recipient.locator('a[href$="' + id + '"]') });
    await row
      .getByRole('button', { name: 'Mark as read', exact: true })
      .click();
    await row
      .getByRole('button', { name: 'Mark as read', exact: true })
      .waitFor({ state: 'hidden' });
    await recipient
      .getByRole('button', { name: 'Mark all as read', exact: true })
      .click();
    await recipient
      .getByRole('dialog', { name: 'Mark all as read' })
      .getByRole('button', { name: 'Mark all as read' })
      .click();
    await recipient
      .getByRole('button', { name: 'Mark all as read', exact: true })
      .waitFor({ state: 'hidden' });
    await menu.click();
    await drawer
      .getByRole('link', { name: 'Notifications', exact: true })
      .waitFor();
    await drawer.getByRole('button', { name: 'Close workspace menu' }).click();
    await recipient
      .getByRole('navigation', { name: 'Notification filter', exact: true })
      .getByRole('link', { name: 'Unread', exact: true })
      .click();
    await recipient.getByText('You’re caught up.', { exact: true }).waitFor();

    await authored
      .getByRole('button', { name: 'Edit comment', exact: true })
      .click();
    await authored
      .getByRole('textbox', { name: 'Edit comment', exact: true })
      .fill('Treat <strong>this note</strong> as plain text.');
    await authored
      .getByRole('button', { name: 'Save comment', exact: true })
      .click();
    await authored
      .getByText('Treat <strong>this note</strong> as plain text.', {
        exact: true,
      })
      .waitFor();
    assert.equal(await authored.locator('strong').count(), 0);
    await authored
      .getByRole('button', { name: 'Delete comment', exact: true })
      .click();
    await authored
      .getByRole('dialog')
      .getByRole('button', { name: 'Delete comment', exact: true })
      .click();
    await authored.waitFor({ state: 'hidden' });
    await author.getByText('deleted a comment').waitFor();
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});
