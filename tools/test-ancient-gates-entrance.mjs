import assert from 'node:assert/strict';
import { withGates } from './ancient-gates-runner.mjs';
import { approachAncientHoard } from './ancient-gates-entrance-pilot.mjs';
import { runAncientGates } from './ancient-gates-pilot.mjs';

await withGates((r, ride) => {
  const { p, l, source, report } = r;
  const pad = source.components.find(c => c.t === 'bonusplatform');
  const entry = ride(approachAncientHoard(r));
  assert.equal(report.bonusEntries, 1);
  assert.equal(entry.deaths, 0);
  assert.ok(entry.position[0] < pad.p[0] + 2 && entry.position[1] > pad.p[1]);
  const start = l.bonusReturnPoint();
  assert.deepEqual(start.toArray(), pad.to);
  p.resumeSuspendedLevel(l, start, p.captureRunState());
  r.stepFor(30);
  assert.ok(p.grounded && p.freeSkate && p.pos.distanceTo(start) < .3);
  const after = ride(runAncientGates(r, { to: 8 }));
  assert.equal(after.checkpoints, 9);
  assert.equal(after.deaths, 0);
  assert.equal(report.bonusEntries, 1);
  console.log({ entered: entry.position, returned: start.toArray(), nextCheckpoint: after.position });
}, { checkpoint: 8 });
