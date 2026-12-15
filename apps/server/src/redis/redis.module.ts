import {
  Injectable,
  Logger,
  Module,
  type OnApplicationShutdown,
} from '@nestjs/common';
import Redis, { type RedisOptions } from 'ioredis';

export function redisConnection(): RedisOptions {
  const port = Number(process.env.REDIS_PORT ?? 6379);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('REDIS_PORT must be a valid TCP port');
  }
  return {
    host: process.env.REDIS_HOST || 'redis',
    port,
    password: process.env.REDIS_PASSWORD || undefined,
    connectTimeout: 3_000,
  };
}

@Injectable()
export class RedisService implements OnApplicationShutdown {
  readonly client = new Redis({
    ...redisConnection(),
    maxRetriesPerRequest: 1,
    enableOfflineQueue: false,
    commandTimeout: 2_000,
  });

  constructor() {
    const logger = new Logger(RedisService.name);
    this.client.on('error', () => {
      logger.warn('Redis connection unavailable');
    });
  }

  onApplicationShutdown(): void {
    this.client.disconnect();
  }
}

@Module({ providers: [RedisService], exports: [RedisService] })
export class RedisModule {}
