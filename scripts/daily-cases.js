import { readdirSync, readFileSync } from 'node:fs';

// Stable names are part of the saved fixtures. Add new contexts without
// changing the meaning of a previously recorded example.
export const contexts = {
  uppercase: { uppercase: true },
  headline: { title: true, after: '…' },
  quotation: { before: '«', after: '», ' },
  paragraph: { before: '\r\n\t', after: '\n' },
  annotation: { before: 'ID-7 (', after: ') v2' },
  spacing: { before: '\u00a0', after: '\u202f' },
  emoji: { before: '👩‍💻 ', after: ' 📖' },
  repeated: { repeat: true },
  punctuation: { before: '᠁', after: '᠂᠃' },
  joiner: { joiner: true },
};

export function readCases(dir) {
  const cases = [];
  for (const name of readdirSync(dir).sort()) {
    if (!/^\d{4}-\d{2}\.jsonl$/.test(name)) continue;
    const lines = readFileSync(dir + '/' + name, 'utf8').trimEnd().split('\n');
    for (const line of lines) {
      const entry = JSON.parse(line);
      if (entry.date?.slice(0, 7) !== name.slice(0, 7) || !Object.hasOwn(contexts, entry.context)) {
        throw new Error('Invalid daily regression in ' + name);
      }
      cases.push(entry);
    }
  }
  return cases;
}
