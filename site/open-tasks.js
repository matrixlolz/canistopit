import { REPO } from './links.js';
import { formUrl, wanted } from './tasks.js';
import { SYSTEM } from './words.js';

const out = document.querySelector('#tasks');

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.filter(Boolean));
  return node;
}

function row(issue) {
  const task = wanted(issue);
  const taken = issue.assignees.length > 0;
  return el('li', { className: taken ? 'taken' : '' },
    el('a', { href: issue.html_url, textContent: task?.name ?? issue.title }),
    task && task.short !== task.name && el('span', { className: 'proc', textContent: ` ${task.short}` }),
    taken ? el('span', { className: 'hint', textContent: ' Taken' })
      : task && el('span', {}, ' ', el('a', { className: 'small', href: formUrl(issue), textContent: 'Form' })));
}

const section = (title, issues) => issues.length > 0 && [el('h2', { textContent: title }), el('ul', { className: 'tasks' }, ...issues.map(row))];

try {
  const reply = await fetch(`https://api.github.com/repos/${REPO.split('/').slice(-2).join('/')}/issues?labels=good%20first%20issue&state=open&per_page=100`);
  if (!reply.ok) throw new Error(reply.status);
  const issues = (await reply.json()).filter((i) => !i.pull_request).sort((a, b) => a.assignees.length - b.assignees.length || a.number - b.number);
  const of = (system) => issues.filter((i) => (wanted(i)?.system ?? 'code') === system);
  const parts = [...Object.entries(SYSTEM).map(([id, title]) => section(`${title} processes`, of(id))), section('Code and website', of('code'))].filter(Boolean).flat();
  out.replaceChildren(...(parts.length ? parts : [el('p', { textContent: 'Every task is done or taken. You can still add any process that you know.' })]));
} catch {
  out.replaceChildren(el('p', {}, "The list didn't load. ", el('a', { href: `${REPO}/labels/good%20first%20issue`, textContent: 'See the tasks on GitHub' }), '.'));
}
