import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { readCases } from '../scripts/daily-cases.js';

// No remote or live credentials. The gh stand-in serves author metadata
// from the temporary repository and cannot publish anything.
test('an isolated daily run can resume after three commits and repeat without changes', t => {
  const cwd = mkdtempSync(join(tmpdir(), 'daily-publication-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const env = {
    PATH: cwd + ':' + process.env.PATH, HOME: cwd, TMPDIR: cwd, TZ: 'Asia/Ulaanbaatar',
    GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null',
  };
  const run = (executable, ...args) => execFileSync(executable, args, { cwd, env, encoding: 'utf8' }).trim();
  const git = (...args) => run('git', ...args);
  const daily = (...args) => run(process.execPath, resolve('scripts/daily.js'), ...args);
  const dir = join(cwd, 'tests/daily');
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(cwd, 'gh'), `#!/usr/bin/env node
const {execFileSync} = require('node:child_process');
const log = execFileSync('git', ['log', '--format=%H %an %at'], {encoding:'utf8'});
const page = log.trim().split('\\n').map(line => {
  const [sha, login, time] = line.split(' ');
  return {sha, author:{login}, commit:{author:{date:new Date(time * 1000).toISOString()}}};
});
console.log(JSON.stringify([page]));
`, { mode: 0o700 });
  git('init', '-q', '-b', 'main');
  writeFileSync(join(cwd, 'README.md'), 'Local fixture\n');
  git('add', 'README.md');
  git('-c', 'user.name=fixture', '-c', 'user.email=test@example.invalid', 'commit', '-m', 'fixture');
  const base = git('rev-parse', 'HEAD');
  daily('--prepare');
  const original = readCases(dir);
  assert.equal(original.length, 10);
  assert.equal(git('rev-list', '--count', base + '..HEAD'), '10');
  assert.ok(git('log', '--format=%s', base + '..HEAD').split('\n').every(name => name.startsWith('Ember Script: ')));
  daily('--verify', base);
  run(process.execPath, '--test', resolve('tests/daily-cases.test.js'));

  git('switch', '-q', '-c', 'partial', 'HEAD~7');
  assert.equal(readCases(dir).length, 3);
  const partial = git('rev-parse', 'HEAD');
  daily('--prepare');
  daily('--verify', partial);
  assert.equal(git('rev-list', '--count', partial + '..HEAD'), '7');
  assert.deepEqual(readCases(dir), original);
  const completed = git('rev-parse', 'HEAD');
  daily('--prepare');
  assert.equal(git('rev-parse', 'HEAD'), completed);
  assert.equal(git('status', '--porcelain', '--', 'tests'), '');
});
