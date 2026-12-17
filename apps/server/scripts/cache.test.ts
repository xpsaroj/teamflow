import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, test } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { NotFoundException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { eq } from 'drizzle-orm';
import { teamCacheRevision } from '../src/database/cache-revisions';
import { DatabaseService } from '../src/database/database.service';
import {
  activities,
  cacheRevisions,
  projects,
  taskAssignees,
  tasks,
  teamMembers,
  teams,
  users,
} from '../src/database/schema';
import { apiRegistry } from '../src/metrics/api-metrics';
import { DashboardService } from '../src/modules/dashboard/dashboard.service';
import {
  ProjectInputDto,
  ProjectListDto,
} from '../src/modules/projects/projects.dto';
import { ProjectsService } from '../src/modules/projects/projects.service';
import { CacheService, cacheKey } from '../src/redis/cache.service';
import { RedisService } from '../src/redis/redis.service';

if (process.env.NODE_ENV !== 'test')
  throw new Error('Cache tests require the isolated test environment');

const redis = new RedisService();
const cache = new CacheService(redis);
const database = new DatabaseService();
const projectService = new ProjectsService(database, cache);
const dashboard = new DashboardService(database, cache);

before(async () => {
  const key = cacheKey('project', [randomUUID()]);
  const deadline = Date.now() + 5_000;
  while (Date.now() < deadline) {
    if (redis.client.status === 'ready') {
      await cache.remember(key, 5, () => Promise.resolve({ ready: true }));
      if (await redis.client.del(key)) return;
    }
    await delay(50);
  }
  assert.fail('The isolated Redis cache did not become ready');
});

after(async () => {
  cache.onApplicationShutdown();
  redis.onApplicationShutdown();
  await database.onApplicationShutdown();
});

void test('cache-aside reuses values, sets expiration, replaces invalid entries and falls back on a Redis timeout', async () => {
  const count = (metrics: string, result: string) => {
    const line = metrics
      .split('\n')
      .find((sample) =>
        sample.startsWith(
          `teamflow_cache_operations_total{result="${result}"} `,
        ),
      );
    return Number(line?.split(' ').at(-1));
  };
  const before = await apiRegistry.metrics();
  const key = cacheKey('project', [randomUUID()]);
  let loads = 0;
  const load = () => Promise.resolve({ sequence: ++loads });

  assert.deepEqual(await cache.remember(key, 60, load), { sequence: 1 });
  const expiry = await redis.client.pttl(key);
  assert.ok(expiry > 0 && expiry <= 60_000);
  assert.deepEqual(await cache.remember(key, 60, load), { sequence: 1 });

  await redis.client.set(key, 'invalid JSON');
  assert.deepEqual(await cache.remember(key, 60, load), { sequence: 2 });

  await redis.client.call('CLIENT', 'PAUSE', 650, 'ALL');
  assert.deepEqual(await cache.remember(key, 60, load), { sequence: 3 });
  await delay(650);
  assert.deepEqual(await cache.remember(key, 60, load), { sequence: 2 });
  await redis.client.del(key);
  const metrics = await apiRegistry.metrics();
  assert.equal(count(metrics, 'hit') - count(before, 'hit'), 2);
  assert.equal(count(metrics, 'miss') - count(before, 'miss'), 3);
  assert.equal(count(metrics, 'error') - count(before, 'error'), 2);
});

void test('workspace revisions invalidate warmed results across task, name, project and access changes', async () => {
  const teamId = randomUUID();
  const admin = randomUUID();
  const member = randomUUID();
  const taskId = randomUUID();
  const readDate = new Date('2027-02-10T18:00:00Z');
  const current = plainToInstance(ProjectListDto, { limit: 1 });
  const archived = plainToInstance(ProjectListDto, {
    limit: 1,
    view: 'archived',
  });
  const revision = () =>
    database.db.transaction((tx) => teamCacheRevision(tx, teamId));
  await database.db.transaction(async (tx) => {
    await tx.insert(users).values([
      {
        id: admin,
        email: admin + '@example.test',
        name: 'Cache admin',
        passwordHash: 'fixture',
      },
      {
        id: member,
        email: member + '@example.test',
        name: 'Cache member',
        passwordHash: 'fixture',
      },
    ]);
    await tx
      .insert(teams)
      .values({ id: teamId, name: 'Cache team', createdById: admin });
    await tx.insert(teamMembers).values([
      { teamId, userId: admin, role: 'ADMIN' },
      { teamId, userId: member, role: 'TEAM_MEMBER' },
    ]);
  });

  try {
    const project = await projectService.create(
      teamId,
      admin,
      plainToInstance(ProjectInputDto, {
        name: 'Cache project',
        status: 'ACTIVE',
      }),
    );
    const projectId = project.id;
    await projectService.addMember(teamId, projectId, admin, member);
    const priorRevision = await revision();
    assert.ok(priorRevision);
    const warm = await projectService.get(teamId, projectId, member);
    assert.equal(warm.progress.total, 0);
    assert.equal(warm.canManage, false);
    assert.equal(
      (await projectService.get(teamId, projectId, admin)).canManage,
      true,
    );
    const oldKey = cacheKey('project', [
      teamId,
      projectId,
      member,
      'TEAM_MEMBER',
      priorRevision,
    ]);
    assert.ok(await redis.client.get(oldKey));
    const empty = await dashboard.get(member, readDate);
    assert.deepEqual(await dashboard.get(member, readDate), empty);
    assert.equal(empty.stats.assignedTasks, 0);
    assert.equal(
      (await projectService.list(teamId, member, current)).data.length,
      1,
    );
    assert.equal(
      (await projectService.list(teamId, member, archived)).data.length,
      0,
    );
    const nextPage = plainToInstance(ProjectListDto, { page: 2, limit: 1 });
    assert.equal(
      (await projectService.list(teamId, member, nextPage)).data.length,
      0,
    );

    await assert.rejects(
      database.db.transaction(async (tx) => {
        await tx
          .update(projects)
          .set({ name: 'Rolled back' })
          .where(eq(projects.id, projectId));
        tx.rollback();
      }),
    );
    assert.equal(await revision(), priorRevision);

    await database.db.transaction(async (tx) => {
      await tx.insert(tasks).values({
        id: taskId,
        projectId,
        title: 'Report',
        status: 'TODO',
        dueAt: new Date('2027-02-10T00:00:00Z'),
      });
      const afterTask = await teamCacheRevision(tx, teamId);
      assert.notEqual(afterTask, priorRevision);
      await tx
        .insert(taskAssignees)
        .values({ projectId, taskId, userId: member });
      assert.equal(await teamCacheRevision(tx, teamId), afterTask);
    });
    // An in-flight read can still populate an old key after a write commits.
    await redis.client.set(oldKey, JSON.stringify(warm), 'EX', 60);
    assert.equal(
      (await projectService.get(teamId, projectId, member)).progress.total,
      1,
    );
    assert.equal(
      (await projectService.list(teamId, member, current)).data[0]?.progress
        .total,
      1,
    );
    assert.equal(
      (await dashboard.get(member, readDate)).stats.assignedTasks,
      1,
    );
    assert.equal(
      (await dashboard.get(member, new Date('2027-02-11T00:00:00Z'))).stats
        .overdueTasks,
      1,
    );

    await redis.client.call('CLIENT', 'PAUSE', 650, 'ALL');
    await database.db
      .update(tasks)
      .set({ status: 'DONE' })
      .where(eq(tasks.id, taskId));
    assert.equal(
      (await dashboard.get(member, readDate)).stats.completedTasks,
      1,
    );
    await delay(650);
    assert.equal(
      (await projectService.get(teamId, projectId, member)).progress.completed,
      1,
    );
    await database.db.insert(activities).values({
      teamId,
      projectId,
      actorId: admin,
      action: 'COMMENT_CREATED',
      resourceId: randomUUID(),
      resourceType: 'comment',
      createdAt: readDate,
    });
    assert.equal(
      (await dashboard.get(member, readDate)).recent.find(
        ({ action }) => action === 'COMMENT_CREATED',
      )?.actor,
      'Cache admin',
    );
    await database.db
      .update(users)
      .set({ name: 'Renamed admin' })
      .where(eq(users.id, admin));
    assert.equal(
      (await dashboard.get(member, readDate)).recent.find(
        ({ action }) => action === 'COMMENT_CREATED',
      )?.actor,
      'Renamed admin',
    );

    await projectService.setArchived(teamId, projectId, admin, true);
    assert.equal(
      (await projectService.list(teamId, member, current)).data.length,
      0,
    );
    assert.equal(
      (await projectService.list(teamId, member, archived)).data.length,
      1,
    );
    assert.equal(
      (await dashboard.get(member, readDate)).stats.assignedTasks,
      0,
    );
    await projectService.setArchived(teamId, projectId, admin, false);
    await projectService.removeMember(teamId, projectId, admin, member);
    await assert.rejects(
      projectService.get(teamId, projectId, member),
      NotFoundException,
    );
    assert.equal(
      (await projectService.list(teamId, member, current)).data.length,
      0,
    );
    assert.equal(
      (await dashboard.get(member, readDate)).stats.totalProjects,
      0,
    );

    await database.db
      .update(teamMembers)
      .set({ role: 'ADMIN' })
      .where(eq(teamMembers.userId, member));
    assert.equal(
      (await projectService.list(teamId, member, current)).permissions
        .canCreate,
      true,
    );
    assert.equal(
      (await dashboard.get(member, readDate)).stats.totalProjects,
      1,
    );
    await database.db.delete(teamMembers).where(eq(teamMembers.userId, member));
    await assert.rejects(
      projectService.list(teamId, member, current),
      NotFoundException,
    );
    assert.equal(
      (await dashboard.get(member, readDate)).stats.totalProjects,
      0,
    );
    await projectService.delete(teamId, projectId, admin);
    assert.equal((await dashboard.get(admin, readDate)).stats.totalProjects, 0);
  } finally {
    await database.db.delete(teams).where(eq(teams.id, teamId));
    await database.db.delete(users).where(eq(users.id, admin));
    await database.db.delete(users).where(eq(users.id, member));
  }
  assert.equal(
    await database.db.$count(
      cacheRevisions,
      eq(cacheRevisions.scope, 'team:' + teamId),
    ),
    0,
  );
});
