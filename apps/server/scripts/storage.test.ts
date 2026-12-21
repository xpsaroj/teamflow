import 'reflect-metadata';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, test } from 'node:test';
import { JwtService } from '@nestjs/jwt';
import { eq, sql } from 'drizzle-orm';
import sharp from 'sharp';
import { AuthConfig } from '../src/config/auth';
import { DatabaseService } from '../src/database/database.service';
import {
  storedObjects,
  taskAttachmentContents,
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
import { migrateUploads } from '../src/storage/migrate-uploads';
import { ObjectStorage } from '../src/storage/object-storage';
import { Uploads } from '../src/storage/uploads';
import { demo } from './fixtures';

if (process.env.NODE_ENV !== 'test') {
  throw new Error('The storage suite requires NODE_ENV=test');
}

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
after(async () => database.onApplicationShutdown());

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
  await db.transaction(async (tx) => {
    await tx.insert(tasks).values({
      id: taskId,
      projectId: demo.library,
      title: 'Legacy file migration',
    });
    await tx.insert(userAvatars).values({ userId: demo.sahana, image: avatar });
    await tx.insert(taskAttachments).values({
      id: attachmentId,
      taskId,
      fileName: 'legacy.txt',
      mediaType: 'text/plain',
      sizeBytes: document.length,
      storageKey: randomUUID(),
    });
    await tx.insert(taskAttachmentContents).values({
      attachmentId,
      content: document,
    });
  });

  await verifyDownloads();
  await migrateUploads(database, false);
  await verifyDownloads();
  const [oldAvatar] = await db
    .select()
    .from(userAvatars)
    .where(eq(userAvatars.userId, demo.sahana));
  const [oldAttachment] = await db
    .select()
    .from(taskAttachments)
    .where(eq(taskAttachments.id, attachmentId));
  assert.ok(oldAvatar?.objectKey);
  assert.ok(oldAttachment?.objectKey);
  const avatarKey = oldAvatar.objectKey;
  const attachmentKey = oldAttachment.objectKey;
  assert.deepEqual(oldAvatar.image, avatar);
  assert.deepEqual(await storage.get(avatarKey, avatar.length), avatar);
  assert.deepEqual(await storage.get(attachmentKey, document.length), document);
  for (const url of [
    'http://storage:8333/teamflow-test-uploads/' + attachmentKey,
    'http://storage:8888/buckets/teamflow-test-uploads/' + attachmentKey,
  ]) {
    const response = await fetch(url, { signal: AbortSignal.timeout(5000) });
    assert.ok([401, 403].includes(response.status));
  }
  await migrateUploads(database, false);
  assert.equal(await db.$count(storedObjects), 2);
  await storage.put(avatarKey, Buffer.alloc(avatar.length), 'image/webp');
  await assert.rejects(migrateUploads(database, true), /does not match/);
  const [retained] = await db
    .select()
    .from(userAvatars)
    .where(eq(userAvatars.userId, demo.sahana));
  assert.deepEqual(retained?.image, avatar);
  await storage.put(avatarKey, avatar, 'image/webp');
  await migrateUploads(database, true);
  await verifyDownloads();
  const [prunedAvatar] = await db
    .select()
    .from(userAvatars)
    .where(eq(userAvatars.userId, demo.sahana));
  assert.equal(prunedAvatar?.image, null);
  assert.equal(await db.$count(taskAttachmentContents), 0);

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
