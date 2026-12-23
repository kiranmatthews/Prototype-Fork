// A hidden shore wall (`coastwall`) also holds the player when he comes off an edge grind beside it.
//
// The wall does not act on a grind, so along a road's edge his body can be half in it already. If he then falls to the
// outside, the side of the road itself shoves him away from the edge, and so may the side of a block next to him. Neither
// may take him out beyond the wall, and he must be able to walk away from the place.
//
//   node tools/test-coast-wall-sides.mjs
import assert from 'node:assert/strict';
import { withBlockworksRuntime } from './blockworks-runner.mjs';

const EDGE = 3, WALL = EDGE + .14, LENGTH = 90;
// An upright block over an outline [x, z][], from y0 to y1. Its faces look outward and stop him from that side only.
const block = (outline, y0, y1) => {
  const n = outline.length, turn = outline.reduce((sum, [x, z], i) => { const [u, w] = outline[(i + 1) % n]; return sum + x * w - u * z; }, 0) > 0, q = turn ? [...outline].reverse() : outline;
  const indices = []; for (let i = 0; i < n; i++) { const j = (i + 1) % n; indices.push(i, j, n + j, i, n + j, n + i); if (i > 1) indices.push(n, n + i - 1, n + i); }
  return { t: 'mesh', p: [0, 0, 0], solid: true, solidSides: true, vertices: [y0, y1].flatMap(y => q.flatMap(([x, z]) => [x, y, z])), indices };
};
// Too high to climb: on the road with the outer face close to its edge, or beyond the edge and flush with it
const ON_ROAD = [[26, .1], [42, .3]], BEYOND = [58, 70], tall = (x, side, z0, z1) => block([[x, side * z0], [x + 7, side * z0], [x + 7, side * z1], [x, side * z1]], -.2, 9);
const level = {
  v: 1, name: 'Off a grind beside a shore wall', spawn: [-2, .1, 0], killY: -20,
  components: [
    block([[-5, -EDGE], [LENGTH - 5, -EDGE], [LENGTH - 5, EDGE], [-5, EDGE]], -1, 0),
    ...[-1, 1].flatMap(side => [{ t: 'coastwall', p: [-6, -2, side * WALL], pts: [[0, 0], [LENGTH + 2, 0]], w: .3, rise: 20 },
      ...ON_ROAD.map(([x, room]) => tall(x, side, EDGE - room, 1)), ...BEYOND.map(x => tall(x, side, EDGE + .03, EDGE + 3))]),
    { t: 'gate', p: [LENGTH - 7, 0, 0] }, { t: 'camnode', p: [-4, 0, 0] }, { t: 'camnode', p: [LENGTH - 6, 0, 0] },
  ],
};
const PLACES = [['open road', 0, 12], ...ON_ROAD.map(([x, room]) => [`block ${room} m inside the edge`, x - 7, x + 1.5]), ...BEYOND.map(x => ['block beyond the edge', x - 6, x + 1])]; // name, start, where he leaves the edge
await withBlockworksRuntime(({ p, l, tick, worldDirectionInput, THREE }) => {
  let runs = 0, grinds = 0, falls = 0; const out = [], stuck = [];
  for (const side of [-1, 1]) for (const [nm, start, leave] of PLACES) for (const board of [false, true]) for (const how of ['leans left', 'leans right', 'hops outward']) {
    const go = worldDirectionInput({ x: 1, z: 0 }, 1), away = worldDirectionInput({ x: .5, z: side }, 1), what = `${nm}, ${side < 0 ? 'left' : 'right'} edge${board ? ', on the board' : ''}, ${how}`;
    l.reset?.(true); p.respawn(l, true, false, { position: new THREE.Vector3(start, .06, side * (EDGE - .6)), heading: new THREE.Vector3(1, 0, 0) }); runs++;
    let on = 0, off = 0, leak = '', fell = false;
    for (let i = 0; i < 300 && !leak && off < 60; i++) {
      const grind = p.state === 'grind', steady = Math.max(-1, Math.min(1, -p.balance * 5 - p.balanceVel * .7)), left = on && (off || p.pos.x > leave); if (grind) on++; else if (on) off++;
      tick(!on ? { ...go, jumpHeld: board && i < 34, grindHeld: i > (board ? 36 : 4) } : !left ? { ...go, moveX: steady, grindHeld: true } : how === 'hops outward' ? { ...away, jumpHeld: off < 10 } : { moveX: how === 'leans left' ? -1 : 1, moveY: 0, grindHeld: grind });
      fell ||= on > 0 && p.isBailing; if (on && p.state !== 'grind' && side * p.pos.z > WALL) leak = `${what}: out at x ${p.pos.x.toFixed(1)} y ${p.pos.y.toFixed(1)} z ${p.pos.z.toFixed(2)}`;
    }
    if (on) grinds++; if (fell) falls++; if (leak) { out.push(leak); continue; }
    const x = p.pos.x, z = p.pos.z; for (let i = 0; i < 240 && Math.hypot(p.pos.x - x, p.pos.z - z) < 1; i++) tick(worldDirectionInput({ x: i % 80 < 40 ? 1 : -1, z: 0 }, 1)); if (on && !p.isBailing && Math.hypot(p.pos.x - x, p.pos.z - z) < 1) stuck.push(`${what}: held at x ${x.toFixed(1)} z ${z.toFixed(2)}`);
  }
  assert.ok(grinds > runs * .8 && falls > runs * .4, `only ${grinds} of ${runs} runs took the edge, ${falls} fell`); assert.deepEqual(out.slice(0, 8), [], `${out.length} of ${grinds} grinds ended beyond the wall`); assert.deepEqual(stuck.slice(0, 8), [], `${stuck.length} of ${grinds} grinds left him stuck`);
  console.log(`PASS he stays on his side of a hidden shore wall when he comes off a grind beside it: ${grinds} grinds, ${falls} falls`);
}, { source: () => level, levelId: 'coast-wall-sides', maxFrames: 60000, trace: false });
