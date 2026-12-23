import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { compare } from 'bcrypt';
import {
  and,
  count,
  DrizzleQueryError,
  eq,
  TransactionRollbackError,
} from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { DatabaseError, Pool } from 'pg';
import { AuthConfig } from '../src/config/auth';
import { DatabaseService } from '../src/database/database.service';
import {
  EmailVerification,
  verificationToken,
} from '../src/modules/auth/email-verification';
import { resetToken, tokenDigest } from '../src/modules/auth/auth-tokens';
import { databaseUrl } from '../src/config/database';
import * as schema from '../src/database/schema';
import { demo, developmentPassword, seedDevelopment } from './fixtures';

if (process.env.NODE_ENV !== 'test') {
  throw new Error('The database suite requires NODE_ENV=test');
}

const pool = new Pool({
  connectionString: databaseUrl(),
  connectionTimeoutMillis: 5_000,
});
const db = drizzle(pool, { schema });

before(async () => {
  await seedDevelopment(db);
});
after(async () => {
  await pool.end();
});

function violates(code: string, constraint: string) {
  return (error: unknown) =>
    error instanceof DrizzleQueryError &&
    error.cause instanceof DatabaseError &&
    error.cause.code === code &&
    error.cause.constraint === constraint;
}

void test('development seed provides hashed credentials and can run twice without overwriting edits', async () => {
  const [sahana] = await db
    .select()
    .from(schema.users)
    .where(eq(schema.users.id, demo.sahana));
  assert.ok(sahana?.emailVerifiedAt);
  assert.equal(sahana.email, 'sahana@example.test');
  assert.ok(await compare(developmentPassword, sahana.passwordHash));

  await db
    .update(schema.tasks)
    .set({ title: 'Revised interview plan' })
    .where(eq(schema.tasks.id, demo.interviews));
  await seedDevelopment(db);

  const [interviews] = await db
    .select()
    .from(schema.tasks)
    .where(eq(schema.tasks.id, demo.interviews));
  assert.equal(interviews?.title, 'Revised interview plan');
  const [userCount] = await db.select({ count: count() }).from(schema.users);
  const [taskCount] = await db.select({ count: count() }).from(schema.tasks);
  const [columnCount] = await db
    .select({ count: count() })
    .from(schema.boardColumns);
  const [notificationCount] = await db
    .select({ count: count() })
    .from(schema.notifications);
  assert.equal(userCount?.count, 4);
  assert.equal(taskCount?.count, 7);
  assert.equal(columnCount?.count, 15);
  assert.equal(notificationCount?.count, 1);
});

void test('membership must belong to the project team and assignments must belong to the project', async () => {
  await assert.rejects(
    db.insert(schema.projectMembers).values({
      projectId: demo.library,
      teamId: demo.fieldTeam,
      userId: demo.nima,
    }),
    violates('23503', 'project_members_project_team_fk'),
  );
  await assert.rejects(
    db.insert(schema.taskAssignees).values({
      taskId: demo.walkthrough,
      projectId: demo.exhibition,
      userId: demo.tashi,
    }),
    violates('23503', 'task_assignees_project_user_fk'),
  );
});

void test('tasks cannot use subtasks or labels from another project', async () => {
  await assert.rejects(
    db.insert(schema.tasks).values({
      projectId: demo.fieldNotes,
      parentTaskId: demo.prototype,
      title: 'Unrelated subtask',
    }),
    violates('23503', 'tasks_parent_project_fk'),
  );
  await assert.rejects(
    db.insert(schema.taskLabels).values({
      taskId: demo.interviews,
      projectId: demo.library,
      labelId: demo.outreachLabel,
    }),
    violates('23503', 'task_labels_label_project_fk'),
  );
});

void test('only one pending invitation per team and address is allowed', async () => {
  const invitation = {
    teamId: demo.designTeam,
    email: 'volunteer@example.test',
    expiresAt: new Date(Date.now() + 60_000),
  };
  await db
    .insert(schema.teamInvitations)
    .values({ ...invitation, tokenHash: 'fixture-digest-1' });
  await assert.rejects(
    db
      .insert(schema.teamInvitations)
      .values({ ...invitation, tokenHash: 'fixture-digest-2' }),
    violates('23505', 'team_invitations_one_pending_per_email'),
  );

  await db
    .update(schema.teamInvitations)
    .set({ status: 'REVOKED', resolvedAt: new Date() })
    .where(eq(schema.teamInvitations.tokenHash, 'fixture-digest-1'));
  const [replacement] = await db
    .insert(schema.teamInvitations)
    .values({ ...invitation, tokenHash: 'fixture-digest-2' })
    .returning();
  assert.equal(replacement?.status, 'PENDING');
});

void test('removing team membership cascades to project membership and assignments within a transaction', async () => {
  await assert.rejects(
    db.transaction(async (tx) => {
      await tx
        .delete(schema.teamMembers)
        .where(
          and(
            eq(schema.teamMembers.teamId, demo.designTeam),
            eq(schema.teamMembers.userId, demo.tashi),
          ),
        );
      const projects = await tx
        .select()
        .from(schema.projectMembers)
        .where(eq(schema.projectMembers.userId, demo.tashi));
      const assignments = await tx
        .select()
        .from(schema.taskAssignees)
        .where(eq(schema.taskAssignees.userId, demo.tashi));
      assert.equal(projects.length, 0);
      assert.equal(assignments.length, 0);
      tx.rollback();
    }),
    TransactionRollbackError,
  );

  const assignments = await db
    .select()
    .from(schema.taskAssignees)
    .where(eq(schema.taskAssignees.userId, demo.tashi));
  assert.equal(assignments.length, 2);
});

void test('verification resend cooldown, replacement, digest storage and expiry', async () => {
  const database = new DatabaseService();
  const config = new AuthConfig();
  const service = new EmailVerification(database, config);
  const email = 'resend@example.test';
  const table = schema.emailVerifications;
  const lookup = async () => {
    const rows = await db.select().from(table).where(eq(table.email, email));
    assert.equal(rows.length, 1);
    assert.ok(rows[0]);
    return rows[0];
  };
  try {
    await service.request(email);
    const row = await lookup();
    const token = verificationToken(row.id, config.resetSecret);
    assert.notEqual(token, resetToken(row.id, config.resetSecret));
    assert.equal(row.tokenHash, tokenDigest(token));
    assert.equal(row.expiresAt.getTime() - row.createdAt.getTime(), 900000);
    await service.request(email);
    assert.equal((await lookup()).id, row.id);
    await db
      .update(table)
      .set({ createdAt: new Date(Date.now() - 61000) })
      .where(eq(table.email, email));
    await service.request(email);
    const next = await lookup();
    assert.notEqual(next.id, row.id);
    await assert.rejects(service.preview(token), /expired/);
    await db
      .update(table)
      .set({
        createdAt: new Date(Date.now() - 910000),
        expiresAt: new Date(Date.now() - 1000),
      })
      .where(eq(table.email, email));
    await assert.rejects(
      service.preview(verificationToken(next.id, config.resetSecret)),
      /expired/,
    );
  } finally {
    await db.delete(table).where(eq(table.email, email));
    await database.onApplicationShutdown();
  }
});
