// Capture one previously untested dictionary pair in executable regression code.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { LEXICON_JSON } from '../node_modules/khudam/dist/generated/lexicon.js';

const today = new Intl.DateTimeFormat('sv-SE', {timeZone:'Asia/Ulaanbaatar'}).format(new Date());
const dir = 'tests/daily';
mkdirSync(dir, {recursive:true});
const file = dir + '/' + today + '.test.js';
if (existsSync(file)) {
  console.log('Today’s regression test already exists.');
} else {
  const used = new Set();
  for (const filename of readdirSync(dir).filter(name => name.endsWith('.test.js'))) {
    const entry = readFileSync(dir + '/' + filename, 'utf8').match(/^const word = (".*");$/m);
    if (entry) used.add(JSON.parse(entry[1]));
  }
  const lexicon = Object.entries(JSON.parse(LEXICON_JSON));
  const words = lexicon.filter(([w, rows]) => !used.has(w) && /^[а-яёөү]{2,}$/u.test(w) &&
    rows.length === 1 && /^[\u180b-\u180e\u1820-\u1842]+$/u.test(rows[0][0]));
  // Prefer a human-edited Wiktionary source where available. The test records
  // existing behaviour and does not certify the linguistic accuracy of a word.
  const next = words.find(([, rows]) => rows[0][4] === 'k') ?? words[0];
  if (!next) throw new Error('All eligible pairs are covered. Extend the test corpus.');
  const [word, [[traditional]]] = next;
  const lines = [
    "import { test } from 'node:test';",
    "import assert from 'node:assert/strict';",
    "import { convert } from '../../src/converter.js';",
    '',
    'const word = ' + JSON.stringify(word) + ';',
    'const spelling = ' + JSON.stringify(traditional) + ';',
    '',
    "test('dictionary pair · ' + word, () => {",
    "  const [forward] = convert(word.toUpperCase());",
    "  assert.equal(forward.kind, 'dictionary');",
    "  assert.ok(forward.options.includes(spelling));",
    "  const [reverse] = convert(spelling, 'toCyrillic');",
    "  assert.equal(reverse.kind, 'dictionary');",
    "  assert.ok(reverse.options.includes(word));",
    '});', ''
  ];
  writeFileSync(file, lines.join('\n'), {flag:'wx'});
  console.log('Added bidirectional coverage for ' + word);
}
