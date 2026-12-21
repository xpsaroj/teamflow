import { ApiCookieAuth, ApiProperty } from '@nestjs/swagger';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { IsUUID } from 'class-validator';
import { PaginationDto } from '../../common/pagination';
import { AccessGuard, CurrentPrincipal } from '../auth/access.strategy';
import type { Principal } from '../auth/auth-tokens';
import {
  CandidateListDto,
  CreateProjectDto,
  ProjectInputDto,
  ProjectListDto,
} from './projects.dto';
import { ProjectsService } from './projects.service';

class ProjectParams {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  teamId!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  projectId!: string;
}

class MemberParams extends ProjectParams {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  userId!: string;
}

const success = <T>(data: T) => ({ success: true, data });

@Controller('teams/:teamId/projects')
@ApiCookieAuth('session')
@UseGuards(AccessGuard)
export class ProjectsController {
  constructor(private readonly projects: ProjectsService) {}

  @Get()
  list(
    @Param('teamId', ParseUUIDPipe) teamId: string,
    @CurrentPrincipal() user: Principal,
    @Query() query: ProjectListDto,
  ) {
    return this.projects.list(teamId, user.userId, query);
  }

  @Post()
  async create(
    @Param('teamId', ParseUUIDPipe) teamId: string,
    @CurrentPrincipal() user: Principal,
    @Body() input: CreateProjectDto,
  ) {
    return success(await this.projects.create(teamId, user.userId, input));
  }

  @Get(':projectId')
  async get(
    @Param() params: ProjectParams,
    @CurrentPrincipal() user: Principal,
  ) {
    return success(
      await this.projects.get(params.teamId, params.projectId, user.userId),
    );
  }

  @Patch(':projectId')
  async update(
    @Param() params: ProjectParams,
    @CurrentPrincipal() user: Principal,
    @Body() input: ProjectInputDto,
  ) {
    return success(
      await this.projects.update(
        params.teamId,
        params.projectId,
        user.userId,
        input,
      ),
    );
  }

  @Post(':projectId/archive')
  @HttpCode(200)
  async archive(
    @Param() params: ProjectParams,
    @CurrentPrincipal() user: Principal,
  ) {
    await this.projects.setArchived(
      params.teamId,
      params.projectId,
      user.userId,
      true,
    );
    return success(null);
  }

  @Post(':projectId/restore')
  @HttpCode(200)
  async restore(
    @Param() params: ProjectParams,
    @CurrentPrincipal() user: Principal,
  ) {
    await this.projects.setArchived(
      params.teamId,
      params.projectId,
      user.userId,
      false,
    );
    return success(null);
  }

  @Delete(':projectId')
  async delete(
    @Param() params: ProjectParams,
    @CurrentPrincipal() user: Principal,
  ) {
    await this.projects.delete(params.teamId, params.projectId, user.userId);
    return success(null);
  }

  @Get(':projectId/members')
  members(
    @Param() params: ProjectParams,
    @CurrentPrincipal() user: Principal,
    @Query() query: PaginationDto,
  ) {
    return this.projects.members(
      params.teamId,
      params.projectId,
      user.userId,
      query,
    );
  }

  @Get(':projectId/candidates')
  candidates(
    @Param() params: ProjectParams,
    @CurrentPrincipal() user: Principal,
    @Query() query: CandidateListDto,
  ) {
    return this.projects.candidates(
      params.teamId,
      params.projectId,
      user.userId,
      query,
    );
  }

  @Post(':projectId/members/:userId')
  @HttpCode(200)
  async addMember(
    @Param() params: MemberParams,
    @CurrentPrincipal() user: Principal,
  ) {
    await this.projects.addMember(
      params.teamId,
      params.projectId,
      user.userId,
      params.userId,
    );
    return success(null);
  }

  @Delete(':projectId/members/:userId')
  async removeMember(
    @Param() params: MemberParams,
    @CurrentPrincipal() user: Principal,
  ) {
    await this.projects.removeMember(
      params.teamId,
      params.projectId,
      user.userId,
      params.userId,
    );
    return success(null);
  }
}
