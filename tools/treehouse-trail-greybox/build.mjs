// Writes Treehouse Trail (Grey Box) from its route and sections. Once the JSON has been edited, by hand or in the editor,
// it is the only source: this refuses to write over such a file unless told `--force`.
//   node tools/treehouse-trail-greybox/build.mjs [--force] [--out file]
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Course, Section } from './kit.mjs';
import { ROUTE, END } from './route.mjs';
import { joinEdges, plain, setBack, soften } from './edges.mjs';
import { wrap } from './level.mjs';

/** The whole course: every section draws itself in its own frame, in order, into one list of components. */
export async function assemble() {
  const k = new Course(), groups = [];
  for (const [i, q] of ROUTE.entries()) {
    const S = new Section(k, q.frame, q.id.toUpperCase()), m = await import(`./sections/${q.id}.mjs`);
    k.grp = i + 1; groups.push({ id: k.grp, nm: q.name, editorOnly: true }); S.next = ROUTE[i + 1]?.frame ?? END; S.len = q.len;
    await m.default(S);
  }
  k.c = plain(soften(setBack(joinEdges(k.c))));
  return wrap(k, { groups });
}

/** Settings first, then one component per line, so that edits read well in a diff. */
export const text = level => { const { components, ...head } = level; return `${JSON.stringify(head, null, 2).slice(0, -2)},\n  "components": [\n${components.map(c => `    ${JSON.stringify(c)}`).join(',\n')}\n  ]\n}\n`; };

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const here = name => fileURLToPath(new URL(name, import.meta.url)), out = process.argv.indexOf('--out'), sum = t => createHash('sha256').update(t).digest('hex');
  const target = out > 0 ? process.argv[out + 1] : here('../../src/levels/treehouse-trail-greybox.json'), stamp = here('./built.sha256');
  if (out < 0 && !process.argv.includes('--force') && existsSync(stamp) && sum(readFileSync(target, 'utf8')) !== readFileSync(stamp, 'utf8').trim()) {
    console.error('treehouse-trail-greybox.json has been edited since it was last built. Edit it directly, or pass --force to lose those edits.'); process.exit(1);
  }
  const level = await assemble(), written = text(level); writeFileSync(target, written); if (out < 0) writeFileSync(stamp, `${sum(written)}\n`);
  const n = {}; for (const c of level.components) n[c.t] = (n[c.t] ?? 0) + 1;
  console.log(`${ROUTE.slice(1).reduce((s, q) => s + q.len, 0).toFixed(0)} m, ${ROUTE.length - 1} sections, ${level.components.length} parts, ${(written.length / 1e6).toFixed(2)} MB`, n);
}
