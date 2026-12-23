// A jump that comes up a hand's breadth short catches the lip whatever way the lip faces.
//
// Running jumps with the real player over a 5.3 m gap to a square edge, to edges cut at a slant and to round and
// eight-sided tops. The take-off slides back a little at a time: at the last of them his chest meets the face under the
// lip. A slanted face turns his travel along itself, and the ledge probe used to follow that travel, beside the lip and
// never over it, so the nearest misses fell past an edge that a clumsier jump caught.
//
//   node tools/test-slanted-lip-catch.mjs
import assert from 'node:assert/strict';
import { withBlockworksRuntime } from './blockworks-runner.mjs';

const GAP = 5.3, LANE = 30, RUN = 5;
/** A solid prism: a flat top at y 0 and vertical sides 8 m deep, wound so its faces look outward. `outline` is [x, z]. */
function prism(outline, x) {
  const area = outline.reduce((sum, [ax, az], i) => { const [bx, bz] = outline[(i + 1) % outline.length]; return sum + ax * bz - bx * az; }, 0);
  const ring = area > 0 ? [...outline].reverse() : outline, vertices = [], indices = [];
  for (const [px, pz] of ring) vertices.push(px, 0, pz);
  for (let i = 1; i + 1 < ring.length; i++) indices.push(0, i, i + 1);
  ring.forEach(([ax, az], i) => {
    const [bx, bz] = ring[(i + 1) % ring.length], at = vertices.length / 3;
    vertices.push(ax, 0, az, bx, 0, bz, bx, -8, bz, ax, -8, az);
    indices.push(at, at + 2, at + 1, at, at + 3, at + 2);
  });
  return { t: 'mesh', p: [x, 0, 0], vertices, indices, solid: true, solidSides: true, smoothCollision: true };
}
const slant = degrees => { const t = 7 * Math.tan(degrees * Math.PI / 180); return [[-7, -GAP + t], [7, -GAP - t], [7, -24], [-7, -24]]; };
const round = (sides, turn, reach) => Array.from({ length: sides }, (_, i) => { const a = (turn + i * 360 / sides) * Math.PI / 180; return [Math.sin(a) * reach, -GAP - 1.6 - Math.cos(a) * reach]; });
const LIPS = [
  ['square', slant(0)], ['slant 15', slant(15)], ['slant 22', slant(22)], ['slant 40', slant(40)],
  ['eight-sided', round(8, 22.5, 1.6 / Math.cos(Math.PI / 8))], ['round', round(16, 0, 1.6)],
];
const components = LIPS.flatMap(([, outline], i) => [
  { t: 'platform', p: [i * LANE, -.5, 7], s: [14, 1, 14] }, prism(outline, i * LANE),
]);
components.push({ t: 'platform', p: [-60, -.5, 20], s: [8, 1, 8] }, { t: 'gate', p: [-60, 0, 20] },
  { t: 'camnode', p: [0, 0, 20] }, { t: 'camnode', p: [0, 0, -20] });
const level = { v: 1, name: 'Slanted lips', spawn: [0, .1, 5], killY: -30, components };

await withBlockworksRuntime(({ p, l, tick, worldDirectionInput, THREE }) => {
  /** One running jump, taken off `back` metres before the near edge. */
  const jump = (lane, back) => {
    p.respawn(l, true, false, { position: new THREE.Vector3(lane * LANE, .08, RUN), heading: new THREE.Vector3(0, 0, -1) });
    const ahead = () => worldDirectionInput({ x: 0, z: -1 }, 1);
    for (let i = 0; i < 6; i++) tick({});
    for (let i = 0; i < 120 && p.pos.z > back + .15; i++) tick(ahead());
    tick({ ...ahead(), jumpHeld: true });
    for (let i = 0; i < 90; i++) {
      tick(ahead());
      if (p.grounded && p.pos.z < -2) return 'landed';
      if (p.state === 'hang') {
        for (let n = 0; n < 15; n++) tick({});
        tick({ jumpHeld: true });
        for (let n = 0; n < 60; n++) tick({});
        return p.grounded && p.pos.y > -.1 ? 'climbed out' : 'stuck on the lip';
      }
      if (p.pos.y < -4) return 'fell';
    }
    return 'nothing';
  };
  const BACK = [0, .15, .3, .45, .6, .75, .9];
  LIPS.forEach(([name], lane) => {
    const got = BACK.map(back => jump(lane, back));
    console.log(name.padEnd(12), got.join(', '));
    BACK.forEach((back, i) => assert.ok(got[i] === 'landed' || got[i] === 'climbed out', `${name}: a jump taken ${back} m before the edge ${got[i]}`));
    assert.ok(got.includes('climbed out'), `${name}: none of these jumps came up short, so the catch was never tried`);
  });
}, { source: () => level, levelId: 'slanted-lips', maxFrames: 60000, trace: false });

console.log('PASS near misses are caught on square, slanted, eight-sided and round lips');
