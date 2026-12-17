import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BrowserSession, email, messageLink } from './test-client.mjs';

async function json(request, status = 200) {
  const response = await request;
  assert.equal(response.status, status, await response.clone().text());
  return response.json();
}

function browserAccount(browser, id, address) {
  return {
    id,
    address,
    browser,
    call: (path, method = 'GET', body) =>
      browser.request('/api' + path, { method, body }),
  };
}

async function register(address = email()) {
  const browser = new BrowserSession();
  const { data } = await json(
    browser.auth('register', 'POST', {
      name: 'Discussion Tester',
      email: address,
      password: 'Teamflow-Workspace-2026!',
    }),
    201,
  );
  return browserAccount(browser, data.id, address);
}

async function signIn(name) {
  const browser = new BrowserSession();
  const address = name + '@example.test';
  const { data } = await json(
    browser.auth('login', 'POST', {
      email: address,
      password: 'Teamflow-Demo-2026!',
    }),
  );
  return browserAccount(browser, data.id, address);
}

test('comment access, mention identity, paging, activity and notification history enforce project scope', async () => {
  const [admin, member, participant, outsider] = await Promise.all(
    ['sahana', 'tashi', 'aarav', 'nima'].map(signIn),
  );
  const { data: teams } = await json(admin.call('/teams'));
  const team = teams.find(({ name }) => name === 'Campus Design Lab');
  const root = '/teams/' + team.id + '/projects';
  const { data: project } = await json(
    admin.call(root, 'POST', { name: 'Collaboration API checks' }),
    201,
  );
  const path = root + '/' + project.id;
  await json(admin.call(path + '/members/' + member.id, 'POST'));
  await json(admin.call(path + '/members/' + member.id, 'POST'));
  await json(admin.call(path + '/members/' + participant.id, 'POST'));
  const { data: one } = await json(
    admin.call(path + '/tasks', 'POST', {
      title: 'Discussion permissions',
      assigneeIds: [member.id, participant.id],
    }),
    201,
  );
  const { data: two } = await json(
    admin.call(path + '/tasks', 'POST', { title: 'Other discussion' }),
    201,
  );
  const task = path + '/tasks/' + one.id;
  const discussion = task + '/comments';
  assert.equal(
    (await new BrowserSession().request('/api' + discussion)).status,
    401,
  );
  await json(outsider.call(discussion), 404);
  await json(outsider.call(discussion + '/mentions'), 404);
  await json(member.call(discussion, 'POST', { body: '   ' }), 400);
  await json(
    admin.call(discussion, 'POST', {
      body: '@[' + outsider.id + '] outside this project',
    }),
    400,
  );
  assert.equal((await json(admin.call(discussion))).meta.totalItems, 0);
  const { data: options } = await json(
    member.call(discussion + '/mentions?search=Tashi'),
  );
  assert.deepEqual(
    options.map(({ id }) => id),
    [member.id],
  );

  const mention = '@[' + member.id + ']';
  const { data: comment } = await json(
    admin.call(discussion, 'POST', {
      body: mention + ' review the notes. ' + mention,
    }),
    201,
  );
  const commentPath = discussion + '/' + comment.id;
  const { data: reply } = await json(
    participant.call(discussion, 'POST', { body: 'The draft is ready.' }),
    201,
  );
  await json(
    member.call(commentPath, 'PATCH', { body: 'Not the author' }),
    403,
  );
  await json(member.call(commentPath, 'DELETE'), 403);
  await json(
    admin.call(path + '/tasks/' + two.id + '/comments/' + comment.id, 'DELETE'),
    404,
  );
  const focused = await json(
    admin.call(discussion + '?limit=1&focus=' + reply.id),
  );
  assert.equal(focused.meta.page, 2);
  assert.deepEqual(
    focused.data.map(({ id }) => id),
    [reply.id],
  );
  const { data: comments } = await json(member.call(discussion));
  assert.deepEqual(
    comments.map(({ id }) => id),
    [comment.id, reply.id],
  );
  assert.deepEqual(
    comments[0].mentions.map(({ id }) => id),
    [member.id],
  );
  assert.equal(comments[0].canEdit, false);

  await json(admin.call(commentPath, 'PATCH', { body: 'No mention now' }));
  await json(
    admin.call(commentPath, 'PATCH', { body: mention + ' review again.' }),
  );
  const { data: items } = await json(member.call('/notifications?limit=100'));
  const mentionItem = items.find(
    ({ href, type }) =>
      type === 'COMMENT_MENTION' && href?.endsWith('#comment-' + comment.id),
  );
  assert.ok(mentionItem);
  assert.equal(
    mentionItem.href,
    task + '?comment=' + comment.id + '#comment-' + comment.id,
  );
  assert.equal(items.filter(({ href }) => href === mentionItem.href).length, 1);
  assert.equal(
    items.filter(
      ({ type, href }) =>
        type === 'PROJECT_MEMBERSHIP_CHANGED' && href === path,
    ).length,
    1,
  );
  const participantInbox = (
    await json(participant.call('/notifications?limit=100'))
  ).data;
  assert.ok(
    participantInbox.some(
      ({ type, href }) => type === 'NEW_COMMENT' && href === mentionItem.href,
    ),
  );
  await json(
    outsider.call('/notifications/' + mentionItem.id + '/read', 'PATCH'),
    404,
  );
  await json(
    member.call('/notifications/' + mentionItem.id + '/read', 'PATCH'),
  );
  await json(
    member.call('/notifications/' + mentionItem.id + '/read', 'PATCH'),
  );
  assert.ok(
    !(
      await json(member.call('/notifications?view=unread&limit=100'))
    ).data.some(({ id }) => id === mentionItem.id),
  );

  await json(admin.call(path + '/archive', 'POST'));
  await json(admin.call(discussion, 'POST', { body: 'Archived' }), 409);
  await json(admin.call(path + '/restore', 'POST'));
  await json(admin.call(commentPath, 'DELETE'));
  const history = (await json(admin.call(task + '/activity'))).data;
  assert.equal(
    history.filter(({ action }) => action === 'COMMENT_CREATED').length,
    2,
  );
  assert.equal(
    history.filter(({ action }) => action === 'COMMENT_UPDATED').length,
    2,
  );
  assert.equal(
    history.filter(({ action }) => action === 'COMMENT_DELETED').length,
    1,
  );
  await json(outsider.call(path + '/activity'), 404);
  assert.ok(
    (await json(member.call(path + '/activity'))).data.some(
      ({ action }) => action === 'PROJECT_MEMBER_ADDED',
    ),
  );
  await json(admin.call(path + '/members/' + member.id, 'DELETE'));
  const redacted = (
    await json(member.call('/notifications?limit=100'))
  ).data.find(({ id }) => id === mentionItem.id);
  assert.equal(redacted.href, null);
  assert.equal(redacted.body, null);
  assert.ok(
    (await json(member.call('/notifications?limit=100'))).data.some(
      ({ title, href }) =>
        title === 'You were removed from a project' && href === null,
    ),
  );
  await json(member.call(discussion), 404);
});

