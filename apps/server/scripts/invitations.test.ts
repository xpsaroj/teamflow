import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, test } from 'node:test';
import { GoneException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { eq } from 'drizzle-orm';
import { AuthConfig } from '../src/config/auth';
import { DatabaseService } from '../src/database/database.service';
import {
  teamInvitationEmails,
  teamInvitations,
  teamMembers,
  teams,
  users,
} from '../src/database/schema';
import { tokenDigest } from '../src/modules/auth/auth-tokens';
import { invitationToken } from '../src/modules/invitations/invitation-token';
import {
  CreateInvitationDto,
  DecideInvitationDto,
} from '../src/modules/invitations/invitations.dto';
import { InvitationsService } from '../src/modules/invitations/invitations.service';

if (process.env.NODE_ENV !== 'test')
  throw new Error('Invitation tests require the isolated test environment');

const database = new DatabaseService();
const config = new AuthConfig();
const service = new InvitationsService(database, config);

after(async () => {
  await database.onApplicationShutdown();
});

void test('expired invitations cannot be redeemed and replacements have a fresh credential and an outbox record', async () => {
  const adminId = randomUUID();
  const recipientId = randomUUID();
  const teamId = randomUUID();
  const id = randomUUID();
  const token = invitationToken(id, config.resetSecret);
  const email = recipientId + '@example.test';
  await database.db.transaction(async (tx) => {
    await tx.insert(users).values([
      {
        id: adminId,
        name: 'Admin test fixture',
        email: adminId + '@example.test',
        passwordHash: 'unused-fixture',
      },
      {
        id: recipientId,
        name: 'Recipient test fixture',
        email,
        passwordHash: 'unused-fixture',
      },
    ]);
    await tx
      .insert(teams)
      .values({ id: teamId, name: 'Expired invitation test' });
    await tx
      .insert(teamMembers)
      .values({ teamId, userId: adminId, role: 'ADMIN' });
    await tx.insert(teamInvitations).values({
      id,
      teamId,
      email,
      tokenHash: tokenDigest(token),
      createdAt: new Date(Date.now() - 120_000),
      expiresAt: new Date(Date.now() - 60_000),
    });
  });
  await assert.rejects(service.preview(recipientId, token), GoneException);
  await assert.rejects(
    service.decide(
      recipientId,
      plainToInstance(DecideInvitationDto, { token, decision: 'ACCEPTED' }),
    ),
    GoneException,
  );
  const replacement = await service.create(
    teamId,
    adminId,
    plainToInstance(CreateInvitationDto, { email, role: 'TEAM_MEMBER' }),
  );
  assert.notEqual(replacement.id, id);
  const [expired] = await database.db
    .select()
    .from(teamInvitations)
    .where(eq(teamInvitations.id, id));
  const [queued] = await database.db
    .select()
    .from(teamInvitationEmails)
    .where(eq(teamInvitationEmails.invitationId, replacement.id));
  assert.equal(expired?.status, 'EXPIRED');
  assert.ok(expired.resolvedAt);
  assert.ok(queued);
  assert.equal(queued.sentAt, null);
  assert.equal(queued.failedAt, null);
});
