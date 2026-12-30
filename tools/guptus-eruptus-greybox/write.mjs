// Writes the course.   node tools/guptus-eruptus-greybox/write.mjs trial.json [--verses=folder] [--only=03,04]     a trial, anywhere
//                      node tools/guptus-eruptus-greybox/write.mjs --real [--force]                                   src/levels/guptus-eruptus-greybox.json
// The JSON is what the game loads. Once it has been edited by hand or in the editor it is the only source: --real sees that from built.sha256 and
// refuses to write over it unless told --force.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { assemble, print } from './course.mjs';
import { HERE, flags, openVerses } from './folder.mjs';

const { file, has, text } = flags(), sum = data => createHash('sha256').update(data).digest('hex'), real = path.join(HERE, '../../src/levels/guptus-eruptus-greybox.json'), stamp = path.join(HERE, 'built.sha256');
if (!file === !has('real')) { console.error('Name a file for a trial, or pass --real for the level the game loads.'); process.exit(1); }
if (has('real') && (text('only') || text('verses'))) { console.error('--real writes the whole course, from verses/. --only and --verses are for a trial.'); process.exit(1); }
if (has('real') && !has('force') && (!existsSync(stamp) || sum(readFileSync(real)) !== readFileSync(stamp, 'utf8').trim())) { console.error('guptus-eruptus-greybox.json is not what this wrote last. Edit the JSON itself, or pass --force to lose what is in it.'); process.exit(1); }
const verses = await openVerses(text('verses')), { level, plan } = assemble(verses, { only: text('only')?.split(',') }), out = print(level); JSON.parse(out); writeFileSync(file ?? real, out); if (has('real')) writeFileSync(stamp, `${sum(out)}\n`);
for (const k of plan.scenes) console.log(k.kite ? `${k.key.padEnd(24)} ${(k.s1 - k.s0).toFixed(0).padStart(5)} m of flight, to ${k.y1.toFixed(1)} m high` : `${k.key.padEnd(24)} x ${k.x0.toFixed(1).padStart(6)} to ${k.x1.toFixed(1).padStart(6)}   ${k.y0.toFixed(1).padStart(5)} to ${k.y1.toFixed(1).padStart(5)} m high`);
console.log(`${file ?? 'src/levels/guptus-eruptus-greybox.json'}: ${level.components.length} parts, ${level.components.filter(c => c.t === 'crate').length} boxes, ${(Buffer.byteLength(out) / 1024).toFixed(0)} KB`);
const old = verses.filter(k => k.stale).map(k => k.key); if (old.length) console.log(`Their fruit was hung before they were last changed: ${old.join(', ')}. Ride them with play.mjs --from= --to= --fruit, then write again.`);
