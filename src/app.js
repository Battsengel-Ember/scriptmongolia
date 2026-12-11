import { convert, renderText } from './converter.js';

const byId = id => document.getElementById(id);
const input = byId('input');
const output = byId('output');
const dir = byId('dir');
const status = byId('status');
const details = byId('details');

function update() {
  const forward = dir.value === 'toTraditional';
  byId('input-label').textContent = forward ? 'Кирилл эх' : 'Монгол бичгийн эх';
  byId('output-label').textContent = forward ? 'Монгол бичиг' : 'Кирилл';
  input.classList.toggle('vertical', !forward);
  output.classList.toggle('vertical', forward);
  const tokens = convert(input.value, dir.value);
  const choices = new Map();
  const approximate = tokens.filter(t => t.kind === 'approximate').map(t => t.input);
  output.textContent = renderText(tokens);
  byId('copy').disabled = !output.textContent;
  details.replaceChildren();
  status.textContent = approximate.length ? 'Ойролцоогоор галигласан үгс · ' + [...new Set(approximate)].join(', ') : '';
  tokens.forEach((token, i) => {
    if (token.options.length < 2) return;
    const label = document.createElement('label');
    label.textContent = token.input + ' · Хувилбар';
    const select = document.createElement('select');
    token.options.forEach((word, j) => select.add(new Option(word, String(j))));
    select.onchange = () => {
      choices.set(i, Number(select.value));
      output.textContent = renderText(tokens, choices);
    };
    label.append(select);
    details.append(label);
  });
}
input.oninput = update;
let previousDirection = dir.value;
dir.onchange = () => {
  if (previousDirection !== dir.value) input.value = output.textContent;
  previousDirection = dir.value;
  update();
};
byId('example').onclick = () => {
  input.value = dir.value === 'toTraditional' ? 'Монгол бичиг' : 'ᠮᠣᠩᠭᠣᠯ ᠪᠢᠴᠢᠭ';
  update();
};
byId('copy').onclick = async () => {
  try {
    await navigator.clipboard.writeText(output.textContent);
    byId('copy').textContent = 'Хууллаа';
    setTimeout(() => { byId('copy').textContent = 'Хуулах'; }, 1500);
  } catch {
    const range = document.createRange();
    range.selectNodeContents(output);
    const selection = getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    status.textContent = 'Үр дүнг сонголоо. ⌘C эсвэл Ctrl+C дарж хуулна уу.';
  }
};
update();
