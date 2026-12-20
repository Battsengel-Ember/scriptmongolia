import { appendFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dailyTarget, localDate, planDaily } from './daily-plan.js';
import { owner, publishedToday } from './github-daily.js';

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
const date = localDate();
const dir = 'tests/daily';
const file = dir + '/' + date.slice(0, 7) + '.jsonl';
const [mode, base] = process.argv.slice(2);

function prepare(commit) {
  const published = commit ? publishedToday(git('rev-parse', 'HEAD'), date).size : 0;
  const batch = planDaily(dir, date, published);
  if (commit && published < dailyTarget && published + batch.length !== dailyTarget) {
    throw new Error('Existing fixtures and GitHub attribution disagree. Check the author before publishing.');
  }
  for (const item of batch) {
    if (date !== localDate()) throw new Error('Local date changed. Restart from main.');
    appendFileSync(file, JSON.stringify(item) + '\n');
    if (!commit) continue;
    const title = 'Ember Script: test ' + item.word + ' in both directions (' + item.context + ', ' + date + ')';
    git('add', '--', file);
    git('-c', 'user.name=' + owner, '-c', 'user.email=278955346+' + owner + '@users.noreply.github.com',
      'commit', '--only', '-m', title, '--', file);
    console.log(git('rev-parse', '--short', 'HEAD'), title);
  }
  console.log(date, commit ? 'Already attributed: ' + published : 'Local generation only.', 'Added:', batch.length);
}

function verify() {
  if (!/^[0-9a-f]{40}$/.test(base)) throw new Error('Expected the original main SHA');
  const head = git('rev-parse', 'HEAD');
  const saved = publishedToday(head, date);
  const added = git('rev-list', base + '..' + head).split('\n').filter(Boolean);
  if (saved.size < dailyTarget || added.some(sha => !saved.has(sha))) {
    throw new Error('GitHub attribution incomplete. Recheck the remote before retrying.');
  }
  console.log(date, owner, 'verified commits:', saved.size, 'new:', added.length);
}

// npm run daily only writes fixtures. Publication uses a disposable clone.
if (!mode) prepare(false);
else if (mode === '--prepare') prepare(true);
else if (mode === '--verify') verify();
else throw new Error('Unknown daily command');
