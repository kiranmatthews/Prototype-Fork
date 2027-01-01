import assert from 'node:assert/strict';
import { withThemedBonusRuntime } from './test-themed-bonus-puzzles.mjs';
import { runInputPilot } from './test-puzzle-trilogy.mjs';
import { runThemedBonusJourney, runThemedBonusWrongOrder } from './themed-bonus-pilot.mjs';
import { runTorchlightBonus } from './torchlight-bonus-pilot.mjs';

function checkStones({ l, THREE, dt }) {
  const rocks = l.nightworksRocks.solids;
  // Check the actual fitted lift bounds against the boxes, including ghosts
  // that become solid later. A single pose would miss part of the sweep.
  for (const m of l.movers) {
    const path = m.mesh.geometry.boundingBox.clone().translate(m.base);
    path.min.y -= m.amp;
    path.max.y += m.amp;
    for (const b of l.crates) assert.ok(!path.intersectsBox(b.box), 'lift crosses a crate');
  }
  const pad = l.phasePads[0], states = new Set();
  const ray = new THREE.Raycaster(undefined, new THREE.Vector3(0, -1, 0), 0, 2);
  for (let i = 0; i < Math.round(pad.cycle / dt); i++) {
    l.update(dt);
    states.add(pad.on);
    for (const { mesh, bounds, active } of rocks) {
      const top = mesh.position.y + bounds.max.y;
      ray.ray.origin.set(mesh.position.x, top + 1, 0);
      const hit = l.raycastGround(ray).find(h => h.object === mesh);
      assert.equal(!!hit, active(), 'rock and floor disagree');
      if (hit) assert.ok(Math.abs(hit.point.y - top) < .001, 'floor moved off the rock');
    }
  }
  assert.equal(states.size, 2, 'last stone never changed phase');
}

await withThemedBonusRuntime('bonus-nightworks', r => {
  const { p, l } = r;
  assert.equal(l.totalCrates, 20);
  checkStones(r);
  const snapshot = () => l.crates.map(b => [b.alive, b.pending, b.bangUsed, b.fuse, b.hitsRemaining, b.mesh.position.y]);
  const initial = snapshot();
  function retry() {
    p.respawn(l, true);
    assert.equal(p.cratesBroken, 0);
    assert.equal(l.explosions.length, 0);
    assert.deepEqual(snapshot(), initial);
  }

  // Losing either the fuse window or the springboard costs a different prize.
  // Every missed step still has a playable route out.
  const wrongOrders = {
    quickExit: ctx => runTorchlightBonus(ctx, { skipSwitch: true, skipMatch: true }),
    skipMatch: ctx => runTorchlightBonus(ctx, { skipMatch: true }),
    skipSwitch: ctx => runTorchlightBonus(ctx, { skipSwitch: true }),
    rushFuse: ctx => runTorchlightBonus(ctx, { rushFuse: true }),
    spendStripe: runThemedBonusWrongOrder,
  };
  for (const [choice, pilot] of Object.entries(wrongOrders)) {
    const run = runInputPilot(r, pilot);
    assert.equal(run.state, 'finished');
    assert.equal(run.deaths, 0);
    assert.equal(run.gemEarned, false);
    assert.ok(run.cratesBroken < run.totalCrates);
    if (choice === 'rushFuse') assert.equal(run.totalCrates - run.cratesBroken, 2, 'only the two ghost boxes should be lost');
    if (choice === 'spendStripe') assert.equal(run.totalCrates - run.cratesBroken, 3, 'only the descent should be lost');
    console.log(choice, run.cratesBroken, 'of', run.totalCrates, 'boxes, gate reached without the gem');
    retry();
  }
  const blast = runInputPilot(r, ctx => runTorchlightBonus(ctx, { spinMatch: true }));
  assert.equal(blast.state, 'dead');
  retry();

  if (!process.argv.includes('--negative-only')) {
    const run = runInputPilot(r, runThemedBonusJourney);
    assert.equal(run.state, 'finished');
    assert.equal(run.cratesBroken, l.totalCrates);
    assert.equal(run.deaths, 0);
    assert.ok(run.gemEarned);
    retry();
  }
  console.log('PASS Torchlight Trouble Bonus', process.argv.includes('--negative-only') ? 'wrong orders and retry' :
    'TNT turnaround, falling switch, springboard, all boxes, wrong orders and retry');
}, { maxFrames: 20000 });
