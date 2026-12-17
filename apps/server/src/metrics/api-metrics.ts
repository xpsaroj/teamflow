import type { RequestHandler } from 'express';
import {
  collectDefaultMetrics,
  Counter,
  Gauge,
  Histogram,
  Registry,
} from '@prometheus-io/client';

export const apiRegistry = new Registry();
collectDefaultMetrics({ register: apiRegistry });

const activeRequests = new Gauge({
  name: 'teamflow_http_active_requests',
  help: 'HTTP API requests currently in progress.',
  registers: [apiRegistry],
});
const requests = new Counter({
  name: 'teamflow_http_requests_total',
  help: 'HTTP API requests by method, route template and status.',
  labelNames: ['method', 'route', 'status'],
  registers: [apiRegistry],
});
const errors = new Counter({
  name: 'teamflow_http_errors_total',
  help: 'HTTP API requests ending with 4xx or 5xx status.',
  labelNames: ['method', 'route', 'status'],
  registers: [apiRegistry],
});
const duration = new Histogram({
  name: 'teamflow_http_request_duration_seconds',
  help: 'HTTP API request duration through response completion or client disconnect.',
  labelNames: ['method', 'route', 'status'],
  buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 15],
  registers: [apiRegistry],
});

const methods = new Set([
  'GET',
  'HEAD',
  'POST',
  'PATCH',
  'PUT',
  'DELETE',
  'OPTIONS',
]);

export const observeHttp: RequestHandler = (request, response, next) => {
  if (!request.path.startsWith('/api/') || request.path === '/api/metrics') {
    next();
    return;
  }

  activeRequests.inc();
  const stop = duration.startTimer();
  response.once('close', () => {
    activeRequests.dec();
    const statusCode = response.writableFinished ? response.statusCode : 499;
    const matched = (request.route as { path?: unknown } | undefined)?.path;
    const labels = {
      method: methods.has(request.method) ? request.method : 'OTHER',
      route: typeof matched === 'string' ? matched : 'unmatched',
      status: String(statusCode),
    };
    requests.inc(labels);
    if (statusCode >= 400) errors.inc(labels);
    stop(labels);
  });
  next();
};

const cacheOperations = new Counter({
  name: 'teamflow_cache_operations_total',
  help: 'Cache hits, misses and errors. An invalid or failed read can count as both a miss and an error.',
  labelNames: ['result'],
  registers: [apiRegistry],
});
for (const result of ['hit', 'miss', 'error'] as const)
  cacheOperations.labels(result).inc(0);

export function recordCacheOperation(result: 'hit' | 'miss' | 'error'): void {
  cacheOperations.labels(result).inc();
}

export const redisUp = new Gauge({
  name: 'teamflow_redis_up',
  help: 'Whether the API successfully sampled the Redis server.',
  registers: [apiRegistry],
});
export const redisMemory = new Gauge({
  name: 'teamflow_redis_used_memory_bytes',
  help: 'Bytes allocated by Redis. NaN indicates the server could not be sampled.',
  registers: [apiRegistry],
});
