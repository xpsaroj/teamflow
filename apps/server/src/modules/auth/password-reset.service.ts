import { BadRequestException, Injectable } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { DatabaseService } from '../../database/database.service';
import { passwordResetTokens, users } from '../../database/schema';
import { lockAccount } from './auth-data';
import { tokenDigest } from './auth-tokens';
import { consumeResetTokens, hashPassword } from './passwords';
import { SessionService } from './session.service';

@Injectable()
export class PasswordResetService {
  constructor(
    private readonly database: DatabaseService,
    private readonly sessions: SessionService,
  ) {}

  async reset(token: string, password: string): Promise<void> {
    const digest = tokenDigest(token);
    const [candidate] = await this.database.db
      .select()
      .from(passwordResetTokens)
      .where(eq(passwordResetTokens.tokenHash, digest));
    if (
      !candidate ||
      candidate.consumedAt ||
      candidate.expiresAt <= new Date()
    ) {
      throw this.invalidToken();
    }

    const passwordHash = await hashPassword(password);
    await this.database.db.transaction(async (tx) => {
      const account = await lockAccount(tx, candidate.userId);
      if (!account) throw this.invalidToken();

      const [current] = await tx
        .select()
        .from(passwordResetTokens)
        .where(eq(passwordResetTokens.id, candidate.id));
      if (!current || current.consumedAt || current.expiresAt <= new Date()) {
        throw this.invalidToken();
      }

      await tx
        .update(users)
        .set({
          passwordHash,
          emailVerifiedAt: account.emailVerifiedAt ?? new Date(),
        })
        .where(eq(users.id, current.userId));
      await consumeResetTokens(tx, current.userId);
      await this.sessions.revokeInTransaction(tx, current.userId);
    });
  }

  private invalidToken(): BadRequestException {
    return new BadRequestException(
      'This password reset link is invalid or has expired',
    );
  }
}
