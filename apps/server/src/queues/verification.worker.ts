import {
  Injectable,
  Logger,
  type BeforeApplicationShutdown,
  type OnModuleInit,
} from '@nestjs/common';
import { Queue, Worker } from 'bullmq';
import { and, asc, eq, gt, isNull, lte } from 'drizzle-orm';
import { AuthConfig } from '../config/auth';
import { DatabaseService } from '../database/database.service';
import { emailVerifications as requests, users } from '../database/schema';
import { observeWorker } from '../metrics/worker-metrics';
import { tokenDigest } from '../modules/auth/auth-tokens';
import { verificationToken } from '../modules/auth/email-verification';
import { redisConnection } from '../redis/redis.service';
import { jobPolicy, logJobFailure } from './job-policy';
import { MailSender } from './mail-sender';

type Delivery = { requestId?: string };
const queueName = 'email-verification';

@Injectable()
export class VerificationWorker
  implements OnModuleInit, BeforeApplicationShutdown
{
  private readonly logger = new Logger(VerificationWorker.name);
  private readonly queue = new Queue<Delivery>(queueName, {
    connection: {
      ...redisConnection(),
      maxRetriesPerRequest: 1,
      commandTimeout: 3000,
    },
    defaultJobOptions: jobPolicy,
  });
  private readonly worker: Worker<Delivery, void>;
  private client?: { status: string };

  constructor(
    private readonly database: DatabaseService,
    private readonly config: AuthConfig,
    private readonly mail: MailSender,
  ) {
    this.worker = new Worker<Delivery, void>(
      queueName,
      async (job) => {
        const id = job.data.requestId;
        try {
          if (!id) await this.dispatch();
          else await this.deliver(id);
        } catch {
          if (id && job.attemptsMade + 1 >= (job.opts.attempts ?? 1)) {
            await this.database.db
              .update(requests)
              .set({ failedAt: new Date() })
              .where(eq(requests.id, id))
              .catch(() => {
                this.logger.warn(
                  'Could not record verification delivery failure',
                );
              });
          }
          throw new Error('Verification email processing failed');
        }
      },
      {
        connection: { ...redisConnection(), maxRetriesPerRequest: null },
        concurrency: 2,
      },
    );
    observeWorker(this.worker);
    this.worker.on('failed', (job) => {
      logJobFailure(this.logger, queueName, job);
    });
    const warn = () => {
      this.logger.warn('Verification queue connection unavailable');
    };
    this.queue.on('error', warn);
    this.worker.on('error', warn);
  }

  async onModuleInit() {
    await this.worker.waitUntilReady();
    await this.queue.upsertJobScheduler(
      'verification-outbox',
      { every: 3000 },
      { name: 'dispatch', data: {}, opts: jobPolicy },
    );
    this.client = await this.worker.getBackend().client;
  }

  isReady() {
    return this.client?.status === 'ready' && this.worker.isRunning();
  }

  async beforeApplicationShutdown() {
    await this.worker.close();
    await this.queue.close();
  }

  private pending() {
    return and(
      isNull(requests.emailSentAt),
      isNull(requests.failedAt),
      gt(requests.expiresAt, new Date()),
    );
  }

  private async dispatch() {
    const db = this.database.db;
    await db.delete(requests).where(lte(requests.expiresAt, new Date()));
    const pending = await db
      .select({ requestId: requests.id })
      .from(requests)
      .where(this.pending())
      .orderBy(asc(requests.createdAt))
      .limit(100);
    if (pending.length)
      await this.queue.addBulk(
        pending.map((data) => ({
          name: 'send',
          data,
          opts: { jobId: data.requestId },
        })),
      );
  }

  private async deliver(id: string) {
    const db = this.database.db;
    const [request] = await db
      .select({
        email: requests.email,
        hash: requests.tokenHash,
        verified: users.emailVerifiedAt,
      })
      .from(requests)
      .leftJoin(users, eq(users.email, requests.email))
      .where(and(eq(requests.id, id), this.pending()));
    if (!request) return;
    const token = verificationToken(id, this.config.resetSecret);
    if (tokenDigest(token) !== request.hash)
      throw new Error('Verification key changed');
    const link = new URL(
      request.verified ? '/login' : '/register',
      this.config.origin,
    );
    if (!request.verified)
      link.hash = new URLSearchParams({ token }).toString();
    await this.mail.send({
      id: 'verification-' + id,
      to: request.email,
      subject: request.verified
        ? 'Your TeamFlow account'
        : 'Verify your email for TeamFlow',
      description: request.verified
        ? 'You already have a TeamFlow account. Sign in with your password or use Forgot password to reset it.'
        : 'Confirm your email address to continue to TeamFlow. This link expires 15 minutes after you request it.',
      action: request.verified ? 'Sign in' : 'Verify email',
      link,
      footer:
        'If you did not request this, ignore this email. Do not share this link.',
    });
    await db
      .update(requests)
      .set({ emailSentAt: new Date() })
      .where(eq(requests.id, id));
  }
}
