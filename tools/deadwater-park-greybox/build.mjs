// Construction record for this iteration only. The grey box is the source,
// including its original coaster, lettering and trees. A hand edit takes
// precedence over this script. Give it a separate output file to experiment.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Park } from './course.mjs';
import { lining } from './structures.mjs';
import { tower } from './tower.mjs';
import { river } from './river.mjs';
import { pools } from './pools.mjs';
import { arcade } from './arcade.mjs';
import { boomerang } from './boomerang.mjs';
import { typhoon } from './typhoon.mjs';
import { coaster } from './coaster.mjs';
import { gallery } from './gallery.mjs';
import { grounds } from './grounds.mjs';
import { waterworks } from './waterworks.mjs';

const checksum = data => createHash('sha256').update(data).digest('hex');
const source = fileURLToPath(new URL('../../src/levels/deadwater-park-greybox.json', import.meta.url));
const stamp = new URL('./built.sha256', import.meta.url);
const target = process.argv[2] ? resolve(process.argv[2]) : source;
const original = readFileSync(source);
if (target === source && checksum(original) !== readFileSync(stamp, 'utf8').trim()) {
  throw Error('Deadwater Park has been edited. Keep the edit. Pass a different file path to build a separate study.');
}

const c = new Park(JSON.parse(original).components);
for (const build of [tower, river, pools, arcade, boomerang, typhoon, coaster, lining, grounds, gallery, waterworks])
  build(c);
const { components, ...header } = c.data();
const data =
  JSON.stringify(header).slice(0, -1) + ',"components":[\n' + components.map(q => JSON.stringify(q)).join(',\n') + '\n]}\n';
writeFileSync(target, data);
if (target === source) writeFileSync(stamp, checksum(data) + '\n');
console.log(target, components.length + ' components', Buffer.byteLength(data) + ' bytes');
