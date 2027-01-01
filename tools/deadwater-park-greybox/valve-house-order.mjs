// Run from spawn to the same gate each time. Only the order of the charges changes.
import assert from 'node:assert/strict';
import { withBlockworksRuntime } from '../blockworks-runner.mjs';
import { runInputPilot } from '../test-puzzle-trilogy.mjs';
import { runValveHouse } from './valve-house.mjs';

await withBlockworksRuntime(r => {
  const { p, l } = r;
  for (const [label, attempt] of [
    ['dry charge first', { earlyDry: true }],
    ['both charges early', { earlyDry: true, earlyReturn: true }],
    ['return charge before the bell', { earlyReturn: true }],
    ['full retry', {}],
  ]) {
    p.respawn(l, true);
    assert(l.crates.every(b => b.alive && !b.bangUsed && b.fuse === undefined && !!b.pending === !!b.wasOutline));
    runInputPilot(r, runtime => runValveHouse(runtime, attempt));
    assert.equal(p.totalDeaths, 0);
    console.log('PASS', label, p.cratesBroken, '/', l.totalCrates, 'gem', p.gemEarned);
  }
}, {
  modulePath: '/src/levels/deadwater-park-greybox-bonus.json',
  source: module => module.default,
  levelId: 'bonus-deadwater-park-greybox',
  controlFrame: () => ({ x: 0, z: -1 }),
});
