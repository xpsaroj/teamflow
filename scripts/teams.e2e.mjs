import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chromium } from 'playwright';
import { drag, email, messageLink, openSignup, web } from './test-client.mjs';

const password = 'A long browser invitation password';

async function register(page, address, name) {
  await page
    .getByRole('heading', { name: 'Create an account', exact: true })
    .waitFor();
  if (!new URL(page.url()).searchParams.has('next'))
    await openSignup(page, address);
  await page.getByLabel('Name', { exact: true }).fill(name);
  assert.equal(
    await page.getByLabel('Email', { exact: true }).inputValue(),
    address,
  );
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page
    .getByRole('button', { name: 'Create account', exact: true })
    .click();
}

async function go(page, link, heading) {
  await page.getByRole('link', { name: link, exact: true }).click();
  await page.getByRole('heading', { name: heading, exact: true }).waitFor();
}

async function send(page, address, role) {
  await page.getByLabel('Email address', { exact: true }).fill(address);
  if (role) await page.getByLabel('Invitation role').selectOption(role);
  await page.getByRole('button', { name: 'Send invitation' }).click();
  await page
    .getByRole('status')
    .filter({ hasText: 'Invitation queued for email delivery.' })
    .waitFor();
}

async function invitedTeam(browser) {
  const sender = await browser.newContext({ baseURL: web });
  const admin = await sender.newPage();
  await admin.goto('/register', { waitUntil: 'networkidle' });
  await register(admin, email(), 'Studio Admin');
  await admin
    .getByRole('heading', { name: 'Dashboard', exact: true })
    .waitFor();
  await go(admin, 'Teams', 'Teams');
  await admin.getByLabel('Team name').fill('Campus Research Lab');
  await admin
    .getByLabel('Description')
    .fill('Plan work for the campus research project.');
  await admin.getByRole('button', { name: 'Create team', exact: true }).click();
  await admin
    .getByRole('heading', { name: 'Campus Research Lab', exact: true })
    .waitFor();
  const teamUrl = new URL(admin.url());
  assert.match(teamUrl.pathname, /^\/teams\/[a-f0-9-]{36}$/);

  await go(admin, 'Invitations', 'Pending invitations');
  const firstAddress = email();
  await send(admin, firstAddress, 'PROJECT_MANAGER');
  await admin.getByText(firstAddress, { exact: true }).waitFor();
  const firstLink = await messageLink(firstAddress, '/invitations');

  const recipientContext = await browser.newContext({
    baseURL: web,
    viewport: { width: 390, height: 850 },
  });
  const recipient = await recipientContext.newPage();
  await recipient.goto(firstLink.href);
  await recipient
    .getByText('Continue with the email address that received the invitation.')
    .waitFor();
  assert.equal(new URL(recipient.url()).hash, '');
  await go(recipient, 'Create an account', 'Create an account');
  await register(recipient, firstAddress, 'Project Manager');
  await recipient.getByRole('button', { name: 'Accept invitation' }).click();
  await recipient
    .getByRole('heading', { name: 'Campus Research Lab', exact: true })
    .waitFor();
  await go(recipient, 'Members', 'Members (2)');
  await recipient
    .getByRole('heading', { name: 'Project Manager', exact: true })
    .waitFor();
  assert.equal(
    await recipient.getByRole('link', { name: 'Team settings' }).count(),
    0,
  );

  return { admin, recipient, recipientContext, firstLink, firstAddress };
}

test('team admins and invitees complete invitation workflows from the browser through Mailpit', async () => {
  const browser = await chromium.launch({ args: ['--no-proxy-server'] });
  try {
    const { admin, recipientContext, firstLink } = await invitedTeam(browser);
    const repeatPage = await recipientContext.newPage();
    await repeatPage.goto(firstLink.href);
    await repeatPage
      .getByRole('alert')
      .filter({ hasText: 'no longer active' })
      .waitFor();

    const secondAddress = email();
    const existingContext = await browser.newContext({ baseURL: web });
    const existing = await existingContext.newPage();
    await existing.goto('/register', { waitUntil: 'networkidle' });
    await register(existing, secondAddress, 'Existing Student');
    await existing
      .getByRole('heading', { name: 'Dashboard', exact: true })
      .waitFor();
    await send(admin, secondAddress, 'TEAM_MEMBER');
    const secondLink = await messageLink(secondAddress, '/invitations');
    await repeatPage.goto(secondLink.href);
    await repeatPage
      .getByRole('button', { name: 'Use a different account' })
      .click();
    const switchDialog = repeatPage.getByRole('dialog', {
      name: 'Use a different account',
    });
    await switchDialog.getByRole('button', { name: 'Cancel' }).click();
    assert.equal((await repeatPage.request.get('/api/auth/me')).status(), 200);
    await repeatPage
      .getByRole('button', { name: 'Use a different account' })
      .click();
    await switchDialog
      .getByRole('button', { name: 'Sign out', exact: true })
      .click();
    await repeatPage.waitForURL(
      (url) =>
        url.pathname === '/login' &&
        url.searchParams.get('next') === '/invitations',
    );
    await existing.goto(secondLink.href);
    await existing.getByRole('button', { name: 'Decline invitation' }).click();
    const decline = existing.getByRole('dialog', {
      name: 'Decline invitation',
    });
    await decline.getByRole('button', { name: 'Cancel' }).click();
    await existing.getByRole('button', { name: 'Decline invitation' }).click();
    await decline.getByRole('button', { name: 'Decline invitation' }).click();
    await existing
      .getByRole('status')
      .filter({ hasText: 'Invitation declined.' })
      .waitFor();
    await go(admin, 'Members', 'Members (2)');
    const member = admin.getByRole('listitem').filter({
      has: admin.getByRole('heading', {
        name: 'Project Manager',
        exact: true,
      }),
    });
    await member.getByRole('combobox').selectOption('TEAM_MEMBER');
    await member.getByRole('button', { name: 'Save role' }).click();
    await member
      .getByRole('dialog', { name: 'Save role' })
      .getByRole('button', { name: 'Change role' })
      .click();
    await member.getByText('Team role updated.', { exact: true }).waitFor();
    assert.equal(
      await admin
        .getByRole('heading', { name: 'Existing Student', exact: true })
        .count(),
      0,
    );
  } finally {
    await browser.close();
  }
});

