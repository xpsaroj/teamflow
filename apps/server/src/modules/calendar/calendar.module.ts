import { ApiCookieAuth } from '@nestjs/swagger';
import { Controller, Get, Module, Query, UseGuards } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { AccessGuard, CurrentPrincipal } from '../auth/access.strategy';
import { AuthModule } from '../auth/auth.module';
import type { Principal } from '../auth/auth-tokens';
import { CalendarQuery } from './calendar.dto';
import { CalendarService } from './calendar.service';

@Controller('calendar')
@ApiCookieAuth('session')
@UseGuards(AccessGuard)
class CalendarController {
  constructor(private readonly service: CalendarService) {}
  @Get()
  async get(
    @CurrentPrincipal() user: Principal,
    @Query() query: CalendarQuery,
  ) {
    return { success: true, data: await this.service.get(user.userId, query) };
  }
}

@Module({
  imports: [AuthModule, DatabaseModule],
  controllers: [CalendarController],
  providers: [CalendarService],
})
export class CalendarModule {}
