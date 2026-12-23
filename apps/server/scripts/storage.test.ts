import 'reflect-metadata';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { after, before, test } from 'node:test';
import { promisify } from 'node:util';
import { JwtService } from '@nestjs/jwt';
import { eq, sql } from 'drizzle-orm';
import { readMigrationFiles } from 'drizzle-orm/migrator';
import { NodePgSession } from 'drizzle-orm/node-postgres';
import { PgDialect } from 'drizzle-orm/pg-core';
import { Client } from 'pg';
import sharp from 'sharp';
import { databaseUrl } from '../src/config/database';
import { AuthConfig } from '../src/config/auth';
import { DatabaseService } from '../src/database/database.service';
import {
  storedObjects,
  taskAttachments,
  tasks,
  userAvatars,
  users,
} from '../src/database/schema';
import { AccountService } from '../src/modules/auth/account.service';
import { AuthTokens } from '../src/modules/auth/auth-tokens';
import { SessionService } from '../src/modules/auth/session.service';
import { TaskAttachmentsService } from '../src/modules/tasks/task-attachments.service';
import { AttachmentParams } from '../src/modules/tasks/tasks.dto';
import { TasksService } from '../src/modules/tasks/tasks.service';
import { ObjectStorage } from '../src/storage/object-storage';
import { Uploads } from '../src/storage/uploads';
import { demo, seedDevelopment } from './fixtures';

if (process.env.NODE_ENV !== 'test') {
  throw new Error('The storage suite requires NODE_ENV=test');
}

// Rehearse an upgrade in a separate database on the temporary test server.
const testUrl = new URL(databaseUrl());
if (testUrl.pathname !== '/teamflow_test')
  throw new Error('Expected isolated test database');
const admin = new Client({ connectionString: testUrl.href });
const name = 'uploads_' + randomUUID().replaceAll('-', '');
testUrl.pathname = '/' + name;
process.env.DATABASE_URL = testUrl.href;
const client = new Client({ connectionString: testUrl.href });
const migrate = () =>
  promisify(execFile)(process.execPath, [
    '--import',
    'tsx',
    'src/database/migrate.ts',
  ]);
const database = new DatabaseService();
const { db } = database;
const storage = new ObjectStorage();
const uploads = new Uploads(database, storage);
const auth = new AuthConfig();
const sessions = new SessionService(
  database,
  new AuthTokens(new JwtService(), auth),
  auth,
);
const accounts = new AccountService(database, sessions, storage, uploads);
before(async () => {
  await admin.connect();
  await admin.query('create database ' + name);
  await client.connect();
  const dialect = new PgDialect();
  const config = { migrationsFolder: 'drizzle' };
  await dialect.migrate(
    readMigrationFiles(config).slice(0, 11),
    new NodePgSession<Record<string, never>, Record<string, never>>(
      client,
      dialect,
      undefined,
    ),
    config,
  );
  // The current demo fixture writes this column. Restore the historical
  // schema before rehearsing the actual migration.
  await client.query(
    'alter table users add column email_verified_at timestamptz',
  );
  await seedDevelopment(db);
  await client.query('alter table users drop column email_verified_at');
});
after(async () => {
  await database.onApplicationShutdown();
  await client.end();
  await admin.query('drop database ' + name);
  await admin.end();
});

