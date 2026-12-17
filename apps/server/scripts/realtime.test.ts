import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';
import { eq, TransactionRollbackError } from 'drizzle-orm';
import { io, type Socket } from 'socket.io-client';
import { DatabaseService } from '../src/database/database.service';
import { tasks } from '../src/database/schema';
import type {
  ProjectChange,
  Subscription,
} from '../src/realtime/realtime-events';

if (process.env.NODE_ENV !== 'test')
  throw new Error('Real-time tests require the isolated test environment');
const origin = process.env.TEST_WEB_ORIGIN ?? 'http://localhost:3000';
const web = process.env.TEST_WEB_URL ?? 'http://web:3000';
const database = new DatabaseService();
after(async () => {
  await database.onApplicationShutdown();
});

type Reply = { ok: true } | { ok: false; code: string };
interface ServerEvents {
  'project:changed': (event: ProjectChange) => void;
  'project:revoked': (event: { projectId: string }) => void;
  'notifications:changed': () => void;
}
interface ClientEvents {
  'project:subscribe': (
    selection: unknown,
    callback: (reply: Reply) => void,
  ) => void;
}
type Client = Socket<ServerEvents, ClientEvents>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function object(value: unknown): Record<string, unknown> {
  assert.ok(isRecord(value));
  return value;
}

async function json(response: Response, status = 200) {
  assert.equal(response.status, status, await response.clone().text());
  const result: unknown = await response.json();
  return object(object(result).data ?? {});
}

function id(data: Record<string, unknown>) {
  const value = data.id;
  assert.ok(typeof value === 'string');
  return value;
}

async function account(name: string) {
  const response = await fetch(web + '/api/auth/login', {
    method: 'POST',
    headers: {
      origin,
      'content-type': 'application/json',
      'x-teamflow-csrf': '1',
    },
    body: JSON.stringify({
      email: name + '@example.test',
      password: 'Teamflow-Demo-2026!',
    }),
    signal: AbortSignal.timeout(8_000),
  });
  const userId = id(await json(response));
  const cookie = response.headers
    .getSetCookie()
    .map((value) => value.split(';', 1)[0])
    .join('; ');
  return {
    userId,
    cookie,
    call(path: string, method = 'GET', data?: object) {
      return fetch(web + '/api' + path, {
        method,
        headers: {
          origin,
          cookie,
          'content-type': 'application/json',
          'x-teamflow-csrf': '1',
        },
        body: data ? JSON.stringify(data) : undefined,
        signal: AbortSignal.timeout(8_000),
      });
    },
  };
}

function socket(cookie?: string, requestOrigin = origin): Client {
  return io(web, {
    path: '/realtime/socket',
    addTrailingSlash: false,
    transports: ['websocket'],
    autoConnect: false,
    reconnection: false,
    timeout: 5_000,
    extraHeaders: { origin: requestOrigin, ...(cookie ? { cookie } : {}) },
  });
}

function connect(client: Client): Promise<void> {
  return new Promise((resolve, reject) => {
    client.once('connect', resolve);
    client.once('connect_error', reject);
    client.connect();
  });
}

async function join(client: Client, selection: Subscription): Promise<unknown> {
  const reply: unknown = await client
    .timeout(5_000)
    .emitWithAck('project:subscribe', selection);
  return reply;
}

function nextProject(client: Client, kind: ProjectChange['kind']) {
  return new Promise<ProjectChange>((resolve, reject) => {
    const timer = setTimeout(() => {
      client.off('project:changed', handle);
      reject(new Error('Did not receive project event ' + kind));
    }, 5_000);
    function handle(change: ProjectChange) {
      if (change.kind !== kind) return;
      clearTimeout(timer);
      client.off('project:changed', handle);
      resolve(change);
    }
    client.on('project:changed', handle);
  });
}

