import { createHmac, randomUUID } from 'node:crypto';
import { BadRequestException, Injectable } from '@nestjs/common';
import { and, eq, lt } from 'drizzle-orm';
import { AuthConfig } from '../../config/auth';
import { DatabaseService } from '../../database/database.service';
import {
  emailVerifications,
  teamInvitations,
  users,
} from '../../database/schema';
import { lockInvitationInbox } from '../invitations/invitation-notifications';
import type { AuthTransaction } from './auth-data';
import { tokenDigest } from './auth-tokens';

export function verificationToken(id: string, secret: string): string {
  const mac = createHmac('sha256', secret)
    .update('teamflow:email-verification:v1:')
    .update(id)
    .digest('base64url');
  return `${id}.${mac}`;
}

function invalidLink() {
  return new BadRequestException(
    'This link is invalid, expired or already used. Request a new link.',
  );
}

async function proof(tx: AuthTransaction, token: string, lock = false) {
  const digest = tokenDigest(token);
  const verification = tx
    .select({
      email: emailVerifications.email,
      expiresAt: emailVerifications.expiresAt,
    })
    .from(emailVerifications)
    .where(eq(emailVerifications.tokenHash, digest));
  const [entry] = await (lock ? verification.for('update') : verification);
  if (entry && entry.expiresAt > new Date())
    return { email: entry.email, invitation: false };

  const invitation = tx
    .select({
      email: teamInvitations.email,
      expiresAt: teamInvitations.expiresAt,
    })
    .from(teamInvitations)
    .where(
      and(
        eq(teamInvitations.tokenHash, digest),
        eq(teamInvitations.status, 'PENDING'),
      ),
    );
  const [invite] = await (lock ? invitation.for('update') : invitation);
  if (!invite || invite.expiresAt <= new Date()) throw invalidLink();
  return { email: invite.email, invitation: true };
}

// The caller holds the email inbox lock. A team invitation only proves
// ownership for signup. Joining the team still requires a separate decision.
export async function consumeProof(
  tx: AuthTransaction,
  email: string,
  token: string,
  existing: boolean,
) {
  const match = await proof(tx, token, true);
  if (match.email !== email || (existing && match.invitation))
    throw invalidLink();
  await tx
    .delete(emailVerifications)
    .where(eq(emailVerifications.email, email));
}

@Injectable()
export class EmailVerification {
  constructor(
    private readonly database: DatabaseService,
    private readonly config: AuthConfig,
  ) {}

  async request(email: string) {
    await this.database.db.transaction(async (tx) => {
      await lockInvitationInbox(tx, email);
      const id = randomUUID();
      const now = Date.now();
      const values = {
        id,
        email,
        createdAt: new Date(now),
        expiresAt: new Date(now + 15 * 60_000),
        tokenHash: tokenDigest(verificationToken(id, this.config.resetSecret)),
        failedAt: null,
        emailSentAt: null,
      };
      await tx
        .insert(emailVerifications)
        .values(values)
        .onConflictDoUpdate({
          target: emailVerifications.email,
          set: values,
          setWhere: lt(emailVerifications.createdAt, new Date(now - 60_000)),
        });
    });
  }

  async preview(token: string) {
    return this.database.db.transaction(async (tx) => {
      const { email, invitation } = await proof(tx, token);
      const [account] = await tx
        .select({ verified: users.emailVerifiedAt })
        .from(users)
        .where(eq(users.email, email));
      if (account && (invitation || account.verified)) throw invalidLink();
      return { email, existing: Boolean(account) };
    });
  }
}
