import {
  Controller,
  Get,
  Header,
  ServiceUnavailableException,
} from '@nestjs/common';
import { DatabaseService } from '../database/database.service';

@Controller('health')
export class HealthController {
  constructor(private readonly database: DatabaseService) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  check() {
    return { success: true, data: { status: 'ok' } };
  }

  @Get('ready')
  @Header('Cache-Control', 'no-store')
  async checkReadiness() {
    try {
      await this.database.checkReadiness();
    } catch {
      throw new ServiceUnavailableException({
        success: false,
        error: {
          code: 'DATABASE_UNAVAILABLE',
          message: 'Database is unavailable',
        },
      });
    }

    return { success: true, data: { status: 'ready' } };
  }
}
