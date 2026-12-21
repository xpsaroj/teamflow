import { isUtf8 } from 'node:buffer';
import { extname } from 'node:path';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
  UnsupportedMediaTypeException,
} from '@nestjs/common';
import { and, eq, sql } from 'drizzle-orm';
import {
  taskAttachmentContents,
  taskAttachments,
  users,
} from '../../database/schema';
import { ObjectStorage } from '../../storage/object-storage';
import { Uploads } from '../../storage/uploads';
import type { AttachmentParams, TaskParams } from './tasks.dto';
import { TasksService } from './tasks.service';

export const maxAttachmentBytes = 5 * 1024 * 1024;
const maxUserBytes = 100 * 1024 * 1024;
const maxTaskFiles = 10;

function hasPrefix(bytes: Buffer, prefix: number[]) {
  return bytes.subarray(0, prefix.length).equals(Buffer.from(prefix));
}

function mediaTypeFor(name: string, bytes: Buffer): string | undefined {
  const extension = extname(name).toLowerCase();
  if (extension === '.pdf' && bytes.subarray(0, 5).toString() === '%PDF-')
    return 'application/pdf';
  if (
    extension === '.png' &&
    hasPrefix(bytes, [137, 80, 78, 71, 13, 10, 26, 10])
  )
    return 'image/png';
  if (
    ['.jpg', '.jpeg'].includes(extension) &&
    hasPrefix(bytes, [255, 216, 255])
  )
    return 'image/jpeg';
  if (
    (extension === '.txt' || extension === '.csv') &&
    isUtf8(bytes) &&
    !bytes.some(
      (byte) =>
        (byte < 32 && byte !== 9 && byte !== 10 && byte !== 13) || byte === 127,
    )
  )
    return extension === '.csv' ? 'text/csv' : 'text/plain';
  return undefined;
}

@Injectable()
export class TaskAttachmentsService {
  constructor(
    private readonly tasks: TasksService,
    private readonly storage: ObjectStorage,
    private readonly uploads: Uploads,
  ) {}

  async upload(
    context: TaskParams & { actor: string },
    file: Express.Multer.File | undefined,
  ) {
    if (!file?.buffer.length || file.buffer.length > maxAttachmentBytes)
      throw new BadRequestException('Choose a file up to 5 MiB');
    const fileName = file.originalname.replace(/[^a-zA-Z0-9 ._-]/g, '_').trim();
    if (
      fileName.length < 3 ||
      fileName.length > 120 ||
      fileName.startsWith('.')
    )
      throw new BadRequestException(
        'Choose a file with a visible name of up to 120 characters',
      );
    const mediaType = mediaTypeFor(fileName, file.buffer);
    if (!mediaType)
      throw new UnsupportedMediaTypeException(
        'Choose a PDF, PNG, JPEG, TXT, or CSV file with matching content',
      );

    const objectKey = await this.uploads.reserve('attachments');
    return this.tasks.writeTask(context, async (tx, task) => {
      if (
        (await tx.$count(
          taskAttachments,
          eq(taskAttachments.taskId, task.id),
        )) >= maxTaskFiles
      )
        throw new ConflictException('This task has reached its 10-file limit');

      // A user can upload to several teams concurrently. Lock the uploader while checking the quota.
      await tx
        .select({ id: users.id })
        .from(users)
        .where(eq(users.id, context.actor))
        .for('update');
      const [used] = await tx
        .select({
          bytes:
            sql<number>`coalesce(sum(${taskAttachments.sizeBytes}), 0)`.mapWith(
              Number,
            ),
        })
        .from(taskAttachments)
        .where(eq(taskAttachments.uploadedById, context.actor));
      if ((used?.bytes ?? 0) + file.buffer.length > maxUserBytes)
        throw new ConflictException(
          'You have reached your 100 MiB attachment quota',
        );

      await this.uploads.write(tx, objectKey, file.buffer, mediaType);
      const [attachment] = await tx
        .insert(taskAttachments)
        .values({
          taskId: task.id,
          uploadedById: context.actor,
          fileName,
          mediaType,
          sizeBytes: file.buffer.length,
          storageKey: objectKey,
          objectKey,
        })
        .returning({ id: taskAttachments.id });
      if (!attachment) throw new Error('Attachment insert returned no row');
      return attachment;
    });
  }

  async download(context: AttachmentParams & { actor: string }) {
    const attachment = await this.tasks.readTask(context, async (tx, task) => {
      const [attachment] = await tx
        .select({
          name: taskAttachments.fileName,
          objectKey: taskAttachments.objectKey,
          legacyContent: sql<Buffer | null>`case when ${taskAttachments.objectKey} is null then ${taskAttachmentContents.content} end`,
          sizeBytes: taskAttachments.sizeBytes,
        })
        .from(taskAttachments)
        .leftJoin(
          taskAttachmentContents,
          eq(taskAttachmentContents.attachmentId, taskAttachments.id),
        )
        .where(
          and(
            eq(taskAttachments.id, context.attachmentId),
            eq(taskAttachments.taskId, task.id),
          ),
        );
      return attachment;
    });
    if (attachment?.objectKey) {
      const content = await this.storage.get(
        attachment.objectKey,
        attachment.sizeBytes,
      );
      if (content.length !== attachment.sizeBytes)
        throw new ServiceUnavailableException(
          'Attachment content is incomplete',
        );
      return { name: attachment.name, content };
    }
    if (!attachment?.legacyContent)
      throw new NotFoundException('Attachment not found');
    return { name: attachment.name, content: attachment.legacyContent };
  }

  async remove(context: AttachmentParams & { actor: string }) {
    await this.tasks.writeTask(context, async (tx, task, role, ownerId) => {
      const filter = and(
        eq(taskAttachments.id, context.attachmentId),
        eq(taskAttachments.taskId, task.id),
      );
      const [attachment] = await tx
        .select({ uploader: taskAttachments.uploadedById })
        .from(taskAttachments)
        .where(filter);
      if (!attachment) throw new NotFoundException('Attachment not found');
      if (
        attachment.uploader !== context.actor &&
        role !== 'ADMIN' &&
        ownerId !== context.actor
      )
        throw new ForbiddenException(
          'Only the uploader, project owner or a team admin can remove this attachment',
        );
      await tx.delete(taskAttachments).where(filter);
    });
  }
}
