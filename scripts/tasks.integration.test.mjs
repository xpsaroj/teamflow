import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { BrowserSession } from './test-client.mjs';

async function json(request, status = 200) {
  const response = await request;
  assert.equal(response.status, status, await response.clone().text());
  return response.json();
}

async function actor(name) {
  const session = new BrowserSession();
  const { data } = await json(
    session.auth('login', 'POST', {
      email: name + '@example.test',
      password: 'Teamflow-Demo-2026!',
    }),
  );
  return {
    id: data.id,
    call: (path, method = 'GET', body, options) =>
      session.request('/api' + path, { method, body, ...options }),
  };
}

async function project(admin, member, title) {
  const { data: teams } = await json(admin.call('/teams'));
  const team = teams.find(({ name }) => name === 'Campus Design Lab');
  assert.ok(team);
  const root = '/teams/' + team.id + '/projects';
  const { data } = await json(
    admin.call(root, 'POST', { name: title, status: 'ACTIVE' }),
    201,
  );
  const path = root + '/' + data.id;
  if (member) await json(admin.call(path + '/members/' + member.id, 'POST'));
  return path;
}

test('tasks support validated assignments, labels, filters, deterministic paging and scoped access', async () => {
  const [admin, member, outsider, otherTeamMember] = await Promise.all(
    ['sahana', 'tashi', 'nima', 'aarav'].map(actor),
  );
  const root = (await project(admin, member, 'Task API filters')) + '/tasks';
  const otherRoot =
    (await project(admin, null, 'Task isolation scope')) + '/tasks';
  const { data: label } = await json(
    member.call(root + '/labels', 'POST', {
      name: 'Research',
      color: '#6D28D9',
    }),
    201,
  );
  const { data: foreignLabel } = await json(
    admin.call(otherRoot + '/labels', 'POST', {
      name: 'Foreign',
      color: '#FF0000',
    }),
    201,
  );
  await json(
    member.call(root + '/labels', 'POST', {
      name: 'Research',
      color: '#6D28D9',
    }),
    409,
  );
  await json(
    admin.call(root, 'POST', {
      title: 'Across teams',
      assigneeIds: [outsider.id],
    }),
    400,
  );
  await json(
    admin.call(root, 'POST', {
      title: 'Not on the project',
      assigneeIds: [otherTeamMember.id],
    }),
    400,
  );
  await json(
    admin.call(root, 'POST', {
      title: 'Wrong label',
      labelIds: [foreignLabel.id],
    }),
    400,
  );
  await json(
    admin.call(root, 'POST', {
      title: 'Impossible date',
      startDate: '2028-02-30',
    }),
    400,
  );
  await json(
    admin.call(root, 'POST', {
      title: 'Reversed dates',
      startDate: '2028-02-20',
      dueDate: '2028-02-12',
    }),
    400,
  );
  const { data: task } = await json(
    admin.call(root, 'POST', {
      title: 'Alpha 100% accessible',
      description: 'Survey responses',
      status: 'TODO',
      priority: 'HIGH',
      startDate: '2020-01-01',
      dueDate: '2020-02-01',
      assigneeIds: [admin.id, member.id],
      labelIds: [label.id],
    }),
    201,
  );
  const path = root + '/' + task.id;
  assert.deepEqual(
    new Set(task.assignees.map(({ id }) => id)),
    new Set([admin.id, member.id]),
  );
  assert.equal(task.overdue, true);
  assert.deepEqual(
    task.labels.map(({ id }) => id),
    [label.id],
  );
  const { data: subtask } = await json(
    member.call(root, 'POST', {
      title: 'Beta notes',
      parentTaskId: task.id,
      priority: 'LOW',
    }),
    201,
  );
  await json(
    member.call(root, 'POST', { title: 'Too deep', parentTaskId: subtask.id }),
    400,
  );
  await json(
    admin.call(otherRoot, 'POST', {
      title: 'Cross-project subtask',
      parentTaskId: task.id,
    }),
    404,
  );
  await json(member.call(path, 'DELETE'), 403);
  await json(outsider.call(path), 404);
  await json(otherTeamMember.call(path), 404);
  await json(admin.call(otherRoot + '/' + task.id), 404);
  assert.equal((await new BrowserSession().request('/api' + path)).status, 401);

  const { data: filtered } = await json(
    member.call(
      root +
        '?overdue=true&priority=HIGH&status=TODO&assignee=' +
        member.id +
        '&label=' +
        label.id +
        '&search=100%25',
    ),
  );
  assert.deepEqual(
    filtered.map(({ id }) => id),
    [task.id],
  );
  const { data: percent } = await json(member.call(root + '?search=%25'));
  assert.deepEqual(
    percent.map(({ id }) => id),
    [task.id],
  );
  const page = await json(member.call(root + '?sort=title&limit=1&page=2'));
  assert.equal(page.meta.totalItems, 2);
  assert.equal(page.data[0].id, subtask.id);
  assert.equal(
    (await json(member.call(root + '?sort=priority'))).data[0].id,
    task.id,
  );
  assert.equal(
    (await json(member.call(root + '?sort=due'))).data[0].id,
    task.id,
  );
  const detail = (await json(member.call(path))).data;
  assert.equal(detail.subtasks[0].id, subtask.id);
  const updated = (
    await json(
      member.call(path, 'PATCH', {
        status: 'DONE',
        priority: 'URGENT',
        assigneeIds: [admin.id],
      }),
    )
  ).data;
  assert.equal(updated.overdue, false);
  assert.equal(updated.status, 'DONE');
  await json(
    member.call(path, 'PATCH', {
      assigneeIds: [outsider.id],
      title: 'Should roll back',
    }),
    400,
  );
  assert.equal((await json(member.call(path))).data.title, task.title);
  assert.deepEqual(
    new Set(
      (await json(member.call(path + '/activity'))).data.map(
        ({ action }) => action,
      ),
    ),
    new Set([
      'TASK_CREATED',
      'TASK_ASSIGNMENT_CHANGED',
      'TASK_STATUS_CHANGED',
      'TASK_PRIORITY_CHANGED',
      'TASK_COMPLETED',
    ]),
  );
  const projectPath = root.slice(0, -'/tasks'.length);
  await json(admin.call(projectPath + '/archive', 'POST'));
  assert.equal((await json(member.call(path))).data.canEdit, false);
  await json(member.call(path, 'PATCH', { title: 'Archived edit' }), 409);
  await json(admin.call(projectPath + '/restore', 'POST'));
  await json(admin.call(path, 'DELETE'));
  await json(member.call(root + '/' + subtask.id), 404);
});

