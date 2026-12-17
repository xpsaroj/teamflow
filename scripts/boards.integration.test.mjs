import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BrowserSession } from './test-client.mjs';

async function json(request, status = 200) {
  const response = await request;
  assert.equal(response.status, status, await response.clone().text());
  return response.json();
}

async function actor(name) {
  const browser = new BrowserSession();
  const { data } = await json(
    browser.auth('login', 'POST', {
      email: name + '@example.test',
      password: 'Teamflow-Demo-2026!',
    }),
  );
  return {
    id: data.id,
    call: (path, method = 'GET', body) =>
      browser.request('/api' + path, { method, body }),
  };
}

async function setup() {
  const [admin, member, outsider] = await Promise.all(
    ['sahana', 'tashi', 'nima'].map(actor),
  );
  const { data: teams } = await json(admin.call('/teams'));
  const team = teams.find(({ name }) => name === 'Campus Design Lab');
  assert.ok(team);
  const root = '/teams/' + team.id + '/projects';
  async function project(name) {
    const { data } = await json(admin.call(root, 'POST', { name }), 201);
    return root + '/' + data.id;
  }
  const path = await project('Kanban API ordering');
  const other = await project('Kanban API isolation');
  await json(admin.call(path + '/members/' + member.id, 'POST'));
  return { admin, member, outsider, path, other };
}

function ids(board, status) {
  return board.columns
    .find((column) => column.status === status)
    .tasks.map(({ id }) => id);
}

test('board changes persist relative ordering, enforce project scope, and serialize concurrent moves', async () => {
  const { admin, member, outsider, path, other } = await setup();
  const { data: one } = await json(
    admin.call(path + '/tasks', 'POST', {
      title: 'Map the route',
      status: 'TODO',
      priority: 'HIGH',
      assigneeIds: [member.id],
    }),
    201,
  );
  const { data: two } = await json(
    admin.call(path + '/tasks', 'POST', {
      title: 'Review tone',
      status: 'TODO',
    }),
    201,
  );
  const { data: three } = await json(
    admin.call(path + '/tasks', 'POST', {
      title: 'Send design',
      status: 'IN_PROGRESS',
    }),
    201,
  );
  const { data: foreign } = await json(
    admin.call(other + '/tasks', 'POST', {
      title: 'Different project',
      status: 'TODO',
    }),
    201,
  );
  const board = path + '/board';
  const taskRoute = (task) => board + '/tasks/' + task.id;
  assert.equal(
    (await new BrowserSession().request('/api' + board)).status,
    401,
  );
  await json(outsider.call(board), 404);
  await json(
    outsider.call(taskRoute(one), 'PATCH', {
      sourceStatus: 'TODO',
      targetStatus: 'DONE',
    }),
    404,
  );
  await json(
    admin.call(taskRoute(foreign), 'PATCH', {
      sourceStatus: 'TODO',
      targetStatus: 'DONE',
    }),
    404,
  );
  await json(
    member.call(taskRoute(one), 'PATCH', {
      sourceStatus: 'TODO',
      targetStatus: 'TODO',
      anchorId: foreign.id,
      placement: 'before',
    }),
    409,
  );
  await json(
    member.call(taskRoute(one), 'PATCH', {
      sourceStatus: 'TODO',
      targetStatus: 'TODO',
      anchorId: one.id,
      placement: 'before',
    }),
    400,
  );
  await json(
    member.call(taskRoute(one), 'PATCH', {
      sourceStatus: 'TODO',
      targetStatus: 'TODO',
      placement: 'before',
    }),
    400,
  );

  let current = (await json(member.call(board))).data;
  assert.deepEqual(
    current.columns.map(({ status }) => status),
    ['BACKLOG', 'TODO', 'IN_PROGRESS', 'IN_REVIEW', 'DONE'],
  );
  assert.deepEqual(ids(current, 'TODO'), [one.id, two.id]);

  current = (
    await json(
      member.call(taskRoute(two), 'PATCH', {
        sourceStatus: 'TODO',
        targetStatus: 'TODO',
        anchorId: one.id,
        placement: 'before',
      }),
    )
  ).data;
  assert.deepEqual(ids(current, 'TODO'), [two.id, one.id]);
  current = (
    await json(
      member.call(taskRoute(one), 'PATCH', {
        sourceStatus: 'TODO',
        targetStatus: 'IN_PROGRESS',
        anchorId: three.id,
        placement: 'before',
      }),
    )
  ).data;
  assert.deepEqual(ids(current, 'TODO'), [two.id]);
  assert.deepEqual(ids(current, 'IN_PROGRESS'), [one.id, three.id]);
  const { data: paged } = await json(
    admin.call(board + '?limit=1&inProgress=2'),
  );
  assert.deepEqual(ids(paged, 'IN_PROGRESS'), [three.id]);
  assert.equal(
    paged.columns.find(({ status }) => status === 'IN_PROGRESS').total,
    2,
  );
  const { data: filtered } = await json(
    admin.call(board + '?search=Map&priority=HIGH'),
  );
  assert.deepEqual(ids(filtered, 'IN_PROGRESS'), [one.id]);
  assert.equal(
    filtered.columns.find(({ status }) => status === 'IN_PROGRESS').matching,
    1,
  );
  assert.equal(
    filtered.columns.find(({ status }) => status === 'IN_PROGRESS').total,
    2,
  );

  const responses = await Promise.all([
    admin.call(taskRoute(one), 'PATCH', {
      sourceStatus: 'IN_PROGRESS',
      targetStatus: 'DONE',
    }),
    member.call(taskRoute(one), 'PATCH', {
      sourceStatus: 'IN_PROGRESS',
      targetStatus: 'IN_REVIEW',
    }),
  ]);
  assert.deepEqual(responses.map(({ status }) => status).sort(), [200, 409]);
  const winnerIndex = responses.findIndex(({ status }) => status === 200);
  const winner = await responses[winnerIndex].json();
  current = (await json(admin.call(board))).data;
  assert.equal(winner.data.canManage, winnerIndex === 0);
  assert.deepEqual(current.columns, winner.data.columns);
  assert.deepEqual(ids(current, 'IN_PROGRESS'), [three.id]);
  const activity = (
    await json(admin.call(path + '/tasks/' + one.id + '/activity'))
  ).data;
  assert.equal(
    activity.filter(({ action }) => action === 'TASK_STATUS_CHANGED').length,
    2,
  );
  const actual = (await json(admin.call(path + '/tasks/' + one.id))).data;
  assert.equal(ids(current, actual.status)[0], one.id);
  assert.equal(actual.position, 0);

  await json(admin.call(path + '/archive', 'POST'));
  const archived = (await json(member.call(board))).data;
  assert.equal(archived.canEdit, false);
  assert.equal(archived.canManage, false);
  await json(
    admin.call(taskRoute(one), 'PATCH', {
      sourceStatus: actual.status,
      targetStatus: 'TODO',
    }),
    409,
  );
});

