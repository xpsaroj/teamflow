import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BrowserSession, email } from './test-client.mjs';

async function json(request, status = 200) {
  const response = await request;
  assert.equal(response.status, status, await response.clone().text());
  return (await response.json()).data;
}

async function account(name) {
  const session = new BrowserSession();
  const { id } = await json(
    session.auth('register', 'POST', {
      name,
      email: email(),
      password: 'Teamflow-Planning-2026!',
    }),
    201,
  );
  return {
    id,
    call: (path, method = 'GET', body) =>
      session.request('/api' + path, { method, body }),
  };
}

function date(offset = 0) {
  return new Date(Date.now() + 86_400_000 * offset).toISOString().slice(0, 10);
}

test('dashboard aggregates user assignments, visible progress, deadlines and team contributions', async () => {
  const [owner, outsider] = await Promise.all([
    account('Analytics owner'),
    account('Analytics outsider'),
  ]);
  assert.equal(
    (await new BrowserSession().request('/api/dashboard')).status,
    401,
  );
  const team = await json(
    owner.call('/teams', 'POST', { name: 'Dashboard team' }),
    201,
  );
  const path = '/teams/' + team.id + '/projects';
  const project = await json(
    owner.call(path, 'POST', { name: 'Dashboard research', status: 'ACTIVE' }),
    201,
  );
  const paused = await json(
    owner.call(path, 'POST', { name: 'Dashboard archive' }),
    201,
  );
  const task = (projectId, title, status, priority, dueDate, assigneeIds) =>
    json(
      owner.call(path + '/' + projectId + '/tasks', 'POST', {
        title,
        status,
        priority,
        dueDate,
        assigneeIds,
      }),
      201,
    );
  const late = await task(
    project.id,
    'Collect delayed survey',
    'TODO',
    'URGENT',
    date(-1),
    [owner.id],
  );
  const done = await task(
    project.id,
    'Select a topic',
    'DONE',
    'LOW',
    date(-2),
    [owner.id],
  );
  const upcoming = await task(
    project.id,
    'Send the proposal',
    'IN_PROGRESS',
    'HIGH',
    date(2),
    [],
  );
  await task(paused.id, 'Archived work', 'TODO', 'HIGH', date(1), [owner.id]);
  await json(owner.call(path + '/' + paused.id + '/archive', 'POST'));
  await json(
    owner.call(
      path + '/' + project.id + '/tasks/' + late.id + '/comments',
      'POST',
      { body: 'Dashboard contribution' },
    ),
    201,
  );
  const dashboard = await json(owner.call('/dashboard'));
  assert.deepEqual(dashboard.stats, {
    totalProjects: 2,
    activeProjects: 1,
    assignedTasks: 2,
    completedTasks: 1,
    pendingTasks: 1,
    overdueTasks: 1,
    upcomingDeadlines: 1,
  });
  assert.deepEqual(
    dashboard.myTasks.map(({ id }) => id),
    [late.id],
  );
  assert.deepEqual(
    dashboard.upcoming.map(({ id }) => id),
    [upcoming.id],
  );
  assert.equal(dashboard.projectProgress[0].percent, 33);
  assert.equal(dashboard.statuses.find(({ key }) => key === 'DONE').count, 1);
  assert.equal(
    dashboard.priorities.find(({ key }) => key === 'URGENT').count,
    1,
  );
  assert.equal(dashboard.contributions[0].completed, 1);
  assert.equal(dashboard.contributions[0].comments, 1);
  assert.ok(
    dashboard.recent.some(({ action }) => action === 'COMMENT_CREATED'),
  );
  assert.ok(!dashboard.myTasks.some(({ id }) => id === done.id));
  const privateDashboard = await json(outsider.call('/dashboard'));
  assert.ok(
    Object.values(privateDashboard.stats).every((value) => value === 0),
  );
  assert.deepEqual(privateDashboard.recent, []);
});

test('calendar bounds dates, filters authorized projects and keeps overflow in the day agenda', async () => {
  const [owner, outsider] = await Promise.all([
    account('Calendar owner'),
    account('Calendar outsider'),
  ]);
  const query = '?from=2028-02-28&to=2028-03-06&date=2028-02-29';
  assert.equal(
    (await new BrowserSession().request('/api/calendar' + query)).status,
    401,
  );
  await json(
    owner.call('/calendar?from=2028-02-30&to=2028-03-06&date=2028-03-01'),
    400,
  );
  await json(
    owner.call('/calendar?from=2028-01-01&to=2028-03-06&date=2028-02-29'),
    400,
  );
  await json(
    owner.call('/calendar?from=2028-02-28&to=2028-03-06&date=2028-03-06'),
    400,
  );
  const team = await json(
    owner.call('/teams', 'POST', { name: 'Calendar team' }),
    201,
  );
  const path = '/teams/' + team.id + '/projects';
  const project = await json(
    owner.call(path, 'POST', { name: 'Leap research' }),
    201,
  );
  const other = await json(
    owner.call(path, 'POST', { name: 'Other calendar project' }),
    201,
  );
  async function create(
    projectId,
    title,
    dueDate,
    priority = 'MEDIUM',
    status = 'TODO',
  ) {
    return json(
      owner.call(path + '/' + projectId + '/tasks', 'POST', {
        title,
        dueDate,
        priority,
        status,
      }),
      201,
    );
  }
  const urgent = await create(
    project.id,
    'First leap deadline',
    '2028-02-29',
    'URGENT',
  );
  await create(project.id, 'Partner draft', '2028-02-29', 'HIGH');
  await create(project.id, 'Signed approval', '2028-02-29', 'MEDIUM', 'DONE');
  await create(project.id, 'Optional research', '2028-02-29', 'LOW');
  const boundary = await create(
    project.id,
    'Outside exclusive end',
    '2028-03-06',
  );
  const before = await create(project.id, 'Outside start', '2028-02-27');
  await create(other.id, 'Other project task', '2028-02-29');
  const all = await json(owner.call('/calendar' + query));
  assert.equal(all.days[0].total, 5);
  const filtered = await json(
    owner.call(
      '/calendar' + query + '&projectId=' + project.id + '&limit=2&page=2',
    ),
  );
  assert.deepEqual(
    filtered.days.map(({ date }) => date),
    ['2028-02-29'],
  );
  assert.equal(filtered.days[0].tasks.length, 3);
  assert.equal(filtered.days[0].tasks[0].id, urgent.id);
  assert.equal(filtered.agenda.meta.totalItems, 4);
  assert.equal(filtered.agenda.meta.page, 2);
  const agendaIds = filtered.agenda.data.map(({ id }) => id);
  assert.ok(!agendaIds.includes(boundary.id) && !agendaIds.includes(before.id));
  const privateCalendar = await json(outsider.call('/calendar' + query));
  assert.deepEqual(privateCalendar.days, []);
  await json(
    outsider.call('/calendar' + query + '&projectId=' + project.id),
    404,
  );
});
