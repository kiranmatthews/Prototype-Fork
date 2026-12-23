// Writes src/levels/jungle-ruins-greybox.json from the layout.   node tools/jungle-ruins-greybox/build.mjs [--force]
// The grey box is the owner's to rework by hand. If the level file has changed since this tool last wrote it, the tool
// stops: --force throws those hand changes away.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { buildLayout } from './layout.mjs';
const FILE = new URL('../../src/levels/jungle-ruins-greybox.json', import.meta.url), MARK = new URL('./built.sha256', import.meta.url);
const sha = text => createHash('sha256').update(text).digest('hex'), was = existsSync(FILE) ? readFileSync(FILE, 'utf8') : '';
if (!process.argv.includes('--force') && existsSync(MARK) && was && sha(was) !== readFileSync(MARK, 'utf8').trim()) {
  console.error('The level file was changed by hand after the last build. Carry those changes into the layout first, or run with --force to drop them.');
  process.exit(1);
}
const { data, course } = await buildLayout(), { components, groups, ...head } = data;
const lines = [...Object.entries(head).map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)}`), `  "groups": [\n${groups.map(g => `    ${JSON.stringify(g)}`).join(',\n')}\n  ]`, `  "components": [\n${components.map(c => `    ${JSON.stringify(c)}`).join(',\n')}\n  ]`];
const text = `{\n${lines.join(',\n')}\n}\n`; JSON.parse(text);
writeFileSync(FILE, text); writeFileSync(MARK, `${sha(text)}\n`);
console.log(`${components.length} components, ${course.checkpoints} checkpoints, ${components.filter(c => c.t === 'crate').length} crates, ${course.length().toFixed(0)} m of course, ${(text.length / 1024).toFixed(0)} KB`);
