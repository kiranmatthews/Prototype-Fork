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
  const retired = ['sound-check', 'spin-glide-lab', 'bone-yard', 'bonus-bone-yard', 'school-miami',
    'crystal-trials', 'crystal-trials-rejects', 'crystal-trials-grid-reject',
    'inside-your-room', 'backport-lab', 'warehouse-reference', 'mall', 'cave-collapse', 'meshylook-thorns',
    'bonus-level', 'bonus-easy', 'spaghetti-rails-platforming', 'crab-chief', 'bonus-crab-chief',
    'ghost-train', 'mayfield-mall', 'bonus-mayfield-mall',
    // Factory Fuss, and Temple of Embers with its bonus and its older Skyline alias (deleted with their slots).
    'warehouse', 'jungle-terraces', 'bonus-jungle-terraces', 'jungle-skyline', 'bonus-jungle-skyline'];
  const data = {
    v: 1, name: 'My edited copy', spawn: [0, .1, 0], killY: -10,
    caveCollapse: { speed: 2 },
    warehouseArt: true,
    components: [
      { t: 'decor', dkind: 'meshycourtyard', p: [0, 0, 0] },
      { t: 'platform', p: [0, -.5, 0], s: [10, 1, 10], tex: 'mall-56fd7f01' },
      { t: 'gate', p: [0, 0, -4] },
      // Ghost Train and Mayfield Mall pieces in an old editor copy (deleted 17 December 2026).
      { t: 'decor', dkind: 'ghoststeam', p: [1, 0, 1], w: 4, rise: 2.4 },
      { t: 'decor', dkind: 'ghostarch', p: [2, 0, 2], s: [12, 9, 1.6], yaw: 0 },
      { t: 'mover', dkind: 'ghostcart', p: [0, 2, -2], s: [3.2, .35, 6.2], axis: 'z', amp: 4.5, speed: .62, yaw: 90 },
      { t: 'pendulum', dkind: 'ghostaxe', p: [3, 6, -3], len: 5 },
      { t: 'enemy', foe: 'striker', dkind: 'ghostknight', p: [-3, 0, -3], range: 2, s: [1, 3.05, 1], vr: 1 },
      { t: 'wall', p: [4, 0, 4], s: [1, 2, 1], tex: 'castle-stone' },
      { t: 'platform', p: [0, -.5, 6], s: [2, 1, 2], tex: 'mall-83418a6a' },
      // Factory Fuss props in an old editor copy (deleted with its slot, 17 December 2026).
      { t: 'decor', dkind: 'warehouseboiler', p: [5, 0, 5], yaw: 0 },
      { t: 'decor', dkind: 'warehousewalllower', p: [6, 0, 6], s: [8, 4, .4] },
      { t: 'decor', dkind: 'warehousegraffiti', p: [7, 2, 7] },
    ],
  };
  // A retired room's images disappear while its editable surfaces survive.
  const room = api.normalizeCustomLevelData({ ...data, components: [
    { t: 'platform', p: [0, -.5, 0], s: [10, 1, 10], tex: 'room-timber' },
    { t: 'mesh', p: [0, 2, -3], tex: 'room-poster-coast', solid: false,
      vertices: [-1, 0, 0, 1, 0, 0, 0, 1, 0], indices: [0, 1, 2] },
    { t: 'gate', p: [0, 0, -4] },
  ] });
  assert.ok(room && !room.components.some(c => c.t === 'mesh'));
  assert.equal(room.components[0].tex, 'wood');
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
  assert.ok(!('warehouseArt' in copy), 'the retired Factory Fuss art flag survived import');
  assert.ok(!copy.components.some(c => c.dkind === 'meshycourtyard'));
  assert.ok(copy.components.some(c => c.t === 'gate'));
  assert.equal(copy.components[0].tex, 'solid');
  // Retired scenery goes; the cart, axe and knight keep their gameplay as stock pieces.
  assert.ok(!copy.components.some(c => c.t === 'decor'));
  assert.ok(!copy.components.some(c => typeof c.dkind === 'string' && c.dkind.startsWith('ghost')));
  assert.ok(!copy.components.some(c => typeof c.dkind === 'string' && c.dkind.startsWith('warehouse')));
  const mover = copy.components.find(c => c.t === 'mover');
  assert.deepEqual([mover.s, mover.axis, mover.yaw], [[3.2, .35, 6.2], 'z', 90]);
  assert.equal(copy.components.find(c => c.t === 'pendulum').len, 5);
  const foe = copy.components.find(c => c.t === 'enemy');
  assert.deepEqual([foe.foe, foe.s, foe.vr], ['striker', undefined, undefined]);
  assert.equal(copy.components.find(c => c.t === 'wall').tex, 'solid');
  assert.equal(copy.components.find(c => c.t === 'platform' && c.p[2] === 6).tex, 'solid');
  const normalized = api.normalizeCustomLevelData(copy);
  assert.ok(normalized);
  assert.deepEqual(api.normalizeCustomLevelData(normalized), normalized);
  for (const id of ['u1', 'bonus-custard-creek'])
    assert.equal(menu.filter(row => row.id === id).length, 1, id);
  for (const id of ['warehouse', 'jungle-terraces', 'bonus-jungle-terraces'])
    assert.equal(menu.filter(row => row.id === id).length, 0, id);
  // Each grey box row sits right below its original, before either copy is downloaded: the course,
  // its copy, the course's bonus room, then the copy's bonus room.
  const parent = menu.findIndex(row => row.id === 'custard-creek');
  assert.deepEqual(menu.slice(parent, parent + 4).map(row => row.id),
    ['custard-creek', 'sunset-safari-greybox', 'bonus-custard-creek', 'bonus-sunset-safari-greybox']);
  assert.equal(menu[parent + 2].parentId, 'custard-creek');
  const falls = menu.findIndex(row => row.id === 'waterfall-climb');
  assert.deepEqual(menu.slice(falls, falls + 4).map(row => row.id),
    ['waterfall-climb', 'waterfall-climb-greybox', 'bonus-waterfall-climb', 'bonus-waterfall-climb-greybox']);
  assert.equal(menu[falls + 1].parentId, undefined);
  assert.equal(menu[falls + 2].parentId, 'waterfall-climb');
  assert.equal(menu[falls + 3].parentId, 'waterfall-climb-greybox');
  assert.equal(menu[falls + 3].name, `${menu[falls + 1].name} Bonus`);
  assert.equal(new Set(menu.map(row => row.id)).size, menu.length);
  console.log('PASS retired levels stay out of the registry and picker, saved copies and assigned bonuses survive');
} finally { await server.close(); }
