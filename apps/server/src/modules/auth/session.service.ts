import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { and, desc, eq, gt, isNull } from 'drizzle-orm';
import { AuthConfig } from '../../config/auth';
import { DatabaseService } from '../../database/database.service';
import { refreshSessions } from '../../database/schema';
import { lockAccount, type AuthTransaction } from './auth-data';
import { AuthTokens, tokenDigest, type Principal } from './auth-tokens';

@Injectable()
export class SessionService {
  constructor(
    private readonly database: DatabaseService,
    private readonly tokens: AuthTokens,
    private readonly config: AuthConfig,
  ) {}

  issue(tx: AuthTransaction, userId: string, userAgent?: string) {
    const expiry = new Date(
      (Math.floor(Date.now() / 1000) + this.config.refreshSeconds) * 1000,
    );
    return this.store(
      tx,
      { userId, familyId: randomUUID() },
      expiry,
      userAgent,
    );
  }

  async rotate(refresh: string | undefined) {
    if (!refresh) return null;
    const principal = this.tokens.readRefresh(refresh);
    if (!principal) return null;

    const digest = tokenDigest(refresh);
    return this.database.db.transaction(async (tx) => {
      if (!(await lockAccount(tx, principal.userId))) return null;

      const [session] = await tx
        .select()
        .from(refreshSessions)
        .where(
          and(
            eq(refreshSessions.tokenHash, digest),
            eq(refreshSessions.userId, principal.userId),
            eq(refreshSessions.familyId, principal.familyId),
          ),
        );

      const now = new Date();
      if (!session || session.revokedAt || session.expiresAt <= now)
        return null;
      if (session.rotatedAt) {
        // Return only after committing revocation. Throwing here would roll it back.
        await this.revokeInTransaction(
          tx,
          principal.userId,
          principal.familyId,
        );
        return null;
      }

      await tx
        .update(refreshSessions)
        .set({ rotatedAt: now })
        .where(eq(refreshSessions.id, session.id));
      return this.store(
        tx,
        principal,
        session.expiresAt,
        session.userAgent ?? undefined,
      );
    });
  }

  async active(principal: Principal): Promise<boolean> {
    const [session] = await this.database.db
      .select({ id: refreshSessions.id })
      .from(refreshSessions)
      .where(
        and(
          eq(refreshSessions.userId, principal.userId),
          eq(refreshSessions.familyId, principal.familyId),
          isNull(refreshSessions.revokedAt),
          isNull(refreshSessions.rotatedAt),
          gt(refreshSessions.expiresAt, new Date()),
        ),
      );
    return Boolean(session);
  }

  async list(principal: Principal) {
    const rows = await this.database.db
      .select({
        id: refreshSessions.familyId,
        userAgent: refreshSessions.userAgent,
        lastActiveAt: refreshSessions.createdAt,
        expiresAt: refreshSessions.expiresAt,
      })
      .from(refreshSessions)
      .where(
        and(
          eq(refreshSessions.userId, principal.userId),
          isNull(refreshSessions.revokedAt),
          isNull(refreshSessions.rotatedAt),
          gt(refreshSessions.expiresAt, new Date()),
        ),
      )
      .orderBy(desc(refreshSessions.createdAt));

    return rows.map((row) => ({
      ...row,
      current: row.id === principal.familyId,
    }));
  }

  async logout(refresh: string | undefined): Promise<void> {
    if (!refresh) return;
    const principal = this.tokens.readRefresh(refresh);
    if (!principal) return;

    await this.database.db.transaction(async (tx) => {
      if (!(await lockAccount(tx, principal.userId))) return;

      const [match] = await tx
        .select({ id: refreshSessions.id })
        .from(refreshSessions)
        .where(
          and(
            eq(refreshSessions.tokenHash, tokenDigest(refresh)),
            eq(refreshSessions.userId, principal.userId),
            eq(refreshSessions.familyId, principal.familyId),
          ),
        );
      if (match)
        await this.revokeInTransaction(
          tx,
          principal.userId,
          principal.familyId,
        );
    });
  }

  async revoke(userId: string, familyId?: string): Promise<void> {
    await this.database.db.transaction(async (tx) => {
      if (await lockAccount(tx, userId)) {
        await this.revokeInTransaction(tx, userId, familyId);
      }
    });
  }

  async revokeInTransaction(
    tx: AuthTransaction,
    userId: string,
    familyId?: string,
  ): Promise<void> {
    await tx
      .update(refreshSessions)
      .set({ revokedAt: new Date() })
      .where(
        and(
          eq(refreshSessions.userId, userId),
          isNull(refreshSessions.revokedAt),
          familyId ? eq(refreshSessions.familyId, familyId) : undefined,
        ),
      );
  }

  private async store(
    tx: AuthTransaction,
    principal: Principal,
    expiry: Date,
    userAgent?: string,
  ) {
    const tokens = this.tokens.issue(principal, expiry);
    await tx.insert(refreshSessions).values({
      ...principal,
      tokenHash: tokenDigest(tokens.refreshToken),
      expiresAt: expiry,
      userAgent: userAgent?.slice(0, 256),
    });
    return tokens;
  }
}
