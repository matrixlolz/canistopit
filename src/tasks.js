// Reads the starter issues. No Node APIs here: the website and the claims bot both run this file.
import { REPO, SITE } from './links.js';

const SYSTEM = { Windows: 'windows', macOS: 'macos', Linux: 'linux' };

/** What an issue titled "Add Windows Time (W32Time) for Windows" asks for, or null when it isn't about an entry. */
export function wanted({ title, body }) {
  const [, name, short, system] = title.match(/^Add (.+?)(?: \(([^()]+)\))? for (Windows|macOS|Linux)$/) ?? [];
  if (!name) return null;
  const url = String(body ?? '').match(/https:\/\/[^\s<>)\]"]+/g)?.find((u) => !u.startsWith('https://github.com/matrixlolz/'));
  return { system: SYSTEM[system], name, short: short ?? name, url };
}

/** The form with the things filled in that the issue already says. They go after "#", so they stay in the browser. */
export function formUrl(issue) {
  const task = wanted(issue);
  if (!task) return null;
  const { system, name, short, url } = task;
  return `${SITE}add/#${new URLSearchParams({ system, name, [system === 'windows' ? 'service' : 'process']: short, ...(url && { url }), issue: issue.number })}`;
}

export const FREE = `${REPO}/issues?${new URLSearchParams({ q: 'is:issue is:open no:assignee label:"good first issue"' })}`;
