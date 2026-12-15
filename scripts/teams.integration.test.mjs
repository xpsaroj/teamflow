import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BrowserSession, email, messageLink } from './test-client.mjs';

const password = 'Long team integration password';

async function account(address = email()) {
  const browser = new BrowserSession();
  await data(
    browser.auth('register', 'POST', {
      email: address,
      password,
      name: 'Team student',
    }),
    201,
  );
  return browser;
}

async function data(request, status = 200) {
  const response = await request;
  assert.equal(response.status, status, await response.clone().text());
  return (await response.json()).data;
}

function api(browser, path, method = 'GET', body) {
  return browser.request('/api/' + path, { method, body });
}

function makeTeam(browser, name = 'Studio team') {
  return data(
    api(browser, 'teams', 'POST', { name, description: 'A student workgroup' }),
    201,
  );
}

function invite(browser, team, address, role = 'TEAM_MEMBER') {
  return api(browser, 'teams/' + team.id + '/invitations', 'POST', {
    email: address,
    role,
  });
}

async function emailToken(address) {
  const link = await messageLink(address, '/invitations');
  assert.equal(link.search, '');
  const token = new URLSearchParams(link.hash.slice(1)).get('token');
  assert.ok(token);
  return token;
}

function decide(browser, token, decision = 'ACCEPTED') {
  return api(browser, 'invitations/decision', 'POST', { token, decision });
}

test('teams support CRUD and protect membership listings and mutations', async () => {
  const manager = await account();
  const outsider = await account();
  const team = await makeTeam(manager);
  const otherTeam = await makeTeam(outsider, 'Other team');
  assert.equal(team.role, 'ADMIN');

  assert.equal((await api(new BrowserSession(), 'teams')).status, 401);
  assert.deepEqual(
    (await data(api(manager, 'teams'))).map(({ id }) => id),
    [team.id],
  );
  assert.equal((await api(outsider, 'teams/' + team.id)).status, 404);
  assert.equal(
    (await api(outsider, 'teams/' + team.id + '/members')).status,
    404,
  );
  assert.equal(
    (await api(outsider, 'teams/' + team.id, 'PATCH', { name: 'Unauthorized' }))
      .status,
    404,
  );
  assert.equal((await api(manager, 'teams?page=0')).status, 400);
  const read = await api(manager, 'teams?limit=1&page=1');
  assert.equal(read.status, 200);
  assert.deepEqual((await read.json()).meta, {
    page: 1,
    limit: 1,
    totalItems: 1,
    totalPages: 1,
    hasNextPage: false,
    hasPreviousPage: false,
  });

  const own = (await data(api(manager, 'teams/' + team.id + '/members')))[0];
  const foreign = (
    await data(api(outsider, 'teams/' + otherTeam.id + '/members'))
  )[0];
  assert.equal(
    (
      await api(
        manager,
        'teams/' + team.id + '/members/' + foreign.id,
        'DELETE',
      )
    ).status,
    404,
  );
  assert.equal(
    (await api(manager, 'teams/' + team.id + '/members/' + own.id, 'DELETE'))
      .status,
    409,
  );
  assert.equal(
    (
      await api(manager, 'teams/' + team.id + '/members/' + own.id, 'PATCH', {
        role: 'TEAM_MEMBER',
      })
    ).status,
    409,
  );

  const renamed = await data(
    api(manager, 'teams/' + team.id, 'PATCH', {
      name: 'Renamed studio',
      description: '',
    }),
  );
  assert.equal(renamed.name, 'Renamed studio');
  assert.equal(renamed.description, null);
  await data(api(manager, 'teams/' + team.id, 'DELETE'));
  assert.equal((await api(manager, 'teams/' + team.id)).status, 404);
  assert.equal((await api(outsider, 'teams/' + otherTeam.id)).status, 200);
});