test('board column management preserves status identity and requires project management rights', async () => {
  const { admin, member, path, other } = await setup();
  const board = path + '/board';
  const initial = (await json(admin.call(board))).data;
  const { id: columnId, status } = initial.columns[0];
  const foreign = (await json(admin.call(other + '/board'))).data;
  await json(
    member.call(board + '/columns/' + columnId, 'PATCH', { name: 'Idea pool' }),
    403,
  );
  await json(
    admin.call(board + '/columns/' + foreign.columns[0].id, 'PATCH', {
      name: 'Other board',
    }),
    404,
  );
  const renamed = (
    await json(
      admin.call(board + '/columns/' + columnId, 'PATCH', {
        name: 'Idea pool',
      }),
    )
  ).data;
  assert.equal(renamed.columns[0].name, 'Idea pool');
  assert.equal(renamed.columns[0].status, status);
  const reversed = initial.columns.map(({ id }) => id).reverse();
  await json(
    admin.call(board + '/columns/order', 'PATCH', {
      columnIds: [...reversed.slice(0, 4), foreign.columns[0].id],
    }),
    400,
  );
  const reordered = (
    await json(
      admin.call(board + '/columns/order', 'PATCH', { columnIds: reversed }),
    )
  ).data;
  assert.deepEqual(
    reordered.columns.map(({ id }) => id),
    reversed,
  );
  assert.equal(reordered.columns.at(-1).name, 'Idea pool');
  assert.deepEqual(
    (await json(member.call(board))).data.columns,
    reordered.columns,
  );
  await json(admin.call(path + '/archive', 'POST'));
  await json(
    admin.call(board + '/columns/' + columnId, 'PATCH', { name: 'Read-only' }),
    409,
  );
});
