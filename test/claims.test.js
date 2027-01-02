import assert from 'node:assert/strict';
import { test } from 'node:test';
import { answer, lapsed, onComment, wish } from '../scripts/claims.js';
import { formUrl, wanted } from '../src/tasks.js';

const issue = (more = {}) => ({
  number: 12, state: 'open', title: 'Add Windows Time (W32Time) for Windows', labels: [{ name: 'good first issue' }], assignees: [],
  body: 'Wonder about it.\n\n1. Read the official page: https://learn.microsoft.com/en-us/x\n2. Copy https://github.com/matrixlolz/canistopit', ...more,
});
const ask = (more = {}) => answer({ issue: issue(), user: 'sam', text: '/take', others: [], ...more });

test('people can ask for an issue in their own words', () => {
  for (const text of ['/take', 'take', '/take\nplease', "I'd like to take this one", 'I’ll work on this!', 'Can I work on this?', 'Hi! Please assign this to me', 'I want to contribute to this issue', "Hello, I'm new here.\nCan you assign me?\n/take", 'I would love to tackle it']) assert.equal(wish(text), 'take', text);
  for (const text of ['/drop', 'drop', 'Sorry, no time.\n/drop']) assert.equal(wish(text), 'drop', text);
  for (const text of ['Does this work on Windows 10?', 'The page is gone', "I can't work on this", "I won't take it after all", '> I want to take this\nNo idea', 'What a takeover', "I don't think I can do this"]) assert.equal(wish(text), null, text);
});

test('mentioning a claim command does not assign or drop an issue', () => {
  for (const text of [
    "Please don't use /take", 'I am not asking for this. /take is the syntax',
    'Please /take if you are interested', 'Sorry, no time. /drop', '/take please',
    '    > /take', '    /take', '\t/drop', '<!--\n/take\n-->', '```md\n/take\n```', '~~~\n/drop\n~~~',
    '/take\n/drop', 'Use the command `/take`'
  ]) assert.equal(wish(text), null, text);
});

test('a free issue goes to the person who asks, with the form filled in', () => {
  const reply = ask();
  assert.equal(reply.take, true);
  assert.match(reply.say, /^It's yours, @sam\./);
  assert.match(reply.say, /add\/#system=windows&name=Windows\+Time&service=W32Time&url=https%3A%2F%2Flearn\.microsoft\.com%2Fen-us%2Fx&issue=12\)/);
  assert.match(ask({ issue: issue({ title: 'Look up several names at once' }) }).say, /CONTRIBUTING\.md/);
});

test('nobody loses an issue to someone else, and nobody collects them', () => {
  const taken = ask({ issue: issue({ assignees: [{ login: 'kim' }] }) });
  assert.equal(taken.take, undefined);
  assert.match(taken.say, /already on this one/);
  assert.match(ask({ others: [{ number: 3 }] }).say, /you already have #3/);
  assert.equal(ask({ issue: issue({ assignees: [{ login: 'sam' }] }) }), null);
  assert.equal(ask({ text: '/drop', issue: issue({ assignees: [{ login: 'sam' }] }) }).drop, true);
  assert.equal(ask({ text: '/drop', issue: issue({ assignees: [{ login: 'kim' }] }) }), null);
});

test('it stays out of closed issues, pull requests and other talk', () => {
  assert.equal(ask({ issue: issue({ state: 'closed' }) }), null);
  assert.equal(ask({ issue: issue({ pull_request: {} }) }), null);
  assert.equal(ask({ issue: issue({ labels: [{ name: 'wrong answer' }] }) }), null);
  assert.equal(ask({ text: 'Which page do you mean?' }), null);
});

test('an issue is free again after a week, unless there is a pull request', () => {
  const now = Date.parse('2027-01-20');
  const day = (since, pulls = []) => lapsed({ user: 'sam', since, pulls, now });
  assert.equal(day('2027-01-10'), true);
  assert.equal(day('2027-01-15'), false);
  assert.equal(day('2027-01-10', [{ user: { login: 'sam' } }]), false);
});

test('issue titles are read, and other titles are left alone', () => {
  assert.deepEqual(wanted({ title: 'Add pipewire for Linux', body: '' }), { system: 'linux', name: 'pipewire', short: 'pipewire', url: undefined });
  assert.equal(wanted({ title: 'Add a button for Windows users' }), null);
  assert.equal(formUrl({ title: 'Something else', number: 1 }), null);
  assert.match(formUrl(issue({ title: 'Add notifyd for macOS' })), /system=macos&name=notifyd&process=notifyd/);
});

test('the claim reply confirms what GitHub actually assigned', async () => {
  const person = { login: 'sam', type: 'User' };
  const simulate = async ({ fresh = issue(), result, body = '/take', user = person }) => {
    const writes = [];
    const requests = [];
    const request = async (path, method = 'GET', data) => {
      requests.push([path, method]);
      if (path === 'issues/12') return fresh;
      if (path.startsWith('issues?')) return [];
      writes.push({ path, method, data });
      return path.endsWith('/assignees') ? result : {};
    };
    await onComment({ issue: issue(), comment: { user, body } }, request);
    return { requests, writes };
  };
  const mine = issue({ assignees: [person] });
  const other = { login: 'kim' };
  const yes = await simulate({ result: mine });
  assert.equal(yes.writes[0].method, 'POST');
  assert.match(yes.writes[1].data.body, /^It's yours/);
  for (const result of [issue(), issue({ assignees: [other] }), issue({ assignees: [person, other] }), {}]) {
    const no = await simulate({ result });
    assert.match(no.writes[1].data.body, /could not confirm/);
  }
  const dropped = await simulate({ fresh: mine, result: issue(), body: '/drop' });
  assert.equal(dropped.writes[0].method, 'DELETE');
  assert.match(dropped.writes[1].data.body, /free again/);
  const stillMine = await simulate({ fresh: mine, result: mine, body: '/drop' });
  assert.match(stillMine.writes[1].data.body, /could not confirm/);
  const stillTaken = await simulate({ fresh: mine, result: issue({ assignees: [other] }), body: '/drop' });
  assert.match(stillTaken.writes[1].data.body, /someone else is still assigned/);
  assert.deepEqual((await simulate({ body: "Please don't use /take" })).requests, []);
  assert.deepEqual((await simulate({ user: { ...person, type: 'Bot' } })).requests, []);
});
