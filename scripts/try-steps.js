// Runs the off and on steps of every service that this machine has, and checks that they work.
// It really stops services, so it only runs on a throwaway machine such as a GitHub runner.
import { spawnSync } from 'node:child_process';
import { steps } from '../src/steps.js';
import { loadChecked, safe } from './check.js';

if (!process.env.CI) {
  console.error('This stops real services, so it only runs in CI. To see the steps, use: canistopit <name>');
  process.exit(1);
}

const system = { win32: 'windows', linux: 'linux' }[process.platform];
// "net stop" asks before it stops the services that depend on this one. It takes the answer only from a keyboard, so "/y" stands in for it
const sh = (cmd) => {
  const r = spawnSync(cmd.replace(/^net stop \S+$/, '$& /y'), { shell: true, encoding: 'utf8', timeout: 90_000 });
  return { ok: r.status === 0, out: `${r.stdout}${r.stderr}`.trim() };
};

const windows = {
  names: (e) => [e.service],
  exists: (n) => sh(`sc.exe qc ${n}`).ok,
  state: (n) => {
    const start = sh(`sc.exe qc ${n}`).out.match(/START_TYPE\s*:\s*\d\s+(.+)/)?.[1].replace(/\s+/g, ' ').trim();
    const run = sh(`sc.exe query ${n}`).out.match(/STATE\s*:\s*\d\s+(\w+)/)?.[1];
    return { run: run === 'RUNNING', off: run === 'STOPPED' && start === 'DISABLED', text: `${run}, ${start}` };
  },
};
const linux = {
  names: (e) => e.units,
  exists: (n) => sh(`systemctl cat ${n}`).ok,
  state: (n) => {
    const start = sh(`systemctl is-enabled ${n}`).out;
    const run = sh(`systemctl is-active ${n}`).out;
    return { run: run === 'active', off: run !== 'active' && start === 'masked', text: `${run}, ${start}` };
  },
};

const on = { windows, linux }[system];
if (!on) { console.log('There are no services to try on this system.'); process.exit(0); }

const failed = [];
for (const e of loadChecked().filter((x) => x.system === system && x.stop !== 'no' && (x.service || x.units))) {
  const names = on.names(e).filter(on.exists);
  if (!names.length) { console.log(`\n${e.name}: not on this machine, so not tried`); continue; }
  const look = () => names.map(on.state);
  const show = (label, all) => console.log(`  ${label}: ${all.map((s, i) => `${names[i]} is ${s.text}`).join('; ')}`);
  let said = '';
  const run = (list) => { for (const { run: cmd } of list) { const r = sh(cmd); if (!r.ok) said = r.out.replace(/\s+/g, ' '); console.log(`  > ${cmd}${r.ok ? '' : `\n    ${r.out.replace(/\s*\n\s*/g, '\n    ')}`}`); } };

  console.log(`\n${e.name}`);
  let before = look();
  show('Before', before);
  if (!before.some((s) => s.run)) {
    // Test machines keep some services off. Turn it on first, so that the off step has something to stop.
    run(steps(e).on);
    before = look();
    show('On', before);
  }
  run(steps(e).off);
  const off = look();
  show('Off', off);
  if (!off.every((s) => s.off)) failed.push(`${e.name}: the steps did not turn it off (${off.map((s) => s.text).join('; ')}). ${said}`);
  if (!before.some((s) => s.run)) console.log('  It never ran on this machine, so this only checks its setting.');
  run(steps(e).on);
  const after = look();
  show('Back on', after);
  if (after.some((s, i) => s.off || (before[i].run && !s.run))) failed.push(`${e.name}: the steps did not bring it back`);
}
// GitHub shows this on the run's own page, above the log
if (failed.length && process.env.GITHUB_ACTIONS) console.log(`::error title=Steps that don't work here::${safe(failed.join('\n'))}`);
console.log(failed.length ? `\n${failed.join('\n')}` : '\nEvery step that this machine could try works.');
process.exit(failed.length ? 1 : 0);
