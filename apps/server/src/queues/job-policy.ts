import type { Logger } from '@nestjs/common';
import type { DefaultJobOptions, Job } from 'bullmq';

export const jobPolicy = {
  attempts: 4,
  backoff: { type: 'exponential', delay: 2_000 },
  removeOnComplete: true,
  removeOnFail: { age: 86_400, count: 200 },
} satisfies DefaultJobOptions;

export function logJobFailure(logger: Logger, queue: string, job?: Job) {
  const attempt = job?.attemptsMade;
  const maxAttempts = job?.opts.attempts ?? 1;
  logger.warn({
    event: 'job_failed',
    queue,
    job: job?.name,
    attempt,
    maxAttempts,
    exhausted: attempt === undefined ? undefined : attempt >= maxAttempts,
  });
}