test('invitation inbox reminders retain mailbox verification and team audit records', async () => {
  const [admin, existing] = await Promise.all([register(), register()]);
  const laterAddress = email();
  const { data: team } = await json(
    admin.call('/teams', 'POST', { name: 'Inbox invitation test' }),
    201,
  );
  const teamPath = '/teams/' + team.id;
  const invitations = new Map();
  for (const address of [existing.address, laterAddress]) {
    const { data } = await json(
      admin.call(teamPath + '/invitations', 'POST', {
        email: address,
        role: 'TEAM_MEMBER',
      }),
      201,
    );
    invitations.set(address, data.id);
  }
  const later = await register(laterAddress);
  for (const actor of [existing, later]) {
    const inbox = await json(actor.call('/notifications?view=unread'));
    assert.equal(inbox.unreadCount, 1);
    assert.equal(inbox.data[0].type, 'TEAM_INVITATION');
    assert.equal(inbox.data[0].href, '/invitations');
    assert.equal(inbox.data[0].body, null);
    await json(actor.call(teamPath), 404);
    await json(actor.call('/notifications/read-all', 'PATCH'));
    assert.equal(
      (await json(actor.call('/notifications/unread-count'))).data.count,
      0,
    );
    assert.equal((await json(actor.call('/notifications'))).data.length, 1);
  }

  const link = await messageLink(existing.address, '/invitations');
  const token = new URLSearchParams(link.hash.slice(1)).get('token');
  await json(
    existing.call('/invitations/decision', 'POST', {
      token,
      decision: 'ACCEPTED',
    }),
  );
  await json(
    admin.call(
      teamPath + '/invitations/' + invitations.get(laterAddress),
      'DELETE',
    ),
  );
  const history = (await json(admin.call(teamPath + '/activity'))).data;
  assert.equal(
    history.filter(({ action }) => action === 'INVITATION_CREATED').length,
    2,
  );
  assert.ok(history.some(({ action }) => action === 'INVITATION_ACCEPTED'));
  assert.ok(history.some(({ action }) => action === 'INVITATION_REVOKED'));
  assert.equal((await json(later.call('/notifications'))).data[0].href, null);
  assert.ok(
    history.every(
      ({ metadata }) => !('email' in metadata) && !('token' in metadata),
    ),
  );
  await json(existing.call(teamPath + '/activity'), 403);
  assert.equal(
    (await json(existing.call('/notifications'))).data[0].href,
    null,
  );
});
