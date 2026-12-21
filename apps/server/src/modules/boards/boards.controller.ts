import { ApiCookieAuth } from '@nestjs/swagger';
import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AccessGuard, CurrentPrincipal } from '../auth/access.strategy';
import type { Principal } from '../auth/auth-tokens';
import { ProjectTaskParams, TaskParams, taskActor } from '../tasks/tasks.dto';
import {
  BoardColumnParams,
  BoardQueryDto,
  MoveTaskDto,
  RenameColumnDto,
  ReorderColumnsDto,
} from './boards.dto';
import { BoardsService } from './boards.service';

const success = <T>(data: T) => ({ success: true, data });

@Controller('teams/:teamId/projects/:projectId/board')
@ApiCookieAuth('session')
@UseGuards(AccessGuard)
export class BoardsController {
  constructor(private readonly boards: BoardsService) {}

  @Get()
  async get(
    @Param() params: ProjectTaskParams,
    @CurrentPrincipal() user: Principal,
    @Query() query: BoardQueryDto,
  ) {
    return success(
      await this.boards.get(taskActor(params, user.userId), query),
    );
  }

  @Patch('tasks/:taskId')
  async move(
    @Param() params: TaskParams,
    @CurrentPrincipal() user: Principal,
    @Query() query: BoardQueryDto,
    @Body() input: MoveTaskDto,
  ) {
    return success(
      await this.boards.move(taskActor(params, user.userId), input, query),
    );
  }

  @Patch('columns/order')
  async reorder(
    @Param() params: ProjectTaskParams,
    @CurrentPrincipal() user: Principal,
    @Query() query: BoardQueryDto,
    @Body() input: ReorderColumnsDto,
  ) {
    return success(
      await this.boards.reorder(taskActor(params, user.userId), input, query),
    );
  }

  @Patch('columns/:columnId')
  async rename(
    @Param() params: BoardColumnParams,
    @CurrentPrincipal() user: Principal,
    @Query() query: BoardQueryDto,
    @Body() input: RenameColumnDto,
  ) {
    return success(
      await this.boards.rename(taskActor(params, user.userId), input, query),
    );
  }
}