test('checklists enforce task ownership at each nesting level and persist edits and toggles', async () => {
  const admin = await actor('sahana');
  const root = (await project(admin, null, 'Checklist scope')) + '/tasks';
  const one = (await json(admin.call(root, 'POST', { title: 'Task one' }), 201))
    .data;
  const two = (await json(admin.call(root, 'POST', { title: 'Task two' }), 201))
    .data;
  const path = root + '/' + one.id + '/checklists';
  const list = (
    await json(admin.call(path, 'POST', { text: 'First checklist' }), 201)
  ).data;
  const itemPath = path + '/' + list.id + '/items';
  const item = (
    await json(admin.call(itemPath, 'POST', { text: 'Collect notes' }), 201)
  ).data;
  await json(
    admin.call(
      root + '/' + two.id + '/checklists/' + list.id + '/items/' + item.id,
      'PATCH',
      { completed: true },
    ),
    404,
  );
  await json(admin.call(itemPath + '/' + item.id, 'PATCH', {}), 400);
  await json(
    admin.call(itemPath + '/' + item.id, 'PATCH', { completed: null }),
    400,
  );
  await json(
    admin.call(path + '/' + list.id, 'PATCH', { text: 'Renamed checklist' }),
  );
  await json(
    admin.call(itemPath + '/' + item.id, 'PATCH', {
      completed: true,
      text: 'Share notes',
    }),
  );
  const task = (await json(admin.call(root + '/' + one.id))).data;
  assert.equal(task.checklists[0].title, 'Renamed checklist');
  assert.equal(task.checklists[0].items[0].completed, true);
  assert.equal(task.checklists[0].items[0].text, 'Share notes');
  await json(admin.call(itemPath + '/' + item.id, 'DELETE'));
  await json(admin.call(path + '/' + list.id, 'DELETE'));
  assert.deepEqual(
    (await json(admin.call(root + '/' + one.id))).data.checklists,
    [],
  );
});

function file(name, data) {
  const form = new FormData();
  form.set('file', new Blob([data]), name);
  return form;
}

test('attachments enforce project authorization and limits and stream as private downloads through the web proxy', async () => {
  const [admin, member, outsider] = await Promise.all(
    ['sahana', 'tashi', 'nima'].map(actor),
  );
  const root = (await project(admin, member, 'Attachment scope')) + '/tasks';
  const one = (await json(admin.call(root, 'POST', { title: 'Files' }), 201))
    .data;
  const two = (
    await json(admin.call(root, 'POST', { title: 'Other files' }), 201)
  ).data;
  const path = root + '/' + one.id + '/attachments';
  await json(
    member.call(path, 'POST', file('notes.txt', 'test'), { csrf: false }),
    403,
  );
  await json(member.call(path, 'POST', file('payload.html', '<html>')), 415);
  await json(member.call(path, 'POST', file('fake.pdf', 'not a pdf')), 415);
  await json(
    member.call(
      path,
      'POST',
      file('large.txt', Buffer.alloc(5 * 1024 * 1024 + 1, 65)),
    ),
    413,
  );
  const content = 'Research notes\n' + 'a'.repeat(1_150_000);
  const { data } = await json(
    member.call(path, 'POST', file('research notes.txt', content)),
    201,
  );
  const download = path + '/' + data.id;
  const result = await admin.call(download);
  assert.equal(result.status, 200);
  assert.equal(result.headers.get('content-type'), 'application/octet-stream');
  assert.equal(result.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(
    result.headers.get('content-disposition'),
    'attachment; filename="research notes.txt"',
  );
  assert.equal(result.headers.get('cache-control'), 'no-store');
  assert.equal(await result.text(), content);
  await json(outsider.call(download), 404);
  await json(admin.call(root + '/' + two.id + '/attachments/' + data.id), 404);
  await json(admin.call(path + '/' + randomUUID(), 'DELETE'), 404);
  const detail = (await json(member.call(root + '/' + one.id))).data;
  assert.equal(detail.attachments[0].available, true);
  assert.equal(detail.attachments[0].canRemove, true);
  await json(member.call(download, 'DELETE'));
  await json(admin.call(download), 404);
});
