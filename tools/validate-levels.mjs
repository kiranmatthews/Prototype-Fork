// Check the current sources a designer is working on. No saved browser data,
// archived packs, playthroughs or unrelated asset reviews belong in this path.
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const requested = [...new Set(process.argv.slice(2))];
const vector = value => Array.isArray(value) && value.length === 3 && value.every(Number.isFinite);
globalThis.window = { location: { search: '' }, addEventListener() {} };
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const server = await createServer({
  configFile: false, appType: 'custom', logLevel: 'silent',
  optimizeDeps: { noDiscovery: true },
  server: { middlewareMode: true, hmr: false, ws: false, watch: null },
  // Like the browser, load the registry explicitly. A greybox edit can load
  // just that copy and the editor toolkit without building its parent course.
  resolve: { alias: { '#level-sources': fileURLToPath(new URL('../src/levelSources.ts', import.meta.url)) } },
});

try {
  const { isGreyboxLevel, loadGreyboxLevel } = await server.ssrLoadModule('/src/greyboxLevels.ts');
  const levels = new Map();
  if (!requested.length || requested.some(id => !isGreyboxLevel(id))) {
    const { BUILTIN_LEVELS } = await server.ssrLoadModule('/src/builtinLevels.ts');
    for (const entry of BUILTIN_LEVELS) {
      assert.ok(entry.id && entry.name.trim(), 'Missing level ID or name');
      assert.ok(!levels.has(entry.id), `Duplicate level ID: ${entry.id}`);
      levels.set(entry.id, entry);
    }
    assert.ok(levels.size, 'Empty built-in level registry');
    if (!requested.length)
      console.log(`Checked ${levels.size} built-in IDs and names. For level data use npm run check:levels -- <id> [id...]`);
  }

  for (const id of requested) {
    let entry = levels.get(id);
    if (isGreyboxLevel(id)) {
      const { entry: copy, bonusEntry } = await loadGreyboxLevel(id);
      entry = copy.id === id ? copy : bonusEntry;
      const { normalizeCustomLevelData } = await server.ssrLoadModule('/src/level.ts');
      assert.ok(normalizeCustomLevelData(entry?.data), `${id}: the editor rejected this greybox`);
    }
    if (!entry || entry.id !== id) throw new Error(`Unknown level ID: ${id}`);
    const { data } = entry;
    if (!data) {
      console.log(`${id}: registered code-built level. Check the generated layout in playtest.`);
      continue;
    }

    // Trusted source builders can use features outside the editor's import
    // format. Check the playable layout here, independently of pack migration.
    assert.ok(vector(data.spawn), `${id}: invalid spawn`);
    assert.ok(Number.isFinite(data.killY) && data.killY < data.spawn[1], `${id}: spawn at or below killY`);
    assert.ok(Array.isArray(data.components) && data.components.length, `${id}: empty level`);
    const { CUSTOM_COMPONENT_TYPES } = await server.ssrLoadModule('/src/level.ts');
    for (const [index, c] of data.components.entries()) {
      assert.ok(CUSTOM_COMPONENT_TYPES.has(c?.t), `${id}: unknown component at index ${index}`);
      assert.ok(vector(c.p), `${id}: invalid position at ${c.t} ${index}`);
      if (c.s !== undefined) assert.ok(vector(c.s), `${id}: invalid size at ${c.t} ${index}`);
    }
    if (!data.skatepark && data.hudMode !== 'hub')
      assert.equal(data.components.filter(c => c.t === 'gate').length, 1, `${id}: expected one finish gate`);
    console.log(`Checked ${id} (${data.components.length} components)`);
  }
} finally {
  await server.close();
}
