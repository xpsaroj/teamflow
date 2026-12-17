import { Controller, Get, Header, Module } from '@nestjs/common';
import { RedisModule } from '../redis/redis.module';
import { RedisService } from '../redis/redis.service';
import { apiRegistry, redisMemory, redisUp } from './api-metrics';

@Controller('metrics')
class MetricsController {
  constructor(private readonly redis: RedisService) {}

  @Get()
  @Header('Content-Type', apiRegistry.contentType)
  @Header('Cache-Control', 'no-store')
  async scrape(): Promise<string> {
    let memory = Number.NaN;
    if (this.redis.client.status === 'ready') {
      try {
        const response = await this.redis.client.info('memory');
        const bytes = /^used_memory:(\d+)\r?$/m.exec(response)?.[1];
        if (bytes) memory = Number(bytes);
      } catch {
        // A Redis outage should still return the rest of the API metrics.
      }
    }
    redisUp.set(Number.isFinite(memory) ? 1 : 0);
    redisMemory.set(memory);
    return apiRegistry.metrics();
  }
}

@Module({ imports: [RedisModule], controllers: [MetricsController] })
export class MetricsModule {}
