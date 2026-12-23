// Whoever flies or slides at a bank ends up on it, not in it.
//
// Three rules, each with the real player on ground made for it:
//  - Coming down on a bank that rises toward him, he lands on it however far it has risen under him within one step.
//    That holds in every level. A recorded run from before geometry policy 12 keeps the old rule.
//  - A face so steep that he is still on his way up when he meets it is swept for if the mesh asks for it
//    (`sweptLanding`). It holds for a rider who has already fallen, too: his body used to lose the ground under it
//    there for good, and he never got up.
//  - A walk or a slide on foot up the wall of a pipe stays on its face. Both are carried level, and used to go in
//    under the deck. Where two lengths of a round tunnel overlap he goes on from one to the next.
//
//   node tools/test-bank-landings.mjs
import assert from 'node:assert/strict';
import { withBlockworksRuntime } from './blockworks-runner.mjs';

const LANE = 60;
/** Ground along -Z that rises to `top` between z 0 and `-run`, then goes on level: one mesh, seen from above. */
function bank(x, run, top, extra = {}) {
  const half = 14, rows = [[60, 0], [0, 0], [-run, top], [-60, top]], vertices = rows.flatMap(([z, y]) => [-half, y, z, half, y, z]), indices = [];
  for (let i = 0; i < rows.length - 1; i++) indices.push(i * 2, i * 2 + 1, i * 2 + 3, i * 2, i * 2 + 3, i * 2 + 2);
  return { t: 'mesh', p: [x, 0, 0], vertices, indices, solid: true, solidSides: true, tex: 'solid', color: '#c4bfb4', ...extra };
}
const GENTLE = { run: 22, top: 8 }, STEEP = { run: 3.2, top: 4.5 }; // 20 and 55 degrees
const PIPE = { half: 5, rise: 4.5 };
/** One length of a round tunnel along -Z: a closed tube, all of it to be ridden and run on. */
function tunnel(x, from, to, radius) {
  const around = 48, along = 8, vertices = [], normals = [], indices = [];
  for (let j = 0; j <= along; j++) for (let i = 0; i < around; i++) { const turn = i * Math.PI * 2 / around; vertices.push(radius * Math.sin(turn), radius * (1 - Math.cos(turn)), from + (to - from) * j / along); normals.push(-Math.sin(turn), Math.cos(turn), 0); }
  for (let j = 0; j < along; j++) for (let i = 0; i < around; i++) { const next = (i + 1) % around, near = j * around, far = near + around; indices.push(near + i, near + next, far + i, near + next, far + next, far + i); }
  return { t: 'mesh', p: [x, 0, 0], vertices, normals, indices, solid: true, solidSides: true, vert: true, doubleSided: true, edgeGrinding: false, tex: 'solid', color: '#c4bfb4' };
}
const TUBE = 13;
const level = {
  v: 1, name: 'Bank landings', spawn: [0, .1, 50], killY: -30, components: [
    bank(0, GENTLE.run, GENTLE.top), bank(LANE, STEEP.run, STEEP.top, { sweptLanding: true }), bank(2 * LANE, STEEP.run, STEEP.top),
    { t: 'vertramp', vkind: 'half', p: [3 * LANE, 0, 0], pts: [[0, 50, 0, 0], [0, -50, 0, 0]], rise: PIPE.rise, w: PIPE.half, arc: 90, deck: 9, hangLock: true },
    tunnel(4 * LANE, 20, -20, TUBE), tunnel(4 * LANE, -18, -60, TUBE),
    { t: 'platform', p: [-60, -.5, 50], s: [8, 1, 8] }, { t: 'gate', p: [-60, 0, 50] }, { t: 'camnode', p: [0, 0, 60] }, { t: 'camnode', p: [0, 0, -60] },
  ],
};
const height = ({ run, top }, z) => z >= 0 ? 0 : z <= -run ? top : -z / run * top;

