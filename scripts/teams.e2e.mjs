import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chromium } from 'playwright';
import { email, messageLink, web } from './test-client.mjs';

const password = 'A long browser invitation password';

async function register(page, address, name) {
  await page
    .getByRole('heading', { name: 'Create an account', exact: true })
    .waitFor();
  await page.getByLabel('Name', { exact: true }).fill(name);
  await page.getByLabel('Email', { exact: true }).fill(address);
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

test('team admins and invitees complete invitation workflows from the browser through Mailpit', async () => {
  const browser = await chromium.launch({ args: ['--no-proxy-server'] });
  try {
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
    await admin
      .getByRole('button', { name: 'Create team', exact: true })
      .click();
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
      .getByText(
        'Continue with the email address that received the invitation.',
      )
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
