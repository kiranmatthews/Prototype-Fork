import { puzzleControls } from '../puzzle-controls.mjs';

// Input samples for the grey box only. The campaign still has its own room.
export function* runHauntedBonus(r, { mode = 'full' } = {}) {
  const c = puzzleControls(r), { p, l } = r;
  const { crateNamed: named, walk, hop, hit, check, steer, stepFor, until, tick, charge } = c;
  const till = named('Till switch'), spring = named('Striker spring'), bell = named('High bell');
  const plunger = named('Plunger'), signal = named('Signal');
  const tickets = [1, 2, 3].map(n => named('Flying ticket ' + n));
  const cars = [1, 2, 3].map(n => named('Car ' + n + ' · fare'));
  const ringBell = mode === 'full' || mode === 'recover';
  const at = x => [x, 0, 0];
  function* land(x, y) {
    yield* until(() => p.grounded && Math.abs(p.pos.y - y) < .1 && Math.abs(p.pos.x - x) < .3,
      () => steer(at(x)), { label: 'Land at ' + x, limit: 320 });
    yield* stepFor(18);
  }
  function* raid(opening, done) {
    yield* until(done, i => ({
      moveX: -1, grabHeld: true, spinHeld: p.crawling && i % 28 < 4,
    }), { label: 'Slide under the counter', limit: 280 });
    check(p.crawling, 'Missed the crawl');
    yield* until(() => p.pos.x > opening + 1 && !p.crawling, { moveX: 1 },
      { label: 'Leave the till', limit: 350 });
    yield* stepFor(18);
  }
  yield* stepFor(20);
  check(p.grounded && l.crates.every(b => b.alive && !b.bangUsed && b.fuse === undefined), 'Incomplete booth reset');
  check(spring.pending && tickets.every(b => b.pending) && cars.every(b => b.pending), 'Expected three dormant circuits');
  yield* hit(named('Admit two · stubs'));
  yield* land(16, -4.55);
  if (mode !== 'shortcut') {
    yield* raid(13, () => till.bangUsed);
    check(!spring.pending && tickets.every(b => b.pending), 'Till must only reveal the striker');
  }
  yield* walk(at(17.45));
  yield* hop([20.7, -2.3, 0], 'First step');
  yield* walk(at(21.5));
  yield* hop(at(24.65), 'Climb onto the mat');
  if (ringBell) {
    // Spin into the bell after the held bounce and the second jump.
    const overSpring = () => steer(at(spring.mesh.position.x));
    yield* charge();
    yield* tick({ jumpReleased: true });
    yield* until(() => p.vVel > 15 && p.pos.y < spring.box.max.y + .2,
      () => ({ ...overSpring(), jumpHeld: true }), { label: 'Hold on the arrow', limit: 90 });
    yield* until(() => p.vVel < .65, overSpring, { label: 'Rise to the bell', limit: 60 });
    yield* tick({ jumpHeld: true });
    yield* tick({ jumpReleased: true });
    yield* until(() => bell.bangUsed, () => ({ ...overSpring(), spinHeld: true }), { label: 'Ring the bell', limit: 50 });
    check(spring.alive && tickets.every(b => !b.pending) && cars.every(b => b.pending), 'Bell did not reveal the tickets');
    yield* land(28.5, 0);
    yield* hit(spring, 'Clear the spent spring');
  } else if (mode === 'early') {
    yield* hit(spring, 'Spend the arrow early');
  }

  yield* walk(at(34.25));
  if (mode === 'shortcut') {
    yield* hop(at(38.3), 'Skip the fuse');
  } else {
    yield* charge();
    yield* tick({ jumpReleased: true });
    yield* until(() => plunger.fuse !== undefined, () => steer(at(plunger.mesh.position.x)),
      { label: 'Stomp the plunger', limit: 80 });
    // Jump again near the peak of the TNT rebound and spin across the row.
    yield* until(() => p.vVel < .65, { moveX: 1 }, { label: 'Ride the TNT rebound', limit: 45 });
    if (mode !== 'recover') yield* tick({ moveX: 1, jumpHeld: true });
    yield* until(() => p.grounded, i => ({ ...steer(at(45)), spinHeld: i >= 3 && i < 10 }),
      { label: 'Catch the flying tickets', limit: 120 });
    if (mode === 'full') check(tickets.every(b => !b.alive), 'Missed a flying ticket');
    yield* walk(at(48), 'Clear the train');
    yield* until(() => !plunger.alive && !l.explosions.length, {}, { label: 'Let the fuse burn through', limit: 240 });
    check(signal.bangUsed && cars.every(b => !b.pending), 'Train did not call the cars');
    if (mode === 'early') check(tickets.every(b => b.pending), 'Train revealed the tickets without the bell');
    if (mode === 'recover') {
      // A short rebound leaves tickets behind. Double jump and spin back under them.
      check(tickets.some(b => b.alive && !b.pending), 'A short rebound should leave tickets overhead');
      yield* walk(at(42.6));
      yield* charge();
      yield* tick({ jumpReleased: true });
      yield* until(() => p.vVel < .65, {}, { label: 'Jump from the floor', limit: 45 });
      yield* tick({ jumpHeld: true });
      yield* until(() => p.grounded, { spinHeld: true }, { label: 'Reach for the tickets', limit: 90 });
      check(tickets.every(b => !b.alive), 'Could not recover the remaining tickets');
    }
  }
  if (mode !== 'shortcut') {
    yield* walk(at(50.2));
    yield* charge();
    yield* tick({ jumpReleased: true });
    for (const car of cars) {
      yield* until(() => !car.alive, () => steer(at(car.mesh.position.x)), { label: 'Bounce off a fare', limit: 90 });
    }
    if (mode === 'recover') {
      // Let the last bounce expire, then jump from the steel that remains.
      const base = named('Car 3 · chassis');
      yield* land(base.mesh.position.x, base.box.max.y);
      yield* stepFor(10, { grabHeld: true });
      yield* charge(26, { grabHeld: true });
      yield* tick({ grabHeld: true, jumpReleased: true, moveX: 1 });
    }
    yield* until(() => p.vVel < .65, { moveX: 1 }, { label: 'Rise off the last car', limit: 45 });
    yield* tick({ jumpHeld: true, moveX: 1 });
    yield* land(67.4, 11.15);
    for (const box of l.crates) {
      if (box.alive && r.source.components[box.mesh.userData.editorIdx]?.nm?.startsWith('Jackpot'))
        yield* hit(box, 'Jackpot');
    }
    yield* land(76, 0);
  } else {
    yield* walk(at(61.5), 'Approach the low passage');
    yield* until(() => p.pos.x > 65.3, { moveX: 1 }, { label: 'Run up to the stripes', limit: 90 });
    yield* until(() => p.pos.x > 74.5, { moveX: 1, grabHeld: true },
      { label: 'Slide under the prizes', limit: 490 });
    check(p.crawling, 'Stood up inside the prize booth');
    yield* until(() => !p.crawling && !p.sliding, { moveX: 1 }, { label: 'Stand clear of the booth', limit: 50 });
  }
  yield* land(86, -4.55);
  if (mode !== 'shortcut') yield* raid(83, () => !named('Unclaimed tickets').alive);
  if (ringBell) {
    yield* c.clearAll();
    yield* c.finish();
  } else {
    yield* until(() => p.state === 'finished', { moveX: 1 }, { label: 'Leave prizes behind', limit: 230 });
    check(p.cratesBroken < l.totalCrates && !p.gemEarned, 'Incomplete clear awarded a gem');
    if (mode === 'early') check(p.cratesBroken === l.totalCrates - tickets.length, 'Only the flying tickets should remain');
  }
  check(!p.totalDeaths, 'Unexpected reset');
  return { state: p.state, cratesBroken: p.cratesBroken, gem: p.gemEarned };
}
