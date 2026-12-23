// Hidden shore walls (`coastwall`) also hold the player where two of them meet.
//
// Each wall is solved on its own: giving way to one can lead straight into the other. Two walls meet here at many angles,
// ending on the same spot, crossing each other a little or leaving a crack. Pressed into the joint from any side he must
// stay in front of both, and along a straight or nearly straight joint he must run past as fast as along one whole wall.
//
//   node tools/test-coast-wall-joints.mjs
import assert from 'node:assert/strict';
import { withBlockworksRuntime } from './blockworks-runner.mjs';

const D = Math.PI / 180, ANGLES = [180, 165, 135, 90, 50], LAPS = [0, .4, -.25], WIDTH = .3, STEP = 22;
const corners = ANGLES.flatMap((a, i) => LAPS.map((lap, j) => ({ a, lap, x: i * STEP, z: j * STEP })));
// The corner opens toward +z; its walls run off to both sides, `lap` metres longer (or shorter) than up to the corner.
const walls = corners.flatMap(({ a, lap, x, z }) => [1, -1].map(k => { const u = [k * Math.sin(a / 2 * D), Math.cos(a / 2 * D)]; return { t: 'coastwall', p: [x - u[0] * lap, -2, z - u[1] * lap], pts: [[0, 0], [u[0] * (9 + lap), u[1] * (9 + lap)]], w: WIDTH, rise: 12 }; }));
const whole = { x: 0, z: 3 * STEP }; walls.push({ t: 'coastwall', p: [-9, -2, whole.z], pts: [[0, 0], [18, 0]], w: WIDTH, rise: 12 });
const level = {
  v: 1, name: 'Where shore walls meet', spawn: [0, .1, 8], killY: -20,
  components: [{ t: 'platform', p: [48, -.5, 36], s: [140, 1, 100] }, ...walls, { t: 'gate', p: [112, 0, 50] }, { t: 'camnode', p: [-15, 0, 8] }, { t: 'camnode', p: [115, 0, 8] }],
};
await withBlockworksRuntime(({ p, l, tick, worldDirectionInput, THREE }) => {
  l.reset?.(true); let runs = 0, closest = Infinity; const out = [], held = [], place = (x, z, dx, dz) => p.respawn(l, true, false, { position: new THREE.Vector3(x, .06, z), heading: new THREE.Vector3(dx, 0, dz) });
  const past = (c, k) => { // from 4 m before to 4 m behind the joint, leaning on the wall
    const dx = k * Math.cos(20 * D), dz = -Math.sin(20 * D); place(c.x - k * 4, c.z + .7, dx, dz); let i = 0; for (; i < 130 && (p.pos.x - c.x) * k < 4; i++) tick(worldDirectionInput({ x: dx, z: dz }, 1)); return i;
  }, free = past(whole, 1);
  for (const c of corners) {
    const h = c.a / 2 * D, room = q => Math.min(...[1, -1].map(k => (q.x - c.x) * -k * Math.cos(h) + (q.z - c.z) * Math.sin(h))); // metres in front of the nearer wall
    for (const lean of [-55, -20, 0, 20, 55]) {
      const dx = Math.sin(lean * D), dz = -Math.cos(lean * D); place(c.x, c.z + .55 / Math.sin(h) + .5, dx, dz); let least = Infinity;
      for (let i = 0; i < 60; i++) { tick(worldDirectionInput({ x: dx, z: dz }, 1)); if (Math.hypot(p.pos.x - c.x, p.pos.z - c.z) < 8) least = Math.min(least, room(p.pos)); }
      runs++; closest = Math.min(closest, least); if (least < .2) out.push(`${c.a}° overlap ${c.lap} pressed at ${lean}°: ${least.toFixed(2)} m`);
    }
    if (c.a >= 165) for (const k of [1, -1]) { const steps = past(c, k); if (steps > free + 6) held.push(`${c.a}° overlap ${c.lap} going ${k > 0 ? 'right' : 'left'}: ${steps} steps, ${free} along a whole wall`); }
  }
  assert.deepEqual(out.slice(0, 8), [], `${out.length} of ${runs} runs got into or through a wall`); assert.deepEqual(held, [], 'the joint held him up');
  console.log(`PASS shore walls hold where they meet: ${runs} runs into ${corners.length} joints, never nearer than ${closest.toFixed(2)} m to a wall's middle, ${free} steps past any straight one`);
}, { source: () => level, levelId: 'coast-wall-joints', maxFrames: 30000, trace: false });
