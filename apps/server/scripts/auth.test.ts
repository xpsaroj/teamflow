import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { JwtService } from '@nestjs/jwt';
import { AuthConfig } from '../src/config/auth';
import { rateLimitAddress } from '../src/modules/auth/auth-rate-limit';
import {
  AuthTokens,
  resetToken,
  tokenClaims,
  tokenDigest,
} from '../src/modules/auth/auth-tokens';
import { hashPassword, passwordMatches } from '../src/modules/auth/passwords';
import { openRecipient, sealRecipient } from '../src/queues/reset-recipient';

const config = new AuthConfig();
const service = new AuthTokens(new JwtService(), config);
const principal = { userId: randomUUID(), familyId: randomUUID() };

void test('only authenticated Cloudflare requests get per-visitor rate limits', () => {
  const secret = 'a'.repeat(64);
  const peer = '172.18.0.5';
  const headers = {
    'x-teamflow-origin': secret,
    'cf-connecting-ip': '192.0.2.1',
    'x-forwarded-for': '192.0.2.2',
  };
  assert.equal(rateLimitAddress(headers, peer, secret), 'visitor:192.0.2.1');
  assert.equal(rateLimitAddress(headers, peer, undefined), peer);
  assert.equal(rateLimitAddress(headers, peer, 'b'.repeat(64)), peer);
  assert.equal(
    rateLimitAddress({ 'cf-connecting-ip': '192.0.2.2' }, peer, secret),
    peer,
  );
  for (const ip of ['invalid', '192.0.2.1, 192.0.2.2', 'fe80::1%eth0', '']) {
    assert.equal(
      rateLimitAddress({ ...headers, 'cf-connecting-ip': ip }, peer, secret),
      peer,
    );
  }
  headers['cf-connecting-ip'] = '2001:db8::1';
  assert.equal(rateLimitAddress(headers, peer, secret), 'visitor:2001:db8::1');
});

void test('refresh tokens are unique per rotation and verify only before their expiry', () => {
  const expiry = new Date(Date.now() + 60_000);
  const first = service.issue(principal, expiry);
  const second = service.issue(principal, expiry);
  assert.notEqual(first.refreshToken, second.refreshToken);
  assert.deepEqual(service.readRefresh(first.refreshToken), principal);
  assert.equal(service.readRefresh(first.accessToken), null);
  assert.equal(
    service.readRefresh(
      service.issue(principal, new Date(Date.now() - 1_000)).refreshToken,
    ),
    null,
  );
  assert.equal(service.readRefresh(first.refreshToken + 'x'), null);
  assert.equal(
    tokenClaims(
      { sub: principal.userId, sid: principal.familyId, use: 'refresh' },
      'access',
    ),
    null,
  );
});

void test('reset credentials are keyed and queue recipients are authenticated to their job', () => {
  const id = randomUUID();
  const token = resetToken(id, config.resetSecret);
  assert.equal(resetToken(id, config.resetSecret), token);
  assert.notEqual(resetToken(id, config.refreshSecret), token);
  assert.equal(tokenDigest(token).length, 64);

  const address = 'student@example.test';
  const sealed = sealRecipient(address, id, config.resetSecret);
  assert.notEqual(sealed, sealRecipient(address, id, config.resetSecret));
  assert.equal(openRecipient(sealed, id, config.resetSecret), address);
  assert.throws(() => openRecipient(sealed, randomUUID(), config.resetSecret));
  assert.throws(() => openRecipient(sealed, id, config.refreshSecret));
});

void test('bcrypt enforces the byte limit and verifies stored password hashes', async () => {
  assert.throws(() => hashPassword('é'.repeat(37)), /72 UTF-8 bytes/);
  const password = 'A longer test password';
  const hash = await hashPassword(password);
  assert.notEqual(hash, password);
  assert.equal(await passwordMatches(password, hash), true);
  assert.equal(await passwordMatches(password + '!', hash), false);
  assert.equal(await passwordMatches(password), false);
});
