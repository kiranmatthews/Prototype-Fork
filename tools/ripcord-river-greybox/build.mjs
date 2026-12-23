// Writes the Ripcord River grey box from its sections.
//   node tools/ripcord-river-greybox/build.mjs [--force]                 src/levels/ripcord-river-greybox.json
//   node tools/ripcord-river-greybox/build.mjs out.json [--sections=a,b] a trial copy, whole or in part
// The JSON is what the game loads. Once it has been edited by hand or in the editor it is the only source:
// the first form sees that and refuses to write over it unless told --force.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { buildCourse, SECTIONS } from './course.mjs';
const here = name => fileURLToPath(new URL(name, import.meta.url)), sum = text => createHash('sha256').update(text).digest('hex');
const args = process.argv.slice(2), trial = args.find(a => !a.startsWith('--')), only = args.find(a => a.startsWith('--sections='))?.slice(11).split(',');
const file = trial ?? here('../../src/levels/ripcord-river-greybox.json'), stamp = here('./built.sha256');
if (only && !trial) { console.error('--sections builds part of the course: name a file for it.'); process.exit(1); }
if (!trial && !args.includes('--force') && existsSync(file) && (!existsSync(stamp) || sum(readFileSync(file, 'utf8')) !== readFileSync(stamp, 'utf8').trim())) {
  console.error('ripcord-river-greybox.json has been edited since it was last built. Edit it directly, or pass --force to lose those edits.'); process.exit(1);
}
const { level, S, plan } = buildCourse(only ? SECTIONS.filter(s => only.includes(s.key)) : SECTIONS), { components, ...head } = level;
const text = `${JSON.stringify(head).slice(0, -1)},"components":[\n${components.map(c => JSON.stringify(c)).join(',\n')}\n]}\n`;
JSON.parse(text); writeFileSync(file, text); if (!trial) writeFileSync(stamp, `${sum(text)}\n`);
const kinds = {}; let vertices = 0; for (const c of components) { kinds[c.t] = (kinds[c.t] ?? 0) + 1; vertices += (c.vertices?.length ?? 0) / 3; }
console.log(`${file}: ${components.length} components, ${vertices} vertices, ${(text.length / 1e6).toFixed(2)} MB, ${plan.length} m`, JSON.stringify(S), JSON.stringify(kinds));
