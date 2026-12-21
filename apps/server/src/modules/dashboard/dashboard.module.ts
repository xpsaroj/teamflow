import { ApiCookieAuth } from '@nestjs/swagger';
import { Controller, Get, Module, UseGuards } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { RedisModule } from '../../redis/redis.module';
import { AccessGuard, CurrentPrincipal } from '../auth/access.strategy';
import { AuthModule } from '../auth/auth.module';
import type { Principal } from '../auth/auth-tokens';

import { DashboardService } from './dashboard.service';

@Controller('dashboard')
@ApiCookieAuth('session')
@UseGuards(AccessGuard)
class DashboardController {
  constructor(private readonly service: DashboardService) {}
  @Get()
  async get(@CurrentPrincipal() user: Principal) {
    return { success: true, data: await this.service.get(user.userId) };
  }
}

@Module({
  imports: [AuthModule, DatabaseModule, RedisModule],
  controllers: [DashboardController],
  providers: [DashboardService],
})
export class DashboardModule {}
