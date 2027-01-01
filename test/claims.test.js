import assert from 'node:assert/strict';
import { test } from 'node:test';
import { answer, lapsed, wish } from '../scripts/claims.js';
import { formUrl, wanted } from '../src/tasks.js';

const issue = (more = {}) => ({
  number: 12, state: 'open', title: 'Add Windows Time (W32Time) for Windows', labels: [{ name: 'good first issue' }], assignees: [],
  body: 'Wonder about it.\n\n1. Read the official page: https://learn.microsoft.com/en-us/x\n2. Copy https://github.com/matrixlolz/canistopit', ...more,
});
const ask = (more = {}) => answer({ issue: issue(), user: 'sam', text: '/take', others: [], ...more });

test('people can ask for an issue in their own words', () => {
  for (const text of ['/take', 'take', '/take please', "I'd like to take this one", 'I’ll work on this!', 'Can I work on this?', 'Hi! Please assign this to me', 'I want to contribute to this issue', "Hello, I'm new here.\nCan you assign me?\n/take", 'I would love to tackle it']) assert.equal(wish(text), 'take', text);
  for (const text of ['/drop', 'drop', 'Sorry, no time. /drop']) assert.equal(wish(text), 'drop', text);
  for (const text of ['Does this work on Windows 10?', 'The page is gone', "I can't work on this", "I won't take it after all", '> I want to take this\nNo idea', 'What a takeover', "I don't think I can do this"]) assert.equal(wish(text), null, text);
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
