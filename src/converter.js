import { convertText } from 'khudam';
import { LEXICON_JSON } from '../node_modules/khudam/dist/generated/lexicon.js';

// Keep nirugu and extended letters together for full dictionary matches.
const letters = /[\u180a-\u180f\u1820-\u1878\u1880-\u18aa\u200c\u200d]+/gu;
const extendedLetter = /[\u1843-\u1878\u1880-\u18aa]/u;
const reverseLetters = new Map([...('ᠠᠡᠢᠣᠤᠥᠦᠧᠨᠩᠪᠫᠬᠭᠮᠯᠰᠱᠲᠳᠴᠵᠶᠷᠸᠹᠺᠻᠼᠽᠾᠿᡀᡁᡂ')].map(
  (letter, i) => [letter, 'а э и о у ө ү э н нг б п х г м л с ш т д ч ж й р в ф к к ц з х р л ж ч'.split(' ')[i]]
));

function key(text) {
  return text.normalize('NFC').replace(/[\u202f\u00a0]/gu, ' ');
}

// Variation selectors and join controls can differ between input methods.
// Preserve U+180E (Mongolian vowel separator), which affects spelling.
function withoutShaping(text) {
  return text.replace(/[\u180b-\u180d\u180f\u200c\u200d]/gu, '');
}

function addOption(table, spelling, word) {
  const options = table.get(spelling) ?? [];
  if (!options.includes(word)) options.push(word);
  table.set(spelling, options);
}

let reverse;
function reverseIndex() {
  if (reverse) return reverse;
  const exact = new Map();
  const variants = new Map();
  let maxParts = 1;
  for (const [word, rows] of Object.entries(JSON.parse(LEXICON_JSON))) {
    for (const [traditional] of rows) {
      const spelling = key(traditional);
      addOption(exact, spelling, word);
      const base = withoutShaping(spelling);
      if (base !== spelling) addOption(variants, base, word);
      maxParts = Math.max(maxParts, spelling.split(' ').length);
    }
  }
  reverse = { exact, variants, maxParts };
  return reverse;
}

function lookupTraditional(text, index) {
  const spelling = key(text);
  const exact = index.exact.get(spelling);
  if (exact) return { options: exact, kind: 'dictionary' };

  const base = withoutShaping(spelling);
  const unmarked = index.exact.get(base);
  const marked = index.variants.get(base);
  if (!unmarked && !marked) return;
  // No exact match. Prefer the plain reading, but keep other valid choices.
  const options = unmarked && marked
    ? [...new Set([...unmarked, ...marked])]
    : unmarked ?? marked;
  return { options, kind: 'approximate' };
}

const plain = input => ({ input, options: [], kind: 'plain' });

function fromTraditional(input) {
  const index = reverseIndex();
  const matches = [...input.matchAll(letters)];
  const result = [];
  let cursor = 0;
  for (let i = 0; i < matches.length; i++) {
    const start = matches[i].index;
    if (cursor < start) result.push(plain(input.slice(cursor, start)));
    let last = i;
    let match = lookupTraditional(matches[i][0], index);
    for (let j = i + 1; j < Math.min(matches.length, i + index.maxParts); j++) {
      const prev = matches[j - 1];
      if (!/^[ \u202f\u00a0]$/u.test(input.slice(prev.index + prev[0].length, matches[j].index))) break;
      const phrase = input.slice(start, matches[j].index + matches[j][0].length);
      const longer = lookupTraditional(phrase, index);
      if (longer) {
        match = longer;
        last = j;
      }
    }
    i = last;
    cursor = matches[i].index + matches[i][0].length;
    const word = input.slice(start, cursor);
    if (match) {
      // Results are editable. Never share arrays with other tokens or the index.
      result.push({ input: word, kind: match.kind, options: [...match.options] });
    } else if (extendedLetter.test(word)) {
      // The fallback alphabet only covers basic Mongolian. Preserve the full run.
      result.push(plain(word));
    } else {
      const approx = [...word].map(ch => reverseLetters.get(ch) ?? '').join('');
      result.push({ input: word, options: approx ? [approx] : [], kind: approx ? 'approximate' : 'plain' });
    }
  }
  if (cursor < input.length) result.push(plain(input.slice(cursor)));
  return result;
}

export function convert(input, direction = 'toTraditional') {
  if (direction === 'toCyrillic') return fromTraditional(input.normalize('NFC'));
  if (direction !== 'toTraditional') throw new Error('Unknown conversion direction');
  return convertText(input).map(({ input, candidates, fallback }) => {
    if (!candidates.length) return plain(input);
    const options = [...new Set(candidates.map(row => row.traditional))];
    const approximate = fallback || candidates[0].source === 'suffix-rule';
    return { input, options, kind: approximate ? 'approximate' : 'dictionary' };
  });
}

export function renderText(tokens, choices = new Map()) {
  return tokens.map((token, i) => token.options[choices.get(i) ?? 0] ?? token.input).join('');
}

// Retain choices in the unchanged prefix only. A repeated word after an edit
// may have a different meaning even when it has the same spelling.
export function retainChoices(previous, next, choices) {
  const retained = new Map();
  for (let i = 0; i < Math.min(previous.length, next.length); i++) {
    if (previous[i].input !== next[i].input) break;
    if (!choices.has(i)) continue;
    const spelling = previous[i].options[choices.get(i)];
    const index = next[i].options.indexOf(spelling);
    if (index >= 0) retained.set(i, index);
  }
  return retained;
}
