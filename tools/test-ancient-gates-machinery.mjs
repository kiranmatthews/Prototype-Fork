import assert from 'node:assert/strict';
import { withSkateRuntime, makeInput } from './jungle-cup-harness.mjs';

// Isolate a live net and mill. Leave two other explosives in the room
// to distinguish proximity, a shared group and an actual lashing.
const data = {
  v: 1, name: 'Mill practice', killY: -12, spawn: [0, .12, 0], alwaysSkate: true, crateLayoutRevision: 1,
  groups: [{ id: 5, nm: 'Cargo' }],
  components: [
    { t: 'zone', p: [20, 0, 0], s: [120, 1, 15], sideOn: true, dir: 'E' },
    { t: 'platform', p: [0, -.6, 0], s: [16, 1.2, 6] },
    { t: 'checkpoint', p: [3, 0, 0], boards: true },
    { t: 'rigging', p: [15.4, 9.8, -.46], w: 12.8, len: 9.8, amp: .16, speed: 1.2, phase: -.5, grp: 5 },
    { t: 'crate', kind: 'tnt', p: [12.25, .35, .116], grp: 5 },
    { t: 'crate', kind: 'nitro', p: [13.402, .35, .116], grp: 5 },
    { t: 'crate', kind: 'nitro', p: [16, 5, -2], grp: 5 },
    { t: 'crate', kind: 'tnt', p: [17, 8, .116] },
    { t: 'wumpa', p: [11.8, 4, 0], grp: 5 },
    { t: 'platform', p: [32, 9.2, 0], s: [20.4, 1.2, 6] },
    { t: 'gate', p: [40, 9.8, 0], yaw: 90 },
    { t: 'rail', p: [49, 13, 0], pts: [[-6, 0, 0, 0], [6, 0, 0, 0]],
      turning: { axis: [0, 0, 1], speed: 30 }, drive: 14, coping: true },
  ],
};
const entry = { id: 'test-gate-mill', name: data.name, data };
const saves = new Map();
await withSkateRuntime(async ({ server, THREE, player: p, level: l, step }) => {
  const api = await server.ssrLoadModule('/src/level.ts');
  const { moveSetPiece } = await server.ssrLoadModule('/src/setPieces.ts');
  const [mill] = l.turningRails, rail = mill.rail, [web] = l.ladders;
  const [tnt, nitro, behind, loose] = l.crates;
  const checkWeb = () => {
    assert.equal(web.charges.length, 2);
    assert.ok(web.charges[0] === tnt && web.charges[1] === nitro);
    assert.ok(!behind.held && !loose.held);
    const guide = l.pickups[0];
    const marker = web.at(4, new THREE.Vector3(), -3.6).addScaledVector(web.out, .46);
    assert.ok(guide.box.getCenter(new THREE.Vector3()).distanceTo(marker) < 1e-6);
    assert.ok(guide.mesh.position.distanceTo(marker) < .121, 'allow the normal idle bob');
    for (const [i, crate] of web.charges.entries()) {
      const pos = web.at(.35 + .576, new THREE.Vector3(), -3.15 + i * 1.152).addScaledVector(web.out, .576);
      assert.ok(crate.held && crate.mesh.position.distanceTo(pos) < 1e-6);
      assert.ok(crate.box.getCenter(new THREE.Vector3()).distanceTo(pos) < 1e-6);
    }
  };
  const original = rail.points.map(point => point.clone());
  const rest = l.captureData();
  for (const t of [0, .23, 1.5, 3, 6, 8.7, 123456.78, 0]) {
    mill.update(t);
    rail.object.updateMatrix();
    const [a, b] = original.map(point => point.clone().applyMatrix4(rail.object.matrix));
    const pos = a.clone().lerp(b, .8);
    assert.ok(rail.pointAt(9.6).distanceTo(pos) < 1e-7);
    assert.ok(rail.tangentAt(9.6).dot(b.clone().sub(a).normalize()) > .999999);
    assert.ok(rail.distanceLowerBound(pos) < 1e-7 && rail.closestDistance(pos) < 1e-7);
    assert.ok(Math.abs(rail.closest(pos).t - 9.6) < 1e-7);
    assert.equal(rail.entryDirection(0, 9.6), -1);
    assert.equal(rail.entryDirection(0, 2.4), 1);
    assert.equal(rail.entryDirection(5, 9.6), 1);
  }
  assert.ok(api.setUserLevels([entry]));
  const saved = api.getUserLevels().find(item => item.id === entry.id).data;
  const bar = api.getEditData(entry.id).components.find(c => c.t === 'rail');
  assert.deepEqual(bar.turning, data.components.at(-1).turning);
  assert.deepEqual(saved.components.filter(c => c.grp === 5).map(c => c.t), ['rigging', 'crate', 'crate', 'crate', 'wumpa']);
  for (const patch of [{ amp: 2 }, { turning: { speed: 10, axis: [0, 0, 0] } }]) {
    const invalid = structuredClone(saved);
    Object.assign(invalid.components.find(c => c.t === 'rail'), patch);
    assert.equal(api.normalizeCustomLevelData(invalid), null);
  }
  moveSetPiece(bar, pos => pos, ([x, y, z]) => [z, y, -x || 0], 90);
  assert.deepEqual(bar.turning.axis, [1, 0, 0]);
  p.competitionMode = false;
  p.enterLevel(entry.id);
  l.setRunModesEnabled(false);
  p.respawn(l, true);
  const hips = p.animationRig.jointsById.get('hips').node;
  const seat = hips.position.clone(), facing = hips.quaternion.clone();
  const tick = (moveX, moveY) => {
    step(makeInput({ moveX, moveY }));
    p.flushLevelCrateRewards(l);
    p.commitRenderStep(l);
    checkWeb();
  };
  const atRest = nitro.mesh.position.clone();
  let moved = false, caught = false, lit = false;
  for (let i = 0; i < 650 && p.state !== 'dead'; i++) {
    tick(1, 0);
    moved ||= nitro.mesh.position.distanceTo(atRest) > .45;
    caught ||= !!p.ladderGrip;
    lit ||= tnt.fuse !== undefined;
  }
  assert.ok(moved && caught && lit, JSON.stringify({ moved, caught, lit, pos: p.pos.toArray() }));
  assert.equal(p.state, 'dead', 'going straight into the Nitro must kill');
  assert.ok(l.activeCheckpoint === l.checkpoints[0], 'checkpoint must be banked before the fall');
  p.respawn(l, false);
  assert.ok(tnt.alive && nitro.alive && tnt.fuse === undefined);
  checkWeb();
  let scaled = false;
  for (let i = 0; i < 1400 && p.pos.x < 24; i++) {
    const g = p.ladderGrip;
    if (g) scaled = true;
    tick(!g || g.height >= 3.15 ? 1 : 0, g && (g.height < 3.15 || g.across >= 4.9) ? 1 : 0);
    assert.ok(tnt.fuse === undefined && nitro.alive && p.state !== 'dead');
  }
  assert.ok(scaled && p.pos.x >= 24 && p.freeSkate && p.grounded);
  // The side reach offsets the pelvis. No part of the climb should
  // survive the remount and move the collision box under the board.
  for (let i = 0; i < 36; i++) tick(1, 0);
  assert.ok(p.freeSkate && p.grounded && p.handoverT < 0);
  assert.ok(hips.position.distanceTo(seat) < 1e-5, 'return to the fitted hip height');
  assert.ok(hips.quaternion.angleTo(facing) < .01, 'release the climbing twist');
  assert.ok(p.characterBounds.min.y > p.pos.y - .15, 'clear hazards below the deck');
  assert.deepEqual(l.captureData(), rest, 'moving machinery must save at rest');
  console.log('Mill and web contacts, editor round-trip, TNT fuse, Nitro death and safe checkpoint retry passed');
}, {
  levelEntry: entry,
  vitePlugins: [{
    name: 'mill-test',
    config: () => ({ server: { hmr: false, ws: false } }),
    configResolved(config) { config.server.watch = null; },
  }],
  prepareRuntime() {
    globalThis.localStorage = { getItem: k => saves.get(k) ?? null, setItem: (k, v) => saves.set(k, String(v)) };
  },
});
