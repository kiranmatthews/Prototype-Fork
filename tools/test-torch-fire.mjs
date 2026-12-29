// The Fire Lab flame on a level's torches: src/torchFire.ts and the `gasTorches` level flag.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import { createServer } from 'vite';

const fixture = await readFile(new URL('./test-crouch-jump-slam.mjs', import.meta.url), 'utf8');
new Function('noop', fixture.slice(fixture.indexOf('function installHeadlessDom()'), fixture.indexOf('\nconst held')) + '\ninstallHeadlessDom();')(() => {});
const server = await createServer({ appType: 'custom', logLevel: 'silent', server: { middlewareMode: true, hmr: false, ws: false } });
for (const level of ['warn', 'error']) { const say = console[level]; console[level] = (...a) => { if (!/failed|GLB/i.test(String(a[0]))) say(...a); }; } // no models are served here
try {
  const { TorchFire, TORCH_PLUMES, TORCH_FIT } = await server.ssrLoadModule('/src/torchFire.ts');
  const { Plume, PARCELS, GROUP } = await server.ssrLoadModule('/src/fire-lab/plume.ts');
  const { ProceduralFire, burners } = await server.ssrLoadModule('/src/fire-lab/procedural-fire.ts');
  const { getFlameHeatSource } = await server.ssrLoadModule('/src/flameHeatSource.ts');
  const dt = 1 / 60, LENGTH = burners.torch.height * TORCH_FIT;

  // ---- the pool ------------------------------------------------------------------------------------------------
  const root = new THREE.Group(), player = new THREE.Vector3(0, 0, 0);
  const torch = (x, y, z, more = {}) => { const group = new THREE.Group(); group.position.set(x, y, z + 0); root.add(group); return { group, rim: 2.43, scale: 1, burn: 1, ...more }; };
  const row = Array.from({ length: 24 }, (_, i) => torch((i % 2 ? 3.4 : -3.4), 0, -7 * i));
  const fire = new TorchFire(); fire.build(root, row);
  assert.equal(fire.group.parent, root);
  assert.ok(fire.sprites.length <= TORCH_PLUMES && fire.sprites.every(s => s.parent === fire.group), 'a few draws for every torch');
  assert.equal(new THREE.Raycaster(new THREE.Vector3(0, 5, 0), new THREE.Vector3(0, -1, 0)).intersectObject(fire.group, true).length, 0, 'nothing picks or lands on a flame');
  assert.equal(fire.group.userData.noShadow, true, 'its box casts no shadow');
  for (const [i, slot] of fire.slots.entries()) for (const other of fire.slots.slice(i + 1, i + TORCH_PLUMES))
    assert.notEqual(slot.plume, other.plume, 'torches close enough to be seen together burn from different plumes');
  for (const { material } of fire.sprites) {
    assert.equal(material.defines.SHARED, 1); assert.equal(material.fog, true);
    assert.ok(material.transparent && material.depthTest && !material.depthWrite && material.blendDst === THREE.OneMinusSrcColorFactor);
    // packets, bounds, inks, grade, folds, phases, the lower/upper box, fog and the projection against WebGL2's minimum of 224
    assert.ok(PARCELS + PARCELS / GROUP + 3 + 1 + 5 + 4 + 2 + 3 + 4 <= 224, 'fits the smallest legal uniform budget');
  }
  const lab = new ProceduralFire('torch', 1);
  assert.equal(lab.children[0].material.defines.SHARED, undefined, 'the lab keeps its own program');
  assert.equal(lab.children[0].material.fragmentShader, fire.sprites[0].material.fragmentShader, 'one flame shader for both');
  lab.dispose();

  // ---- what one frame draws ------------------------------------------------------------------------------------
  const camera = new THREE.PerspectiveCamera(49, 16 / 9, .1, 400);
  camera.position.set(0, 5.1, 5); camera.rotation.set(-.44, .55, 0, 'YXZ'); // looking a little west of the row, as a shot does
  let time = 3; fire.view(time, camera, player);
  const drawn = f => f.batches.flatMap(b => Array.from({ length: b.count }, (_, i) => ({ batch: b, a: Array.from(b.data.array.subarray(13 * i, 13 * i + 13)) })));
  const frustum = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  const expected = row.filter(b => frustum.intersectsSphere(new THREE.Sphere(b.group.position.clone().setY(b.rim + .42 * LENGTH), .9 * LENGTH)));
  assert.ok(expected.length > 4 && expected.length < row.length, 'the fixture has torches in and out of the shot');
  assert.equal(drawn(fire).length, expected.length);
  assert.deepEqual(drawn(fire).map(d => +d.a[11].toFixed(3)).sort((a, b) => a - b), expected.map(b => b.group.position.z).sort((a, b) => a - b), 'only the torches in the shot are drawn');
  for (const { mesh, count, data } of fire.batches) {
    assert.equal(mesh.visible, count > 0); assert.equal(mesh.geometry.instanceCount, 2 * count, 'a front and a rear depth for each');
    assert.equal(data.meshPerAttribute, 2); if (count) assert.deepEqual(data.updateRanges, [{ start: 0, count: 13 * count }]);
  }
  for (const { a } of drawn(fire)) {
    assert.ok(a.every(Number.isFinite));
    assert.ok(Math.abs(a[7] - (2.43 + .055)) < 1e-5, 'the wick sits in the bowl');
    assert.ok(Math.abs(Math.hypot(a[0], a[8]) - LENGTH) < 1e-4 && Math.abs(a[0] * a[2] + a[8] * a[10]) < 1e-6, 'turned, never sheared, in plan');
    assert.ok(Math.abs(a[5] - LENGTH) < 1e-5 && Math.hypot(a[1], a[9]) < .1 * LENGTH, 'a standing torch burns upright, but for the breeze');
  }
  const pose = () => JSON.stringify([drawn(fire).map(d => d.a), fire.plumes.map(p => Array.from(p.packed.subarray(0, 40)))]);
  const paused = pose(); fire.view(time, camera, player); assert.equal(pose(), paused, 'a paused clock holds the fire still');
  fire.view(time += dt, camera, player); assert.notEqual(pose(), paused);

  // A plume nobody sees sleeps, and wakes where it would have been.
  const away = new THREE.PerspectiveCamera(49, 1, .1, 400); away.position.set(0, 900, 0);
  const asleep = fire.plumes.map(p => p.packed.slice());
  fire.view(time += dt, away, new THREE.Vector3(0, 900, 0));
  assert.ok(fire.plumes.every((p, k) => p.packed.every((v, i) => v === asleep[k][i])), 'no gas is simulated for nobody');
  assert.ok(fire.batches.every(b => !b.mesh.visible)); assert.equal(fire.diagnostics.seen, 0);
  fire.view(time += 7.3, camera, player);
  for (const [k, plume] of fire.plumes.entries()) { const fresh = new Plume(13 * (k + 1), 'torch'); fresh.update(time); assert.deepEqual(plume.packed, fresh.packed); assert.ok(Math.abs(plume.light - 1) < .13); }
  fire.view(time += dt, away, player); // out of the shot, but close enough to light the player
  assert.ok(fire.diagnostics.plumes > 0, 'a torch behind the camera still flickers on the player');

  // ---- a flame on a moving deck -------------------------------------------------------------------------------
  const deck = expected[0], mine = () => drawn(fire).find(d => Math.abs(d.a[3] - deck.group.position.x) < 1e-4 && Math.abs(d.a[11] - deck.group.position.z) < 1e-4).a;
  const ride = (x, y, z, steps = 90) => { for (let i = 0; i < steps; i++) { deck.group.position.add(new THREE.Vector3(x, y, z).multiplyScalar(dt)); fire.view(time += dt, camera, player); } return mine(); };
  const home = deck.group.position.clone();
  const lean = a => [a[1] / a[5], a[9] / a[5]];
  assert.ok(lean(ride(3, 0, 0))[0] < -.45, 'the flame trails west of a deck that runs east'); deck.group.position.copy(home); fire.view(time -= 1, camera, player);
  assert.ok(Math.hypot(...lean(mine())) < .1, 'a clock set back stands it up at once'); fire.view(time += dt, camera, player); fire.view(time += dt, camera, player);
  assert.ok(lean(ride(0, 0, 3, 60))[1] < -.4, 'and north of one that runs south');
  assert.ok(Math.hypot(...lean(ride(0, 0, 0))) < .1, 'it stands up again when the deck stops');
  assert.ok(ride(0, 2.2, 0, 60)[5] < .9 * LENGTH, 'it ducks on a rising lift'); assert.ok(ride(0, -2.2, 0)[5] > 1.1 * LENGTH, 'and stretches on a sinking one');
  assert.ok(Math.hypot(...lean(ride(0, 0, 0, 1))) < .1);

  // ---- burning down and out -----------------------------------------------------------------------------------
  deck.group.position.copy(home); fire.view(time += 1, camera, player);
  let last = Infinity;
  for (const burn of [1, .7, .4, .15]) { deck.burn = burn; fire.view(time, camera, player); const a = mine(); assert.ok(a[5] < last && a[12] <= 1 && (burn < .4 || a[12] === 1), 'it shortens first and dims last'); last = a[5]; }
  const before = fire.diagnostics.seen; deck.burn = .01; fire.view(time, camera, player);
  assert.equal(fire.diagnostics.seen, before - 1, 'a dead torch draws nothing');
  deck.burn = 1; deck.group.visible = false; fire.view(time, camera, player);
  assert.equal(fire.diagnostics.seen, before - 1, 'nor does one whose post is hidden'); deck.group.visible = true;

  const resources = fire.batches.flatMap(b => [b.mesh.geometry, b.mesh.material]), freed = new Set();
  for (const r of resources) r.addEventListener('dispose', () => freed.add(r));
  fire.dispose(); assert.equal(freed.size, resources.length); assert.equal(fire.group.parent, null);
  const none = new TorchFire(); none.build(root, []); none.view(1, camera, player); none.dispose();

  // ---- in a level ---------------------------------------------------------------------------------------------
  const { Level, normalizeCustomLevelData } = await server.ssrLoadModule('/src/level.ts');
  const { puffs } = await server.ssrLoadModule('/src/puffs.ts');
  const parts = [{ t: 'platform', p: [0, -.5, 0], s: [20, 1, 20] }, { t: 'torch', p: [3, 0, 0], rise: 2.6 }, { t: 'mover', p: [0, 0, -16], s: [5, .8, 5], axis: 'x', amp: 4, speed: .6, lit: true }, { t: 'gate', p: [0, 0, 5] }];
  const course = extra => ({ v: 1, name: 'Torches', spawn: [0, .1, 3], killY: -20, components: parts, ...extra });
  assert.ok(normalizeCustomLevelData(course({ gasTorches: true }))); assert.equal(normalizeCustomLevelData(course({ gasTorches: 'yes' })), null);
  for (const gas of [false, true]) {
    const scene = new THREE.Scene(), l = new Level(scene, { id: '__torches', name: 'Torches', data: course(gas ? { gasTorches: true } : {}) });
    try {
      assert.equal(l.torches.length, 2);
      assert.equal(!!l.torchFire, gas); assert.ok(l.torches.every(t => t.flames.length === (gas ? 0 : 3)), gas ? 'no cones in the gas' : 'other levels keep their cones');
      for (const t of l.torches) assert.deepEqual(getFlameHeatSource(t.group).sprites, gas ? l.torchFire.sprites : t.flames, 'the flame is drawn after its own heat');
      puffs.clear(); l.playerPos.set(0, 0, 0); for (let i = 0; i < 90; i++) l.update(dt);
      assert.equal(puffs.liveCount > 0, !gas, gas ? 'a gas flame sends up no puffs' : 'the old torch still smokes'); puffs.clear();
      l.updateSceneryView(camera); scene.updateMatrixWorld(true);
      if (gas) {
        assert.equal(l.torchFire.diagnostics.torches, 2);
        const lift = l.movers[0].torch; const i = l.torches.indexOf(lift);
        assert.deepEqual(l.torchFire.slots[i].at.toArray(), lift.group.position.toArray(), 'the flame rides its deck');
        assert.equal(l.captureData().gasTorches, true, 'a copy of the level keeps its fire');
      } else assert.equal(l.captureData().gasTorches, undefined);
      assert.ok(l.torchLights.some(light => light.intensity > 3));
    } finally { l.dispose(); assert.equal(l.torchFire, null); }
  }
  const { BUILTIN_LEVELS } = await server.ssrLoadModule('/src/builtinLevels.ts');
  const night = new Level(new THREE.Scene(), BUILTIN_LEVELS.find(x => x.id === 'dark'));
  try {
    assert.ok(night.torchFire && night.torches.length >= 30 && night.torches.every(t => !t.flames.length), 'every torch of Torchlight Trouble burns gas');
    // Two torches that share a plume are never near enough to be compared.
    const { slots } = night.torchFire; let near = Infinity;
    for (const [i, a] of slots.entries()) for (const b of slots.slice(i + 1)) if (a.plume === b.plume) near = Math.min(near, a.at.distanceTo(b.at));
    assert.ok(near > 12, `the nearest two torches of one plume stand ${near.toFixed(1)} m apart`);
    console.log(`PASS torch fire: ${night.torches.length} torches from ${night.torchFire.plumes.length} plumes, twins ${near.toFixed(1)} m apart; placement, culling, sleep/wake, lean, burn, heat order, cones elsewhere and disposal`);
  } finally { night.dispose(); }
} finally { await server.close(); }
