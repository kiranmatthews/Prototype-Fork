// One-time construction of the Drumline. The JSON belongs to the editor after handoff.
// Pass an alternate path to inspect a fresh build without touching the level or stamp.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { build } from './layout.mjs';
import { plan } from './course.mjs';

const checksum = data => createHash('sha256').update(data).digest('hex');
const target = fileURLToPath(new URL('../../src/levels/tribal-run-greybox.json', import.meta.url));
const stamp = new URL('./built.sha256', import.meta.url);
const path = process.argv[2] ? resolve(process.argv[2]) : target;
if (path === target && checksum(readFileSync(target)) !== readFileSync(stamp, 'utf8').trim()) {
  throw Error('The Tribal Run grey box has been edited. Keep the file and edit it directly. Pass a separate output path to try this layout.');
}
const { components, ...head } = build();
const data = JSON.stringify(head).slice(0, -1) + ',"components":[\n'
  + components.map(q => JSON.stringify(q)).join(',\n') + '\n]}\n';
writeFileSync(path, data);
if (path === target) writeFileSync(stamp, checksum(data) + '\n');
console.log(path, plan.length + ' m', components.length + ' components', Buffer.byteLength(data) + ' bytes');
