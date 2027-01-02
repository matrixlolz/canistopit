import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parse } from 'yaml';
import { load, loadRules } from '../scripts/load.js';
import { check } from '../src/check.js';
import { draft, fileName, githubUrl, toYaml } from '../src/draft.js';

const service = {
  system: 'windows', name: 'Windows Biometric Service', process: 'svchost.exe', service: 'WbioSrvc', start: 'auto', stop: 'depends', what: 'Reads fingerprints and faces for signing in.',
  if_stopped: "You can't sign in with a fingerprint or your face.", url: 'https://learn.microsoft.com/en-us/windows/iot/iot-enterprise/optimize/services', says: 'Microsoft says what it does: it "gives" apps access.',
};
const problems = (answers) => {
  const entry = parse(toYaml(draft(answers, '2027-01-01')));
  return check([{ ...entry, id: 'windows/x', system: answers.system }], loadRules(), '2027-01-01');
};

test('the form writes entries that pass the checks', () => {
  assert.deepEqual(problems(service), []);
  assert.deepEqual(problems({ ...service, stop: 'no' }), []);
  assert.equal(draft({ ...service, stop: 'no' }, '2027-01-01').start, undefined);
  assert.equal(draft({ ...service, stop: 'no' }, '2027-01-01').service, 'WbioSrvc');
  const linux = { ...service, system: 'linux', process: 'thermald', service: 'left over', units: 'thermald.service, x.socket', url: 'https://manpages.debian.org/man/thermald' };
  assert.deepEqual(problems(linux), []);
  assert.deepEqual(draft(linux, '2027-01-01').units, ['thermald.service', 'x.socket']);
  assert.deepEqual(problems({ ...linux, units: '', turn_off: 'Quit it.\nThen: restart.', turn_on: '- Open it' }), []);
});

test('the form asks for the startup type of a service, and keeps something gentler to try', () => {
  assert.match(problems({ ...service, start: undefined }).join(), /"service" needs "start"/);
  const more = { ...service, try_first: ' Pause it.\n' };
  assert.deepEqual(problems(more), []);
  assert.equal(draft(more, '2027-01-01').try_first, 'Pause it.');
});

test('the form takes a folder or the path of the file, and leaves out the name of a person', () => {
  const app = { ...service, process: 'app.exe', service: 'App' };
  const folder = (text) => draft({ ...app, folder: text }, '2027-01-01').folder;
  assert.deepEqual(folder('C:\\Windows\\System32\n "c:\\Program Files (x86)\\App\\App.exe" \n\n'), ['C:\\Windows\\System32', 'C:\\Program Files (x86)\\App']);
  assert.deepEqual(folder('C:\\Users\\Sam Kim\\AppData\\Local\\App\\'), ['C:\\Users\\*\\AppData\\Local\\App']);
  assert.equal(folder(''), undefined);
  assert.equal(draft({ ...app, system: 'macos', folder: 'C:\\App' }, '2027-01-01').folder, undefined);
  const answers = { ...app, folder: 'C:\\Program Files\\WindowsApps\\Some.App_*\nC:\\It is #1' };
  assert.deepEqual(problems(answers), []);
  assert.match(toYaml(draft(answers, '2027-01-01')), /^folder: \[C:\\Program Files\\WindowsApps\\Some\.App_\*, "C:\\\\It is #1"\]$/m);
  assert.match(problems({ ...app, folder: "C:\\It's" }).join(), /"folder" must be a whole path/);
});

test('the form can name the person who writes the entry', () => {
  assert.deepEqual(draft({ ...service, by: ' @sam-k ' }, '2027-01-01').by, ['sam-k']);
  assert.equal(draft({ ...service, by: '' }, '2027-01-01').by, undefined);
  assert.deepEqual(problems({ ...service, by: '007' }), []);
  for (const by of ['Sam Kim', 'https://github.com/sam', 'sam@example.com', '-sam']) assert.match(problems({ ...service, by }).join(), /must be a GitHub name/, by);
});

test('whatever people type comes back unchanged from the file', () => {
  for (const text of ['no', '1.0', 'a: b', 'x #y', '- z', "it's \"quoted\"", '[a, b]', '{a}', '*a', '&a', '!a', '%a', '@a', '`a`', 'ends with:', '| a', 'tab\tin it', 'null', 'é 日本']) {
    const entry = draft({ ...service, name: text, process: text.replaceAll(',', ' '), says: text }, '2027-01-01');
    assert.deepEqual(parse(toYaml(entry)), entry, text);
  }
});

test('every entry in the repository can be written the same way', () => {
  for (const { id, system, ...entry } of load().entries) assert.deepEqual(parse(toYaml(entry)), entry, id);
});

test('the form opens the right file on GitHub', () => {
  assert.equal(fileName('WbioSrvc'), 'wbiosrvc');
  assert.equal(fileName('wpa_supplicant'), 'wpa_supplicant');
  assert.equal(fileName('../../x y.exe'), 'x-y');
  assert.equal(fileName('...'), 'new-entry');
  const url = new URL(githubUrl('windows', draft(service, '2027-01-01')));
  assert.equal(url.pathname, '/matrixlolz/canistopit/new/main/entries/windows');
  assert.equal(url.searchParams.get('filename'), 'wbiosrvc.yaml');
  assert.equal(parse(url.searchParams.get('value')).service, 'WbioSrvc');
});
