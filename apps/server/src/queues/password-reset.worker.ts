import { createServer } from 'node:http';
import {
  Injectable,
  Logger,
  type BeforeApplicationShutdown,
  type OnModuleInit,
} from '@nestjs/common';
import { Worker, type Job } from 'bullmq';
import { eq } from 'drizzle-orm';
import { createTransport, type Transporter } from 'nodemailer';
import type SMTPTransport from 'nodemailer/lib/smtp-transport';
import { AuthConfig } from '../config/auth';
import { smtpConfiguration } from '../config/smtp';
import { DatabaseService } from '../database/database.service';
import { passwordResetTokens, users } from '../database/schema';
import { lockAccount } from '../modules/auth/auth-data';
import { resetToken, tokenDigest } from '../modules/auth/auth-tokens';
import { redisConnection } from '../redis/redis.module';
import {
  passwordResetQueue,
  type PasswordResetJob,
} from './password-reset.queue';
import { openRecipient } from './reset-recipient';

@Injectable()
export class PasswordResetWorker
  implements OnModuleInit, BeforeApplicationShutdown
{
  private readonly logger = new Logger(PasswordResetWorker.name);
  private readonly from: string;
  private readonly mail: Transporter<
    SMTPTransport.SentMessageInfo,
    SMTPTransport.Options
  >;
  private readonly worker: Worker<PasswordResetJob, void>;
  private readonly health = createServer();

  constructor(
    private readonly config: AuthConfig,
    private readonly database: DatabaseService,
  ) {
    const mail = smtpConfiguration(config.production);
    this.from = mail.from;
    this.mail = createTransport(mail.options);
    this.worker = new Worker<PasswordResetJob, void>(
      passwordResetQueue,
      (job) => this.send(job),
      {
        connection: { ...redisConnection(), maxRetriesPerRequest: null },
        concurrency: 2,
      },
    );
    this.worker.on('error', () => {
      this.logger.warn('Password reset worker connection unavailable');
    });
    this.worker.on('failed', (job) => {
      this.logger.warn(
        `Password reset delivery failed for job ${job?.id ?? 'unknown'}`,
      );
    });
  }

  async onModuleInit(): Promise<void> {
    const client = await this.worker.waitUntilReady();
    this.health.on('request', (request, response) => {
      if (request.url !== '/health') {
        response.writeHead(404).end();
        return;
      }
      const ready = client.status === 'ready' && this.worker.isRunning();
      response.writeHead(ready ? 200 : 503).end();
    });
    this.health.listen(4001, '127.0.0.1');
  }

  async beforeApplicationShutdown(): Promise<void> {
    this.health.close();
    await this.worker.close();
    this.mail.close();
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
        record.expiresAt > new Date(),
      );
    });
    if (!eligible) return;

    const link = new URL('/reset-password', this.config.origin);
    link.hash = new URLSearchParams({ token }).toString();
    const safeLink = link.href
      .replaceAll('&', '&amp;')
      .replaceAll('"', '&quot;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;');

    await this.mail.sendMail({
      from: this.from,
      to: { name: '', address: email },
      messageId: `<password-reset-${resetId}@${link.hostname}>`,
      subject: 'Reset your TeamFlow password',
      text: `Use this link to reset your TeamFlow password. It expires in 30 minutes.\n\n${link.href}\n\nIf you did not request this, you can ignore this message.`,
      html: `<!doctype html><html lang="en"><body style="font:16px system-ui,sans-serif;color:#202736"><main style="max-width:520px;margin:32px auto;padding:24px"><h1 style="font-size:24px">Reset your TeamFlow password</h1><p>This link expires in 30 minutes and can be used once.</p><p><a href="${safeLink}" style="display:inline-block;padding:12px 18px;background:#164e63;color:white;border-radius:5px">Reset password</a></p><p>If you did not request this, you can ignore this message.</p></main></body></html>`,
    });
  }
}
