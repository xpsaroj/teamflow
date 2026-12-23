import {
  Injectable,
  Logger,
  type BeforeApplicationShutdown,
  type OnModuleInit,
} from '@nestjs/common';
import { Queue, UnrecoverableError, Worker } from 'bullmq';
import { reminderConfiguration } from '../config/reminders';
import { DatabaseService } from '../database/database.service';
import { observeWorker } from '../metrics/worker-metrics';
import { redisConnection } from '../redis/redis.service';
import {
  createDeadlineNotifications,
  deadlineJobs,
  deadlineQueue,
  type DeadlineJob,
} from './deadline-notifications';
import { jobPolicy, logJobFailure } from './job-policy';

type JobData = Record<string, never>;

@Injectable()
export class DeadlineWorker implements OnModuleInit, BeforeApplicationShutdown {
  private readonly logger = new Logger(DeadlineWorker.name);
  private readonly config = reminderConfiguration();
  private readonly queue = new Queue<JobData, number, DeadlineJob>(
    deadlineQueue,
    {
      connection: {
        ...redisConnection(),
        maxRetriesPerRequest: 1,
        commandTimeout: 3_000,
      },
    },
  );
  private readonly worker: Worker<JobData, number, DeadlineJob>;
  private client?: { status: string };

  constructor(database: DatabaseService) {
    this.worker = new Worker<JobData, number, DeadlineJob>(
      deadlineQueue,
      async ({ name }) => {
        if (!deadlineJobs.includes(name))
          throw new UnrecoverableError('Unknown deadline job');
        try {
          const inserted = await createDeadlineNotifications(
            database.db,
            name,
            this.config.leadDays,
          );
          if (inserted > 0)
            this.logger.log({
              event: 'deadline_notifications_created',
              job: name,
              count: inserted,
            });
          return inserted;
        } catch {
          throw new Error('Deadline notification write failed');
        }
      },
      {
        connection: { ...redisConnection(), maxRetriesPerRequest: null },
        concurrency: 1,
      },
    );
    this.queue.on('error', () => {
      this.logger.warn('Deadline queue connection unavailable');
    });
    observeWorker(this.worker);
    this.worker.on('error', () => {
      this.logger.warn('Deadline worker connection unavailable');
    });
    this.worker.on('failed', (job) => {
      logJobFailure(this.logger, deadlineQueue, job);
    });
  }

  async onModuleInit(): Promise<void> {
    await this.worker.waitUntilReady();
    for (const name of deadlineJobs) {
      await this.queue.upsertJobScheduler(
        name,
        { every: this.config.intervalMs },
        { name, data: {}, opts: jobPolicy },
      );
    }
    this.client = await this.worker.getBackend().client;
  }

  isReady(): boolean {
    return this.client?.status === 'ready' && this.worker.isRunning();
  }

  async beforeApplicationShutdown(): Promise<void> {
    await this.worker.close();
    await this.queue.close();
  }
}
