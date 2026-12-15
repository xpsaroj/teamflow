import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';

const web = process.env.WEB_URL ?? 'http://web:3000';
const api = process.env.API_URL ?? 'http://server:4000';
const mail = process.env.MAILPIT_URL ?? 'http://mailpit:8025';
const password = 'Initial integration password';
const secondaryPassword = 'Second integration password';
const email = () => `student-${randomUUID()}@example.test`;

class BrowserSession {
  cookies = new Map();

  clone() {
    const session = new BrowserSession();
    session.cookies = new Map(this.cookies);
    return session;
  }

  async request(
    path,
    {
      method = 'GET',
      body,
      origin = web,
      csrf = '1',
      through = web,
      ...options
    } = {},
  ) {
    const headers = new Headers(options.headers);
    if (this.cookies.size)
      headers.set(
        'cookie',
        [...this.cookies].map(([key, value]) => `${key}=${value}`).join('; '),
      );
    if (origin) headers.set('origin', origin);
    if (csrf) headers.set('x-teamflow-csrf', csrf);
    if (body && !(body instanceof FormData))
      headers.set('content-type', 'application/json');
    const response = await fetch(new URL(path, through), {
      ...options,
      headers,
      method,
      body:
        body instanceof FormData
          ? body
          : body
            ? JSON.stringify(body)
            : undefined,
      signal: AbortSignal.timeout(15_000),
      redirect: 'manual',
    });
    for (const cookie of response.headers.getSetCookie()) {
      const [pair] = cookie.split(';');
      const split = pair.indexOf('=');
      const name = pair.slice(0, split);
      const value = pair.slice(split + 1);
      if (value) this.cookies.set(name, value);
      else this.cookies.delete(name);
    }
    return response;
  }

  auth(path, method = 'GET', body) {
    return this.request('/api/auth/' + path, { method, body });
  }
}

async function register(address) {
  const browser = new BrowserSession();
  const response = await browser.auth('register', 'POST', {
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
  assert.match(profilePage.headers.get('location') ?? '', /\/login$/);
  assert.equal((await browser.auth('me')).status, 401);
});

test('registration validates UTF-8 password length and CSRF on both request paths', async () => {
  const browser = new BrowserSession();
  const body = { name: 'Student Test', email: email(), password };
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
  assert.equal(
    (await browser.auth('register', 'POST', { ...body, role: 'ADMIN' })).status,
    400,
  );
  assert.equal(
    (await browser.auth('register', 'POST', { ...body, email: 'invalid' }))
      .status,
    400,
  );
  const established = await register(body.email);
  assert.equal((await established.auth('register', 'POST', body)).status, 409);
  assert.equal((await established.request('/profile')).status, 200);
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

  let message;
  for (let attempt = 0; attempt < 30; attempt++) {
    const { messages } = await (await fetch(mail + '/api/v1/messages')).json();
    message = messages.find((item) =>
      item.To.some(({ Address }) => Address === address),
    );
    if (message) break;
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  assert.ok(message, 'Password reset mail arrived');
  const detail = await (
    await fetch(mail + '/api/v1/message/' + message.ID)
  ).json();
  const link = detail.Text.match(
    /https?:\/\/\S+\/reset-password#token=\S+/,
  )?.[0];
  assert.ok(link);
  const url = new URL(link);
  assert.equal(url.origin, web);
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
