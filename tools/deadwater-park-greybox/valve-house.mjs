import { puzzleControls } from '../puzzle-controls.mjs';

// From the admission deck to the prize counter, using ordinary inputs.
export function* runValveHouse(r) {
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

  const arrow = named('Bell spring'), bell = named('Striker bell'), lid = named('Upper seal 1');
  const intake = named('Intake charge'), spare = named('Spare charge');
  const lowWater = intake.box.min.y;
  yield* c.stepFor(20);
  c.check(arrow.pending && lid.pending, 'The upper route started unlocked');
  yield* collect('Lost tickets');
  yield* c.walk(at(6.25), 'Approach the test charge');
  yield* prime(named('Test charge'), 3.6);
  c.check(named('Dry valve').bangUsed, 'Dry valve missed');
  yield* c.walk(at(11.6), 'Approach the raised counter');
  yield* c.hop([15, 1.35, 0], 'Onto the plinth');
  yield* c.walk(at(15.75), 'Line up on the first lid');
  yield* slam(16.848);
  yield* collect('Hatch delivery');

  yield* c.walk(at(22), 'Read the water gauge');
  yield* c.hop([27, 0, 0], 'Onto the near bank');
  yield* c.walk(at(29.6), 'Line up with the intake');
  yield* c.until(() => intake.box.min.y < lowWater + .04, {}, { label: 'Wait for low water' });
  yield* prime(intake, 29.2);
  c.check(named('Crest valve').bangUsed, 'Crest valve missed');

  // Cross the empty intake and bounce off the far float to the dry bank.
  yield* c.walk(at(29.8), 'Cross the pump');
  yield* jump();
  yield* c.until(() => p.vVel < 1, { moveX: 1 }, { label: 'Cross the intake' });
  yield* c.tick({ moveX: 1, jumpHeld: true });
  yield* c.tick({ moveX: 1, jumpReleased: true });
  yield* c.until(() => spare.fuse !== undefined, () => c.steer(at(spare.mesh.position.x)), {
    label: 'Light the spare', limit: 120,
  });
  yield* land(41.2, 'Onto the east bank');
  c.check(!arrow.pending && lid.pending, 'The crest valve should only unlock the spring');

  // Ring the bell vertically, then steer the second bounce onto the seals.
  yield* c.walk(at(44.3), 'Aim for the bell');
  yield* jump();
  yield* c.until(() => p.vVel > 15, () => ({ ...c.steer(at(46)), jumpHeld: true }), {
    label: 'Catch the spring', limit: 120,
  });
  yield* c.until(() => p.vVel < 1, {}, { label: 'Rise to the bell' });
  yield* c.tick({ jumpHeld: true });
  yield* c.tick({ jumpReleased: true });
  yield* c.until(() => bell.bangUsed, {}, { label: 'Ring the striker', limit: 90 });
  c.check(!lid.pending && arrow.alive, 'Need the upper seal and the spring for the second bounce');
  yield* land(43.7, 'Keep the spring');
  yield* c.bounce(arrow, [51.6, 8, 0], 'Take the upper seal', {
    double: true, ascentTarget: [49.4, 6, 0],
  });
  yield* collect('Top prize');
  yield* c.walk(at(51.85), 'Over the drain');
  yield* slam(51.85);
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
  yield* c.clearAll();
  yield* c.finish();
}
