// A hidden shore wall (`coastwall`) also holds the player while a crate pushes him out.
//
// A lane between two such walls with crates across it, one and two high. A short press of Jump right before a stack puts
// him inside the upper crate's outline, and the nearest way out of that lies beyond the wall. He may be pushed anywhere
// along the lane, never through the wall.
//
//   node tools/test-coast-wall-crates.mjs
import assert from 'node:assert/strict';
import { withBlockworksRuntime } from './blockworks-runner.mjs';

const STACKS = [0, 30, 60], HALF = .9, D = Math.PI / 180, crate = (x, y, z = 0) => ({ t: 'crate', kind: 'wood', p: [x, y, z] });
const wall = z => ({ t: 'coastwall', p: [-20, -2, z], pts: [[0, 0], [110, 0]], w: .3, rise: 30 });
const level = {
  v: 1, name: 'Shore wall and crates', spawn: [-12, .1, 0], killY: -20,
  components: [
    { t: 'platform', p: [35, -.5, 0], s: [110, 1, 3.4] }, wall(HALF), wall(-HALF),
    crate(STACKS[0], 0), crate(STACKS[0], 1.152),
    ...[0, 1.2].flatMap(d => [crate(STACKS[1] + d, 0), crate(STACKS[1] + d, 1.152)]),
    crate(STACKS[2], 0), crate(STACKS[2] + 1.2, 0), crate(STACKS[2] + 1.2, 1.152),
    { t: 'gate', p: [86, 0, 0] }, { t: 'camnode', p: [-18, 0, 0] }, { t: 'camnode', p: [88, 0, 0] },
  ],
};
await withBlockworksRuntime(({ p, l, tick, worldDirectionInput, THREE }) => {
  let runs = 0, widest = 0; const out = [], stuck = [];
  for (const x of STACKS) for (const lean of [-45, -12, 0, 12, 30]) for (const gap of [1.3, 1.9, 2.5]) {
    l.reset?.(true); p.respawn(l, true, false, { position: new THREE.Vector3(x - 5.5, .06, 0), heading: new THREE.Vector3(1, 0, 0) });
    const dir = worldDirectionInput({ x: Math.cos(lean * D), z: Math.sin(lean * D) }, 1); let t = -1, wide = 0;
    for (let i = 0; i < 100; i++) { if (t < 0 && p.pos.x > x - .9 - gap) t = 0; if (t >= 0) t++; tick({ ...(i > 12 ? dir : {}), jumpHeld: t > 0 && t <= 3 }); wide = Math.max(wide, Math.abs(p.pos.z)); }
    runs++; widest = Math.max(widest, wide); if (wide > HALF) out.push(`x${x} lean ${lean} gap ${gap}: z ${p.pos.z.toFixed(2)} y ${p.pos.y.toFixed(1)}`);
    // Whatever happened, he can always walk back out of it
    const from = p.pos.x, back = worldDirectionInput({ x: -1, z: 0 }, 1); for (let i = 0; i < 45; i++) tick(back); if (p.pos.x > from - 1.5) stuck.push(`x${x} lean ${lean} gap ${gap}: moved ${(from - p.pos.x).toFixed(2)} m`);
  }
  assert.deepEqual(out.slice(0, 8), [], `${out.length} of ${runs} runs got through the wall`); assert.deepEqual(stuck.slice(0, 8), [], `${stuck.length} of ${runs} runs held him in the crates`);
  console.log(`PASS a crate never pushes him through a hidden shore wall: ${runs} jumps, never more than ${widest.toFixed(2)} m off the middle`);
}, { source: () => level, levelId: 'coast-wall-crates', maxFrames: 20000, trace: false });
