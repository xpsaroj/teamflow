import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, test } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { Queue, QueueEvents } from 'bullmq';
import { eq, sql } from 'drizzle-orm';
import { AuthConfig } from '../src/config/auth';
import { DatabaseService } from '../src/database/database.service';
import {
  emailVerifications,
  notifications,
  passwordResetTokens,
  projectMembers,
  projects,
  taskAssignees,
  tasks,
  teamMembers,
  teams,
  users,
} from '../src/database/schema';
import { hashPassword } from '../src/modules/auth/passwords';
import { verificationToken } from '../src/modules/auth/email-verification';
import { InboxQueryDto } from '../src/modules/notifications/notifications.dto';
import { NotificationsService } from '../src/modules/notifications/notifications.service';
import {
  createDeadlineNotifications,
  deadlineQueue,
} from '../src/queues/deadline-notifications';
import { jobPolicy } from '../src/queues/job-policy';
import { passwordResetQueue } from '../src/queues/password-reset.queue';
import { sealRecipient } from '../src/queues/reset-recipient';
import { redisConnection } from '../src/redis/redis.service';

if (process.env.NODE_ENV !== 'test')
  throw new Error('Worker tests require the isolated test environment');

const database = new DatabaseService();
const { db } = database;
const inbox = new NotificationsService(database);
const connection = { ...redisConnection(), maxRetriesPerRequest: null };
const deadlines = new Queue(deadlineQueue, { connection });
const deadlineEvents = new QueueEvents(deadlineQueue, { connection });
const email = new Queue(passwordResetQueue, { connection });
const emailEvents = new QueueEvents(passwordResetQueue, { connection });

after(async () => {
  await Promise.all([
    deadlines.close(),
    deadlineEvents.close(),
    email.close(),
    emailEvents.close(),
    database.onApplicationShutdown(),
  ]);
});

async function until(check: () => Promise<boolean>, description: string) {
  for (let elapsed = 0; elapsed < 12_000; elapsed += 100) {
    if (await check()) return;
    await delay(100);
  }
  assert.fail(description);
}

function dueIn(days: number) {
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  today.setUTCDate(today.getUTCDate() + days);
  return today;
}

