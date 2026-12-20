import { test } from 'node:test';
import assert from 'node:assert/strict';
import { convert, renderText } from '../src/converter.js';
import { contexts, readCases } from '../scripts/daily-cases.js';

function checkPair({ context, word, spelling }) {
  const { before = '', after = '', uppercase, title, repeat, joiner } = contexts[context];
  const input = uppercase ? word.toUpperCase() : title ? word[0].toUpperCase() + word.slice(1) : word;
  const wrap = value => before + (repeat ? value + ', ' + value : value) + after;
  for (const [direction, source, target, kind] of [
    ['toTraditional', input, spelling, 'dictionary'],
    ['toCyrillic', spelling + (joiner ? '\u200d' : ''), word, joiner ? 'approximate' : 'dictionary'],
  ]) {
    const tokens = convert(wrap(source), direction);
    const choices = new Map();
    for (const [index, token] of tokens.entries()) {
      if (token.kind === 'plain') continue;
      assert.equal(token.kind, kind);
      assert.equal(token.input, source);
      assert.ok(token.options.includes(target), source + ' → ' + target);
      choices.set(index, token.options.indexOf(target));
    }
    assert.equal(choices.size, repeat ? 2 : 1);
    assert.equal(renderText(tokens, choices), wrap(target));
  }
}

test('each daily context exercises both directions and preserves its surrounding text', () => {
  for (const context of Object.keys(contexts)) {
    checkPair({ context, word: 'бичиг', spelling: 'ᠪᠢᠴᠢᠭ' });
  }
});

// Load all snapshots in one process, sharing the reverse index across days.
const words = new Set();
const slots = new Set();
for (const entry of readCases('tests/daily')) {
  const slot = entry.date + ' ' + entry.context;
  test(slot + ' · ' + entry.word, () => checkPair(entry));
  assert.ok(!words.has(entry.word), 'Repeated headword ' + entry.word);
  assert.ok(!slots.has(slot), 'Repeated context ' + slot);
  words.add(entry.word);
  slots.add(slot);
}
