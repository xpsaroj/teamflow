import { randomUUID } from 'node:crypto';
import {
  Injectable,
  Logger,
  ServiceUnavailableException,
  type OnApplicationShutdown,
} from '@nestjs/common';
import { Queue } from 'bullmq';
import { AuthConfig } from '../config/auth';
import { redisConnection } from '../redis/redis.service';
import { sealRecipient } from './reset-recipient';

export const passwordResetQueue = 'password-reset-email';

export type PasswordResetJob = { recipient: string; resetId: string };

@Injectable()
export class PasswordResetQueue implements OnApplicationShutdown {
  private readonly queue = new Queue<PasswordResetJob>(passwordResetQueue, {
    connection: {
      ...redisConnection(),
      maxRetriesPerRequest: 1,
      commandTimeout: 3_000,
    },
    defaultJobOptions: {
      attempts: 4,
      backoff: { type: 'exponential', delay: 2_000 },
      removeOnComplete: true,
      removeOnFail: { age: 3_600, count: 200 },
    },
  });

  constructor(private readonly config: AuthConfig) {
    const logger = new Logger(PasswordResetQueue.name);
    this.queue.on('error', () => {
      logger.warn('Password reset queue unavailable');
    });
  }

  async enqueue(email: string): Promise<void> {
    try {
      const resetId = randomUUID();
      const recipient = sealRecipient(email, resetId, this.config.resetSecret);
      await this.queue.add(
        'send-password-reset',
        { recipient, resetId },
        { jobId: resetId },
      );
    } catch {
      throw new ServiceUnavailableException(
        'Password reset is temporarily unavailable',
      );
    }
  }

  async onApplicationShutdown(): Promise<void> {
    await this.queue.close();
  }
}
