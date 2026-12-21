import {
  ApiCookieAuth,
  ApiConsumes,
  ApiBody,
  ApiOkResponse,
} from '@nestjs/swagger';
import {
  Body,
  Controller,
  Delete,
  Get,
  Injectable,
  Param,
  Patch,
  Post,
  Req,
  StreamableFile,
  UnauthorizedException,
  UploadedFile,
  UseGuards,
  UseInterceptors,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Request } from 'express';
import { AccessGuard, CurrentPrincipal } from '../auth/access.strategy';
import { AuthRateLimit } from '../auth/auth-rate-limit';
import type { Principal } from '../auth/auth-tokens';
import {
  maxAttachmentBytes,
  TaskAttachmentsService,
} from './task-attachments.service';
import { TaskChecklistsService } from './task-checklists.service';
import {
  AttachmentParams,
  ChecklistParams,
  ItemInputDto,
  ItemParams,
  ItemUpdateDto,
  TaskParams,
  taskActor,
  TextInputDto,
} from './tasks.dto';

const success = <T>(data: T) => ({ success: true, data });

@Injectable()
export class AttachmentUploadLimit implements CanActivate {
  constructor(private readonly limits: AuthRateLimit) {}

  async canActivate(context: ExecutionContext) {
    const request = context
      .switchToHttp()
      .getRequest<Request & { user?: Principal }>();
    if (!request.user) throw new UnauthorizedException();
    await this.limits.check(request, 'attachmentUpload', request.user.userId);
    return true;
  }
}

@Controller('teams/:teamId/projects/:projectId/tasks/:taskId')
@ApiCookieAuth('session')
@UseGuards(AccessGuard)
export class TaskResourcesController {
  constructor(
    private readonly checklists: TaskChecklistsService,
    private readonly attachments: TaskAttachmentsService,
    private readonly limits: AuthRateLimit,
  ) {}

  @Post('checklists')
  async createChecklist(
    @Param() params: TaskParams,
    @CurrentPrincipal() user: Principal,
    @Body() input: TextInputDto,
  ) {
    return success(
      await this.checklists.create(taskActor(params, user.userId), input),
    );
  }

  @Patch('checklists/:checklistId')
  async renameChecklist(
    @Param() params: ChecklistParams,
    @CurrentPrincipal() user: Principal,
    @Body() input: TextInputDto,
  ) {
    await this.checklists.rename(taskActor(params, user.userId), input);
    return success(null);
  }

  @Delete('checklists/:checklistId')
  async removeChecklist(
    @Param() params: ChecklistParams,
    @CurrentPrincipal() user: Principal,
  ) {
    await this.checklists.remove(taskActor(params, user.userId));
    return success(null);
  }

  @Post('checklists/:checklistId/items')
  async createItem(
    @Param() params: ChecklistParams,
    @CurrentPrincipal() user: Principal,
    @Body() input: ItemInputDto,
  ) {
    return success(
      await this.checklists.createItem(taskActor(params, user.userId), input),
    );
  }

  @Patch('checklists/:checklistId/items/:itemId')
  async changeItem(
    @Param() params: ItemParams,
    @CurrentPrincipal() user: Principal,
    @Body() input: ItemUpdateDto,
  ) {
    await this.checklists.changeItem(taskActor(params, user.userId), input);
    return success(null);
  }

  @Delete('checklists/:checklistId/items/:itemId')
  async removeItem(
    @Param() params: ItemParams,
    @CurrentPrincipal() user: Principal,
  ) {
    await this.checklists.removeItem(taskActor(params, user.userId));
    return success(null);
  }

  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: { file: { type: 'string', format: 'binary' } },
    },
  })
  @Post('attachments')
  @UseGuards(AttachmentUploadLimit)
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: maxAttachmentBytes, files: 1, fields: 0, parts: 2 },
    }),
  )
  async upload(
    @Param() params: TaskParams,
    @CurrentPrincipal() user: Principal,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    return success(
      await this.attachments.upload(taskActor(params, user.userId), file),
    );
  }

  @ApiOkResponse({
    content: {
      'application/octet-stream': {
        schema: { type: 'string', format: 'binary' },
      },
    },
  })
  @Get('attachments/:attachmentId')
  async download(
    @Param() params: AttachmentParams,
    @CurrentPrincipal() user: Principal,
    @Req() request: Request,
  ) {
    await this.limits.check(request, 'attachmentDownload', user.userId);
    const { name, content } = await this.attachments.download(
      taskActor(params, user.userId),
    );
    return new StreamableFile(content, {
      type: 'application/octet-stream',
      disposition: 'attachment; filename="' + name + '"',
      length: content.length,
    });
  }

  @Delete('attachments/:attachmentId')
  async removeAttachment(
    @Param() params: AttachmentParams,
    @CurrentPrincipal() user: Principal,
  ) {
    await this.attachments.remove(taskActor(params, user.userId));
    return success(null);
  }
}
