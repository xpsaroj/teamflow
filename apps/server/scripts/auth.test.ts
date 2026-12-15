import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { JwtService } from '@nestjs/jwt';
import { AuthConfig } from '../src/config/auth';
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
