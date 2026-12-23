import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  api,
  BrowserSession,
  email,
  messageLink,
  verificationToken,
  web,
  webOrigin,
} from './test-client.mjs';

const password = 'Initial integration password';
const secondaryPassword = 'Second integration password';

async function register(address) {
  const browser = new BrowserSession();
  const response = await browser.register({
    name: 'Student Test',
    email: address,
    password,
  });
  assert.equal(response.status, 201, await response.clone().text());
  assert.match(response.headers.get('cache-control') ?? '', /no-store/);
  for (const cookie of response.headers.getSetCookie()) {
    assert.match(cookie, /HttpOnly/i);
    assert.match(cookie, /SameSite=Lax/i);
    assert.match(cookie, /Path=\//);
  }
  assert.equal(browser.cookies.size, 2);
  const { data } = await response.json();
  assert.deepEqual(Object.keys(data).sort(), [
    'avatarUrl',
    'email',
    'id',
    'name',
  ]);
  return browser;
}

async function login(address, secret = password) {
  const browser = new BrowserSession();
  const response = await browser.auth('login', 'POST', {
    email: address,
    password: secret,
  });
  assert.equal(response.status, 200, await response.clone().text());
  return browser;
}

test('public pages render and protected pages redirect anonymous visitors', async () => {
  const browser = new BrowserSession();
  const loginPage = await browser.request('/login');
  assert.equal(loginPage.status, 200);
  assert.match(await loginPage.text(), /autocomplete="current-password"/i);
  const profilePage = await browser.request('/profile');
  assert.ok([303, 307, 308].includes(profilePage.status));
  const redirect = new URL(profilePage.headers.get('location') ?? '', web);
  assert.equal(redirect.pathname, '/login');
  assert.equal(redirect.searchParams.get('next'), '/profile');
  assert.equal((await browser.auth('me')).status, 401);
});

test('registration validates UTF-8 password length and CSRF on both request paths', async () => {
  const browser = new BrowserSession();
  const address = email();
  const body = {
    name: 'Student Test',
    email: address,
    password,
    token: await verificationToken(address),
  };
  for (const through of [web, api]) {
    assert.equal(
      (
        await browser.request('/api/auth/register', {
          method: 'POST',
          body,
          through,
          origin: 'https://unauthorized.example.test',
        })
      ).status,
      403,
    );
    assert.equal(
      (
        await browser.request('/api/auth/register', {
          method: 'POST',
          body,
          through,
          csrf: null,
        })
      ).status,
      403,
    );
  }

  assert.equal(
    (
      await browser.auth('register', 'POST', {
        ...body,
        password: 'é'.repeat(37),
      })
    ).status,
    400,
  );
  const rejected = await browser.auth('register', 'POST', {
    ...body,
    role: 'ADMIN',
  });
  assert.equal(rejected.status, 400);
  assert.deepEqual(await rejected.json(), {
    success: false,
    statusCode: 400,
    message: ['property role should not exist'],
  });
  assert.equal(
    (await browser.auth('register', 'POST', { ...body, email: 'invalid' }))
      .status,
    400,
  );
  assert.equal((await browser.auth('register', 'POST', body)).status, 201);
  assert.equal((await browser.auth('register', 'POST', body)).status, 400);
  assert.equal((await browser.request('/profile')).status, 200);
});

test('refresh replay revokes the affected session family and leaves other sessions active', async () => {
  const address = email();
  const first = await register(address);
  const second = await login(address);
  const original = first.clone();
  assert.equal((await first.auth('refresh', 'POST')).status, 200);
  assert.notDeepEqual(first.cookies, original.cookies);
  assert.equal((await first.auth('me')).status, 200);
  assert.equal((await original.auth('refresh', 'POST')).status, 401);
  assert.equal((await first.auth('me')).status, 401);
  assert.equal((await first.auth('refresh', 'POST')).status, 401);
  assert.equal((await second.auth('me')).status, 200);
});

test('concurrent refreshes allow one rotation and revoke on detection of the reused token', async () => {
  const address = email();
  const browser = await register(address);
  const competing = browser.clone();
  const responses = await Promise.all([
    browser.auth('refresh', 'POST'),
    competing.auth('refresh', 'POST'),
  ]);
  assert.deepEqual(
    responses.map((response) => response.status).sort(),
    [200, 401],
  );
  assert.equal((await browser.auth('me')).status, 401);
  assert.equal((await competing.auth('me')).status, 401);
});

test('profile picture handling and session revocation stay scoped to the authenticated account', async () => {
  const address = email();
  const browser = await register(address);
  const device = await login(address);
  const unrelated = await register(email());

  const update = await browser.auth('me', 'PATCH', { name: 'Updated Student' });
  assert.equal(update.status, 200);
  assert.equal((await update.json()).data.name, 'Updated Student');
  assert.equal(
    (
      await browser.auth('me', 'PATCH', {
        name: 'Unsafe',
        email: 'other@example.test',
      })
    ).status,
    400,
  );

  const invalid = new FormData();
  invalid.append(
    'avatar',
    new Blob(['not an image'], { type: 'image/png' }),
    'invalid.png',
  );
  assert.equal((await browser.auth('avatar', 'POST', invalid)).status, 400);
  const image = new FormData();
  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAAEUlEQVQImWMQz6jCihiGlgQAOnA+QZfHh9MAAAAASUVORK5CYII=',
    'base64',
  );
  image.append('avatar', new Blob([png], { type: 'image/png' }), 'profile.png');
  const uploaded = await browser.auth('avatar', 'POST', image);
  assert.equal(uploaded.status, 200, await uploaded.clone().text());
  const picture = await browser.auth('avatar');
  assert.equal(picture.status, 200);
  assert.match(picture.headers.get('content-type') ?? '', /image\/webp/);
  assert.equal((await unrelated.auth('avatar')).status, 404);
  assert.equal((await browser.auth('avatar', 'DELETE')).status, 200);
  assert.equal((await browser.auth('avatar')).status, 404);

  const sessions = (await (await browser.auth('sessions')).json()).data;
  assert.equal(sessions.length, 2);
  const other = sessions.find(({ current }) => !current);
  assert.ok(other);
  assert.equal(
    (await unrelated.auth('sessions/' + other.id, 'DELETE')).status,
    200,
  );
  assert.equal((await device.auth('me')).status, 200);
  assert.equal(
    (await browser.auth('sessions/' + other.id, 'DELETE')).status,
    200,
  );
  assert.equal((await device.auth('me')).status, 401);

  const copy = browser.clone();
  assert.equal((await browser.auth('logout', 'POST')).status, 200);
  assert.equal((await copy.auth('me')).status, 401);
});

