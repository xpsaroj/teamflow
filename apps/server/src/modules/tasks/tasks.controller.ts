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
  UseGuards,
} from '@nestjs/common';
import { AccessGuard, CurrentPrincipal } from '../auth/access.strategy';
import type { Principal } from '../auth/auth-tokens';
import {
  ActivityLimitDto,
  CreateTaskDto,
  LabelInputDto,
  ProjectTaskParams,
  TaskInputDto,
  TaskListDto,
  TaskParams,
  taskActor,
} from './tasks.dto';
import { TasksService } from './tasks.service';

const success = <T>(data: T) => ({ success: true, data });

@Controller('teams/:teamId/projects/:projectId/tasks')
@ApiCookieAuth('session')
@UseGuards(AccessGuard)
export class TasksController {
  constructor(private readonly tasks: TasksService) {}

  @Get()
  list(
    @Param() params: ProjectTaskParams,
    @CurrentPrincipal() user: Principal,
    @Query() query: TaskListDto,
  ) {
    return this.tasks.list(taskActor(params, user.userId), query);
  }

  @Post()
  async create(
    @Param() params: ProjectTaskParams,
    @CurrentPrincipal() user: Principal,
    @Body() input: CreateTaskDto,
  ) {
    return success(
      await this.tasks.create(taskActor(params, user.userId), input),
    );
  }

  @Get('labels')
  async labels(
    @Param() params: ProjectTaskParams,
    @CurrentPrincipal() user: Principal,
  ) {
    return success(await this.tasks.labelList(taskActor(params, user.userId)));
  }

  @Post('labels')
  async createLabel(
    @Param() params: ProjectTaskParams,
    @CurrentPrincipal() user: Principal,
    @Body() input: LabelInputDto,
  ) {
    return success(
      await this.tasks.createLabel(taskActor(params, user.userId), input),
    );
  }

  @Get(':taskId')
  async get(@Param() params: TaskParams, @CurrentPrincipal() user: Principal) {
    return success(await this.tasks.get(taskActor(params, user.userId)));
  }

  @Patch(':taskId')
  async update(
    @Param() params: TaskParams,
    @CurrentPrincipal() user: Principal,
    @Body() input: TaskInputDto,
  ) {
    return success(
      await this.tasks.update(taskActor(params, user.userId), input),
    );
  }

  @Delete(':taskId')
  async remove(
    @Param() params: TaskParams,
    @CurrentPrincipal() user: Principal,
  ) {
    await this.tasks.remove(taskActor(params, user.userId));
    return success(null);
  }

  @Get(':taskId/activity')
  activity(
    @Param() params: TaskParams,
    @CurrentPrincipal() user: Principal,
    @Query() query: ActivityLimitDto,
  ) {
    return this.tasks.activity(taskActor(params, user.userId), query);
  }
}
