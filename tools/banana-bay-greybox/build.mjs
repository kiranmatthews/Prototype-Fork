// Writes the grey box of Banana Bay from its layout. Once the JSON has been edited by hand (or in the editor) it is the
// only source: this refuses to write over such a file unless told `--force`.
//   node tools/banana-bay-greybox/build.mjs [--force] [--out file]
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { buildLayout } from './layout.mjs';
const here = name => fileURLToPath(new URL(name, import.meta.url)), arg = process.argv.indexOf('--out');
const target = arg > 0 ? process.argv[arg + 1] : here('../../src/levels/banana-bay-greybox.json'), stamp = here('./built.sha256');
const sum = text => createHash('sha256').update(text).digest('hex');
if (arg < 0 && !process.argv.includes('--force') && existsSync(stamp) && sum(readFileSync(target, 'utf8')) !== readFileSync(stamp, 'utf8').trim()) {
  console.error('banana-bay-greybox.json has been edited since it was last built. Edit it directly, or pass --force to lose those edits.'); process.exit(1);
}
const { level, kit } = buildLayout(), { components, ...head } = level;
const text = `${JSON.stringify(head, null, 2).slice(0, -2)},\n  "components": [\n${components.map(c => `    ${JSON.stringify(c)}`).join(',\n')}\n  ]\n}\n`;
writeFileSync(target, text); if (arg < 0) writeFileSync(stamp, `${sum(text)}\n`);
const n = {}; for (const c of components) n[c.t] = (n[c.t] ?? 0) + 1;
console.log(`${kit.S.toFixed(0)} m, ${kit.sections.length} scenes, ${components.length} parts, ${(text.length / 1e6).toFixed(2)} MB`, n);
console.log(kit.sections.map(s => `${s.id}@${s.from.toFixed(0)}:${kit.at(s.from).h.toFixed(0)}°`).join(' '), kit.at(kit.S).h.toFixed(0));
