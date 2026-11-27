import fs from 'node:fs';
import { Converter } from 'opencc-js';

const csv = fs.readFileSync('/tmp/kangxi.csv', 'utf8');
const lines = csv.split(/\r?\n/);
const start = lines.findIndex((l) => l.startsWith('CodePoint,'));
const trad = new Map();
for (const line of lines.slice(start + 1)) {
  if (!line) continue;
  const parts = line.split(',');
  if (parts.length < 4) continue;
  const ch = parts[2];
  const n = Number(parts[3]);
  if (!ch || !Number.isFinite(n)) continue;
  const cp = ch.codePointAt(0);
  if (cp >= 0x3400 && cp <= 0x9fff) trad.set(ch, n);
}

const toTrad = Converter({ from: 'cn', to: 'tw' });
const out = {};
for (const [ch, n] of trad) out[ch] = n;
for (let cp = 0x4e00; cp <= 0x9fff; cp++) {
  const ch = String.fromCodePoint(cp);
  const mapped = toTrad(ch);
  if (mapped && mapped !== ch && trad.has(mapped)) out[ch] = trad.get(mapped);
}

fs.mkdirSync('src/data', { recursive: true });
fs.writeFileSync('src/data/strokes.json', JSON.stringify(out));
console.log('chars', Object.keys(out).length, 'bytes', fs.statSync('src/data/strokes.json').size);
for (const ch of ['李', '明', '王', '张', '华', '万', '国', '伟', '欧', '阳', '清', '和']) {
  console.log(ch, out[ch]);
}
