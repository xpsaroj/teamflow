import { and, eq, isNotNull, isNull } from 'drizzle-orm';
import type { DatabaseService } from '../database/database.service';
import {
  taskAttachmentContents,
  taskAttachments,
  userAvatars,
} from '../database/schema';
import type { Transaction } from '../modules/teams/team-access';
import { ObjectStorage } from './object-storage';
import { Uploads } from './uploads';

export async function migrateUploads(
  database: DatabaseService,
  prune: boolean,
) {
  const storage = new ObjectStorage();
  const uploads = new Uploads(database, storage);
  const { db } = database;
  const keyFilter = prune ? isNotNull : isNull;
  await storage.check();

  async function verify(key: string, bytes: Buffer) {
    const copied = await storage.get(key, bytes.length);
    if (!copied.equals(bytes))
      throw new Error('Migrated upload does not match PostgreSQL');
  }

  async function copy(
    tx: Transaction,
    key: string,
    bytes: Buffer,
    contentType: string,
  ) {
    await uploads.write(tx, key, bytes, contentType);
    await verify(key, bytes);
  }

  let avatars = 0;
  for (;;) {
    const rows = await db
      .select({ id: userAvatars.id })
      .from(userAvatars)
      .where(
        and(keyFilter(userAvatars.objectKey), isNotNull(userAvatars.image)),
      )
      .orderBy(userAvatars.id)
      .limit(25);
    if (!rows.length) break;
    for (const { id } of rows) {
      const key = prune ? null : await uploads.reserve('avatars');
      await db.transaction(async (tx) => {
        const filter = eq(userAvatars.id, id);
        const [row] = await tx
          .select()
          .from(userAvatars)
          .where(filter)
          .for('update');
        if (!row?.image) return;
        if (key && !row.objectKey) {
          await copy(tx, key, row.image, 'image/webp');
          await tx.update(userAvatars).set({ objectKey: key }).where(filter);
        } else if (prune && row.objectKey) {
          await verify(row.objectKey, row.image);
          await tx.update(userAvatars).set({ image: null }).where(filter);
        } else return;
        avatars++;
      });
    }
  }

  let attachments = 0;
  for (;;) {
    const rows = await db
      .select({ id: taskAttachments.id })
      .from(taskAttachments)
      .innerJoin(
        taskAttachmentContents,
        eq(taskAttachments.id, taskAttachmentContents.attachmentId),
      )
      .where(keyFilter(taskAttachments.objectKey))
      .orderBy(taskAttachments.id)
      .limit(25);
    if (!rows.length) break;
    for (const { id } of rows) {
      const key = prune ? null : await uploads.reserve('attachments');
      await db.transaction(async (tx) => {
        const filter = eq(taskAttachments.id, id);
        const [row] = await tx
          .select()
          .from(taskAttachments)
          .where(filter)
          .for('update');
        if (!row) return;
        const legacy = eq(taskAttachmentContents.attachmentId, id);
        const [file] = await tx
          .select()
          .from(taskAttachmentContents)
          .where(legacy);
        if (!file) return;
        if (key && !row.objectKey) {
          if (file.content.length !== row.sizeBytes)
            throw new Error(
              'Legacy attachment size does not match its metadata',
            );
          await copy(tx, key, file.content, row.mediaType);
          await tx
            .update(taskAttachments)
            .set({ objectKey: key })
            .where(filter);
        } else if (prune && row.objectKey) {
          await verify(row.objectKey, file.content);
          await tx.delete(taskAttachmentContents).where(legacy);
        } else return;
        attachments++;
      });
    }
  }
  console.info(
    `Upload storage: ${prune ? 'pruned' : 'copied'} ${String(avatars)} avatars and ${String(attachments)} attachments`,
  );
}
