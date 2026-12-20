import { execFileSync } from 'node:child_process';
import { localDate } from './daily-plan.js';

export const owner = 'Battsengel-Ember';
export const repo = owner + '/scriptmongolia';

// Count the author on main, independent of when GitHub refreshes the profile.
// Check API coverage against the clone: missing metadata must not mean zero.
export function attributed(records, commits, date) {
  const bySha = new Map(records.map(row => [row.sha, row]));
  const result = new Set();
  for (const { sha, time } of commits) {
    if (localDate(new Date(time * 1000)) !== date) continue;
    const row = bySha.get(sha);
    if (!row || Date.parse(row.commit.author.date) !== time * 1000) {
      throw new Error('Incomplete GitHub metadata for ' + sha);
    }
    if (row.author?.login === owner) result.add(sha);
  }
  return result;
}

export function publishedToday(head, date) {
  const log = execFileSync('git', ['log', '--no-merges', '--format=%H %at', head], { encoding: 'utf8', maxBuffer: 8_000_000 });
  const commits = log.trim().split('\n').filter(Boolean).map(line => {
    const [sha, time] = line.split(' ');
    return { sha, time: Number(time) };
  });
  if (!commits.some(row => localDate(new Date(row.time * 1000)) === date)) return new Set();
  // Fetch an extra UTC day to include the early hours in Ulaanbaatar.
  const since = new Date(Date.parse(date) - 86400000).toISOString().slice(0, 10);
  const route = 'repos/' + repo + '/commits?sha=' + head + '&since=' + since + 'T00:00:00Z&per_page=100';
  const pages = execFileSync('gh', ['api', '--paginate', '--slurp', route],
    { encoding: 'utf8', maxBuffer: 16_000_000 });
  return attributed(JSON.parse(pages).flat(), commits, date);
}
