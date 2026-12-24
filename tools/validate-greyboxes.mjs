// Built-in levels load unchecked, but the in-game editor and the importer throw away any draft the level check refuses.
// Grey boxes exist to be reworked there, so each file has to pass. A refused one is searched for the parts at fault.
import { createServer } from 'vite';
import { readFileSync, readdirSync } from 'node:fs';

globalThis.window = { location: { search: '?lite' }, addEventListener() {} };
const server = await createServer({ appType: 'custom', logLevel: 'silent', server: { middlewareMode: true } }), folder = new URL('../src/levels/', import.meta.url), faults = [];
try {
  const { normalizeCustomLevelData } = await server.ssrLoadModule('/src/level.ts'), files = readdirSync(folder).filter(name => /-greybox.*\.json$/.test(name));
  for (const file of files) {
    const level = JSON.parse(readFileSync(new URL(file, folder), 'utf8')), gate = level.components.filter(c => c.t === 'gate'), passes = parts => normalizeCustomLevelData(structuredClone({ ...level, components: parts })) !== null;
    if (passes(level.components)) continue;
    const named = [], search = parts => {
      if (named.length === 8 || passes([...parts, ...gate])) return;
      if (parts.length < 2) { named.push(parts.length ? `${parts[0].t} "${parts[0].nm ?? ''}" at ${parts[0].p}` : 'the level itself (spawn, boulderChase, a gate…)'); return; }
      const half = parts.length >> 1; search(parts.slice(0, half)); search(parts.slice(half));
    };
    if (passes(gate)) search(level.components.filter(c => c.t !== 'gate')); else search([]);
    faults.push(`${file}: ${named.join('; ') || 'refused only as a whole: too many parts, crates or triangles'}`);
  }
  if (faults.length) throw new Error(`The level check refuses:\n${faults.join('\n')}`);
  console.log(`Validated ${files.length} grey boxes for the in-game editor`);
} finally { await server.close(); }
