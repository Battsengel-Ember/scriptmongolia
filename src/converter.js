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

let reverse;
let maxParts = 1;
function reverseIndex() {
  if (reverse) return reverse;
  reverse = new Map();
  for (const [word, rows] of Object.entries(JSON.parse(LEXICON_JSON))) {
    for (const [traditional] of rows) {
      const spelling = key(traditional);
      const options = reverse.get(spelling) ?? [];
      if (!options.includes(word)) options.push(word);
      reverse.set(spelling, options);
      maxParts = Math.max(maxParts, spelling.split(' ').length);
    }
  }
  return reverse;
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
    let options = index.get(matches[i][0]);
    for (let j = i + 1; j < Math.min(matches.length, i + maxParts); j++) {
      const prev = matches[j - 1];
      if (!/^[ \u202f\u00a0]$/u.test(input.slice(prev.index + prev[0].length, matches[j].index))) break;
      const phrase = input.slice(start, matches[j].index + matches[j][0].length);
      const candidates = index.get(key(phrase));
      if (candidates) { options = candidates; last = j; }
    }
    i = last;
    cursor = matches[i].index + matches[i][0].length;
    const word = input.slice(start, cursor);
    if (options) {
      result.push({ input: word, options, kind: 'dictionary' });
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
