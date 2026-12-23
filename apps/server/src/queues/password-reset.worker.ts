import {
  Injectable,
  Logger,
  type BeforeApplicationShutdown,
  type OnModuleInit,
} from '@nestjs/common';
import { Worker, type Job } from 'bullmq';
import { and, eq, isNull } from 'drizzle-orm';
import { AuthConfig } from '../config/auth';
import { DatabaseService } from '../database/database.service';
import { passwordResetTokens, users } from '../database/schema';
import { lockAccount } from '../modules/auth/auth-data';
import { resetToken, tokenDigest } from '../modules/auth/auth-tokens';
import { observeWorker } from '../metrics/worker-metrics';
import { redisConnection } from '../redis/redis.service';
import {
  passwordResetQueue,
  type PasswordResetJob,
} from './password-reset.queue';
import { openRecipient } from './reset-recipient';
import { logJobFailure } from './job-policy';
import { MailSender } from './mail-sender';

@Injectable()
export class PasswordResetWorker
  implements OnModuleInit, BeforeApplicationShutdown
{
  private readonly logger = new Logger(PasswordResetWorker.name);
  private readonly worker: Worker<PasswordResetJob, void>;
  private client?: { status: string };

  constructor(
    private readonly config: AuthConfig,
    private readonly database: DatabaseService,
    private readonly mail: MailSender,
  ) {
    this.worker = new Worker<PasswordResetJob, void>(
      passwordResetQueue,
      async (job) => {
        try {
          await this.send(job);
        } catch {
          // BullMQ retains errors in Redis. Keep job failures free of query parameters.
          throw new Error('Password reset email processing failed');
        }
      },
      {
        connection: { ...redisConnection(), maxRetriesPerRequest: null },
        concurrency: 2,
      },
    );
    observeWorker(this.worker);
    this.worker.on('error', () => {
      this.logger.warn('Password reset worker connection unavailable');
    });
    this.worker.on('failed', (job) => {
      logJobFailure(this.logger, passwordResetQueue, job);
    });
  }

  async onModuleInit(): Promise<void> {
    await this.worker.waitUntilReady();
    this.client = await this.worker.getBackend().client;
  }

  isReady(): boolean {
    return this.client?.status === 'ready' && this.worker.isRunning();
  }

  async beforeApplicationShutdown(): Promise<void> {
    await this.worker.close();
  }

  private async send({ data }: Job<PasswordResetJob>): Promise<void> {
    const { resetId, recipient } = data;
    const email = openRecipient(recipient, resetId, this.config.resetSecret);
    const token = resetToken(resetId, this.config.resetSecret);
    const eligible = await this.database.db.transaction(async (tx) => {
      const [match] = await tx
        .select({ id: users.id })
        .from(users)
        .where(eq(users.email, email));
      if (!match || !(await lockAccount(tx, match.id))) return false;

      await tx
        .insert(passwordResetTokens)
        .values({
          id: resetId,
          userId: match.id,
          tokenHash: tokenDigest(token),
          expiresAt: new Date(Date.now() + 30 * 60 * 1000),
        })
        .onConflictDoNothing({ target: passwordResetTokens.id });
      const [record] = await tx
        .select()
        .from(passwordResetTokens)
        .where(eq(passwordResetTokens.id, resetId));
      return Boolean(
        record &&
        record.userId === match.id &&
        !record.consumedAt &&
        !record.emailSentAt &&
        record.expiresAt > new Date(),
      );
    });
    if (!eligible) return;

    const link = new URL('/reset-password', this.config.origin);
    link.hash = new URLSearchParams({ token }).toString();
    await this.mail.send({
      id: `password-reset-${resetId}`,
      to: email,
      subject: 'Reset your TeamFlow password',
      description:
        'Use this link to reset your TeamFlow password. It expires in 30 minutes.',
      action: 'Reset password',
      link,
      footer: 'If you did not request this, you can ignore this message.',
    });
    await this.database.db
      .update(passwordResetTokens)
      .set({ emailSentAt: new Date() })
      .where(
        and(
          eq(passwordResetTokens.id, resetId),
          isNull(passwordResetTokens.emailSentAt),
        ),
      );
  }
}
