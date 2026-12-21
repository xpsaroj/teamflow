import { ApiCookieAuth } from '@nestjs/swagger';
import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  UseGuards,
} from '@nestjs/common';
import { PaginationDto } from '../../common/pagination';
import { AccessGuard, CurrentPrincipal } from '../auth/access.strategy';
import type { Principal } from '../auth/auth-tokens';
import { ProjectTaskParams } from '../tasks/tasks.dto';
import { ActivityService } from './activity.service';

@Controller('teams/:teamId')
@ApiCookieAuth('session')
@UseGuards(AccessGuard)
export class ActivityController {
  constructor(private readonly activities: ActivityService) {}
  @Get('activity')
  team(
    @Param('teamId', ParseUUIDPipe) teamId: string,
    @CurrentPrincipal() user: Principal,
    @Query() query: PaginationDto,
  ) {
    return this.activities.team(teamId, user.userId, query);
  }
  @Get('projects/:projectId/activity')
  project(
    @Param() params: ProjectTaskParams,
    @CurrentPrincipal() user: Principal,
    @Query() query: PaginationDto,
  ) {
    return this.activities.project(
      params.teamId,
      params.projectId,
      user.userId,
      query,
    );
  }
}
