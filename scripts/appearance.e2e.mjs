import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chromium } from 'playwright';
import { web } from './test-client.mjs';

async function appearance(page, preference, scheme) {
  await page.waitForFunction(
    ([theme, expected]) => {
      const root = document.documentElement;
      const background = getComputedStyle(root).backgroundColor;
      return (
        root.dataset.theme === theme &&
        background ===
          (expected === 'dark' ? 'rgb(16, 22, 23)' : 'rgb(245, 247, 246)')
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
      'rgb(16, 22, 23)',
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
    await page
      .getByLabel('Password', { exact: true })
      .fill('Teamflow-Appearance-2026!');
    await create.click();
    await page
      .getByRole('heading', { name: 'Dashboard', exact: true })
      .waitFor();
    const navigation = page.getByRole('navigation', {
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
    await page
      .getByRole('heading', { name: 'Appearance', exact: true })
      .waitFor();
    await page
      .getByRole('combobox', { name: 'Color theme', exact: true })
      .selectOption('dark');
    await appearance(page, 'dark', 'dark');
    assert.equal(
      await page.getByRole('combobox', { name: 'Quick theme' }).inputValue(),
      'dark',
    );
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
    await page.getByRole('button', { name: 'Sign out', exact: true }).click();
    await page.getByRole('heading', { name: 'Sign in', exact: true }).waitFor();
    await appearance(page, 'dark', 'dark');
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});
