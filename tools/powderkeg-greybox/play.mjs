// node tools/powderkeg-greybox/play.mjs [tour|boxes|bridges|restarts] [--record=path]
// tour and boxes take the actual level from spawn to gate in one attempt.
// Only the isolated crossing tests start a fresh player near each feature.
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { prepareCrateModels } from '../headless-crate-models.mjs';
import { withBlockworksRuntime } from '../blockworks-runner.mjs';
import { kindling, tarn, stampMill, gallery } from './foot.mjs';
import { firstTracks, powderkegRun } from './pistes.mjs';
import { oldAdit } from './adit.mjs';

const mode = process.argv[2] ?? 'tour';
const record = process.argv.find((a) => a.startsWith('--record='))?.slice(9);
assert(['tour', 'boxes', 'bridges', 'restarts'].includes(mode), 'Use tour, boxes, bridges or restarts');
const collect = mode === 'boxes';

function source({ course }) {
  prepareCrateModels();
  return course;
}

await withBlockworksRuntime(
  async (r) => {
    if (mode === 'restarts') return restarts(r);
    if (mode === 'bridges') {
      const { crossings } = await import('./bridges.mjs');
      return crossings(r);
    }
    const { p, l, trace } = r;
    const legs = [kindling, firstTracks, tarn, stampMill, ...(collect ? [oldAdit] : []), gallery, powderkegRun];
    r.stepFor(8);
    assert(p.grounded, 'Spawn has no support');
    const total = l.totalCrates - l.bonusCrateTotal;
    try {
      for (const leg of legs) {
        leg(r, collect);
        console.log(leg.name, (r.frame * r.dt).toFixed(2) + 's', p.cratesBroken + '/' + total);
      }
      assert.equal(p.state, 'finished');
      assert(
        trace.every((q) => !q.deaths && !q.bailing && q.state !== 'dead' && q.state !== 'gameover'),
        'Bail or restart in the route',
      );
      assert(l.checkpoints.length === 12 && l.checkpoints.every((c) => c.active), 'Missed a checkpoint');
      if (collect) {
        assert(p.hasCrystal, 'Missed the crystal');
        assert(
          l.colouredGemPickups.some((g) => g.colour === 'blue' && g.collected),
          'Missed the gem',
        );
        assert.equal(p.cratesBroken, total, 'A main course box was missed');
      }
      console.log('PASS', mode, 'from spawn to gate');
    } finally {
      if (collect)
        for (const c of l.crates)
          if (c.alive && !c.metal && !c.metalBounce && !c.bang && !c.nitroBang)
            console.log('Unbroken', c.mesh.position.toArray());
      if (record)
        writeFileSync(record, JSON.stringify(trace.map((q) => [q.position, q.input, q.state, q.grounded])));
    }
  },
  {
    levelId: 'powderkeg-peak-greybox',
    modulePath: '/tools/powderkeg-greybox/source.mjs',
    source,
    controlFrame: ({ p, l }) =>
      p.courseInputDirection(l) ??
      (['E', 'W'].includes(l.zoneAt(p.pos.x, p.pos.z)?.dir) ? { x: 0, z: -1 } : p.camDir),
  },
);

function restarts(r) {
  const { p, l } = r;
  p.respawn(l, true);
  assert(!p.downhill && !l.finishOnRoad, 'Start and finish on foot');
  let rolling = 0;
  for (const [i, cp] of l.checkpoints.entries()) {
    const name = 'C' + (i + 1);
    assert(p.warpCheckpoint(l, 1) && l.activeCheckpoint === cp, name + ' not reachable');
    p.respawn(l, false);
    if (!cp.boards) {
      assert(!p.downhill && !p.freeSkate, name + ' needs a walking restart');
      continue;
    }
    const run = p.downhill;
    assert(run && p.freeSkate && p.speed > 0, name + ' needs a rolling restart');
    const s = run.spot.s;
    r.stepFor(45);
    assert(p.grounded && run.spot.s > s && run.onRoad && !p.isBailing, name + ' rolls down the piste');
    rolling++;
  }
  assert(rolling > 0);
  console.log('PASS', rolling, 'rolling restarts and', l.checkpoints.length - rolling, 'on foot');
}
