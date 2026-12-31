import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { withBlockworksRuntime } from './blockworks-runner.mjs';
import { puzzleControls } from './puzzle-controls.mjs';
import { runInputPilot } from './test-puzzle-trilogy.mjs';
import { runSkystreamBonus } from './skystream-bonus-pilot.mjs';

const out = process.env.SKYSTREAM_BONUS_OUTPUT ?? '/tmp/skystream-bonus-review';
await mkdir(out, { recursive: true });
await withBlockworksRuntime(async r => {
  const { p, l, source, THREE } = r;
  r.islands = r.sourceModule.SKYSTREAM_BONUS_ISLANDS;
  const name = box => source.components[box.mesh.userData.editorIdx].nm;
  const ray = new THREE.Raycaster(), down = new THREE.Vector3(0, -1, 0);
  let probes = 0;
  for (const b of l.crates) {
    if (!['Cloudhead trio', 'Pearl takeoff', 'Heavenfall catch'].includes(name(b))) continue;
    if (l.crates.some(other => Math.abs(other.box.max.y - b.box.min.y) < .001 &&
      Math.abs(other.mesh.position.x - b.mesh.position.x) < .01)) continue;
    for (const dx of [-.556, .556]) for (const dz of [-.556, .556]) {
      ray.set(b.mesh.position.clone().add(new THREE.Vector3(dx, 1, dz)), down);
      ray.far = 2;
      const floor = l.raycastGround(ray)[0];
      assert.ok(floor && Math.abs(floor.point.y - b.box.min.y) < .001, name(b));
      probes++;
    }
  }
  assert.ok(probes > 0);
  const eye = l.crates.find(b => b.bang);
  const line = l.crates.filter(b => b.wasOutline);
  assert.ok(eye && line.length && line.every(b => b.pending));
  assert.ok(line.every(b => b.mesh.position.x > eye.mesh.position.x), 'The flight lies ahead of the switch');

  // Miss the first landing, or spin away the second bounce. In either
  // case, the lower cloud should catch the player and lead to the gate.
  const low = runInputPilot(r, ctx => runSkystreamBonus(ctx, { lowLine: true }));
  assert.ok(l.crates.every(b => !b.bangUsed));
  p.respawn(l, true);
  const early = runInputPilot(r, ctx => runSkystreamBonus(ctx, { earlySpin: true }));
  assert.equal(l.crates.filter(b => b.bangUsed).length, 1);
  assert.ok(early.cratesBroken > low.cratesBroken && early.cratesBroken < l.totalCrates);

  // Collect the flight, then undershoot the last jump. A real fall
  // must restore the switch, the life and the entire descending line.
  p.respawn(l, true);
  r.report = { actions: [], evidence: [] };
  const pilot = runSkystreamBonus(r);
  for (const sample of pilot) {
    r.tick(sample);
    if (p.grounded && p.pos.x > r.islands[4].left) break;
  }
  assert.ok(eye.bangUsed && line.every(b => !b.alive && !b.pending));
  const c = puzzleControls(r), launch = r.islands[4];
  const miss = [(launch.right + r.islands[5].left) / 2, launch.top, 0];
  for (const sample of c.walk([launch.right - .6, launch.top, 0], 'Approach the last jump')) r.tick(sample);
  for (const sample of c.charge()) r.tick(sample);
  r.tick({ jumpReleased: true });
  r.until(() => p.state === 'dead', () => ({ ...c.steer(miss), spinHeld: true }),
    { label: 'miss the final flight', maxFrames: 300, allowDeath: true });
  r.until(() => p.grounded && p.state === 'ride', {}, { label: 'retry from spawn', maxFrames: 420, allowDeath: true });
  assert.equal(p.totalDeaths, 1);
  assert.ok(Math.abs(p.pos.x - source.spawn[0]) < .2);
  assert.ok(l.crates.every(b => b.alive && !b.bangUsed && !!b.pending === !!b.wasOutline));
  assert.equal(p.cratesBroken, 0);
  const result = { probes, low: low.cratesBroken, early: early.cratesBroken, restored: l.crates.length };
  await writeFile(join(out, 'layout-and-risk.json'), JSON.stringify(result, null, 2));
  console.log(result);
}, { modulePath: '/src/levels/skystream-bonus.ts', source: m => m.SKYSTREAM_BONUS_LEVEL,
  levelId: 'bonus-skystream', endlessDeaths: true, maxFrames: 12000 });
