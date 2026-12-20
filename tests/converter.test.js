import { test } from 'node:test';
import assert from 'node:assert/strict';
import { convert, renderText, retainChoices } from '../src/converter.js';
import { LEXICON_JSON } from '../node_modules/khudam/dist/generated/lexicon.js';

test('two directions preserve mixed text, line breaks, and punctuation', () => {
  const native = 'ᠮᠣᠩᠭᠣᠯ, ᠪᠢᠴᠢᠭ!\nAPI 42';
  assert.equal(renderText(convert('МОНГОЛ, бичиг!\nAPI 42')), native);
  assert.equal(renderText(convert(native, 'toCyrillic')), 'монгол, бичиг!\nAPI 42');
});

test('a reader can select the meaning of эх', () => {
  const tokens = convert('эх');
  assert.ok(tokens[0].options.includes('ᠡᠬᠢ'));
  const index = tokens[0].options.indexOf('ᠡᠬᠢ');
  assert.equal(renderText(tokens, new Map([[0,index]])), 'ᠡᠬᠢ');
});

test('unknown words in each script are marked approximate', () => {
  assert.equal(convert('фжфжфж')[0].kind, 'approximate');
  assert.equal(convert('ᠹᠹᠹ', 'toCyrillic')[0].kind, 'approximate');
});

test('suffix with narrow no-break space is matched as one known form', () => {
  const rows = JSON.parse(LEXICON_JSON)['аймгийн'];
  const suffix = rows.find(([spelling]) => /[ \u202f]/u.test(spelling))[0].replace(/[ \u202f]/gu,'\u202f');
  const tokens = convert(suffix, 'toCyrillic');
  assert.equal(tokens.length, 1);
  assert.ok(tokens[0].options.includes('аймгийн'));
});

test('empty input and text in other scripts survive either direction', () => {
  for (const dir of ['toCyrillic', 'toTraditional']) {
    for (const text of ['', '2026 · UI\n!?']) assert.equal(renderText(convert(text, dir)), text);
  }
});

test('every indexed traditional spelling offers its Cyrillic headword', () => {
  for (const [word, entries] of Object.entries(JSON.parse(LEXICON_JSON))) {
    for (const [spelling] of entries) {
      const tokens = convert(spelling, 'toCyrillic');
      assert.equal(tokens.length, 1, spelling);
      assert.equal(tokens[0].kind, 'dictionary', spelling);
      assert.ok(tokens[0].options.includes(word), spelling + ' → ' + word);
    }
  }
});

test('unrecognized extended script runs stay intact', () => {
  const original = 'ᡴᠠᡴᠹ!';
  assert.equal(renderText(convert(original, 'toCyrillic')), original);
});

test('optional shaping controls do not turn монгол into монггол', () => {
  for (const control of ['\u180b', '\u180c', '\u180d', '\u180f', '\u200d', '\u200c']) {
    const input = 'ᠮᠣᠩᠭᠣᠯ' + control;
    const [word] = convert(input, 'toCyrillic');
    assert.equal(word.input, input);
    assert.equal(word.kind, 'approximate');
    assert.equal(word.options[0], 'монгол');
  }
});

test('suffix lookup tolerates a missing selector and a nonbreaking space', () => {
  const input = 'ᠠᠶᠢᠮᠠᠭ\u00a0ᠤᠨ';
  const tokens = convert(input, 'toCyrillic');
  assert.equal(tokens.length, 1);
  assert.equal(tokens[0].kind, 'approximate');
  assert.ok(tokens[0].options.includes('аймгийн'));
});

test('typing after a chosen reading keeps it local to that occurrence', () => {
  const before = convert('эх');
  const choices = new Map([[0, before[0].options.indexOf('ᠡᠬᠢ')]]);
  const after = convert('эх эх');
  const kept = retainChoices(before, after, choices);
  assert.equal(renderText(after, kept), 'ᠡᠬᠢ ᠡᠬᠡ');
  assert.equal(retainChoices(after, convert('ном эх'), kept).size, 0);
});

test('editing one result cannot change another occurrence or the cached dictionary', () => {
  const spelling = 'ᠭᠡᠷ';
  const [first, , second] = convert(spelling + ', ' + spelling, 'toCyrillic');
  first.options.length = 0;
  assert.ok(second.options.includes('гэр'));
  assert.ok(convert(spelling, 'toCyrillic')[0].options.includes('гэр'));
});

test('an inexact joiner match keeps both unmarked and selector-specific readings', () => {
  const lookup = input => convert(input, 'toCyrillic')[0];
  assert.deepEqual(lookup('ᠳᠠᠶᠢᠭ').options, ['даяг']);
  assert.deepEqual(lookup('ᠳᠠᠶ\u180bᠢᠭ').options, ['даяга']);
  const fallback = lookup('ᠳᠠᠶᠢᠭ\u200d');
  assert.equal(fallback.kind, 'approximate');
  assert.deepEqual(fallback.options, ['даяг', 'даяга']);
});

test('the Mongolian vowel separator distinguishes нурам from нурма even with joiners', () => {
  for (const [spelling, word] of [['ᠨᠤᠷᠮ\u180eᠠ', 'нурам'], ['ᠨᠤᠷᠮᠠ', 'нурма']]) {
    for (const control of ['', '\u200c', '\u200d']) {
      const [token] = convert(spelling + control, 'toCyrillic');
      assert.equal(token.kind, control ? 'approximate' : 'dictionary');
      assert.deepEqual(token.options, [word]);
    }
  }
});
