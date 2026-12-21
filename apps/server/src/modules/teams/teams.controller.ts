import { ApiCookieAuth } from '@nestjs/swagger';
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { PaginationDto } from '../../common/pagination';
import { AccessGuard, CurrentPrincipal } from '../auth/access.strategy';
import type { Principal } from '../auth/auth-tokens';
import { TeamInputDto, TeamRoleDto } from './teams.dto';
import { TeamsService } from './teams.service';

@Controller('teams')
@ApiCookieAuth('session')
@UseGuards(AccessGuard)
export class TeamsController {
  constructor(private readonly teams: TeamsService) {}

  @Get()
  list(@CurrentPrincipal() user: Principal, @Query() page: PaginationDto) {
    return this.teams.list(user.userId, page);
  }

  @Post()
  async create(
    @CurrentPrincipal() user: Principal,
    @Body() input: TeamInputDto,
  ) {
    return { success: true, data: await this.teams.create(user.userId, input) };
  }

  @Get(':teamId')
  async detail(
    @Param('teamId', ParseUUIDPipe) teamId: string,
    @CurrentPrincipal() user: Principal,
  ) {
    return { success: true, data: await this.teams.get(teamId, user.userId) };
  }

  @Patch(':teamId')
  async update(
    @Param('teamId', ParseUUIDPipe) teamId: string,
    @CurrentPrincipal() user: Principal,
    @Body() input: TeamInputDto,
  ) {
    return {
      success: true,
      data: await this.teams.update(teamId, user.userId, input),
    };
  }

  @Delete(':teamId')
  async delete(
    @Param('teamId', ParseUUIDPipe) teamId: string,
    @CurrentPrincipal() user: Principal,
  ) {
    await this.teams.delete(teamId, user.userId);
    return { success: true, data: null };
  }

  @Get(':teamId/members')
  members(
    @Param('teamId', ParseUUIDPipe) teamId: string,
    @CurrentPrincipal() user: Principal,
    @Query() page: PaginationDto,
  ) {
    return this.teams.members(teamId, user.userId, page);
  }

  @Patch(':teamId/members/:memberId')
  async setRole(
    @Param('teamId', ParseUUIDPipe) teamId: string,
    @Param('memberId', ParseUUIDPipe) memberId: string,
    @CurrentPrincipal() user: Principal,
    @Body() input: TeamRoleDto,
  ) {
    await this.teams.setMemberRole(teamId, user.userId, memberId, input.role);
    return { success: true, data: null };
  }

  @Delete(':teamId/members/:memberId')
  async remove(
    @Param('teamId', ParseUUIDPipe) teamId: string,
    @Param('memberId', ParseUUIDPipe) memberId: string,
    @CurrentPrincipal() user: Principal,
  ) {
    await this.teams.removeMember(teamId, user.userId, memberId);
    return { success: true, data: null };
  }
}