void test('two worker replicas schedule deadline reminders once per assignee, task and UTC due date', async () => {
  const schedulers = await deadlines.getJobSchedulers();
  assert.deepEqual(schedulers.map(({ key }) => key).sort(), [
    'overdue',
    'upcoming',
  ]);
  assert.ok(schedulers.every(({ every }) => every === 1_000));
  assert.equal((await deadlines.getWorkers()).length, 2);

  const teamId = randomUUID();
  const assignee = randomUUID();
  const secondAssignee = randomUUID();
  const removed = randomUUID();
  const projectId = randomUUID();
  const archivedProject = randomUUID();
  const upcoming = randomUUID();
  const overdue = randomUUID();
  const done = randomUUID();
  const distant = randomUUID();
  const archived = randomUUID();
  const removedAssignment = randomUUID();
  const userIds = [assignee, secondAssignee, removed];

  await db.transaction(async (tx) => {
    await tx.insert(users).values(
      userIds.map((id) => ({
        id,
        email: id + '@example.test',
        name: 'Deadline test',
        passwordHash: 'fixture',
      })),
    );
    await tx.insert(teams).values({ id: teamId, name: 'Deadline jobs' });
    await tx
      .insert(teamMembers)
      .values(userIds.map((userId) => ({ teamId, userId })));
    await tx.insert(projects).values([
      { id: projectId, teamId, name: 'Current project' },
      {
        id: archivedProject,
        teamId,
        name: 'Archived project',
        status: 'ARCHIVED',
      },
    ]);
    await tx
      .insert(projectMembers)
      .values([
        ...userIds.map((userId) => ({ teamId, projectId, userId })),
        { teamId, projectId: archivedProject, userId: assignee },
      ]);
    await tx.insert(tasks).values([
      { id: upcoming, projectId, title: 'Due today', dueAt: dueIn(0) },
      { id: overdue, projectId, title: 'Late today', dueAt: dueIn(-1) },
      {
        id: done,
        projectId,
        title: 'Finished',
        dueAt: dueIn(-1),
        status: 'DONE',
      },
      { id: distant, projectId, title: 'Due later', dueAt: dueIn(3) },
      {
        id: archived,
        projectId: archivedProject,
        title: 'Archived',
        dueAt: dueIn(-1),
      },
      {
        id: removedAssignment,
        projectId,
        title: 'Former assignment',
        dueAt: dueIn(0),
      },
    ]);
    await tx.insert(taskAssignees).values([
      ...[upcoming, overdue, done, distant].map((taskId) => ({
        taskId,
        projectId,
        userId: assignee,
      })),
      { taskId: upcoming, projectId, userId: secondAssignee },
      { taskId: archived, projectId: archivedProject, userId: assignee },
      { taskId: removedAssignment, projectId, userId: removed },
    ]);
    await tx.delete(projectMembers).where(eq(projectMembers.userId, removed));
  });

  const reminders = (userId: string) =>
    db
      .select()
      .from(notifications)
      .where(eq(notifications.recipientId, userId));
  try {
    await until(
      async () => (await reminders(assignee)).length >= 2,
      'Scheduled jobs did not deliver upcoming and overdue notifications',
    );
    const expected = [
      [overdue, 'OVERDUE_TASK'],
      [upcoming, 'UPCOMING_DEADLINE'],
    ].sort();
    assert.deepEqual(
      (await reminders(assignee))
        .map(({ resourceId, type }) => [resourceId, type])
        .sort(),
      expected,
    );
    assert.deepEqual(
      (await reminders(secondAssignee)).map(({ resourceId, type }) => [
        resourceId,
        type,
      ]),
      [[upcoming, 'UPCOMING_DEADLINE']],
    );
    assert.equal((await reminders(removed)).length, 0);
    const notificationList = await inbox.list(assignee, new InboxQueryDto());
    assert.equal(notificationList.unreadCount, 2);
    assert.ok(
      notificationList.data.some(
        ({ href }) =>
          href === `/teams/${teamId}/projects/${projectId}/tasks/${upcoming}`,
      ),
    );

    await db
      .update(tasks)
      .set({ dueAt: dueIn(2) })
      .where(eq(tasks.id, upcoming));
    await Promise.all([
      createDeadlineNotifications(db, 'upcoming', 2),
      createDeadlineNotifications(db, 'upcoming', 2),
    ]);
    await until(
      async () => (await reminders(assignee)).length >= 3,
      'Updated due date did not receive another reminder',
    );
    assert.equal((await reminders(assignee)).length, 3);
    assert.equal((await reminders(secondAssignee)).length, 2);
  } finally {
    await db.delete(teams).where(eq(teams.id, teamId));
    for (const id of userIds) await db.delete(users).where(eq(users.id, id));
  }
});

void test('deadline jobs retry a failed PostgreSQL write with backoff and recover', async () => {
  await deadlineEvents.waitUntilReady();
  // Fail the INSERT statement even with an empty candidate batch.
  await db.execute(
    sql.raw(`
    create function test_block_deadline_notification() returns trigger
    language plpgsql as $$ begin raise exception 'test write failure'; end $$;
    create trigger test_block_deadline_notification before insert on notifications
    for each statement execute function test_block_deadline_notification();
  `),
  );
  const dropTrigger = () =>
    db.execute(
      sql.raw(`
    drop trigger if exists test_block_deadline_notification on notifications;
    drop function if exists test_block_deadline_notification();
  `),
    );
  try {
    const job = await deadlines.add(
      'upcoming',
      {},
      { ...jobPolicy, removeOnComplete: false },
    );
    await until(
      async () => (await job.getState()) === 'delayed',
      'Failed job was not delayed for retry',
    );
    const failedAttempt = await deadlines.getJob(job.id ?? '');
    assert.equal(failedAttempt?.attemptsMade, 1);
    assert.equal(
      failedAttempt.failedReason,
      'Deadline notification write failed',
    );
    await dropTrigger();
    assert.equal(await job.waitUntilFinished(deadlineEvents, 12_000), 0);
    assert.equal((await deadlines.getJob(job.id ?? ''))?.attemptsMade, 2);
    await job.remove();
  } finally {
    await dropTrigger();
  }
});

