import assert from 'node:assert/strict';
import { withGates } from './ancient-gates-runner.mjs';
import { runAncientGates } from './ancient-gates-pilot.mjs';

const number = name => Number(process.argv.find(a => a.startsWith('--' + name + '='))?.split('=')[1] ?? 0);
const checkpoint = number('section'), to = process.argv.some(a => a.startsWith('--to=')) ? number('to') : 15;
const trial = process.argv.includes('--trial');
const all = !trial && !process.argv.includes('--shortcut');

// Project the actual holds from the completed ride onto every part of
// the swing. The ropes bow, so a charge on another rung can move in
// towards a rider who makes exactly the same climb a beat later.
function checkNetClearance({ l, p, trace, THREE }) {
  const body = new THREE.Box3(), centre = new THREE.Vector3();
  const half = new THREE.Vector3().copy(p.hitboxHalf);
  for (const [index, net] of l.ladders.entries()) {
    const path = trace.filter(row => row.hold?.net === index);
    assert.ok(path.length && net.charges.length && net.frequency > 0);
    for (let phase = 0; phase < 96; ++phase) {
      net.update(2 * Math.PI * phase / (96 * net.frequency));
      for (const { frame, hold } of path) {
        net.feet(hold.height, centre, hold.across);
        centre.y += half.y;
        body.min.copy(centre).sub(half);
        body.max.copy(centre).add(half);
        body.expandByScalar(.2);
        for (const charge of net.charges) if (body.intersectsBox(charge.box))
          assert.fail(`Less than 20 cm clearance on net ${index + 1}, phase ${phase}, step ${frame}`);
      }
    }
    net.update(l.time);
    console.log('PASS net', index + 1, path.length, 'holds at 96 points in its swing');
  }
}

await withGates((r, ride) => {
  if (process.argv.includes('--restarts')) {
    assert.ok(!checkpoint && to === 15 && all, 'Restart checks cover the main route from spawn');
    const { l, p } = r;
    // Stop after banking each checkpoint, then ride the next room from a
    // standstill. Keep the live cycles, switch states and saved crate count.
    for (let i = 0; i <= l.checkpoints.length; ++i) {
      if (i > 0) {
        const stop = l.checkpoints[i - 1];
        assert.ok(l.activeCheckpoint === stop && stop.active, 'Bank checkpoint ' + i);
        p.respawn(l, false);
        assert.ok(p.freeSkate && !p.isBailing && p.pos.distanceTo(stop.spawnPos) < .35, 'Board start at ' + i);
        assert.equal(p.cratesBroken, stop.savedCratesBroken);
      }
      const run = ride(runAncientGates(r, { to: i, requireAllMainBoxes: true }));
      assert.equal(run.deaths, 0);
      assert.equal(run.checkpoints, Math.min(i + 1, l.checkpoints.length));
      if (i === l.checkpoints.length) {
        assert.equal(run.state, 'finished');
        assert.equal(run.cratesBroken, run.totalCrates - l.bonusCrateTotal);
      }
      console.log('PASS', i ? 'checkpoint ' + i : 'spawn', run.frames, run.cratesBroken);
    }
    return;
  }
  const result = ride(runAncientGates(r, { to, trial, requireAllMainBoxes: all }));
  console.log(result);
  assert.equal(result.deaths, 0);
  assert.equal(r.report.bonusEntries, 0, 'Straight crossing must pass under the optional balcony');
  if (to === 15) assert.equal(result.state, 'finished');
  if (!checkpoint && to === 15) {
    assert.equal(result.checkpoints, trial ? 0 : 15);
    const of = t => r.source.components.filter(c => c.t === t);
    assert.equal(result.switches, of('crate').filter(c => c.kind === 'bang').length);
    const bars = of('rail').filter(c => !all || !/high road/.test(c.nm));
    assert.deepEqual(new Set(result.bars), new Set(bars.map(c => c.nm)));
    assert.deepEqual(result.recatches, ['Venom sacs', 'Shooting star'], 'jump each obstacle and land back on its rail');
    assert.equal(result.loops, of('mesh').filter(c => c.loopSide).length);
    assert.ok(result.transfers > 0);
    assert.equal(result.nets, of('rigging').length);
    assert.equal(result.swings, of('ropeswing').length);
    assert.equal(result.springs, of('trampoline').length);
    if (all) {
      assert.ok(r.l.crates.some(c => c.nitroBang && c.bangUsed), 'hit the green switch');
      assert.ok(!r.l.crates.some(c => c.alive && (c.tnt || c.nitro)), 'clear the lashings and rail charges');
      assert.equal(result.cratesBroken, result.totalCrates - r.l.bonusCrateTotal);
      checkNetClearance(r);
    }
    if (trial) assert.ok(result.trialTime > 0 && result.trialTime <= result.medalTimes.gold);
  }
}, { checkpoint, trial });