test('password changes require the current password and revoke all device sessions', async () => {
  const address = email();
  const browser = await register(address);
  const device = await login(address);
  assert.equal(
    (
      await browser.auth('change-password', 'POST', {
        currentPassword: 'wrong password',
        password: secondaryPassword,
      })
    ).status,
    401,
  );
  assert.equal(
    (
      await browser.auth('change-password', 'POST', {
        currentPassword: password,
        password: secondaryPassword,
      })
    ).status,
    200,
  );
  assert.equal((await device.auth('me')).status, 401);
  assert.equal(
    (await device.auth('login', 'POST', { email: address, password })).status,
    401,
  );
  const restored = await login(address, secondaryPassword);
  const concurrent = await login(address, secondaryPassword);
  const stale = restored.clone();
  assert.equal((await restored.auth('logout-all', 'POST')).status, 200);
  assert.equal((await concurrent.auth('me')).status, 401);
  assert.equal((await stale.auth('me')).status, 401);
});

test('Mailpit receives a single-use password reset link with generic request responses', async () => {
  const address = email();
  const existing = await register(address);
  const anonymous = new BrowserSession();
  const accepted = await anonymous.auth('forgot-password', 'POST', {
    email: address,
  });
  const unknown = await anonymous.auth('forgot-password', 'POST', {
    email: email(),
  });
  assert.equal(accepted.status, 202, await accepted.clone().text());
  assert.equal(unknown.status, 202);
  assert.deepEqual(await accepted.json(), await unknown.json());

  const url = await messageLink(address, '/reset-password');
  assert.equal(url.origin, webOrigin);
  assert.equal(url.search, '');
  const token = new URLSearchParams(url.hash.slice(1)).get('token');
  assert.ok(token);
  const results = await Promise.all([
    anonymous.auth('reset-password', 'POST', {
      token,
      password: secondaryPassword,
    }),
    new BrowserSession().auth('reset-password', 'POST', {
      token,
      password: secondaryPassword,
    }),
  ]);
  assert.deepEqual(results.map(({ status }) => status).sort(), [200, 400]);
  assert.equal((await existing.auth('me')).status, 401);
  assert.equal(
    (await (await login(address, secondaryPassword)).auth('me')).status,
    200,
  );
});

test('credential attempts are rate-limited for an individual email', async () => {
  const browser = new BrowserSession();
  const address = email();
  const payload = { email: address, password: 'Incorrect password' };
  for (let attempt = 0; attempt < 12; attempt++) {
    assert.equal((await browser.auth('login', 'POST', payload)).status, 401);
  }
  assert.equal((await browser.auth('login', 'POST', payload)).status, 429);
});

test('verification is mandatory, address-bound, safe to preview and single-use under contention', async () => {
  const browser = new BrowserSession();
  const address = email();
  const body = { name: 'Test Student', email: address, password };
  assert.equal((await browser.auth('register', 'POST', body)).status, 400);
  const token = await verificationToken(address);
  assert.equal(
    (await browser.auth('login', 'POST', { email: address, password })).status,
    401,
  );
  for (let i = 0; i < 2; i++) {
    const response = await browser.auth('verification/preview', 'POST', {
      token,
    });
    assert.deepEqual(await response.json(), {
      success: true,
      data: { email: address, existing: false },
    });
  }
  const resend = await browser.auth('verification', 'POST', {
    email: address.toUpperCase(),
  });
  assert.equal(resend.status, 202);
  assert.equal(
    (await browser.auth('register', 'POST', { ...body, email: email(), token }))
      .status,
    400,
  );
  assert.equal(browser.cookies.size, 0);
  const results = await Promise.all(
    [browser, new BrowserSession()].map((session) =>
      session.auth('register', 'POST', { ...body, token }),
    ),
  );
  assert.deepEqual(results.map((r) => r.status).sort(), [201, 400]);
  assert.equal(
    (await browser.auth('verification/preview', 'POST', { token })).status,
    400,
  );
  const existing = await browser.auth('verification', 'POST', {
    email: address,
  });
  assert.equal(existing.status, resend.status);
  assert.deepEqual(await existing.json(), await resend.json());
});
