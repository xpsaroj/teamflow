import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { eq, sql } from 'drizzle-orm';
import { DatabaseService } from '../database/database.service';
import {
  storedObjects,
  taskAttachments,
  userAvatars,
} from '../database/schema';
import type { Transaction } from '../modules/teams/team-access';
import { ObjectStorage } from './object-storage';

@Injectable()
export class Uploads {
  constructor(
    private readonly database: DatabaseService,
    private readonly storage: ObjectStorage,
  ) {}

  async reserve(kind: 'avatars' | 'attachments') {
    const key = kind + '/' + randomUUID();
    // Commit the reservation before touching S3. Unused reservations are collected even after a crash.
    await this.database.db.insert(storedObjects).values({ key });
    return key;
  }

  async write(
    tx: Transaction,
    key: string,
    content: Buffer,
    contentType: string,
  ) {
    const [reservation] = await tx
      .select({ key: storedObjects.key })
      .from(storedObjects)
      .where(eq(storedObjects.key, key))
      .for('update');
    if (!reservation) throw new Error('Upload reservation expired');
    await this.storage.put(key, content, contentType);
  }

  collectOne() {
    return this.database.db.transaction(async (tx) => {
      const [orphan] = await tx
        .select({ key: storedObjects.key })
        .from(storedObjects)
        .where(
          sql`
          ${storedObjects.createdAt} < now() - interval '1 hour'
          and not exists (
            select 1 from ${userAvatars} where ${userAvatars.objectKey} = ${storedObjects.key}
          )
          and not exists (
            select 1 from ${taskAttachments} where ${taskAttachments.objectKey} = ${storedObjects.key}
          )
        `,
        )
        .orderBy(storedObjects.createdAt)
        .limit(1)
        .for('update', { skipLocked: true });
      if (!orphan) return false;
      // Delete in PostgreSQL first so its foreign keys catch a concurrent new reference.
      await tx.delete(storedObjects).where(eq(storedObjects.key, orphan.key));
      await this.storage.delete(orphan.key);
      return true;
    });
  }
}
