import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

export const web = process.env.WEB_URL ?? 'http://web:3000';
export const webOrigin = process.env.WEB_ORIGIN ?? web;
export const api = process.env.API_URL ?? 'http://server:4000';
export const mail = process.env.MAILPIT_URL ?? 'http://mailpit:8025';
export const email = () => `student-${randomUUID()}@example.test`;

export class BrowserSession {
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
      origin = webOrigin,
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

export async function messageLink(address, route) {
  for (let attempt = 0; attempt < 50; attempt++) {
    const list = await fetch(mail + '/api/v1/messages', {
      signal: AbortSignal.timeout(5_000),
    });
    const { messages } = await list.json();
    const message = messages.find((item) =>
      item.To.some(({ Address }) => Address === address),
    );
    if (message) {
      const response = await fetch(mail + '/api/v1/message/' + message.ID, {
        signal: AbortSignal.timeout(5_000),
      });
      const body = await response.json();
      return new URL(
        body.Text.split(/\s+/).find((word) =>
          word.startsWith(webOrigin + route + '#token='),
        ),
      );
    }
    await new Promise((resolve) => setTimeout(resolve, 400));
  }
  throw new Error('Expected email was not captured by Mailpit');
}

export async function drag(page, handle, target, fraction = 0.5) {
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
