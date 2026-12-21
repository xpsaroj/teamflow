import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chromium } from 'playwright';
import { api, web } from './test-client.mjs';

async function appearance(page, preference, scheme) {
  await page.waitForFunction(
    ([theme, expected]) => {
      const root = document.documentElement;
      const background = getComputedStyle(root).backgroundColor;
      return (
        root.dataset.theme === theme &&
        background ===
          (expected === 'dark' ? 'rgb(16, 17, 20)' : 'rgb(246, 247, 249)')
      );
    },
    [preference, scheme],
  );
}

async function assertNoHorizontalOverflow(page) {
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  );
}

test('theme follows the system and saved themes apply before JavaScript runs', async () => {
  const browser = await chromium.launch({ args: ['--no-proxy-server'] });
  try {
    const page = await browser.newPage({ baseURL: web, colorScheme: 'dark' });
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('/login');
    await appearance(page, 'system', 'dark');
    await page.emulateMedia({ colorScheme: 'light' });
    await appearance(page, 'system', 'light');

    const theme = page.getByRole('combobox', { name: 'Quick theme' });
    await theme.selectOption('dark');
    await appearance(page, 'dark', 'dark');
    await page.reload();
    await appearance(page, 'dark', 'dark');

    const noScript = await browser.newContext({
      baseURL: web,
      javaScriptEnabled: false,
      colorScheme: 'light',
      storageState: await page.context().storageState(),
    });
    const initialPage = await noScript.newPage();
    await initialPage.goto('/register');
    assert.equal(
      await initialPage.locator('html').getAttribute('data-theme'),
      'dark',
    );
    assert.equal(
      await initialPage
        .locator('html')
        .evaluate((element) => getComputedStyle(element).backgroundColor),
      'rgb(16, 17, 20)',
    );
    await noScript.close();

    await page.emulateMedia({ colorScheme: 'dark' });
    await theme.selectOption('light');
    await appearance(page, 'light', 'light');
    await theme.selectOption('system');
    await appearance(page, 'system', 'dark');
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});

test('mobile workspace exposes skip navigation, form errors, appearance settings and empty states', async () => {
  const browser = await chromium.launch({ args: ['--no-proxy-server'] });
  try {
    const page = await browser.newPage({
      baseURL: web,
      viewport: { width: 360, height: 800 },
      colorScheme: 'light',
    });
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('/register');
    await page.keyboard.press('Tab');
    assert.equal(await page.locator(':focus').textContent(), 'Skip to content');
    await page.keyboard.press('Enter');
    assert.equal(
      await page.locator(':focus').getAttribute('id'),
      'main-content',
    );

    const create = page.getByRole('button', {
      name: 'Create account',
      exact: true,
    });
    await page
      .getByText('Use at least 15 characters.', { exact: true })
      .waitFor();
    await create.click();
    const name = page.getByLabel('Name', { exact: true });
    await page.waitForFunction(
      () =>
        document.getElementById('name')?.getAttribute('aria-invalid') ===
        'true',
    );
    assert.equal(await name.getAttribute('aria-describedby'), 'name-error');
    await name.fill('Mobile theme tester');
    await page
      .getByLabel('Email', { exact: true })
      .fill(`appearance-${crypto.randomUUID()}@example.test`);
    const password = page.getByLabel('Password', { exact: true });
    await password.fill('Teamflow-Appearance-2026!');
    assert.equal(await password.getAttribute('type'), 'password');
    await page
      .getByRole('button', { name: 'Show password', exact: true })
      .click();
    assert.equal(await password.getAttribute('type'), 'text');
    await page
      .getByRole('button', { name: 'Hide password', exact: true })
      .click();
    assert.equal(await password.getAttribute('type'), 'password');
    assert.equal(await password.inputValue(), 'Teamflow-Appearance-2026!');
    await create.click();
    await page
      .getByRole('heading', { name: 'Dashboard', exact: true })
      .waitFor();
    const menu = page.getByRole('button', {
      name: 'Workspace menu',
      exact: true,
    });
    const drawer = page.getByRole('dialog', {
      name: 'Workspace menu',
      exact: true,
    });
    await drawer.waitFor({ state: 'hidden' });
    await menu.click();
    const navigation = drawer.getByRole('navigation', {
      name: 'Workspace',
      exact: true,
    });
    assert.equal(
      await navigation
        .getByRole('link', { name: 'Dashboard', exact: true })
        .getAttribute('aria-current'),
      'page',
    );
    for (const link of await navigation.getByRole('link').all()) {
      const bounds = await link.boundingBox();
      assert.ok(bounds && bounds.x >= 0 && bounds.x + bounds.width <= 360);
    }
    await assertNoHorizontalOverflow(page);

    await navigation
      .getByRole('link', { name: 'Settings', exact: true })
      .click();
    await drawer.waitFor({ state: 'hidden' });
    await page
      .getByRole('heading', { name: 'Appearance', exact: true })
      .waitFor();
    await page
      .getByRole('combobox', { name: 'Color theme', exact: true })
      .selectOption('dark');
    await appearance(page, 'dark', 'dark');
    await menu.click();
    assert.equal(
      await drawer.getByRole('combobox', { name: 'Quick theme' }).inputValue(),
      'dark',
    );
    await page.keyboard.press('Escape');
    await drawer.waitFor({ state: 'hidden' });
    assert.equal(
      await menu.evaluate((element) => document.activeElement === element),
      true,
    );
    await menu.click();
    await assertNoHorizontalOverflow(page);

    await navigation.getByRole('link', { name: 'Teams', exact: true }).click();
    await page.getByText('No teams on this page', { exact: true }).waitFor();
    await appearance(page, 'dark', 'dark');
    await assertNoHorizontalOverflow(page);
    await page.route('**/api/teams', async (route) => {
      await route.fulfill({
        status: 503,
        json: {
          success: false,
          message: 'Team service is temporarily unavailable.',
        },
      });
    });
    await page.getByLabel('Team name', { exact: true }).fill('An unsaved team');
    await page
      .getByRole('button', { name: 'Create team', exact: true })
      .click();
    await page
      .getByRole('alert')
      .filter({ hasText: 'Team service is temporarily unavailable.' })
      .waitFor();
    assert.equal(
      await page.getByLabel('Team name', { exact: true }).inputValue(),
      'An unsaved team',
    );
    await page.unroute('**/api/teams');
    await menu.click();
    const signOut = drawer.getByRole('button', {
      name: 'Sign out',
      exact: true,
    });
    const prompt = page.getByRole('dialog', { name: 'Sign out', exact: true });
    await signOut.click();
    await prompt.waitFor();
    assert.ok(
      await prompt
        .getByRole('button', { name: 'Cancel' })
        .evaluate((button) => button === document.activeElement),
    );
    await page.keyboard.press('Escape');
    await prompt.waitFor({ state: 'hidden' });
    assert.ok(
      await signOut.evaluate((button) => button === document.activeElement),
    );
    await page.keyboard.press('Escape');
    await drawer.waitFor({ state: 'hidden' });
    assert.equal(
      await page.getByLabel('Team name', { exact: true }).inputValue(),
      'An unsaved team',
    );
    await menu.click();
    await signOut.click();
    await prompt.getByRole('button', { name: 'Sign out', exact: true }).click();
    await page.getByRole('heading', { name: 'Sign in', exact: true }).waitFor();
    await appearance(page, 'dark', 'dark');
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});

test('the public site renders and a returning signed-in visitor reaches the dashboard', async () => {
  const browser = await chromium.launch({ args: ['--no-proxy-server'] });
  try {
    const page = await browser.newPage({
      baseURL: web,
      viewport: { width: 390, height: 840 },
    });
    await page.goto('/');
    await page
      .getByRole('heading', { name: 'Group work, less guesswork.' })
      .waitFor();
    assert.equal(
      await page.evaluate(
        async () =>
          (await document.fonts.load('italic 500 32px Fraunces')).length,
      ),
      1,
    );
    const photo = page.getByRole('img', {
      name: 'Three students planning their project together around a table',
    });
    await photo.evaluate((image) => image.decode());
    const preview = page.getByRole('img', { name: /TeamFlow’s Kanban board/ });
    await preview.evaluate((image) => image.decode());
    assert.equal(
      await page.evaluate(
        async () => (await document.fonts.load('700 16px Manrope')).length > 0,
      ),
      true,
    );
    await page.emulateMedia({ colorScheme: 'dark' });
    await preview.evaluate((image) => image.decode());
    assert.match(await preview.getAttribute('src'), /workspace-board-dark/);
    assert.equal(
      await page
        .getByRole('link', { name: 'View sample board at full size' })
        .getAttribute('href'),
      '/images/workspace-board-dark.webp',
    );
    await assertNoHorizontalOverflow(page);

    const site = page.getByRole('navigation', { name: 'Site', exact: true });
    await site.getByRole('link', { name: 'About', exact: true }).click();
    await page.getByRole('heading', { name: 'About TeamFlow' }).waitFor();
    await page
      .getByRole('img', { name: /Students in a university studio/ })
      .evaluate((image) => image.decode());
    await assertNoHorizontalOverflow(page);
    await site
      .getByRole('link', { name: 'Getting started', exact: true })
      .click();
    await page.getByRole('heading', { name: 'Getting started' }).waitFor();
    await page
      .getByText('Can I move a task without dragging?', { exact: true })
      .click();
    await page.getByText(/Open Move on the task card/).waitFor();
    await assertNoHorizontalOverflow(page);
    await page
      .getByRole('link', { name: 'Service status', exact: true })
      .click();
    await page.getByText('Operational', { exact: true }).waitFor();
    await page
      .getByRole('button', { name: 'Check again', exact: true })
      .click();
    await page.getByText('Operational', { exact: true }).waitFor();
    await assertNoHorizontalOverflow(page);

    await page.getByRole('link', { name: 'Sign in', exact: true }).click();
    await page.getByRole('heading', { name: 'Sign in' }).waitFor();
    const registered = await page.request.post('/api/auth/register', {
      headers: { Origin: web, 'X-Teamflow-CSRF': '1' },
      data: {
        name: 'Returning visitor',
        email: `returning-${crypto.randomUUID()}@example.test`,
        password: 'Teamflow-Returning-2026!',
      },
    });
    assert.equal(registered.status(), 201);
    for (const path of ['/', '/login', '/register']) {
      await page.goto(path);
      await page.waitForURL('**/dashboard');
    }

    // Let the workspace disconnect before simulating a later visit with an expired access cookie.
    await page.goto('/about');
    await page.getByRole('heading', { name: 'About TeamFlow' }).waitFor();
    await page.context().clearCookies({ name: 'teamflow-access' });
    const refresh = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === '/api/auth/refresh' &&
        response.request().method() === 'POST',
    );
    await page.goto('/');
    assert.equal((await refresh).status(), 200);
    await page.waitForURL('**/dashboard');
    await page
      .getByRole('heading', { name: 'Dashboard', exact: true })
      .waitFor();
    await page.setViewportSize({ width: 1280, height: 540 });
    const sidebar = page.getByRole('complementary', {
      name: 'Workspace sidebar',
      exact: true,
    });
    await sidebar.waitFor();
    assert.equal(await page.getByRole('banner').count(), 0);
    const sidebarTop = (await sidebar.boundingBox()).y;
    await page.evaluate(() => window.scrollTo(0, 500));
    await page.waitForFunction(() => window.scrollY > 0);
    const sidebarAfterScroll = (await sidebar.boundingBox()).y;
    assert.ok(
      Math.abs(sidebarAfterScroll - sidebarTop) <= 1,
      'the sidebar stays anchored while the workspace scrolls',
    );
    const signOut = sidebar.getByRole('button', {
      name: 'Sign out',
      exact: true,
    });
    const prompt = page.getByRole('dialog', { name: 'Sign out', exact: true });
    await signOut.click();
    await prompt.getByRole('button', { name: 'Cancel' }).click();
    assert.equal((await page.request.get('/api/auth/me')).status(), 200);
    await signOut.click();
    await prompt.getByRole('button', { name: 'Sign out', exact: true }).click();
    await page.waitForURL('**/login');
    await page.goto('/');
    await page
      .getByRole('heading', { name: 'Group work, less guesswork.' })
      .waitFor();
  } finally {
    await browser.close();
  }
});

test('playbooks support keyboard navigation and copying even when clipboard access is unavailable', async () => {
  const browser = await chromium.launch({ args: ['--no-proxy-server'] });
  try {
    const page = await browser.newPage({
      baseURL: web,
      viewport: { width: 320, height: 750 },
      permissions: ['clipboard-read', 'clipboard-write'],
      reducedMotion: 'reduce',
    });
    await page.goto('/');
    await assertNoHorizontalOverflow(page);
    await page.getByRole('link', { name: 'Playbooks', exact: true }).click();
    await page
      .getByRole('heading', { name: 'Project playbooks', exact: true })
      .waitFor();
    const first = page.getByRole('tab', { name: 'Presentation' });
    await first.focus();
    await first.press('ArrowRight');
    await page.getByRole('heading', { name: 'Lab report checklist' }).waitFor();
    const copy = page.getByRole('button', { name: 'Copy checklist' });
    await copy.click();
    await page.getByText('Checklist copied.', { exact: true }).waitFor();
    const clipboard = await page.evaluate(() => navigator.clipboard.readText());
    assert.match(clipboard, /^Lab report\n- \[ \] Write the research question/);
    assert.equal(clipboard.split('\n').length, 7);
    await page.getByRole('tab', { name: 'Campus event' }).click();
    await page.evaluate(() =>
      Object.defineProperty(navigator, 'clipboard', { value: undefined }),
    );
    await copy.click();
    const manual = page.getByRole('textbox', { name: 'Checklist text' });
    assert.match(
      await manual.inputValue(),
      /^Campus event\n- \[ \] Confirm the date/,
    );
    await assertNoHorizontalOverflow(page);
    await page.setViewportSize({ width: 812, height: 375 });
    await assertNoHorizontalOverflow(page);
  } finally {
    await browser.close();
  }
});

test('profile and session confirmations distinguish this browser from other devices', async () => {
  const browser = await chromium.launch({ args: ['--no-proxy-server'] });
  try {
    const page = await browser.newPage({
      baseURL: web,
      viewport: { width: 360, height: 800 },
    });
    const other = await browser.newPage({ baseURL: web });
    const credentials = {
      email: `devices-${crypto.randomUUID()}@example.test`,
      password: 'Teamflow-Devices-2026!',
    };
    const headers = { Origin: web, 'X-Teamflow-CSRF': '1' };
    assert.equal(
      (
        await page.request.post('/api/auth/register', {
          headers,
          data: { name: 'Session tester', ...credentials },
        })
      ).status(),
      201,
    );
    assert.equal(
      (
        await other.request.post('/api/auth/login', {
          headers,
          data: credentials,
        })
      ).status(),
      200,
    );
    const button = (name) => page.getByRole('button', { name, exact: true });
    const dialogButton = (label, name) =>
      page
        .getByRole('dialog', { name: label, exact: true })
        .getByRole('button', { name, exact: true });
    await page.goto('/profile');
    await page.getByLabel('Choose a photo').setInputFiles({
      name: 'profile.png',
      mimeType: 'image/png',
      buffer: Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAAEUlEQVQImWMQz6jCihiGlgQAOnA+QZfHh9MAAAAASUVORK5CYII=',
        'base64',
      ),
    });
    await button('Upload picture').click();
    await button('Remove picture').click();
    await dialogButton('Remove picture', 'Cancel').click();
    assert.equal((await page.request.get('/api/auth/avatar')).status(), 200);
    await button('Remove picture').click();
    await dialogButton('Remove picture', 'Remove picture').click();
    await page.getByText('Profile picture removed.', { exact: true }).waitFor();
    assert.equal((await page.request.get('/api/auth/avatar')).status(), 404);
    await page.goto('/settings');
    await page.getByText('Current session', { exact: true }).waitFor();
    await page.getByText('Browser details', { exact: true }).first().click();
    await assertNoHorizontalOverflow(page);
    await button('End session').click();
    await dialogButton('End session', 'Cancel').click();
    assert.equal((await other.request.get('/api/auth/me')).status(), 200);
    await button('End session').click();
    await dialogButton('End session', 'End session').click();
    await button('End session').waitFor({ state: 'hidden' });
    assert.equal((await other.request.get('/api/auth/me')).status(), 401);
    assert.equal((await page.request.get('/api/auth/me')).status(), 200);
    assert.equal(
      (
        await other.request.post('/api/auth/login', {
          headers,
          data: credentials,
        })
      ).status(),
      200,
    );
    await button('Sign out on all devices').click();
    await dialogButton(
      'Sign out on all devices',
      'Sign out everywhere',
    ).click();
    await page.waitForURL('**/login');
    assert.equal((await other.request.get('/api/auth/me')).status(), 401);
    assert.equal((await page.request.get('/api/auth/me')).status(), 401);
  } finally {
    await browser.close();
  }
});

