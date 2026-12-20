import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { localDate, planDaily } from '../scripts/daily-plan.js';

function archive(t) {
  const dir = mkdtempSync(join(tmpdir(), 'daily-plan-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

test('the daily boundary follows midnight in Ulaanbaatar', () => {
  assert.equal(localDate(new Date('2026-12-31T15:59:59Z')), '2026-12-31');
  assert.equal(localDate(new Date('2026-12-31T16:00:00Z')), '2027-01-01');
});

test('the plan resumes a partial day, respects other work and rotates the words', t => {
  const dir = archive(t);
  const date = '2026-12-20';
  const batch = planDaily(dir, date);
  assert.equal(new Set(batch.map(item => item.word)).size, 10);
  assert.equal(new Set(batch.map(item => item.context)).size, 10);
  const save = cases => writeFileSync(join(dir, '2026-12.jsonl'),
    cases.map(entry => JSON.stringify(entry) + '\n').join(''));
  save(batch.slice(0, 3));
  assert.deepEqual(planDaily(dir, date, 3), batch.slice(3));
  assert.equal(planDaily(dir, date, 8).length, 2);
  assert.deepEqual(planDaily(dir, date, 10), []);
  assert.deepEqual(planDaily(dir, date, 11), []);
  save(batch);
  assert.deepEqual(planDaily(dir, date), []);
  const tomorrow = planDaily(dir, '2026-12-21');
  assert.equal(new Set([...batch, ...tomorrow].map(item => item.word)).size, 20);
});

test('the old single-word file counts once and its word is never recorded twice', t => {
  const dir = archive(t);
  const date = '2026-12-20';
  const [first] = planDaily(dir, date);
  writeFileSync(join(dir, date + '.test.js'), 'const word = ' + JSON.stringify(first.word) + ';\n');
  const rest = planDaily(dir, date, 1);
  assert.equal(rest.length, 9);
  assert.ok(rest.every(item => item.word !== first.word));
  assert.throws(() => planDaily(dir, date, NaN), /Invalid published count/);
});
