import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, test } from 'node:test';
import { plainToInstance } from 'class-transformer';
import { asc, eq } from 'drizzle-orm';
import { DatabaseService } from '../src/database/database.service';
import {
  activities,
  boardColumns,
  boards,
  projectMembers,
  projects,
  teamMembers,
  teams,
  users,
} from '../src/database/schema';
import { ProjectInputDto } from '../src/modules/projects/projects.dto';
import { ProjectsService } from '../src/modules/projects/projects.service';
import { CacheService } from '../src/redis/cache.service';
import { RedisService } from '../src/redis/redis.service';

if (process.env.NODE_ENV !== 'test')
  throw new Error('Project tests require the isolated test environment');

const database = new DatabaseService();
const redis = new RedisService();
const cache = new CacheService(redis);
const service = new ProjectsService(database, cache);
after(async () => {
  cache.onApplicationShutdown();
  redis.onApplicationShutdown();
  await database.onApplicationShutdown();
});

void test('project creation writes membership, board, ordered columns and activity together', async () => {
  const userId = randomUUID();
  const teamId = randomUUID();
  await database.db.transaction(async (tx) => {
    await tx.insert(users).values({
      id: userId,
      name: 'Board test owner',
      email: userId + '@example.test',
      passwordHash: 'unused-fixture',
    });
    await tx.insert(teams).values({ id: teamId, name: 'Board test team' });
    await tx
      .insert(teamMembers)
      .values({ userId, teamId, role: 'PROJECT_MANAGER' });
  });
  try {
    const project = await service.create(
      teamId,
      userId,
      plainToInstance(ProjectInputDto, { name: 'Board test project' }),
    );
    const columns = await database.db
      .select({ status: boardColumns.status, position: boardColumns.position })
      .from(boardColumns)
      .innerJoin(boards, eq(boards.id, boardColumns.boardId))
      .where(eq(boards.projectId, project.id))
      .orderBy(asc(boardColumns.position));
    assert.deepEqual(
      columns.map(({ status }) => status),
      ['BACKLOG', 'TODO', 'IN_PROGRESS', 'IN_REVIEW', 'DONE'],
    );
    const [membership] = await database.db
      .select()
      .from(projectMembers)
      .where(eq(projectMembers.projectId, project.id));
    assert.equal(membership?.userId, userId);
    const [activity] = await database.db
      .select()
      .from(activities)
      .where(eq(activities.projectId, project.id));
    assert.equal(activity?.action, 'PROJECT_CREATED');
    assert.equal(project.progress.total, 0);

    const legacyId = randomUUID();
    await database.db.insert(projects).values({
      id: legacyId,
      teamId,
      name: 'Legacy archive',
      createdById: userId,
      status: 'ARCHIVED',
    });
    await service.setArchived(teamId, legacyId, userId, false);
    assert.equal(
      (await service.get(teamId, legacyId, userId)).status,
      'PLANNING',
    );
  } finally {
    await database.db.delete(teams).where(eq(teams.id, teamId));
    await database.db.delete(users).where(eq(users.id, userId));
  }
});
