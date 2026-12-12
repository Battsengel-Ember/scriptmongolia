import { test } from 'node:test';
import assert from 'node:assert/strict';
import { convert } from '../../src/converter.js';

const word = "аврагч";
const spelling = "ᠠᠪᠤᠷᠠᠭᠴᠢ";

test('dictionary pair · ' + word, () => {
  const [forward] = convert(word.toUpperCase());
  assert.equal(forward.kind, 'dictionary');
  assert.ok(forward.options.includes(spelling));
  const [reverse] = convert(spelling, 'toCyrillic');
  assert.equal(reverse.kind, 'dictionary');
  assert.ok(reverse.options.includes(word));
});
