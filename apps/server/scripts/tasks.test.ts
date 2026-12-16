import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, test } from 'node:test';
import { plainToInstance } from 'class-transformer';
import { and, eq, inArray } from 'drizzle-orm';
import { DatabaseService } from '../src/database/database.service';
import {
  activities,
  notifications,
  projectMembers,
  projects,
  taskAssignees,
  tasks,
  teamMembers,
  teams,
  users,
} from '../src/database/schema';
import {
  CreateTaskDto,
  ProjectTaskParams,
  TaskInputDto,
  TaskParams,
  taskActor,
} from '../src/modules/tasks/tasks.dto';
import { TasksService } from '../src/modules/tasks/tasks.service';

if (process.env.NODE_ENV !== 'test')
  throw new Error('Task tests require the isolated test environment');

const database = new DatabaseService();
const service = new TasksService(database);
after(async () => {
  await database.onApplicationShutdown();
});

void test('task assignment and notification writes are atomic and repeated updates preserve ordering and events', async () => {
  const teamId = randomUUID();
  const projectId = randomUUID();
  const actor = randomUUID();
  const teammate = randomUUID();
  const context = taskActor(
    plainToInstance(ProjectTaskParams, { teamId, projectId }),
    actor,
  );

  await database.db.transaction(async (tx) => {
    await tx.insert(users).values(
      [actor, teammate].map((id) => ({
        id,
        name: id === actor ? 'Task manager' : 'Project collaborator',
        email: id + '@example.test',
        passwordHash: 'unused-fixture',
      })),
    );
    await tx
      .insert(teams)
      .values({ id: teamId, name: 'Task transaction test' });
    await tx.insert(teamMembers).values([
      { teamId, userId: actor, role: 'ADMIN' },
      { teamId, userId: teammate, role: 'TEAM_MEMBER' },
    ]);
    await tx.insert(projects).values({
      id: projectId,
      teamId,
      name: 'Task transaction test',
      createdById: actor,
    });
    await tx
      .insert(projectMembers)
      .values(
        [actor, teammate].map((userId) => ({ projectId, teamId, userId })),
      );
  });

  try {
    await assert.rejects(
      service.create(
        context,
        plainToInstance(CreateTaskDto, {
          title: 'Rejected task',
          assigneeIds: [randomUUID()],
        }),
      ),
      /members of this project/,
    );
    assert.equal(
      await database.db.$count(tasks, eq(tasks.projectId, projectId)),
      0,
    );
    assert.equal(
      await database.db.$count(activities, eq(activities.projectId, projectId)),
      0,
    );
    const [one, two] = await Promise.all([
      service.create(
        context,
        plainToInstance(CreateTaskDto, {
          title: 'Task one',
          status: 'TODO',
          assigneeIds: [teammate],
        }),
      ),
      service.create(
        context,
        plainToInstance(CreateTaskDto, { title: 'Task two', status: 'TODO' }),
      ),
    ]);
    assert.deepEqual(
      [one.position, two.position].sort((a, b) => a - b),
      [0, 1],
    );
    const update = taskActor(
      plainToInstance(TaskParams, { teamId, projectId, taskId: one.id }),
      actor,
    );
    const changes = plainToInstance(TaskInputDto, {
      status: 'IN_PROGRESS',
      assigneeIds: [teammate],
    });
    await Promise.all([
      service.update(update, changes),
      service.update(update, changes),
    ]);
    assert.equal(
      await database.db.$count(taskAssignees, eq(taskAssignees.taskId, one.id)),
      1,
    );
    const entries = await database.db
      .select({ type: notifications.type })
      .from(notifications)
      .where(
        and(
          eq(notifications.resourceId, one.id),
          eq(notifications.recipientId, teammate),
        ),
      );
    assert.deepEqual(entries.map(({ type }) => type).sort(), [
      'TASK_ASSIGNED',
      'TASK_STATUS_CHANGED',
    ]);
    await service.update(
      update,
      plainToInstance(TaskInputDto, { assigneeIds: [] }),
    );
    assert.equal(
      await database.db.$count(taskAssignees, eq(taskAssignees.taskId, one.id)),
      0,
    );
    assert.equal(
      await database.db.$count(
        notifications,
        and(
          eq(notifications.resourceId, one.id),
          eq(notifications.type, 'TASK_REASSIGNED'),
        ),
      ),
      1,
    );
  } finally {
    await database.db.delete(teams).where(eq(teams.id, teamId));
    await database.db.delete(users).where(inArray(users.id, [actor, teammate]));
  }
});
