// A fast board that flies at a bank comes down on it, not through it.
//
// Two rules, each with the real player on ground made for it:
//  - Coming down on a bank that rises toward him, he lands on it however far it has risen under him within one step.
//    That holds in every level. A recorded run from before geometry policy 12 keeps the old rule.
//  - A face so steep that he is still on his way up when he meets it is swept for if the mesh asks for it
//    (`sweptLanding`). It holds for a rider who has already fallen, too: his body used to lose the ground under it
//    there for good, and he never got up.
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
const level = {
  v: 1, name: 'Bank landings', spawn: [0, .1, 50], killY: -30, alwaysSkate: true, components: [
    bank(0, GENTLE.run, GENTLE.top), bank(LANE, STEEP.run, STEEP.top, { sweptLanding: true }), bank(2 * LANE, STEEP.run, STEEP.top),
    { t: 'platform', p: [-60, -.5, 50], s: [8, 1, 8] }, { t: 'gate', p: [-60, 0, 50] }, { t: 'camnode', p: [0, 0, 60] }, { t: 'camnode', p: [0, 0, -60] },
  ],
};
const height = ({ run, top }, z) => z >= 0 ? 0 : z <= -run ? top : -z / run * top;

await withBlockworksRuntime(async ({ p, l, tick, worldDirectionInput, THREE, server }) => {
  const { setGeometryReplayPolicy, GEOMETRY_POLICY } = await server.ssrLoadModule('/src/footMovementPolicy.ts');
  const ahead = (jumpHeld = false) => ({ ...worldDirectionInput({ x: 0, z: -1 }, 1), jumpHeld });
  const start = (lane, z, y = .08) => p.respawn(l, true, false, { position: new THREE.Vector3(lane * LANE, y, z), heading: new THREE.Vector3(0, 0, -1) });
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
  console.log(`gentle bank, older rule: ${sank} of 44 went through; steep face without the field: ${through} of 11`);
}, { source: () => level, levelId: 'bank-landings', maxFrames: 60000, trace: false });

console.log('PASS a board comes down on rising banks, and on steep faces that ask for it');
