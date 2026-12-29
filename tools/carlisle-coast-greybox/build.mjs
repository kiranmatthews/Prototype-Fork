// Draws the grey box. The JSON belongs to the editor from then on: this stops at a hand edit instead of writing over it.
//   node tools/carlisle-coast-greybox/build.mjs                   write the level (only while nobody has edited it)
//   node tools/carlisle-coast-greybox/build.mjs /tmp/study.json   try the drawing somewhere else (--only=foam,scissor for a part)
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { slim } from '../ripcord-river-greybox/kit.mjs';
import { build } from './layout.mjs';

const args = process.argv.slice(2), only = args.find(q => q.startsWith('--only='))?.slice(7).split(','), out = args.find(q => !q.startsWith('--'));
const level = fileURLToPath(new URL('../../src/levels/carlisle-coast-greybox.json', import.meta.url)), stamp = new URL('./built.sha256', import.meta.url), sum = t => createHash('sha256').update(t).digest('hex');
if (!out && sum(readFileSync(level)) !== readFileSync(stamp, 'utf8').trim()) throw Error('The grey box has been edited by hand. Go on in the JSON, or give this drawing another file name.');
if (!out && only) throw Error('A part of the course goes to a file of its own.');
const { data: { components, ...head } } = build({ only });
const round = (key, v) => { if (typeof v !== 'number') return v; if (!Number.isFinite(v)) throw Error(`Bad number in ${key}`); return Math.round(v * 1000) / 1000; };
const text = JSON.stringify(head, round).slice(0, -1) + ',"components":[\n' + components.map(q => JSON.stringify(slim(q), round)).join(',\n') + '\n]}\n';
writeFileSync(out ? resolve(out) : level, text); if (!out) writeFileSync(stamp, sum(text) + '\n');
const count = t => components.filter(q => q.t === t).length;
console.log(out ?? level, components.length, 'parts,', (text.length / 1e6).toFixed(2), 'MB,', ['crate', 'checkpoint', 'enemy', 'trampoline', 'mover', 'mesh', 'platform', 'rail', 'wumpa'].map(t => `${count(t)} ${t}`).join(', '));
