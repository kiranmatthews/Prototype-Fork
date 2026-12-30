import assert from 'node:assert/strict';
import { withGates } from './ancient-gates-runner.mjs';
import { runAncientGatesBonus } from './ancient-gates-bonus-pilot.mjs';

const shortcut = process.argv.includes('--shortcut');
await withGates((r, ride) => {
  const result = ride(runAncientGatesBonus(r, { shortcut }));
  assert.equal(result.state, 'finished');
  assert.equal(result.deaths, 0);
  assert.equal(result.transfers, shortcut ? 2 : 4);
  assert.equal(result.bars.length, shortcut ? 1 : 0);
  assert.equal(result.switches, 1);
  if (shortcut) assert.ok(result.cratesBroken < result.totalCrates);
  else assert.equal(result.cratesBroken, 46);
  console.log(result);
}, { bonus: true });
