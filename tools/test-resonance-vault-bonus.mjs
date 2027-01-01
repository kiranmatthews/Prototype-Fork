import assert from 'node:assert/strict';
import { withBlockworksRuntime } from './blockworks-runner.mjs';
import { puzzleControls } from './puzzle-controls.mjs';

// Play the greybox with ordinary controller samples, including the wrong
// second landing on exposed TNT. Only retry between attempts.
function* play(r, repeatLanding) {
  const { p, l, source } = r;
  const { steer, stepFor, tick, until, charge, crateNamed, clearAll, finish } = puzzleControls(r);
  const aim = x => steer([x, p.pos.y, 0]);
  const boxes = prefix => source.components.filter(o => o.t === 'crate' && o.nm.startsWith(prefix)).map(o => crateNamed(o.nm));
  const [bell, blast] = l.crates.filter(b => b.bang);
  const green = l.crates.find(b => b.nitroBang);
  const fuses = l.crates.filter(b => b.tnt);
  const shutter = boxes('Steel shutter'), chord = boxes('High chord'), last = boxes('Closing chord');
  const wait = (label, done, input, limit = 190) => until(done, input, { label, limit });
  function* approach(x) {
    yield* wait('approach ' + x, () => p.pos.x > x - .09, () => ({ moveX: Math.min(1, .5 + (x - p.pos.x) * .28) }));
    yield* stepFor(6);
  }
  function* spinThrough(prefix) {
    for (const b of boxes(prefix)) {
      if (!b.alive) continue;
      assert.ok(!b.pending, prefix);
      yield* wait(prefix, () => !b.alive, i => {
        const dx = b.mesh.position.x - p.pos.x;
        return { moveX: dx > 1.25 ? 1 : .12, spinHeld: dx < 1.78 && i % 2 === 0 };
      });
    }
  }
  function* jump() {
    yield* charge();
    yield* tick({ jumpReleased: true });
  }
  function* land(x, jumpHeld = false) {
    yield* wait('land near ' + x, () => p.grounded, () => ({ ...aim(x), jumpHeld }));
    assert.ok(Math.abs(p.pos.x - x) < 2);
    yield* stepFor(12);
  }
  const drum = (x, boost = false) => wait('drum', () => p.vVel > 20,
    () => ({ ...aim(x), jumpHeld: boost && p.pos.y < 2.6 && p.vVel < 0 }));

  yield* stepFor(15);
  assert.ok(fuses.every(b => b.alive && b.pending && b.fuse === undefined));
  assert.ok(shutter.every(b => b.pending) && last.every(b => b.pending));
  yield* jump();
  yield* wait('opening spring', () => p.vVel > 15, () => ({ ...aim(-16.35), jumpHeld: true }));
  const pair = boxes('Tuning fork');
  yield* wait('opening pair', () => pair.every(b => !b.alive), () => ({ ...aim(-16.35), spinHeld: p.pos.y > 8.25 }));
  yield* land(-18.45);
  yield* spinThrough('First wooden spring');
  yield* spinThrough('Balcony beats');
  yield* approach(-1.45);
  yield* jump();
  yield* drum(3);
  yield* wait('bell', () => bell.bangUsed, () => ({
    ...aim(3), spinHeld: p.pos.y > 3.7 && p.vVel > 0, jumpHeld: p.pos.y < 2.6 && p.vVel < 0 || p.vVel > 22,
  }), 250);
  assert.ok(fuses.every(b => !b.pending) && !green.pending);
  if (p.vVel < 0) yield* drum(4);
  yield* land(7.6);
  yield* spinThrough('The first chord');
  yield* approach(13.84);
  yield* jump();
  yield* drum(18.6, true);

  for (let step = 1; step <= 4; step++) {
    const [left, right] = boxes('Cap ' + step + ' ·');
    const target = repeatLanding ? left.mesh.position.x : (left.mesh.position.x + right.mesh.position.x) / 2;
    yield* wait('wooden step ' + step, () => !left.alive || !right.alive, () => ({
      ...aim(step === 1 && p.pos.y < 8.8 ? 19.4 : target), jumpHeld: step === 1 && p.vVel > 18,
    }));
    assert.ok(p.vVel > 0 && fuses.every(b => b.alive && b.fuse === undefined));
    if (repeatLanding) {
      yield* wait('land on exposed TNT', () => fuses.some(b => b.fuse !== undefined), () => aim(target));
      yield* wait('retreat', () => p.grounded, () => aim(13.5), 220);
      yield* wait('chain reaches switch', () => blast.bangUsed, {}, 280);
      yield* stepFor(44);
      assert.ok(fuses.every(b => !b.alive) && !green.bangUsed);
      assert.ok(shutter.every(b => b.metal && !b.pending) && last.every(b => !b.pending));
      assert.ok(chord.every(b => b.alive && !b.pending));
      return;
    }
  }
  yield* wait('last bounce apex', () => p.vVel < 1.1, { moveX: 1 });
  yield* tick({ moveX: 1, jumpHeld: true });
  yield* land(42.2);
  assert.ok(!blast.bangUsed && shutter.every(b => b.pending));
  yield* approach(42.8);
  yield* jump();
  yield* wait('jump over green', () => p.vVel > 15, i => ({ ...aim(48.35), jumpHeld: i === 22 || i >= 31 }));
  yield* wait('spring apex', () => p.vVel < .7, () => aim(48.35));
  yield* tick({ jumpHeld: true });
  yield* wait('high trio', () => chord.every(b => !b.alive), () => ({ ...aim(48.35), spinHeld: true }));
  assert.ok(!green.bangUsed && fuses.every(b => b.alive && b.fuse === undefined));
  yield* wait('return to green', () => p.grounded, () => ({ ...aim(46.12), spinHeld: p.pos.y < 21.36 }));
  yield* wait('green', () => green.bangUsed, i => ({ moveX: -.25, spinHeld: i % 2 === 0 }));
  yield* stepFor(36, () => aim(46.18));
  yield* spinThrough('Gallery · wooden spring');
  yield* approach(50.54);
  assert.ok(blast.bangUsed && last.every(b => !b.pending) && fuses.every(b => !b.alive));
  yield* wait('leave gallery', () => !p.grounded, { moveX: 1 });
  yield* drum(60.5, true);
  const crown = boxes('Crown above');
  yield* wait('crown', () => crown.every(b => !b.alive), () => ({ ...aim(60.5), jumpHeld: true, spinHeld: p.pos.y > 8.15 }));
  yield* land(66.55, true);
  yield* spinThrough('Descending');
  yield* approach(73);
  for (const x of [78.45, 84.9, 90.9]) {
    yield* jump();
    yield* wait('water keys', () => p.grounded, () => ({ ...aim(x), spinHeld: x === 84.9 }));
    yield* stepFor(10);
  }
  yield* spinThrough('Closing');
  yield* clearAll();
  yield* finish();
}

await withBlockworksRuntime(async r => {
  for (const repeatLanding of [true, false]) {
    r.report = { actions: [], evidence: [] };
    if (!repeatLanding) r.p.respawn(r.l, true);
    for (const sample of play(r, repeatLanding)) r.tick(sample);
  }
  assert.ok(r.trace.every(frame => !frame.bailing && frame.state !== 'dead'));
  console.log('Passed early TNT, retry, intact staircase, high trio and all ' + r.l.totalCrates + ' crates at the gate.');
}, {
  modulePath: '/src/levels/tribal-run-greybox.ts',
  source: m => m.TRIBAL_RUN_GREYBOX_BONUS,
  levelId: 'bonus-tribal-run-greybox',
  controlFrame: () => ({ x: 0, z: -1 }),
});
