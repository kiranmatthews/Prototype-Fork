// Writes the course from its sections.
//   node tools/guptus-eruptus-greybox/build.mjs trial.json                      a trial copy, anywhere
//   node tools/guptus-eruptus-greybox/build.mjs trial.json --course=demo        another course folder (a name in here, or a path)
//   node tools/guptus-eruptus-greybox/build.mjs trial.json --only=03,04         some sections, each in its place on the whole line
//   node tools/guptus-eruptus-greybox/build.mjs --real [--force]                src/levels/guptus-eruptus-greybox.json
// The JSON is what the game loads. Once it has been edited by hand or in the editor it is the only source: --real sees that
// from built.sha256 and refuses to write over it unless told --force.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { assemble, print } from './course.mjs';
import { flags, openCourse } from './folder.mjs';

const { file: trial, has, text } = flags(), here = name => fileURLToPath(new URL(name, import.meta.url)), sum = data => createHash('sha256').update(data).digest('hex');
const real = here('../../src/levels/guptus-eruptus-greybox.json'), stamp = here('built.sha256');
if (!trial === !has('real') || has('real') && (text('course') || text('only'))) { console.error('Name a file for a trial, or pass --real alone for the level the game loads.'); process.exit(1); }
if (has('real') && !has('force') && (!existsSync(stamp) || sum(readFileSync(real)) !== readFileSync(stamp, 'utf8').trim())) {
  console.error('guptus-eruptus-greybox.json is not what this built last. Edit the JSON itself, or pass --force to lose what is in it.'); process.exit(1);
}
const { modules, settings } = await openCourse(text('course')), { level, line, sections } = assemble(modules, settings, { only: text('only')?.split(',') });
const out = print(level); JSON.parse(out); writeFileSync(trial ?? real, out); if (has('real')) writeFileSync(stamp, `${sum(out)}\n`);
for (const s of sections) console.log(`${s.key.padEnd(24)} ${s.from.toFixed(1).padStart(7)} to ${s.to.toFixed(1).padStart(7)} m   ${line.h(s.from).toFixed(1).padStart(6)} to ${line.h(s.to).toFixed(1).padStart(6)} m high   heading ${line.plan.at(s.to).h.toFixed(0).padStart(4)}   ${level.components.filter(c => c.grp === s.id && c.t !== 'camnode').length} parts`);
console.log(`${trial ?? 'src/levels/guptus-eruptus-greybox.json'}: ${line.length.toFixed(0)} m, ${level.components.length} parts, ${level.components.filter(c => c.t === 'crate').length} boxes, ${(Buffer.byteLength(out) / 1024).toFixed(0)} KB`);
