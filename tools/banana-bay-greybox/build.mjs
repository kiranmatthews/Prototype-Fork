// Writes the grey box of Banana Bay from its places. Once the JSON has been edited by hand (or in the editor) it is the only source: this refuses to
// write over such a file unless told `--force`.
//   node tools/banana-bay-greybox/build.mjs [--force]                                  the level itself
//   node tools/banana-bay-greybox/build.mjs --place=3[,4] [--near] --out=file.json     those places alone, where they stand in the course (`--near`: with their neighbours, to look at)
// Beside an --out file it writes file.play.json, which holds the level and its route for bot.mjs.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { buildLayout } from './layout.mjs';
const here = name => fileURLToPath(new URL(name, import.meta.url)), flag = n => process.argv.find(a => a.startsWith(`--${n}=`))?.slice(n.length + 3), out = flag('out');
const target = out ?? here('../../src/levels/banana-bay-greybox.json'), stamp = here('./built.sha256'), sum = text => createHash('sha256').update(text).digest('hex');
if (!out && !process.argv.includes('--force') && existsSync(stamp) && sum(readFileSync(target, 'utf8')) !== readFileSync(stamp, 'utf8').trim()) {
  console.error('banana-bay-greybox.json has been edited since it was last built. Edit it directly, or pass --force to lose those edits.'); process.exit(1);
}
const only = flag('place')?.split(',').map(Number), after = only && process.argv.includes('--near') ? [Math.min(...only) - 1, Math.max(...only) + 1, Math.max(...only) + 2] : [];
const { level, kit, course, places } = await buildLayout({ only, after }), { components, ...head } = level;
const text = `${JSON.stringify(head, null, 2).slice(0, -2)},\n  "components": [\n${components.map(c => `    ${JSON.stringify(c)}`).join(',\n')}\n  ]\n}\n`;
writeFileSync(target, text); if (out) writeFileSync(out.replace(/\.json$/, '.play.json'), JSON.stringify({ level, course })); else writeFileSync(stamp, `${sum(text)}\n`);
const n = {}; for (const c of components) n[c.t] = (n[c.t] ?? 0) + 1;
console.log(`${kit.S.toFixed(0)} m, ${places.length} places, ${components.length} parts, ${(text.length / 1e6).toFixed(2)} MB`, n);
const Y = kit.laneY, says = new Set(), walk = components.filter(c => c.t === 'woodpath').reduce((m, c) => m + c.pts.slice(1).reduce((v, q, i) => v + Math.hypot(q[0] - c.pts[i][0], q[1] - c.pts[i][1]), 0), 0);
for (const q of places) { let lo = 1e9, hi = -1e9, bend = 0; for (let s = q.from; s <= q.to; s += 2) { lo = Math.min(lo, Y(s)); hi = Math.max(hi, Y(s)); bend += Math.abs(kit.at(s + 2).h - kit.at(s).h); } console.log(`  ${only?.includes(q.n) ? '>' : ' '}${String(Math.round(q.from)).padStart(5)}–${String(Math.round(q.to)).padEnd(5)} ${String(Math.round(q.to - q.from)).padStart(4)} m  heading ${kit.at(q.from).h.toFixed(0).padStart(4)}°  height ${lo.toFixed(0)}…${hi.toFixed(0)}  bend ${bend.toFixed(0)}°  ${q.f.slice(0, -4)}: ${q.name}`); }
console.log(`  boardwalk ${walk.toFixed(0)} m (${(walk / kit.S * 100).toFixed(0)}% of the course)`);
// The spine itself: bends too tight to run, headings that turn back, stretches that run into each other.
for (let s = 0; s < kit.S; s += 4) { const d = Math.abs(kit.at(s + 4).h - kit.at(s).h) / 4; if (d > 2.65) says.add(`a bend of ${d.toFixed(1)}°/m at ${s} (2.6 is the most)`); if (Math.abs(kit.at(s).h) > 105) says.add(`heading ${kit.at(s).h.toFixed(0)}° at ${s} runs back on itself`); }
const pts = []; for (let s = 0; s <= kit.S; s += 6) pts.push({ s, ...kit.at(s), y: Y(s) });
for (let i = 0; i < pts.length; i++) for (let j = i + 12; j < pts.length; j++) { const d = Math.hypot(pts[i].x - pts[j].x, pts[i].z - pts[j].z); if (d < 34) { says.add(`the course at ${pts[i].s} and at ${pts[j].s} are ${d.toFixed(0)} m apart in plan (heights ${pts[i].y.toFixed(0)} and ${pts[j].y.toFixed(0)})`); j += 8; } }
for (const t of [...says].slice(0, 16)) console.log('  !', t);
