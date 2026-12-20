import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { LEXICON_JSON } from '../node_modules/khudam/dist/generated/lexicon.js';
import { contexts, readCases } from './daily-cases.js';

export const dailyTarget = 10;
const calendar = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ulaanbaatar' });
export const localDate = (instant = new Date()) => calendar.format(instant);

// Prefer Wiktionary entries, then continue through the remaining dictionary.
// Pin the spelling before invoking the converter so a regression fails the run.
function unusedPairs(used) {
  const preferred = [];
  const rest = [];
  for (const [word, rows] of Object.entries(JSON.parse(LEXICON_JSON))) {
    if (used.has(word) || rows.length !== 1 || !/^[а-яёөү]{2,}$/u.test(word)) continue;
    const [spelling, , , , source] = rows[0];
    if (!/^[\u180b-\u180e\u1820-\u1842]+$/u.test(spelling)) continue;
    (source === 'k' ? preferred : rest).push({ word, spelling });
  }
  return preferred.concat(rest);
}

export function planDaily(dir, date, published = 0) {
  if (!Number.isSafeInteger(published) || published < 0) throw new Error('Invalid published count');
  const saved = readCases(dir);
  const used = new Set(saved.map(entry => entry.word));
  const taken = new Set(saved.filter(entry => entry.date === date).map(entry => entry.context));
  // Include archived one-pair JS tests without importing or executing them.
  for (const name of readdirSync(dir).filter(name => name.endsWith('.test.js'))) {
    const match = readFileSync(dir + '/' + name, 'utf8').match(/^const word = (".*");$/m);
    if (!match) throw new Error('Cannot read archived pair in ' + name);
    used.add(JSON.parse(match[1]));
  }
  const archived = Number(existsSync(dir + '/' + date + '.test.js'));
  // Today's existing tests may already be among the attributed commits.
  const remaining = dailyTarget - Math.max(published, taken.size + archived);
  if (remaining <= 0) return [];
  const slots = Object.keys(contexts).filter(key => !taken.has(key));
  const pairs = unusedPairs(used);
  if (pairs.length < remaining || slots.length < remaining) {
    throw new Error('Insufficient new dictionary pairs or contexts for a complete batch');
  }
  return slots.slice(0, remaining).map((context, i) => ({ date, context, ...pairs[i] }));
}
