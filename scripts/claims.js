// Answers people who ask for a starter issue, so that nobody has to wait for a maintainer.
// "/take", or words like "I'd like to work on this", gives a free issue to the person who wrote them. "/drop" gives it back.
// An issue that had no pull request for a week is free again. GitHub runs this from .github/workflows/claims.yml.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { REPO } from '../src/links.js';
import { FREE, formUrl } from '../src/tasks.js';

const DAYS = 7;
const DAY = 24 * 60 * 60 * 1000;
const STARTER = 'good first issue';

/** "take", "drop" or null. */
export function wish(comment) {
  // Ignore quoted replies and fenced examples; mentioning a command is not asking for an assignment.
  let fence = null;
  const lines = [];
  for (const raw of comment.replace(/<!--[\s\S]*?(?:-->|$)/g, '').split(/\r?\n/)) {
    const line = raw.trim();
    const marker = line.match(/^(`{3,}|~{3,})/)?.[1];
    if (fence) {
      if (marker?.[0] === fence[0] && marker.length >= fence.length && line === marker) fence = null;
      continue;
    }
    if (marker) { fence = marker; continue; }
    if (!line.startsWith('>') && !/^(?: {4}|\t)/.test(raw)) lines.push(line);
  }
  const commands = lines.map((line) => line.match(/^\/(take|drop)$/i)?.[1]).filter(Boolean).map((op) => op.toLowerCase());
  if (commands.length) return new Set(commands).size === 1 ? commands[0] : null;
  const text = lines.join(' ').trim().replace(/[’`]/g, "'");
  // Other mentions of slash commands are not commands, even when they contain polite words.
  if (/\/(take|drop)\b/i.test(text)) return null;
  const plainCommand = text.match(/^(take|drop)[.! ]*$/i)?.[1];
  if (plainCommand) return plainCommand.toLowerCase();
  const asks = /\b(i'd|i would|i'll|i will|i want|i can|i'm|i am|can i|could i|may i|let me|please|happy to|love to|like to)\b/i.test(text)
    && /\b(take|taking|work on|working on|claim|pick up|pick this|assign|do this|do it|try this|handle|tackle|contribute)\b/i.test(text);
  const not = /\b(not|can't|cannot|won't|don't|no longer|unable)\b/i.test(text);
  return asks && !not && text.length < 400 ? 'take' : null;
}

const has = (issue, label) => issue.labels.some((l) => l.name === label);

/** What to do about a comment: { take, drop, say }, or null for nothing. `others` are the open issues that the person already has. */
export function answer({ issue, user, text, others }) {
  const want = wish(text);
  if (!want || issue.state !== 'open' || issue.pull_request || !has(issue, STARTER)) return null;
  const mine = issue.assignees.some((a) => a.login === user);
  if (want === 'drop') return mine ? { drop: true, say: `Thanks for saying so, @${user}. This one is free again, and you can [pick another](${FREE}) any time.` } : null;
  if (mine) return null;
  if (issue.assignees.length) return { say: `@${user}, someone is already on this one. [These are still free](${FREE}).` };
  if (others.length) return { say: `@${user}, you already have #${others[0].number}. Please finish that one first, or write \`/drop\` there to give it back.` };
  const form = formUrl(issue);
  const how = form
    ? `Read the official page that the issue links, then [fill in this form](${form}). It writes the file and opens it on GitHub for you.`
    : `[CONTRIBUTING.md](${REPO}/blob/main/CONTRIBUTING.md#change-the-code) says how to run the project. Ask here if something in the task isn't clear.`;
  return { take: true, say: `It's yours, @${user}. ${how}\n\nIf there is no pull request in ${DAYS} days, someone else can take it. To give it back sooner, write \`/drop\`.` };
}

/** True when nobody sent a pull request in time. `since` is the day the person got the issue, and `pulls` are the open pull requests. */
export const lapsed = ({ user, since, pulls, now }) => now - Date.parse(since) > DAYS * DAY && !pulls.some((p) => p.user.login === user);

async function github(path, method = 'GET', body) {
  const reply = await fetch(`${process.env.GITHUB_API_URL}/repos/${process.env.GITHUB_REPOSITORY}/${path}`, {
    method, body: body && JSON.stringify(body), headers: { authorization: `Bearer ${process.env.GITHUB_TOKEN}`, accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28' },
  });
  if (!reply.ok) throw new Error(`${method} ${path}: ${reply.status} ${await reply.text()}`);
  return reply.status === 204 ? null : reply.json();
}
const say = (issue, body, request = github) => request(`issues/${issue.number}/comments`, 'POST', { body });

export async function onComment({ issue, comment }, request = github) {
  const user = comment.user.login;
  if (comment.user.type !== 'User' || !wish(comment.body)) return;
  const fresh = await request(`issues/${issue.number}`); // it may have changed since the comment
  const others = (await request(`issues?state=open&per_page=100&assignee=${user}`)).filter((i) => !i.pull_request && i.number !== issue.number && has(i, STARTER));
  const reply = answer({ issue: fresh, user, text: comment.body, others });
  if (reply?.take) {
    const result = await request(`issues/${issue.number}/assignees`, 'POST', { assignees: [user] });
    if (!Array.isArray(result?.assignees) || result.assignees.length !== 1 || result.assignees[0]?.login !== user) {
      return say(issue, `@${user}, I could not confirm that this task is yours. Check the assignees or ask a maintainer.`, request);
    }
  }
  if (reply?.drop) {
    const result = await request(`issues/${issue.number}/assignees`, 'DELETE', { assignees: [user] });
    if (!Array.isArray(result?.assignees) || result.assignees.some((a) => a.login === user)) {
      return say(issue, `@${user}, I could not confirm that your assignment was removed. Check the assignees or ask a maintainer.`, request);
    }
    if (result.assignees.length) return say(issue, `Thanks, @${user}. Your assignment was removed, but someone else is still assigned.`, request);
  }
  if (reply) await say(issue, reply.say, request);
}

async function daily() {
  const taken = (await github(`issues?state=open&per_page=100&assignee=*&labels=${encodeURIComponent(STARTER)}`)).filter((i) => !i.pull_request);
  const pulls = await github('pulls?state=open&per_page=100');
  for (const issue of taken) {
    const events = await github(`issues/${issue.number}/events?per_page=100`);
    for (const { login: user } of issue.assignees) {
      const since = events.filter((e) => e.event === 'assigned' && e.assignee?.login === user).at(-1)?.created_at;
      if (!since || !lapsed({ user, since, pulls, now: Date.now() })) continue;
      await github(`issues/${issue.number}/assignees`, 'DELETE', { assignees: [user] });
      await say(issue, `@${user}, it has been ${DAYS} days, so this one is free for anyone again. If you're still on it, write \`/take\` and it's yours.`);
    }
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await (process.env.GITHUB_EVENT_NAME === 'issue_comment' ? onComment(JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8'))) : daily());
}
