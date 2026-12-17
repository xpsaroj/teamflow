import { Injectable, Logger, type OnApplicationShutdown } from '@nestjs/common';
import { createHash } from 'node:crypto';
import type Redis from 'ioredis';
import { recordCacheOperation } from '../metrics/api-metrics';
import { RedisService } from './redis.service';

const cachePrefix = 'teamflow:cache:v1';
const maxEntryBytes = 128 * 1024;

export function cacheKey(
  resource: 'project' | 'project-list' | 'dashboard',
  parts: readonly (string | number)[],
): string {
  const digest = createHash('sha256')
    .update(JSON.stringify(parts))
    .digest('hex');
  return `${cachePrefix}:${resource}:${digest}`;
}

@Injectable()
export class CacheService implements OnApplicationShutdown {
  private readonly client: Redis;
  private readonly logger = new Logger(CacheService.name);
  private lastWarning = 0;

  constructor(redis: RedisService) {
    this.client = redis.client.duplicate({
      commandTimeout: 150,
      maxRetriesPerRequest: 0,
      enableOfflineQueue: false,
      autoResendUnfulfilledCommands: false,
    });
    this.client.on('error', () => {
      this.warn('Cache connection unavailable');
    });
  }

  async remember<T extends object>(
    key: string | undefined,
    ttlSeconds: number,
    load: () => Promise<T>,
  ): Promise<T> {
    if (!key) return load();
    if (this.client.status !== 'ready') {
      recordCacheOperation('error');
      recordCacheOperation('miss');
      return load();
    }
    let entry: string | null;
    try {
      entry = await this.client.get(key);
    } catch {
      recordCacheOperation('error');
      recordCacheOperation('miss');
      this.warn('Cache read failed');
      return load();
    }
    if (entry !== null) {
      try {
        const value: unknown = JSON.parse(entry);
        if (
          value !== null &&
          typeof value === 'object' &&
          !Array.isArray(value)
        ) {
          recordCacheOperation('hit');
          return value as T;
        }
      } catch {
        // Rebuild invalid entries from PostgreSQL.
      }
      recordCacheOperation('error');
      this.warn('Cache entry was invalid');
    }

    recordCacheOperation('miss');
    const result = await load();
    try {
      const serialized = JSON.stringify(result);
      if (Buffer.byteLength(serialized) <= maxEntryBytes)
        await this.client.set(key, serialized, 'EX', ttlSeconds);
    } catch {
      recordCacheOperation('error');
      this.warn('Cache write failed');
    }
    return result;
  }

  onApplicationShutdown(): void {
    this.client.disconnect();
  }

  private warn(message: string): void {
    const now = Date.now();
    if (now - this.lastWarning < 30_000) return;
    this.lastWarning = now;
    this.logger.warn(message);
  }
}
