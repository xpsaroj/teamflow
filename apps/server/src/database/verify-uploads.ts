import type { Client, QueryResult } from 'pg';
import type { ObjectStorage } from '../storage/object-storage';
import { Uploads } from '../storage/uploads';
import { DatabaseService } from './database.service';

type Source = {
  id: string;
  object_key: string | null;
  content: Buffer | null;
  size_bytes: number | null;
  media_type: string;
};

// Migration 0011 is the only place where the old binary columns are needed.
const sources = {
  avatars: {
    select: `select id, object_key, image as content, octet_length(image) as size_bytes,
      'image/webp' as media_type from user_avatars`,
    link: 'update user_avatars set object_key = $1 where id = $2',
  },
  attachments: {
    select: `select a.id, a.object_key, c.content, a.size_bytes, a.media_type
      from task_attachments a left join task_attachment_contents c on a.id = c.attachment_id`,
    link: 'update task_attachments set object_key = $1 where id = $2',
  },
};

export async function verifyUploads(client: Client, storage: ObjectStorage) {
  const database = new DatabaseService();
  const uploads = new Uploads(database, storage);
  try {
    await client.query('begin');
    await client.query(
      'lock table user_avatars, task_attachments, task_attachment_contents in share row exclusive mode',
    );
    for (const kind of ['avatars', 'attachments'] as const) {
      const source = sources[kind];
      const limit = kind === 'avatars' ? 262144 : 5242880;
      let count = 0;
      let cursor: string | null = null;
      for (;;) {
        const result: QueryResult<Source> = await client.query<Source>(
          `${source.select} where ($1::uuid is null or id > $1) order by id limit 1`,
          [cursor],
        );
        const row: Source | undefined = result.rows[0];
        if (!row) break;
        let key = row.object_key;
        if (!key) {
          if (!row.content)
            throw new Error(`Missing upload source for ${kind}/${row.id}`);
          // A separate committed reservation allows cleanup if this transaction rolls back.
          key = await uploads.reserve(kind);
          await client.query(
            'select key from stored_objects where key = $1 for update',
            [key],
          );
          await storage.put(key, row.content, row.media_type);
          await client.query(source.link, [key, row.id]);
        }
        const bytes = await storage.get(key, limit);
        if (
          (row.size_bytes !== null && bytes.length !== row.size_bytes) ||
          (row.content && !bytes.equals(row.content))
        ) {
          throw new Error(`Stored object does not match ${kind}/${row.id}`);
        }
        cursor = row.id;
        count++;
      }
      console.info('Verified', count, kind);
    }
    await client.query(
      'update user_avatars set image = null where image is not null',
    );
    await client.query('delete from task_attachment_contents');
    await client.query('commit');
  } catch (error) {
    await client.query('rollback');
    throw error;
  } finally {
    await database.onApplicationShutdown();
  }
}