test('desktop sidebar reclaims space, remembers its width and leaves the mobile drawer expanded', async () => {
  const browser = await chromium.launch({ args: ['--no-proxy-server'] });
  try {
    const desktop = { width: 1120, height: 750 };
    const page = await browser.newPage({ baseURL: web, viewport: desktop });
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    const registered = await page.request.post('/api/auth/register', {
      headers: { Origin: web, 'X-Teamflow-CSRF': '1' },
      data: {
        name: 'Sidebar tester',
        email: `sidebar-${crypto.randomUUID()}@example.test`,
        password: 'Teamflow-Sidebar-2026!',
      },
    });
    assert.equal(registered.status(), 201);
    await page.goto('/teams');
    const draft = page.getByLabel('Team name', { exact: true });
    await draft.fill('Work in progress');
    const sidebar = page.getByRole('complementary', {
      name: 'Workspace sidebar',
    });
    const collapse = sidebar.getByRole('button', { name: 'Collapse sidebar' });
    const expand = sidebar.getByRole('button', { name: 'Expand sidebar' });
    const width = async (locator) => (await locator.boundingBox()).width;
    const iconPositions = () =>
      sidebar
        .locator(
          'nav a svg, [data-sidebar-hint="Appearance"] svg:first-of-type, button[aria-haspopup="dialog"] svg',
        )
        .evaluateAll((icons) =>
          icons.map((icon) => {
            const { x, y } = icon.getBoundingClientRect();
            return { x, y };
          }),
        );
    const expandedIcons = await iconPositions();
    assert.equal(expandedIcons.length, 9);
    const full = await width(sidebar);
    const main = page.getByRole('main');
    const narrow = await width(main);
    await collapse.press('Enter');
    assert.equal(await expand.getAttribute('aria-expanded'), 'false');
    const compact = await width(sidebar);
    assert.deepEqual(await iconPositions(), expandedIcons);
    assert.ok(compact < full / 2);
    assert.ok((await width(main)) > narrow);
    assert.equal(await draft.inputValue(), 'Work in progress');
    const teams = sidebar.getByRole('link', { name: 'Teams', exact: true });
    assert.equal(await teams.getAttribute('aria-current'), 'page');
    const hint = sidebar.locator('[data-sidebar-tooltip]');
    await teams.hover();
    assert.equal(await hint.textContent(), 'Teams');
    await page.keyboard.press('Escape');
    await hint.waitFor({ state: 'hidden' });
    await page.mouse.move(400, 400);
    await expand.focus();
    await page.keyboard.press('Tab');
    assert.equal(await hint.textContent(), 'Dashboard');
    await sidebar
      .getByRole('combobox', { name: 'Quick theme' })
      .selectOption('dark');
    await appearance(page, 'dark', 'dark');
    await sidebar.getByRole('link', { name: 'Calendar', exact: true }).click();
    await page.waitForURL('**/calendar');
    assert.equal(await width(sidebar), compact);
    await page.reload();
    await expand.waitFor();
    assert.equal(await width(sidebar), compact);
    const noScript = await browser.newContext({
      baseURL: web,
      javaScriptEnabled: false,
      viewport: desktop,
      storageState: await page.context().storageState(),
    });
    const initial = await noScript.newPage();
    await initial.goto('/teams');
    assert.equal(
      await width(
        initial.getByRole('complementary', { name: 'Workspace sidebar' }),
      ),
      compact,
    );
    await noScript.close();
    await page.setViewportSize({ width: 375, height: 800 });
    await page
      .getByRole('button', { name: 'Workspace menu', exact: true })
      .click();
    const menu = page.getByRole('dialog', { name: 'Workspace menu' });
    await menu.getByText('Appearance', { exact: true }).waitFor();
    assert.equal(
      await menu.getByRole('button', { name: /sidebar/i }).count(),
      0,
    );
    assert.ok((await width(menu.getByText('Teams', { exact: true }))) > 20);
    await assertNoHorizontalOverflow(page);
    await page.setViewportSize({ width: 1024, height: 460 });
    await menu.waitFor({ state: 'hidden' });
    await expand.waitFor();
    assert.equal(await width(sidebar), compact);
    await sidebar.getByRole('link', { name: 'Getting started' }).focus();
    await page.waitForFunction(
      () =>
        document.querySelector('[data-sidebar-tooltip]')?.textContent ===
        'Getting started',
    );
    await sidebar
      .getByRole('button', { name: 'Sign out', exact: true })
      .click();
    await page
      .getByRole('dialog', { name: 'Sign out', exact: true })
      .getByRole('button', { name: 'Cancel' })
      .click();
    const scrolledIcons = await iconPositions();
    await expand.press('Space');
    assert.equal(await collapse.getAttribute('aria-expanded'), 'true');
    assert.deepEqual(await iconPositions(), scrolledIcons);
    await page.reload();
    await collapse.waitFor();
    assert.equal(await width(sidebar), full);
    await assertNoHorizontalOverflow(page);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});

test('local API reference renders operations with submission disabled', async () => {
  const browser = await chromium.launch({ args: ['--no-proxy-server'] });
  try {
    const page = await browser.newPage();
    await page.goto(new URL('/api/docs', api).href);
    const operation = page
      .locator('.opblock')
      .filter({ hasText: '/api/auth/register' });
    await operation.locator('.opblock-summary').click();
    await operation.getByText('Request body', { exact: true }).waitFor();
    assert.equal(
      await operation.getByRole('button', { name: 'Try it out' }).count(),
      0,
    );
  } finally {
    await browser.close();
  }
});
