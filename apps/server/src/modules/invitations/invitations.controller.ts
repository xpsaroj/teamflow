import { ApiCookieAuth } from '@nestjs/swagger';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { PaginationDto } from '../../common/pagination';
import { AccessGuard, CurrentPrincipal } from '../auth/access.strategy';
import { AuthRateLimit } from '../auth/auth-rate-limit';
import type { Principal } from '../auth/auth-tokens';
import {
  CreateInvitationDto,
  DecideInvitationDto,
  InvitationTokenDto,
} from './invitations.dto';
import { InvitationsService } from './invitations.service';

@Controller('teams/:teamId/invitations')
@ApiCookieAuth('session')
@UseGuards(AccessGuard)
export class TeamInvitationsController {
  constructor(
    private readonly invitations: InvitationsService,
    private readonly rates: AuthRateLimit,
  ) {}

  @Get()
  list(
    @Param('teamId', ParseUUIDPipe) teamId: string,
    @CurrentPrincipal() user: Principal,
    @Query() page: PaginationDto,
  ) {
    return this.invitations.list(teamId, user.userId, page);
  }

  @Post()
  async create(
    @Param('teamId', ParseUUIDPipe) teamId: string,
    @CurrentPrincipal() user: Principal,
    @Body() input: CreateInvitationDto,
    @Req() request: Request,
  ) {
    await this.rates.check(request, 'invite', user.userId);
    return {
      success: true,
      data: await this.invitations.create(teamId, user.userId, input),
    };
  }

  @Delete(':id')
  async revoke(
    @Param('teamId', ParseUUIDPipe) teamId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentPrincipal() user: Principal,
  ) {
    await this.invitations.revoke(teamId, user.userId, id);
    return { success: true, data: null };
  }
}

@Controller('invitations')
@ApiCookieAuth('session')
@UseGuards(AccessGuard)
export class InvitationsController {
  constructor(
    private readonly invitations: InvitationsService,
    private readonly rates: AuthRateLimit,
  ) {}

  @Post('preview')
  @HttpCode(200)
  async preview(
    @CurrentPrincipal() user: Principal,
    @Body() input: InvitationTokenDto,
  ) {
    return {
      success: true,
      data: await this.invitations.preview(user.userId, input.token),
    };
  }

  @Post('decision')
  @HttpCode(200)
  async decide(
    @CurrentPrincipal() user: Principal,
    @Body() input: DecideInvitationDto,
    @Req() request: Request,
  ) {
    await this.rates.check(request, 'invitationDecision', user.userId);
    return {
      success: true,
      data: await this.invitations.decide(user.userId, input),
    };
  }
}
