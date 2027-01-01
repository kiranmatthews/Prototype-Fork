import { puzzleControls } from '../puzzle-controls.mjs';

// From the admission deck to the prize counter, using ordinary inputs.
export function* runValveHouse(r, { earlyDry = false, earlyReturn = false } = {}) {
  const { p, l } = r;
  const c = puzzleControls(r);
  const at = x => [x, 0, 0];
  const named = c.crateNamed;
  function* collect(label) {
    const boxes = l.crates.filter(b => r.source.components[b.mesh.userData.editorIdx]?.nm?.startsWith(label));
    c.check(boxes.length > 0, 'Missing ' + label);
    for (const box of boxes) if (box.alive) yield* c.hit(box, label);
  }
  function* jump() {
    yield* c.charge();
    yield* c.tick({ jumpReleased: true });
  }
  function* land(x, label) {
    yield* c.until(() => p.grounded, () => c.steer(at(x)), { label, limit: 180 });
    yield* c.stepFor(20);
  }
  function* prime(box, refuge) {
    yield* jump();
    yield* c.until(() => box.fuse !== undefined, () => c.steer(at(box.mesh.position.x)), {
      label: 'Start the fuse', limit: 140,
    });
    yield* land(refuge, 'Clear the blast');
    yield* c.until(() => !box.alive && !l.explosions.length, {}, { label: 'Watch the valve', limit: 240 });
  }
  function* slam(x) {
    yield* jump();
    yield* c.until(() => p.vVel < 1, () => c.steer(at(x)), { label: 'Above the hatch' });
    yield* c.tick({ grabHeld: true });
    yield* land(x, 'Punch through the seals');
    yield* c.stepFor(48);
  }

  // Once the charge is gone, aim into the back row and spin during a slam.
  // The end of that swing used to touch both plugs, even from the water.
  function* attackPlugs(boxes) {
    yield* c.stepFor(120, frame => {
      const t = frame % 60;
      return {
        moveY: 1, spinHeld: t < 19 || t > 43,
        jumpHeld: t > 20 && t < 38, jumpReleased: t === 38, grabHeld: t === 42,
      };
    });
    c.check(boxes.every(b => b.alive && !b.pending), 'Spin reached the remote plugs');
  }

  const arrow = named('Bell spring'), bell = named('Striker bell'), lid = named('Upper seal 1');
  const intake = named('Intake charge'), flush = named('Return charge');
  const lowWater = intake.box.min.y;
  const plugs = name => [named(name + ' 1'), named(name + ' 2')];
  const filters = plugs('Filter plug'), returns = plugs('Return plug');
  function* liftCharge(box, refuge) {
    // Start the jump as the float settles at the bottom of the gauge.
    if (box.box.min.y < lowWater + .08)
      yield* c.until(() => box.box.min.y > lowWater + .1, {}, { label: 'Watch the float rise' });
    yield* c.until(() => box.box.min.y < lowWater + .06, {}, { label: 'Read the low mark' });
    yield* prime(box, refuge);
  }

  yield* c.stepFor(20);
  c.check(arrow.pending && lid.pending, 'The upper route started unlocked');
  yield* collect('Lost tickets');
  // The back row starts empty. Keep both the TNT and the lids.
  const test = named('Test charge');
  yield* c.walk(at(5.5), 'Keep the dry charge');
  if (earlyDry) yield* prime(test, 3.6);
  else yield* c.hop(at(10.8), 'Jump over the dry charge');
  yield* c.walk(at(11.6), 'Approach the raised counter');
  yield* c.hop([15, 1.35, 0], 'Onto the plinth');
  const firstLid = named('Inspection lid 1'), lidX = firstLid.mesh.position.x;
  yield* c.hop([lidX, firstLid.box.max.y, 0], 'Stand on the inspection lid');
  yield* c.stepFor(8, { grabHeld: true });
  yield* c.charge(26, { grabHeld: true });
  yield* c.tick({ jumpReleased: true, grabHeld: true });
  yield* c.until(() => p.vVel < 1, {}, { label: 'Crouch jump from the lid' });
  yield* c.tick({ jumpHeld: true });
  yield* c.tick({ jumpReleased: true });
  yield* c.until(() => named('Dry valve').bangUsed, { spinHeld: true }, { label: 'Spin the dry valve', limit: 38 });
  c.check(test.alive === !earlyDry && filters.every(b => !b.pending), 'Dry return not armed');
  yield* land(lidX, 'Back to the lids');
  yield* slam(lidX);
  yield* collect('Hatch delivery');
  yield* c.walk(at(14), 'Follow the pipe back');
  yield* c.hop(at(10.9), 'Back to the dry fuse');
  if (earlyDry) {
    yield* c.walk(at(test.mesh.position.x), 'Try to hit the exposed filters');
    yield* attackPlugs(filters);
    yield* land(8, 'Land below the dry filter');
    yield* c.walk(at(12.1), 'Back to the plinth');
  } else {
    yield* prime(test, 12.1);
    c.check(filters.every(b => !b.alive), 'Dry filter plugs missed');
  }
  yield* c.hop([15.2, 1.35, 0], 'Back over the plinth');

  yield* c.walk(at(22), 'Read the water gauge');
  yield* c.hop([27, 0, 0], 'Onto the near bank');
  yield* c.walk(at(29.6), 'Line up with the intake');
  yield* liftCharge(intake, 29.2);
  c.check(named('Crest valve').bangUsed, 'Crest valve missed');

  // Carry the double jump past the other float. Its targets are still ghosts.
  yield* c.walk(at(30.3), 'Cross the pump');
  yield* jump();
  yield* c.until(() => p.vVel < 1, { moveX: 1 }, { label: 'Cross the intake' });
  yield* c.tick({ moveX: 1, jumpHeld: true });
  yield* c.tick({ moveX: 1, jumpReleased: true });
  if (earlyReturn) {
    yield* c.until(() => flush.fuse !== undefined, () => c.steer(at(flush.mesh.position.x)), {
      label: 'Spend the second float too soon', limit: 120,
    });
  }
  yield* land(41.2, 'Onto the east bank');
  if (earlyReturn) yield* c.until(() => !flush.alive && !l.explosions.length, {}, { label: 'Lose the return blast' });
  else c.check(flush.alive && flush.fuse === undefined, 'Spent the return charge on the crossing');
  c.check(!arrow.pending && lid.pending && returns.every(b => b.pending), 'Unexpected crest valve targets');

  // Ring the bell vertically, then steer the second bounce onto the seals.
  yield* c.walk(at(44.3), 'Aim for the bell');
  yield* jump();
  yield* c.until(() => p.vVel > 15, () => ({ ...c.steer(at(46)), jumpHeld: true }), {
    label: 'Catch the spring', limit: 120,
  });
  yield* c.until(() => p.vVel < 1, {}, { label: 'Rise to the bell' });
  yield* c.tick({ jumpHeld: true });
  yield* c.tick({ jumpReleased: true });
  yield* c.until(() => bell.bangUsed, { spinHeld: true }, { label: 'Ring the striker', limit: 90 });
  c.check(!lid.pending && arrow.alive, 'Need the upper seal and the spring for the second bounce');
  yield* land(43.7, 'Keep the spring');
  c.check(returns.every(b => !b.pending), 'Bell did not open the return pipe');
  yield* c.walk(at(40.4), 'Follow the bell pipe left');
  if (earlyReturn) {
    yield* jump();
    yield* c.until(() => p.swimming, () => c.steer(at(flush.mesh.position.x)), { label: 'Enter the empty tank', limit: 120 });
    yield* attackPlugs(returns);
    yield* c.until(() => p.grounded || (p.swimming && p.pos.x > 38.25 && p.pos.y > -1.6),
      { moveX: 1 }, { label: 'Swim to the east lip', limit: 450 });
    if (!p.grounded) {
      yield* c.charge(26, { moveX: 1 });
      yield* c.tick({ jumpReleased: true, moveX: 1 });
      yield* land(41.2, 'Back out of the water');
    }
  } else {
    yield* liftCharge(flush, 41.2);
    c.check(returns.every(b => !b.alive), 'Return plugs missed');
  }

  yield* c.bounce(arrow, [51.6, 8, 0], 'Take the upper seal', {
    double: true, ascentTarget: [49.4, 6, 0],
  });
  yield* collect('Top prize');
  const centre = named('Upper seal 3').mesh.position.x;
  yield* c.walk(at(centre), 'Over the drain');
  yield* slam(centre);
  yield* collect('Catch the falling seal');

  yield* c.walk(at(50.6), 'Step out of the trough');
  yield* c.hop([48, 0, 0], 'Back to the spring');
  yield* c.hit(arrow, 'Retire the spring');
  yield* c.walk(at(48.5), 'Look down the drain');
  yield* c.hop([53, -2.65, 0], 'Back into the trough');

  yield* c.walk(at(57.4), 'Approach the bumper');
  yield* jump();
  yield* c.until(() => p.vVel > 18, () => c.steer(at(61.5)), { label: 'Hit the bumper', limit: 140 });
  yield* land(67, 'On the prize counter');
  yield* collect('Cash out');
  yield* c.walk(at(76), 'Collect the gem');
  if (earlyDry || earlyReturn) {
    yield* c.until(() => p.state === 'finished', { moveX: 1 }, { label: 'Leave short of the gem' });
    const missed = [...(earlyDry ? filters : []), ...(earlyReturn ? returns : [])];
    c.check(missed.every(b => b.alive && !b.pending), 'A lost filter was recovered');
    c.check(!p.gemEarned && p.cratesBroken === l.totalCrates - missed.length, 'Incorrect partial clear');
    return;
  }
  yield* c.clearAll();
  yield* c.finish();
}
