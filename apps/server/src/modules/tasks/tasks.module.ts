import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { AuthModule } from '../auth/auth.module';
import { TaskAttachmentsService } from './task-attachments.service';
import { TaskChecklistsService } from './task-checklists.service';
import {
  AttachmentUploadLimit,
  TaskResourcesController,
} from './task-resources.controller';
import { TasksController } from './tasks.controller';
import { TasksService } from './tasks.service';

@Module({
  imports: [DatabaseModule, AuthModule],
  exports: [TasksService],
  controllers: [TasksController, TaskResourcesController],
  providers: [
    TasksService,
    TaskChecklistsService,
    TaskAttachmentsService,
    AttachmentUploadLimit,
  ],
})
export class TasksModule {}
