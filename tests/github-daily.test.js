import { test } from 'node:test';
import assert from 'node:assert/strict';
import { attributed, owner } from '../scripts/github-daily.js';

test('GitHub attribution excludes other users and both adjacent Ulaanbaatar days', () => {
  const record = (sha, date, login = owner) => ({ sha, author: { login }, commit: { author: { date } } });
  const records = [
    record('yesterday', '2026-12-19T15:59:59Z'),
    record('first', '2026-12-19T16:00:00Z'),
    record('other', '2026-12-20T00:00:00Z', 'another-author'),
    record('last', '2026-12-20T15:59:59Z'),
    record('tomorrow', '2026-12-20T16:00:00Z'),
  ];
  const local = records.map(row => ({ sha: row.sha, time: Date.parse(row.commit.author.date) / 1000 }));
  assert.deepEqual([...attributed(records, local, '2026-12-20')], ['first', 'last']);
  assert.throws(() => attributed(records.slice(2), local, '2026-12-20'), /Incomplete GitHub metadata/);
});
