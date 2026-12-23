// A surface that returns the player (`outOfBounds`) can name the spot he comes back to (`to`, `exitYaw`).
//
// Two pools under the same gap: one without a spot, which puts him back on the last safe ground shortly before the lip, and
// one with a spot at the start of the run-up. Falling in on foot and on the board, no life may be lost either way.
//
//   node tools/test-return-spot.mjs
import assert from 'node:assert/strict';
import { withBlockworksRuntime } from './blockworks-runner.mjs';

const LANE = 40, SPOT = [LANE + 1.5, 0, 26], pool = (x, o = {}) => ({
  t: 'mesh', p: [x, -3, -10], vertices: [-7, 0, 10, 7, 0, 10, 7, 0, -10, -7, 0, -10], indices: [0, 1, 2, 0, 2, 3], solid: true, outOfBounds: true, ...o,
});
const level = {
  v: 1, name: 'Return spot', spawn: [0, .1, 28], killY: -40,
  components: [
    { t: 'platform', p: [0, -.5, 15], s: [10, 1, 30] }, pool(0),
    { t: 'platform', p: [LANE, -.5, 15], s: [10, 1, 30] }, pool(LANE, { to: SPOT, exitYaw: 90 }),
    { t: 'platform', p: [-60, -.5, 20], s: [8, 1, 8] }, { t: 'gate', p: [-60, 0, 20] },
    { t: 'camnode', p: [0, 0, 30] }, { t: 'camnode', p: [0, 0, -30] },
  ],
};
await withBlockworksRuntime(({ p, l, tick, worldDirectionInput, THREE }) => {
  let returns = 0; const hint = p.onCourseHint; p.onCourseHint = (...a) => { if (a[0] === 'OUT OF BOUNDS') returns++; hint?.(...a); };
  const fall = (x, board) => {
    p.respawn(l, true, false, { position: new THREE.Vector3(x, .08, 24), heading: new THREE.Vector3(0, 0, -1) });
    const before = returns, ahead = () => worldDirectionInput({ x: 0, z: -1 }, 1);
    if (board) for (let i = 0; i < 60 && !p.freeSkate; i++) tick({ ...ahead(), jumpHeld: true });
    assert.equal(p.freeSkate, board, board ? 'he rides' : 'he walks');
    for (let i = 0; i < 600 && returns === before; i++) tick(ahead());
    assert.equal(returns, before + 1, 'the pool returns him'); tick({});
    assert.equal(p.totalDeaths, 0); assert.ok(p.grounded && !p.isBailing && p.state !== 'dead', 'he stands on the ground');
    return p.pos.clone();
  };
  for (const board of [false, true]) {
    const near = fall(0, board); assert.ok(near.z > 0 && near.z < 14, `without a spot: the last safe ground, shortly before the lip (z ${near.z.toFixed(1)})`);
    const at = fall(LANE, board); assert.ok(at.distanceTo(new THREE.Vector3(...SPOT)) < .3, `with a spot: there, wherever he fell in (${at.toArray().map(v => v.toFixed(1))})`);
    assert.ok(Math.sin(p.visualYaw + Math.PI) > .99, `and he faces the given way (visualYaw ${p.visualYaw})`);
  }
  console.log('PASS a returning surface puts him on the last safe ground, or on the spot it names; no life lost, on foot and on the board');
}, { source: () => level, levelId: 'return-spot', maxFrames: 60000, trace: false });
