import assert from 'node:assert/strict';
import { withGates } from './ancient-gates-runner.mjs';
import { runAncientGates } from './ancient-gates-pilot.mjs';

const number = name => Number(process.argv.find(a => a.startsWith('--' + name + '='))?.split('=')[1] ?? 0);
const checkpoint = number('section'), to = process.argv.some(a => a.startsWith('--to=')) ? number('to') : 15;
const trial = process.argv.includes('--trial');
const all = !trial && !process.argv.includes('--shortcut');
await withGates((r, ride) => {
  const result = ride(runAncientGates(r, { to, trial, requireAllMainBoxes: all }));
  assert.equal(result.deaths, 0);
  assert.equal(r.report.bonusEntries, 0, 'Straight crossing must pass under the optional balcony');
  if (to === 15) assert.equal(result.state, 'finished');
  if (!checkpoint && to === 15) {
    assert.equal(result.checkpoints, trial ? 0 : 15);
    assert.equal(result.switches, 2);
    assert.equal(result.bars.length, all ? 7 : 8);
    assert.equal(result.loops, 3);
    assert.equal(result.transfers, all ? 23 : 21);
    if (all) assert.equal(result.cratesBroken, result.totalCrates - r.l.bonusCrateTotal);
    if (trial) assert.ok(result.trialTime > 0 && result.trialTime <= result.medalTimes.gold);
  }
  console.log(result);
}, { checkpoint, trial });
