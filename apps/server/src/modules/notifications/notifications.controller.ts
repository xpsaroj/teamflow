import { ApiCookieAuth } from '@nestjs/swagger';
import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AccessGuard, CurrentPrincipal } from '../auth/access.strategy';
import type { Principal } from '../auth/auth-tokens';
import { InboxQueryDto } from './notifications.dto';
import { NotificationsService } from './notifications.service';

@Controller('notifications')
@ApiCookieAuth('session')
@UseGuards(AccessGuard)
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}
  @Get()
  list(@CurrentPrincipal() user: Principal, @Query() query: InboxQueryDto) {
    return this.notifications.list(user.userId, query);
  }
  @Get('unread-count')
  async count(@CurrentPrincipal() user: Principal) {
    return {
      success: true,
      data: { count: await this.notifications.unreadCount(user.userId) },
    };
  }
  @Patch('read-all')
  async readAll(@CurrentPrincipal() user: Principal) {
    await this.notifications.markAllRead(user.userId);
    return { success: true, data: null };
  }
  @Patch(':id/read')
  async read(
    @CurrentPrincipal() user: Principal,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    await this.notifications.markRead(user.userId, id);
    return { success: true, data: null };
  }
}
