// The JSON is the editable level. Never overwrite a later hand edit or an editor export.
// Run with an output path to make a separate working copy.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { layout } from './kit.mjs';
import { bluffs } from './bluffs.mjs';
import { race } from './race.mjs';
import { markings, movingFaces } from './markings.mjs';
import { landmarks } from './landmarks.mjs';
import { valley, galleries } from './valley.mjs';
import { falls } from './falls.mjs';
import { mill } from './mill.mjs';
import { banks } from './banks.mjs';
import { crossings } from './river.mjs';
const published = fileURLToPath(new URL('../../src/levels/sunset-safari-greybox.json', import.meta.url));
const mark = new URL('./built.sha256', import.meta.url);
const hash = data => createHash('sha256').update(data).digest('hex');
const file = resolve(process.argv[2] ?? published);
if (file === published && existsSync(file) &&
  (!existsSync(mark) || hash(readFileSync(file)) !== readFileSync(mark, 'utf8').trim())) {
  throw Error('The grey box was edited. Edit the level JSON directly or supply a separate output path.');
}

const k = layout();
Object.assign(k, crossings(k));
banks(k);
bluffs(k);
race(k);
mill(k);
falls(k);
markings(k);
movingFaces(k);
valley(k);
galleries(k);
landmarks(k);
const { components, groups, ...head } = k.finish();
const lines = items => items.map(c => '    ' + JSON.stringify(c)).join(',\n');
const data = JSON.stringify(head, null, 2).slice(0, -2) + ',\n  "groups": [\n' + lines(groups) +
  '\n  ],\n  "components": [\n' + lines(components) + '\n  ]\n}\n';
JSON.parse(data);
writeFileSync(file, data);
if (file === published) writeFileSync(mark, hash(data) + '\n');
console.log(file, components.length, 'parts,', (data.length / 1e3).toFixed(0), 'kB',
  Object.fromEntries(Object.entries(Object.groupBy(components, c => c.t)).map(([t, list]) => [t, list.length])));