await withBlockworksRuntime(async ({ p, l, tick, worldDirectionInput, THREE, server }) => {
  const { setGeometryReplayPolicy, GEOMETRY_POLICY } = await server.ssrLoadModule('/src/footMovementPolicy.ts');
  const ahead = (jumpHeld = false) => ({ ...worldDirectionInput({ x: 0, z: -1 }, 1), jumpHeld });
  const start = (lane, z, y = .08) => { p.respawn(l, true, false, { position: new THREE.Vector3(lane * LANE, y, z), heading: new THREE.Vector3(0, 0, -1) }); p.freeSkate = true; };
  /** How far he is under the ground at the worst, from now until he stands on it or `frames` are over. */
  const fly = (ground, frames = 90) => { let under = 0, stood = 0; for (let i = 0; i < frames; i++) { tick(ahead()); under = Math.max(under, height(ground, p.pos.z) - p.pos.y); stood = p.grounded ? stood + 1 : 0; if (stood > 20 && !p.isBailing || p.pos.y < -6) break; } return { under, stood }; };

  // Down onto the middle of the gentle bank at 30 m/s, 23 m/s fast, from heights that put the last step anywhere.
  let sank = 0;
  for (const policy of [GEOMETRY_POLICY, 11]) for (let h = 0; h < 44; h++) {
    setGeometryReplayPolicy(policy); start(0, 6); for (let i = 0; i < 4; i++) tick(ahead());
    p.pos.set(0, 3 + h * .0125, -4); p.prevPos.copy(p.pos); p.speed = 23; p.vVel = -20; p.grounded = false; p.state = 'air';
    const { under, stood } = fly(GENTLE);
    if (policy < GEOMETRY_POLICY) sank += under > 1 ? 1 : 0;
    else assert.ok(under < .5 && stood > 20, `from ${(3 + h * .0125).toFixed(2)} m he is ${under.toFixed(2)} m under the bank and ${stood ? 'stands' : 'falls'}`);
  }

  setGeometryReplayPolicy(GEOMETRY_POLICY);
  assert.ok(sank > 0, 'an older recording keeps the rule it was made with');

  // At the steep face with a hop, taken from further and further off.
  let through = 0;
  for (const [lane, swept] of [[1, true], [2, false]]) for (let back = 1; back <= 6; back += .5) {
    start(lane, 40); for (let i = 0; i < 400 && p.pos.z > back; i++) { tick(ahead()); if (i > 10) p.speed = Math.max(p.speed, 23); }
    tick(ahead(true)); tick(ahead(true)); const { under, stood } = fly(STEEP, 240);
    if (swept) assert.ok(under < .5 && stood > 20 && !p.isBailing, `hop ${back} m before the face: ${under.toFixed(2)} m under it, ${stood ? 'stands' : 'falls'}${p.isBailing ? ', and has not got up' : ''}`);
    else if (under > 1) through++;
  }
  const { normalizeCustomLevelData } = await server.ssrLoadModule('/src/level.ts'), with_ = change => { const data = structuredClone(level); Object.assign(data.components[1], change); return normalizeCustomLevelData(data); };
  assert.equal(with_({})?.components[1].sweptLanding, true, 'an import keeps the field');
  assert.equal(with_({ solid: false, solidSides: undefined }), null, 'a mesh nobody stands on cannot ask for it');

  assert.ok(through > 0, 'without the field the steep face would have to be swept for as well: then the field is not needed');
  // On foot up the wall of the pipe: walking up it from the flat with Jump pressed on the way (else he takes hold of
  // the deck and climbs), and sliding into it as he comes down on it.
  const wall = u => { const x = Math.abs(u) - PIPE.half; return x <= 0 ? 0 : x >= PIPE.rise ? PIPE.rise : PIPE.rise - Math.sqrt(PIPE.rise ** 2 - x * x); };
  const under = (policy, slide) => { let n = 0, tried = 0; setGeometryReplayPolicy(policy); for (const side of [-1, 1]) for (let k = 0; k < (slide ? 8 : 16); k++) {
    const u = slide ? 7 + k * .25 : 2 + k * .08; p.respawn(l, true, false, { position: new THREE.Vector3(3 * LANE + side * 2, .08, 0), heading: new THREE.Vector3(side, 0, 0) }); for (let i = 0; i < 6; i++) tick({});
    p.pos.set(3 * LANE + side * u, wall(u) + (slide ? .5 : .02), 0); p.prevPos.copy(p.pos); p.freeSkate = false; if (slide) { p.walkVelocity.set(side * 9, 0, 0); p.grounded = false; p.state = 'air'; p.vVel = -12; }
    let deep = 0, on = false; for (let i = 0; i < 90; i++) { const out = Math.abs(p.pos.x - 3 * LANE); tick({ ...worldDirectionInput({ x: side, z: 0 }, 1), jumpHeld: !slide && out > 8, grabHeld: slide && i > 3 && i < 10 }); on ||= slide ? p.slideTimer > 0 : out > 9.2; deep = Math.max(deep, wall(p.pos.x - 3 * LANE) - p.pos.y); }
    if (on) { tried++; if (deep > .95) n++; }
  } setGeometryReplayPolicy(GEOMETRY_POLICY); assert.ok(tried > 5, 'he did not get onto the wall of the pipe'); return [n, tried]; };
  for (const slide of [false, true]) { const what = slide ? 'slide' : 'walk', [before, of] = under(11, slide), [now] = under(GEOMETRY_POLICY, slide); assert.ok(before > 0, `no ${what} reaches the upper part of the wall, so nothing was tried`); assert.equal(now, 0, `a ${what} on foot goes in under the deck of the pipe`); console.log(`${what}s up a pipe on foot, older rule: ${before} of ${of} went in under its deck`); }
  // On foot along the side of a round tunnel, over the place where the second length runs into the first.
  for (const side of [-1, 1]) for (const u of [6, 7.2, 8, 9]) {
    const on = TUBE - Math.sqrt(TUBE ** 2 - u * u); p.respawn(l, true, false, { position: new THREE.Vector3(4 * LANE + side * u, on + .08, -12), heading: new THREE.Vector3(0, 0, -1) }); p.freeSkate = false; for (let i = 0; i < 3; i++) tick({});
    for (let i = 0; i < 150; i++) tick(worldDirectionInput({ x: side * .12, z: -1 }, 1)); assert.ok(p.pos.z < -27, `${u} m off the middle of the tunnel he is stopped at z ${p.pos.z.toFixed(1)}, where its next length begins`);
  }
  console.log(`gentle bank, older rule: ${sank} of 44 went through; steep face without the field: ${through} of 11`);
}, { source: () => level, levelId: 'bank-landings', maxFrames: 60000, trace: false });

console.log('PASS he comes down on rising banks and on steep faces that ask for it, does not walk or slide through the wall of a pipe, and runs on from one length of a tunnel to the next');