test('invited student follows an assigned task from the board to the calendar and signs back in', async () => {
  const browser = await chromium.launch({ args: ['--no-proxy-server'] });
  try {
    const { admin, recipient, firstAddress } = await invitedTeam(browser);
    await admin
      .getByRole('navigation', { name: 'Team', exact: true })
      .getByRole('link', { name: 'Projects', exact: true })
      .click();
    await go(admin, 'New project', 'New project');
    await admin.getByLabel('Project name').fill('Campus survey');
    await admin
      .getByRole('button', { name: 'Create project', exact: true })
      .click();
    await admin
      .getByRole('link', { name: 'View members', exact: true })
      .click();
    await admin
      .getByRole('button', { name: 'Add Project Manager', exact: true })
      .click();
    await admin
      .getByRole('heading', { name: 'Project members (2)', exact: true })
      .waitFor();
    const projectNav = admin.getByRole('navigation', {
      name: 'Project',
      exact: true,
    });
    await projectNav.getByRole('link', { name: 'Tasks', exact: true }).click();
    await go(admin, 'New task', 'New task');
    const title = 'Review survey questions';
    const due = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    await admin.getByLabel('Task title', { exact: true }).fill(title);
    await admin
      .getByRole('combobox', { name: 'Status', exact: true })
      .selectOption('TODO');
    await admin.getByLabel('Due date', { exact: true }).fill(due);
    await admin
      .getByRole('checkbox', { name: 'Project Manager', exact: true })
      .check();
    await admin
      .getByRole('button', { name: 'Create task', exact: true })
      .click();
    await admin.getByRole('heading', { name: title, exact: true }).waitFor();
    await projectNav.getByRole('link', { name: 'Board', exact: true }).click();
    await drag(
      admin,
      admin.getByRole('button', { name: 'Drag ' + title }),
      admin.locator('[data-drop-end="IN_PROGRESS"]'),
    );
    await admin
      .getByText('Moved ' + title + ' in In progress.', { exact: true })
      .waitFor();
    await admin.reload();
    await admin
      .getByRole('list', { name: 'In progress cards' })
      .getByRole('link', { name: title })
      .click();
    await admin
      .getByRole('textbox', { name: 'Write a comment' })
      .fill('Please check question two @Project');
    await admin
      .getByRole('button', { name: 'Project Manager ' + firstAddress })
      .click();
    await admin
      .getByRole('button', { name: 'Post comment', exact: true })
      .click();
    await admin.waitForURL((url) => url.hash.startsWith('#comment-'));
    const hash = new URL(admin.url()).hash;
    await recipient.setViewportSize({ width: 1280, height: 920 });
    await recipient.goto('/notifications');
    await recipient
      .locator('a[href$="' + hash + '"]')
      .filter({ hasText: 'You were mentioned in a comment' })
      .click();
    await recipient
      .locator(hash)
      .getByText('@Project Manager', { exact: true })
      .waitFor();
    await recipient.goto('/dashboard');
    for (const stat of [
      'totalProjects',
      'assignedTasks',
      'upcomingDeadlines',
    ]) {
      assert.equal(
        await recipient.locator('[data-stat="' + stat + '"]').textContent(),
        '1',
        stat,
      );
    }
    await recipient.goto('/calendar?view=month&date=' + due);
    await recipient
      .locator('#agenda')
      .getByRole('link', { name: title, exact: true })
      .waitFor();
    await recipient
      .getByRole('combobox', { name: 'Quick theme' })
      .selectOption('dark');
    await recipient.locator('html[data-theme="dark"]').waitFor();
    await recipient
      .getByRole('button', { name: 'Sign out', exact: true })
      .click();
    await recipient
      .getByRole('dialog', { name: 'Sign out', exact: true })
      .getByRole('button', { name: 'Sign out', exact: true })
      .click();
    await recipient
      .getByRole('heading', { name: 'Sign in', exact: true })
      .waitFor();
    await recipient.getByLabel('Email', { exact: true }).fill(firstAddress);
    await recipient.getByLabel('Password', { exact: true }).fill(password);
    await recipient
      .getByRole('button', { name: 'Sign in', exact: true })
      .click();
    await recipient
      .getByRole('heading', { name: 'Dashboard', exact: true })
      .waitFor();
    assert.equal(
      await recipient.locator('html').getAttribute('data-theme'),
      'dark',
    );
    assert.equal(
      await recipient.locator('[data-stat="assignedTasks"]').textContent(),
      '1',
    );
  } finally {
    await browser.close();
  }
});
