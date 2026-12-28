// One-time drawing. The game and the editor read only the JSON. A fresh
// filename as argument writes a trial without touching a later hand edit.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { course } from './survey.mjs';
import { tracks } from './tracks.mjs';
import { bore } from './bore.mjs';
import { galleries } from './galleries.mjs';
import { crossings } from './crossings.mjs';
import { windingHouse, sunWell, daybreak } from './shafts.mjs';

tracks();
windingHouse();
sunWell();
daybreak();
bore();
crossings();
galleries();

const { components, ...header } = course();
const json = item => JSON.stringify(item, (_, v) => typeof v === 'number' ? Math.round(v * 1e5) / 1e5 : v);
const text = json(header).slice(0, -1) + ',"components":[\n' + components.map(json).join(',\n') + '\n]}\n';
if (process.argv[2]) {
  writeFileSync(process.argv[2], text, { flag: 'wx' });
} else {
  const file = new URL('../../src/levels/tunnelbore-tracks-greybox.json', import.meta.url);
  const stamp = new URL('./built.sha256', import.meta.url);
  const hash = data => createHash('sha256').update(data).digest('hex');
  if (hash(readFileSync(file)) !== readFileSync(stamp, 'utf8').trim()) {
    throw Error('The course has been edited. Edit the JSON or supply a fresh trial filename.');
  }
  writeFileSync(file, text);
  writeFileSync(stamp, hash(text) + '\n');
}
console.log(components.length, 'parts,', components.filter(k => k.cue).length, 'cues,', Buffer.byteLength(text), 'bytes');
