import { ApiCookieAuth } from '@nestjs/swagger';
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { AccessGuard, CurrentPrincipal } from '../auth/access.strategy';
import { AuthRateLimit } from '../auth/auth-rate-limit';
import type { Principal } from '../auth/auth-tokens';
import { TaskParams, taskActor } from '../tasks/tasks.dto';
import {
  CommentPageDto,
  CommentInputDto,
  CommentParams,
  MentionSearchDto,
} from './comments.dto';
import { CommentsService } from './comments.service';

@Controller('teams/:teamId/projects/:projectId/tasks/:taskId/comments')
@ApiCookieAuth('session')
@UseGuards(AccessGuard)
export class CommentsController {
  constructor(
    private readonly comments: CommentsService,
    private readonly limits: AuthRateLimit,
  ) {}
  @Get()
  list(
    @Param() params: TaskParams,
    @CurrentPrincipal() user: Principal,
    @Query() page: CommentPageDto,
  ) {
    return this.comments.list(taskActor(params, user.userId), page);
  }
  @Get('mentions')
  async mentions(
    @Param() params: TaskParams,
    @CurrentPrincipal() user: Principal,
    @Query() query: MentionSearchDto,
  ) {
    return {
      success: true,
      data: await this.comments.mentions(taskActor(params, user.userId), query),
    };
  }
  @Post()
  async create(
    @Param() params: TaskParams,
    @CurrentPrincipal() user: Principal,
    @Body() input: CommentInputDto,
    @Req() request: Request,
  ) {
    await this.limits.check(request, 'commentWrite', user.userId);
    return {
      success: true,
      data: await this.comments.create(taskActor(params, user.userId), input),
    };
  }
  @Patch(':commentId')
  async update(
    @Param() params: CommentParams,
    @CurrentPrincipal() user: Principal,
    @Body() input: CommentInputDto,
    @Req() request: Request,
  ) {
    await this.limits.check(request, 'commentWrite', user.userId);
    await this.comments.update(taskActor(params, user.userId), input);
    return { success: true, data: null };
  }
  @Delete(':commentId')
  async remove(
    @Param() params: CommentParams,
    @CurrentPrincipal() user: Principal,
  ) {
    await this.comments.remove(taskActor(params, user.userId));
    return { success: true, data: null };
  }
}
