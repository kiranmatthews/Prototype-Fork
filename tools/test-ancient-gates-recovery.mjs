import assert from 'node:assert/strict';
import { withGates } from './ancient-gates-runner.mjs';
import { runAncientGates } from './ancient-gates-pilot.mjs';

// Bank the checkpoint by actually crossing the Weaver. Jumping straight
// out of Echo before hitting the key should lead into the moat.
await withGates((r, ride) => {
  const { p, l } = r;
  const miss = ride(runAncientGates(r, { expectMiss: true }));
  const stop = l.checkpoints[2];
  assert.equal(miss.state, 'dead');
  assert.equal(miss.deaths, 1);
  assert.equal(miss.switches, 0);
  assert.equal(l.activeCheckpoint, stop);
  assert.ok(stop.savedCratesBroken > 0);
  r.until(() => p.grounded && p.state === 'ride' && !p.isBailing, {}, { allowDeath: true, maxFrames: 720 });
  assert.equal(p.totalDeaths, 1);
  assert.equal(p.cratesBroken, stop.savedCratesBroken);
  assert.ok(p.freeSkate && p.pos.distanceTo(stop.spawnPos) < .3);
  const retry = ride(runAncientGates(r, { to: 3 }));
  assert.equal(retry.switches, 1);
  assert.equal(retry.checkpoints, 4);
  assert.equal(retry.deaths, 0);
  assert.equal(p.totalDeaths, 0, 'A life earned on the retry pays off the first fall in Modern');
  console.log({ fall: miss.position, respawn: stop.spawnPos.toArray(), retry: retry.position });
}, { checkpoint: 2 });