void test('legacy uploads cut over byte-for-byte and cleanup respects references', async () => {
  const taskId = randomUUID();
  const attachmentId = randomUUID();
  const avatar = Buffer.from('Previously uploaded avatar bytes');
  const document = Buffer.from('Previously uploaded attachment bytes');
  const files = new TaskAttachmentsService(
    new TasksService(database),
    storage,
    uploads,
  );
  const context = Object.assign(new AttachmentParams(), {
    teamId: demo.designTeam,
    projectId: demo.library,
    taskId,
    attachmentId,
    actor: demo.sahana,
  });
  async function verifyDownloads() {
    assert.deepEqual(await accounts.avatar(demo.sahana), avatar);
    assert.deepEqual(await files.download(context), {
      name: 'legacy.txt',
      content: document,
    });
  }
  const avatarKey = await uploads.reserve('avatars');
  await storage.put(avatarKey, Buffer.alloc(avatar.length), 'image/webp');
  await db.insert(tasks).values({
    id: taskId,
    projectId: demo.library,
    title: 'Legacy file migration',
  });
  await client.query(
    'insert into user_avatars(user_id, image, object_key) values ($1,$2,$3)',
    [demo.sahana, avatar, avatarKey],
  );
  await client.query(
    `insert into task_attachments(id,task_id,file_name,media_type,size_bytes,storage_key)
    values ($1,$2,'legacy.txt','text/plain',$3,$4)`,
    [attachmentId, taskId, document.length, randomUUID()],
  );
  await client.query(
    'insert into task_attachment_contents(attachment_id,content) values ($1,$2)',
    [attachmentId, document],
  );
  await assert.rejects(migrate(), /does not match/);
  const retained = await client.query<{ image: Buffer; content: Buffer }>(
    'select image, content from user_avatars cross join task_attachment_contents where user_id=$1 and attachment_id=$2',
    [demo.sahana, attachmentId],
  );
  assert.deepEqual(retained.rows[0]?.image, avatar);
  assert.deepEqual(retained.rows[0].content, document);
  await storage.put(avatarKey, avatar, 'image/webp');
  await migrate();
  await migrate();
  await verifyDownloads();
  const removed = await client.query(`select 1 from information_schema.columns
    where table_schema='public' and ((table_name='user_avatars' and column_name='image')
      or (table_name='task_attachments' and column_name='storage_key')
      or table_name='task_attachment_contents'
      or (table_name in ('user_avatars','task_attachments') and column_name='object_key' and is_nullable='YES'))`);
  assert.equal(removed.rowCount, 0);
  const [oldAttachment] = await db
    .select()
    .from(taskAttachments)
    .where(eq(taskAttachments.id, attachmentId));
  assert.ok(oldAttachment?.objectKey);
  const attachmentKey = oldAttachment.objectKey;
  assert.deepEqual(await storage.get(avatarKey, avatar.length), avatar);
  assert.deepEqual(await storage.get(attachmentKey, document.length), document);
  for (const url of [
    'http://storage:8333/teamflow-test-uploads/' + attachmentKey,
    'http://storage:8888/buckets/teamflow-test-uploads/' + attachmentKey,
  ]) {
    const response = await fetch(url, { signal: AbortSignal.timeout(5000) });
    assert.ok([401, 403].includes(response.status));
  }
  assert.equal(await db.$count(storedObjects), 2);
  const orphan = await uploads.reserve('attachments');
  await assert.rejects(
    db.transaction(async (tx) => {
      await uploads.write(tx, orphan, document, 'text/plain');
      tx.rollback();
    }),
  );
  await db
    .update(storedObjects)
    .set({ createdAt: sql`now() - interval '2 hours'` });
  assert.equal(await uploads.collectOne(), true);
  assert.equal(await uploads.collectOne(), false);
  assert.equal(await db.$count(storedObjects), 2);
  assert.deepEqual(await storage.get(attachmentKey, document.length), document);

  await db.delete(tasks).where(eq(tasks.id, taskId));
  await db.delete(userAvatars).where(eq(userAvatars.userId, demo.sahana));
  assert.equal(await uploads.collectOne(), true);
  assert.equal(await uploads.collectOne(), true);
  assert.equal(await uploads.collectOne(), false);
  assert.equal(await db.$count(storedObjects), 0);
  await assert.rejects(
    storage.get(attachmentKey, document.length),
    /temporarily unavailable/,
  );
});

void test('the bucket denies unsigned requests', async () => {
  const endpoint = process.env.OBJECT_STORAGE_ENDPOINT;
  const bucket = process.env.OBJECT_STORAGE_BUCKET;
  assert.ok(endpoint && bucket);
  const response = await fetch(endpoint + '/' + bucket, {
    signal: AbortSignal.timeout(5000),
  });
  assert.equal(response.status, 403);
});

void test('failed object writes leave the existing profile picture intact', async () => {
  const original = process.env.OBJECT_STORAGE_SECRET_KEY;
  assert.ok(original);
  const picture = (background: string) =>
    sharp({ create: { width: 12, height: 12, channels: 3, background } })
      .png()
      .toBuffer();
  const profile = await accounts.updateAvatar(demo.sahana, {
    buffer: await picture('blue'),
  });
  const bytes = await accounts.avatar(demo.sahana);
  try {
    process.env.OBJECT_STORAGE_SECRET_KEY = randomUUID();
    const denied = new ObjectStorage();
    const offline = new AccountService(
      database,
      sessions,
      denied,
      new Uploads(database, denied),
    );
    await assert.rejects(
      offline.updateAvatar(demo.sahana, { buffer: await picture('red') }),
      /temporarily unavailable/,
    );
    const [row] = await db
      .select()
      .from(users)
      .where(eq(users.id, demo.sahana));
    assert.equal(row?.avatarUrl, profile?.avatarUrl);
    assert.deepEqual(await accounts.avatar(demo.sahana), bytes);
    await accounts.updateAvatar(demo.sahana, { buffer: await picture('red') });
    assert.notDeepEqual(await accounts.avatar(demo.sahana), bytes);
  } finally {
    process.env.OBJECT_STORAGE_SECRET_KEY = original;
    await accounts.removeAvatar(demo.sahana);
  }
});
