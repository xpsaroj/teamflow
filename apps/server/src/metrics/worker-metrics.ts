import type { Job, Worker } from 'bullmq';
import { Counter, Histogram, Registry } from '@prometheus-io/client';

export const workerRegistry = new Registry();
const attempts = new Counter({
  name: 'teamflow_bullmq_attempts_total',
  help: 'Completed BullMQ job attempts, including retries, by queue and outcome.',
  labelNames: ['queue', 'outcome'],
  registers: [workerRegistry],
});
const duration = new Histogram({
  name: 'teamflow_bullmq_processing_duration_seconds',
  help: 'Time spent processing a BullMQ job attempt.',
  labelNames: ['queue', 'outcome'],
  buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 15, 30],
  registers: [workerRegistry],
});

export function observeWorker<Data, Result, Name extends string>(
  worker: Worker<Data, Result, Name>,
): void {
  const queue = worker.name;
  attempts.labels(queue, 'completed').inc(0);
  attempts.labels(queue, 'failed').inc(0);

  function record(
    outcome: 'completed' | 'failed',
    job?: Job<Data, Result, Name>,
  ) {
    attempts.labels(queue, outcome).inc();
    if (job?.processedOn !== undefined) {
      const elapsed = (Date.now() - job.processedOn) / 1_000;
      duration.labels(queue, outcome).observe(Math.max(0, elapsed));
    }
  }

  worker.on('completed', (job) => {
    record('completed', job);
  });
  worker.on('failed', (job) => {
    record('failed', job);
  });
}
