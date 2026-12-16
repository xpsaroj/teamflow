import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BrowserSession } from './test-client.mjs';

async function body(request, status = 200) {
  const response = await request;
  assert.equal(response.status, status, await response.clone().text());
  return response.json();
}

async function signIn(name) {
  const browser = new BrowserSession();
  return {
    browser,
    user: (
      await body(
        browser.auth('login', 'POST', {
          email: name + '@example.test',
          password: 'Teamflow-Demo-2026!',
        }),
      )
    ).data,
  };
}

function api(browser, path, method = 'GET', data) {
  return browser.request('/api' + path, { method, body: data });
}

test('project access is scoped to the team, project ownership and membership', async () => {
  const [admin, manager, member, outsider] = await Promise.all(
    ['sahana', 'aarav', 'tashi', 'nima'].map(signIn),
  );
  const { data: teams } = await body(api(admin.browser, '/teams'));
  const { data: foreignTeams } = await body(api(outsider.browser, '/teams'));
  const root = '/teams/' + teams[0].id + '/projects';
  const foreignRoot = '/teams/' + foreignTeams[0].id + '/projects';
  const { data: seeded } = await body(api(admin.browser, root));
  const library = seeded.find(({ name }) => name === 'Library Wayfinding');
  assert.ok(library);
  assert.equal(library.progress.total, 5);
  assert.equal(library.progress.completed, 1);
  assert.equal(library.progress.percent, 20);
  assert.equal(
    (
      await api(manager.browser, root + '/' + library.id, 'PATCH', {
        name: 'Forbidden edit',
      })
    ).status,
    403,
  );
  assert.equal((await api(outsider.browser, root)).status, 404);
  assert.equal(
    (await api(admin.browser, foreignRoot + '/' + library.id)).status,
    404,
  );
  assert.equal(
    (await api(member.browser, root, 'POST', { name: 'Forbidden creation' }))
      .status,
    403,
  );

  const { data: project } = await body(
    api(manager.browser, root, 'POST', {
      name: 'Campus survey',
      status: 'ACTIVE',
      startDate: '2027-01-10',
      dueDate: '2027-02-15',
    }),
    201,
  );
  const path = root + '/' + project.id;
  assert.equal(project.ownerId, manager.user.id);
  assert.equal(project.dueDate, '2027-02-15');
  assert.equal((await api(member.browser, path)).status, 404);
  assert.equal((await api(outsider.browser, path + '/members')).status, 404);
  assert.equal(
    (await api(admin.browser, path + '/members/' + outsider.user.id, 'POST'))
      .status,
    400,
  );
  assert.equal(
    (await api(manager.browser, path + '/members/' + manager.user.id, 'DELETE'))
      .status,
    409,
  );
  const { data: candidates } = await body(
    api(manager.browser, path + '/candidates?search=Tashi&limit=1'),
  );
  assert.deepEqual(
    candidates.map(({ id }) => id),
    [member.user.id],
  );
  await body(api(manager.browser, path + '/members/' + member.user.id, 'POST'));
  await body(api(manager.browser, path + '/members/' + member.user.id, 'POST'));
  const { data: members } = await body(api(member.browser, path + '/members'));
  assert.equal(members.length, 2);
  assert.equal((await api(member.browser, path + '/candidates')).status, 403);
  assert.equal((await api(member.browser, path, 'DELETE')).status, 403);
  await body(api(admin.browser, path + '/members/' + member.user.id, 'DELETE'));
  assert.equal((await api(member.browser, path)).status, 404);
  await body(api(admin.browser, path, 'DELETE'));
  assert.equal((await api(manager.browser, path)).status, 404);
});

test('archive and restore preserve status and enforce valid project dates', async () => {
  const { browser } = await signIn('sahana');
  const {
    data: [team],
  } = await body(api(browser, '/teams'));
  const root = '/teams/' + team.id + '/projects';
  assert.equal(
    (
      await api(browser, root, 'POST', {
        name: 'Bad date',
        startDate: '2027-02-30',
      })
    ).status,
    400,
  );

  const { data: project } = await body(
    api(browser, root, 'POST', {
      name: 'Research handoff',
      startDate: '2027-02-01',
      dueDate: '2027-02-20',
      status: 'ON_HOLD',
    }),
    201,
  );
  const path = root + '/' + project.id;
  assert.equal(
    (await api(browser, path, 'PATCH', { dueDate: '2027-01-01' })).status,
    400,
  );
  assert.equal(
    (await api(browser, path, 'PATCH', { status: 'ARCHIVED' })).status,
    400,
  );
  await body(api(browser, path + '/archive', 'POST'));
  await body(api(browser, path + '/archive', 'POST'));
  const current = await body(api(browser, root));
  const archived = await body(api(browser, root + '?view=archived&limit=1'));
  assert.ok(!current.data.some(({ id }) => id === project.id));
  assert.equal(archived.data[0].id, project.id);
  assert.equal(
    (await api(browser, path, 'PATCH', { name: 'Archived edit' })).status,
    409,
  );
  await body(api(browser, path + '/restore', 'POST'));
  const restored = await body(api(browser, path, 'PATCH', { dueDate: null }));
  assert.equal(restored.data.status, 'ON_HOLD');
  assert.equal(restored.data.dueDate, null);
});