test('only the addressed account can redeem an invitation and concurrent decisions consume it once', async () => {
  const admin = await account();
  const address = email();
  const recipient = await account(address);
  const unrelated = await account();
  const team = await makeTeam(admin);
  const results = await Promise.all([
    invite(admin, team, address, 'PROJECT_MANAGER'),
    invite(admin, team, address, 'PROJECT_MANAGER'),
  ]);
  assert.deepEqual(results.map(({ status }) => status).sort(), [201, 409]);
  const created = (await results.find(({ status }) => status === 201).json())
    .data;
  assert.equal(created.delivery, 'queued');
  assert.deepEqual(Object.keys(created).sort(), [
    'createdAt',
    'delivery',
    'email',
    'expiresAt',
    'id',
    'role',
  ]);
  const token = await emailToken(address);
  assert.equal(
    (await api(unrelated, 'invitations/preview', 'POST', { token })).status,
    404,
  );
  assert.equal((await decide(unrelated, token)).status, 404);
  assert.equal(
    (await api(new BrowserSession(), 'invitations/preview', 'POST', { token }))
      .status,
    401,
  );
  assert.equal(
    (await api(recipient, 'invitations/preview', 'POST', { token: 'invalid' }))
      .status,
    400,
  );
  const view = await data(
    api(recipient, 'invitations/preview', 'POST', { token }),
  );
  assert.equal(view.teamName, team.name);
  assert.equal(view.role, 'PROJECT_MANAGER');

  const decisions = await Promise.all([
    decide(recipient, token),
    decide(recipient, token),
  ]);
  assert.deepEqual(decisions.map(({ status }) => status).sort(), [200, 410]);
  assert.equal(
    (await data(api(recipient, 'teams/' + team.id))).role,
    'PROJECT_MANAGER',
  );
  assert.equal(
    (await data(api(admin, 'teams/' + team.id + '/members'))).length,
    2,
  );
  assert.equal((await invite(admin, team, address)).status, 409);
  assert.equal((await invite(recipient, team, email(), 'ADMIN')).status, 403);
  assert.equal(
    (
      await api(recipient, 'teams/' + team.id, 'PATCH', {
        name: 'Manager cannot rename',
      })
    ).status,
    403,
  );
  assert.equal(
    (await api(recipient, 'teams/' + team.id, 'DELETE')).status,
    403,
  );
});

test('declined and revoked invitations are inactive and a manager can only manage member invitations', async () => {
  const admin = await account();
  const team = await makeTeam(admin);
  const managerEmail = email();
  const manager = await account(managerEmail);
  await data(invite(admin, team, managerEmail, 'PROJECT_MANAGER'), 201);
  await data(decide(manager, await emailToken(managerEmail)));

  const address = email();
  const target = await account(address);
  const memberInvitation = await data(invite(manager, team, address), 201);
  const declineToken = await emailToken(address);
  assert.equal(
    (await data(decide(target, declineToken, 'REJECTED'))).status,
    'REJECTED',
  );
  assert.equal((await decide(target, declineToken)).status, 410);
  assert.equal((await api(target, 'teams/' + team.id)).status, 404);
  assert.equal(
    (
      await api(
        manager,
        'teams/' + team.id + '/invitations/' + memberInvitation.id,
        'DELETE',
      )
    ).status,
    410,
  );

  const privileged = await data(invite(admin, team, address, 'ADMIN'), 201);
  const adminToken = await emailTokenForLatest(address, declineToken);
  assert.equal(
    (await data(api(manager, 'teams/' + team.id + '/invitations'))).length,
    0,
  );
  assert.equal(
    (
      await api(
        manager,
        'teams/' + team.id + '/invitations/' + privileged.id,
        'DELETE',
      )
    ).status,
    403,
  );
  await data(
    api(admin, 'teams/' + team.id + '/invitations/' + privileged.id, 'DELETE'),
  );
  assert.equal((await decide(target, adminToken)).status, 410);
});

async function emailTokenForLatest(address, previous) {
  for (let attempt = 0; attempt < 50; attempt++) {
    const token = await emailToken(address);
    if (token !== previous) return token;
    await new Promise((resolve) => setTimeout(resolve, 400));
  }
  throw new Error('The replacement invitation was not delivered');
}

test('concurrent role changes preserve an admin and removals revoke team access', async () => {
  const owner = await account();
  const address = email();
  const second = await account(address);
  const team = await makeTeam(owner);
  await data(invite(owner, team, address, 'ADMIN'), 201);
  await data(decide(second, await emailToken(address)));
  const ownId = (await data(owner.auth('me'))).id;
  const members = await data(api(owner, 'teams/' + team.id + '/members'));
  const own = members.find(({ userId }) => userId === ownId);
  const other = members.find(({ userId }) => userId !== ownId);
  const operations = [
    api(owner, 'teams/' + team.id + '/members/' + own.id, 'PATCH', {
      role: 'TEAM_MEMBER',
    }),
    api(second, 'teams/' + team.id + '/members/' + other.id, 'PATCH', {
      role: 'TEAM_MEMBER',
    }),
  ];
  const results = await Promise.all(operations);
  assert.deepEqual(results.map(({ status }) => status).sort(), [200, 409]);
  const [admin, member, memberId] =
    results[0].status === 200
      ? [second, owner, own.id]
      : [owner, second, other.id];
  assert.equal(
    (await data(api(member, 'teams/' + team.id))).role,
    'TEAM_MEMBER',
  );
  assert.equal(
    (await api(member, 'teams/' + team.id + '/invitations')).status,
    403,
  );
  await data(api(admin, 'teams/' + team.id + '/members/' + memberId, 'DELETE'));
  assert.equal((await api(member, 'teams/' + team.id)).status, 404);
});
