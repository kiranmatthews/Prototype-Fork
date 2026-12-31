import assert from 'node:assert/strict';
import { withThemedBonusRuntime } from './test-themed-bonus-puzzles.mjs';
import { runInputPilot } from './test-puzzle-trilogy.mjs';
import { runThemedBonusJourney, runThemedBonusWrongOrder } from './themed-bonus-pilot.mjs';
import { runTorchlightBonus } from './torchlight-bonus-pilot.mjs';

await withThemedBonusRuntime('bonus-nightworks', r => {
  const { p, l } = r;
  assert.equal(l.totalCrates, 20);
  const snapshot = () => l.crates.map(b => [b.alive, b.pending, b.bangUsed, b.fuse, b.hitsRemaining, b.mesh.position.y]);
  const initial = snapshot();
  function retry() {
    p.respawn(l, true);
    assert.equal(p.cratesBroken, 0);
    assert.equal(l.explosions.length, 0);
    assert.deepEqual(snapshot(), initial);
  }

  // The springboard and the falling switch are independently necessary.
  // Every missed step still has a playable route out.
  const wrongOrders = {
    skipMatch: ctx => runTorchlightBonus(ctx, { skipMatch: true }),
    skipSwitch: ctx => runTorchlightBonus(ctx, { skipSwitch: true }),
    spendStripe: runThemedBonusWrongOrder,
  };
  for (const [choice, pilot] of Object.entries(wrongOrders)) {
    const run = runInputPilot(r, pilot);
    assert.equal(run.state, 'finished');
    assert.equal(run.deaths, 0);
    assert.equal(run.gemEarned, false);
    assert.ok(run.cratesBroken < run.totalCrates);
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
    'falling switch, springboard, all boxes, wrong orders and retry');
}, { maxFrames: 16000 });