void test(
  'Socket.IO delivers committed authorized updates and evicts revoked memberships and sessions',
  { timeout: 45_000 },
  async () => {
    const [manager, member, outsider] = await Promise.all([
      account('aarav'),
      account('tashi'),
      account('nima'),
    ]);
    const anon = socket();
    const wrongOrigin = socket(
      manager.cookie,
      'https://untrusted.example.test',
    );
    const actorSocket = socket(manager.cookie);
    const memberSocket = socket(member.cookie);
    const outsiderSocket = socket(outsider.cookie);
    try {
      await assert.rejects(connect(anon), /SESSION_REQUIRED/);
      await assert.rejects(connect(wrongOrigin), /websocket error/);
      await Promise.all([
        connect(actorSocket),
        connect(memberSocket),
        connect(outsiderSocket),
      ]);
      const response = await manager.call('/teams');
      assert.equal(response.status, 200);
      const result: unknown = await response.json();
      const teams = object(result).data;
      assert.ok(Array.isArray(teams));
      const team = teams
        .map(object)
        .find((entry) => entry.name === 'Campus Design Lab');
      assert.ok(team);
      const teamId = id(team);
      const root = '/teams/' + teamId + '/projects';
      const projectId = id(
        await json(
          await manager.call(root, 'POST', { name: 'Real-time integration' }),
          201,
        ),
      );
      const path = root + '/' + projectId;
      const selection = { teamId, projectId };
      await json(
        await manager.call(path + '/members/' + member.userId, 'POST'),
      );
      assert.deepEqual(await join(actorSocket, selection), { ok: true });
      assert.deepEqual(await join(memberSocket, selection), { ok: true });
      assert.deepEqual(await join(outsiderSocket, selection), {
        ok: false,
        code: 'FORBIDDEN',
      });
      assert.deepEqual(
        await outsiderSocket.timeout(5_000).emitWithAck('project:subscribe', {
          ...selection,
          arbitraryRoom: 'user:' + member.userId,
        }),
        { ok: false, code: 'INVALID_REQUEST' },
      );
      const forbidden: string[] = [];
      outsiderSocket.on('project:changed', () => {
        forbidden.push('project');
      });
      outsiderSocket.on('notifications:changed', () => {
        forbidden.push('notification');
      });
      const [created, event] = await Promise.all([
        manager
          .call(path + '/tasks', 'POST', {
            title: 'Check transactional updates',
            status: 'TODO',
          })
          .then((res) => json(res, 201)),
        nextProject(memberSocket, 'task.created'),
      ]);
      const taskId = id(created);
      const taskPath = path + '/tasks/' + taskId;
      assert.equal(event.taskId, taskId);
      assert.equal(event.projectId, projectId);
      assert.equal(
        (await json(await member.call(taskPath))).title,
        'Check transactional updates',
      );

      const timeline: string[] = [];
      memberSocket.on('project:changed', ({ kind }) => {
        timeline.push(kind);
      });
      await assert.rejects(
        database.db.transaction(async (tx) => {
          await tx
            .update(tasks)
            .set({ title: 'Temporary title' })
            .where(eq(tasks.id, taskId));
          await sleep(150);
          assert.deepEqual(timeline, []);
          tx.rollback();
        }),
        TransactionRollbackError,
      );
      await sleep(150);
      assert.deepEqual(timeline, []);
      assert.equal(
        (await json(await member.call(taskPath))).title,
        'Check transactional updates',
      );

      let notification = 0;
      memberSocket.on('notifications:changed', () => {
        notification++;
      });
      await Promise.all([
        manager
          .call(taskPath, 'PATCH', {
            title: 'Updated task',
            assigneeIds: [member.userId],
          })
          .then((res) => json(res)),
        nextProject(memberSocket, 'task.updated'),
        nextProject(memberSocket, 'task.assignments'),
      ]);
      const notificationDeadline = Date.now() + 5_000;
      while (notification === 0 && Date.now() < notificationDeadline)
        await sleep(30);
      assert.ok(notification > 0);

      const [board] = await Promise.all([
        manager
          .call(path + '/board/tasks/' + taskId, 'PATCH', {
            sourceStatus: 'TODO',
            targetStatus: 'DONE',
          })
          .then((res) => json(res)),
        nextProject(memberSocket, 'task.status'),
      ]);
      const columns = board.columns;
      assert.ok(Array.isArray(columns));
      assert.equal((await json(await member.call(taskPath))).status, 'DONE');
      await Promise.all([
        manager
          .call(taskPath + '/comments', 'POST', {
            body: 'Committed discussion update',
          })
          .then((res) => json(res, 201)),
        nextProject(memberSocket, 'comment.changed'),
      ]);
      const revoke = new Promise<{ projectId: string }>((resolve) => {
        memberSocket.once('project:revoked', resolve);
      });
      await json(
        await manager.call(path + '/members/' + member.userId, 'DELETE'),
      );
      assert.equal((await revoke).projectId, projectId);
      assert.deepEqual(await join(memberSocket, selection), {
        ok: false,
        code: 'FORBIDDEN',
      });
      const afterRevocation = timeline.length;
      await Promise.all([
        manager
          .call(taskPath, 'PATCH', { title: 'Updated after access changed' })
          .then((res) => json(res)),
        nextProject(actorSocket, 'task.updated'),
      ]);
      assert.equal(timeline.length, afterRevocation);
      assert.deepEqual(forbidden, []);

      const disconnected = new Promise<string>((resolve) => {
        actorSocket.once('disconnect', resolve);
      });
      await json(await manager.call('/auth/logout-all', 'POST'));
      assert.equal(await disconnected, 'io server disconnect');
    } finally {
      for (const client of [
        anon,
        wrongOrigin,
        actorSocket,
        memberSocket,
        outsiderSocket,
      ])
        client.disconnect();
    }
  },
);
