// Legacy editor overrides share the old IDs. Verify the actual registry feeding
// the picker, including a library with both overrides and independent copies.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createServer } from 'vite';

const harness = await readFile(new URL('./validate-editor-roundtrip.mjs', import.meta.url), 'utf8');
new Function(harness.slice(harness.indexOf('function installHeadlessDom()'), harness.indexOf('\nfunction round(')) + '\ninstallHeadlessDom();')();
const server = await createServer({ appType: 'custom', logLevel: 'silent',
  server: { middlewareMode: true, hmr: false, ws: false, watch: null } });
try {
  const api = await server.ssrLoadModule('/src/level.ts');
  const { debugLevelMenu } = await server.ssrLoadModule('/src/debugLevelMenu.ts');
  const retired = ['backport-lab', 'warehouse-reference', 'mall', 'cave-collapse', 'meshylook-thorns',
    'bonus-level', 'bonus-easy', 'spaghetti-rails-platforming'];
  const data = {
    v: 1, name: 'My edited copy', spawn: [0, .1, 0], killY: -10,
    caveCollapse: { speed: 2 },
    components: [
      { t: 'decor', dkind: 'meshycourtyard', p: [0, 0, 0] },
      { t: 'platform', p: [0, -.5, 0], s: [10, 1, 10], tex: 'mall-56fd7f01' },
      { t: 'gate', p: [0, 0, -4] },
    ],
  };
  const saved = [...retired, 'u1'].map(id => ({ id, name: data.name, data }));
  assert.equal(api.setUserLevels(saved), true);
  assert.equal(api.getUserLevels().length, saved.length);
  const menu = debugLevelMenu(api.levelList());
  for (const id of retired) {
    assert.equal(api.isBuiltin(id), false, id);
    assert.equal(api.findLevel(id), null, id);
    assert.ok(!menu.some(row => row.id === id), id);
  }
  const copy = api.findLevel('u1').data;
  assert.ok(!('caveCollapse' in copy));
  assert.ok(!copy.components.some(c => c.dkind === 'meshycourtyard'));
  assert.ok(copy.components.some(c => c.t === 'gate'));
  assert.equal(copy.components[0].tex, 'solid');
  const normalized = api.normalizeCustomLevelData(copy);
  assert.ok(normalized);
  assert.deepEqual(api.normalizeCustomLevelData(normalized), normalized);
  for (const id of ['u1', 'warehouse', 'mayfield-mall', 'bonus-custard-creek'])
    assert.equal(menu.filter(row => row.id === id).length, 1, id);
  const parent = menu.findIndex(row => row.id === 'custard-creek');
  assert.equal(menu[parent + 1].id, 'bonus-custard-creek');
  assert.equal(menu[parent + 1].parentId, 'custard-creek');
  // A grey box copy and its listed bonus room follow the course and its bonus, before either is downloaded.
  const falls = menu.findIndex(row => row.id === 'waterfall-climb');
  assert.deepEqual(menu.slice(falls, falls + 4).map(row => row.id),
    ['waterfall-climb', 'bonus-waterfall-climb', 'waterfall-climb-greybox', 'bonus-waterfall-climb-greybox']);
  assert.equal(menu[falls + 3].parentId, 'waterfall-climb-greybox');
  assert.equal(menu[falls + 3].name, 'Waterfall Climb (Grey Box) Bonus');
  assert.equal(new Set(menu.map(row => row.id)).size, menu.length);
  console.log('PASS retired levels stay out of the registry and picker, saved copies and assigned bonuses survive');
} finally { await server.close(); }