void test('replaying a delivered password reset leaves one token and one Mailpit message', async () => {
  const id = randomUUID();
  const recipient = id + '@example.test';
  await emailEvents.waitUntilReady();
  await db.insert(users).values({
    id,
    email: recipient,
    name: 'Reset replay',
    passwordHash: 'fixture',
  });
  try {
    const resetId = randomUUID();
    const data = {
      resetId,
      recipient: sealRecipient(
        recipient,
        resetId,
        new AuthConfig().resetSecret,
      ),
    };
    for (let deliveries = 0; deliveries < 2; deliveries++) {
      const job = await email.add('send-password-reset', data, {
        ...jobPolicy,
        jobId: data.resetId,
        removeOnComplete: false,
      });
      await job.waitUntilFinished(emailEvents, 12_000);
      await job.remove();
    }
    const tokens = await db
      .select()
      .from(passwordResetTokens)
      .where(eq(passwordResetTokens.userId, id));
    assert.equal(tokens.length, 1);
    assert.ok(tokens[0]?.emailSentAt);
    const response = await fetch('http://mailpit:8025/api/v1/messages');
    assert.ok(response.ok);
    const { messages } = (await response.json()) as {
      messages: { To: { Address: string }[] }[];
    };
    assert.equal(
      messages.filter(({ To }) =>
        To.some(({ Address }) => Address === recipient),
      ).length,
      1,
    );
  } finally {
    await db.delete(users).where(eq(users.id, id));
  }
});

void test('legacy accounts require both their password and a delivered link once', async () => {
  const id = randomUUID();
  const address = id + '@example.test';
  const password = 'Original legacy password';
  const config = new AuthConfig();
  const login = (token?: string, secret = password) =>
    fetch('http://server:4000/api/auth/login', {
      method: 'POST',
      headers: {
        Origin: config.origin,
        'X-Teamflow-CSRF': '1',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ email: address, password: secret, token }),
    });
  await db.insert(users).values({
    id,
    email: address,
    passwordHash: await hashPassword(password),
    name: 'Existing student',
  });
  try {
    const response = await login();
    assert.equal(response.status, 403);
    assert.equal(response.headers.get('set-cookie'), null);
    const request = await db.query.emailVerifications.findFirst({
      where: eq(emailVerifications.email, address),
    });
    assert.ok(request);
    const token = verificationToken(request.id, config.resetSecret);
    for (let n = 0; n < 40; n++) {
      const found = await db.query.emailVerifications.findFirst({
        where: eq(emailVerifications.id, request.id),
      });
      if (found?.emailSentAt) break;
      await delay(250);
    }
    assert.ok(
      (
        await db.query.emailVerifications.findFirst({
          where: eq(emailVerifications.id, request.id),
        })
      )?.emailSentAt,
    );
    assert.equal((await login(token, 'Incorrect password')).status, 401);
    const verified = await login(token);
    assert.equal(verified.status, 200);
    assert.ok(verified.headers.get('set-cookie'));
    const account = await db.query.users.findFirst({ where: eq(users.id, id) });
    assert.ok(account?.emailVerifiedAt);
    assert.equal(account.name, 'Existing student');
    assert.equal((await login(token)).status, 400);
    assert.equal((await login()).status, 200);
  } finally {
    await db
      .delete(emailVerifications)
      .where(eq(emailVerifications.email, address));
    await db.delete(users).where(eq(users.id, id));
  }
});
