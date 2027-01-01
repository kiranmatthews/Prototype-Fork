import { puzzleControls } from '../puzzle-controls.mjs';

// Input samples for the grey box only. The campaign still has its own room.
export function* runHauntedBonus(r, { mode = 'full' } = {}) {
  const c = puzzleControls(r), { p, l } = r;
  const { crateNamed: named, walk, hop, hit, check, steer, stepFor, until, tick, charge } = c;
  const till = named('Till switch'), spring = named('Striker spring'), bell = named('High bell');
  const plunger = named('Plunger'), signal = named('Signal');
  const ticket = named('Return ticket'), stubs = [named('High stub 1'), named('High stub 2')];
  const tickets = [ticket, ...stubs];
  const cars = [1, 2, 3].map(n => named('Car ' + n + ' · fare'));
  const prizes = l.crates.filter(b => r.source.components[b.mesh.userData.editorIdx]?.nm?.startsWith('Jackpot'));
  const ringBell = mode !== 'shortcut' && mode !== 'early';
  const spinEarly = mode === 'spam' || mode === 'rush';
  const skipGallery = mode === 'cars' || mode === 'rush';
  // The full clear should also work with a short first jump onto the cars
  // and a second jump just over a tenth of a second after each apex.
  const late = mode === 'late';
  const at = x => [x, 0, 0];
  const stubCentre = (stubs[0].mesh.position.x + stubs[1].mesh.position.x) / 2;
  const mash = i => i % 6 < 3;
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
  // Practice the left turn at a height that still allows a floor recovery.
  const entry = named('Admit two · stubs'), roll = named('Admit two · rolls');
  yield* walk(at(-1.75));
  yield* charge();
  yield* tick({ jumpReleased: true });
  yield* until(() => !entry.alive, () => steer(at(0)), { label: 'Bounce off the first ticket', limit: 85 });
  yield* until(() => !roll.alive, () => ({ ...steer(at(-2.6)), spinHeld: p.pos.y > 2 }),
    { label: 'Turn back for the roll', limit: 65 });
  yield* land(1.2, 0);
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

  yield* walk(at(33.4));
  yield* charge();
  yield* tick({ jumpReleased: true });
  yield* until(() => p.vVel < .65, {}, { label: 'Rise alongside the TNT', limit: 45 });
  yield* tick({ moveX: 1, jumpHeld: true });
  if (mode === 'shortcut') {
    yield* land(38.3, 0);
  } else {
    yield* until(() => plunger.fuse !== undefined, () => steer(at(plunger.mesh.position.x)),
      { label: 'Stomp the plunger', limit: 65 });
    yield* until(() => p.vVel < .65, { moveX: 1 }, { label: 'Ride the TNT rebound', limit: 45 });
    if (late) yield* stepFor(7, { moveX: 1 });
    yield* tick({ moveX: 1, jumpHeld: true });
    if (ringBell) {
      yield* until(() => !ticket.alive, i => ({ ...steer(at(ticket.mesh.position.x)), spinHeld: spinEarly && mash(i) }),
        { label: 'Punch the return ticket', limit: 65 });
      if (spinEarly) {
        check(p.spinning && p.pos.x < ticket.box.min.x, 'Expected a side spin before the stomp');
      } else {
        check(p.vVel > 10, 'Lost the ticket rebound');
        // Repeat the opening turn. Save the spin until the ticket has bounced us clear.
        yield* until(() => stubs.every(b => !b.alive),
          () => ({ ...steer(at(stubCentre)), spinHeld: p.pos.y > ticket.box.max.y + 2.3 }),
          { label: 'Turn back for both high stubs', limit: 45 });
      }
    }
    yield* land(46, 0);
    yield* until(() => !plunger.alive && !l.explosions.length, {}, { label: 'Let the train clear', limit: 250 });
    check(signal.bangUsed && cars.every(b => !b.pending), 'Train did not call the cars');
    if (!ringBell) check(tickets.every(b => b.pending), 'Train revealed the tickets without the bell');
    if (spinEarly) {
      // Try the highest jump from the floor and keep attacking under the pair.
      yield* walk(at(stubCentre));
      yield* stepFor(10, { grabHeld: true });
      yield* charge(26, { grabHeld: true });
      yield* tick({ grabHeld: true, jumpReleased: true });
      yield* until(() => p.vVel < .65, {}, { label: 'Crouch launch after spending the ticket', limit: 55 });
      yield* tick({ jumpHeld: true });
      yield* until(() => p.grounded, i => ({ spinHeld: mash(i) }), { label: 'Spin under the stubs', limit: 100 });
      check(stubs.every(b => b.alive && !b.pending), 'Reached the stubs after losing the ticket');
    }

    yield* walk(at(50.2));
    yield* charge(late ? 5 : undefined);
    yield* tick({ jumpReleased: true });
    for (const car of cars) {
      const spin = skipGallery && car === cars[2];
      yield* until(() => !car.alive, i => ({ ...steer(at(car.mesh.position.x)), spinHeld: spin && mash(i) }),
        { label: 'Bounce off a fare', limit: 90 });
      if (!spin) check(p.vVel > 10, 'Missed the bounce off a fare');
    }
    if (skipGallery) {
      check(p.spinning && p.pos.x < cars[2].box.min.x, 'Expected a spin before the last landing');
      yield* land(61.5, 0);
    }
  }
  if (mode === 'shortcut' || skipGallery) {
    if (mode === 'shortcut') yield* walk(at(61.5), 'Approach the low passage');
    yield* until(() => p.pos.x > 65.3, { moveX: 1 }, { label: 'Run up to the stripes', limit: 90 });
    yield* until(() => p.pos.x > 74.5, { moveX: 1, grabHeld: true },
      { label: 'Slide under the prizes', limit: 490 });
    check(p.crawling, 'Stood up inside the prize booth');
    yield* until(() => !p.crawling && !p.sliding, { moveX: 1 }, { label: 'Stand clear of the booth', limit: 50 });
  } else {
    yield* until(() => p.vVel < .65, { moveX: 1 }, { label: 'Rise off the last car', limit: 45 });
    if (late) yield* stepFor(7, { moveX: 1 });
    yield* tick({ jumpHeld: true, moveX: 1 });
    yield* land(67.4, Math.min(...prizes.map(box => box.box.min.y)));
    for (const box of prizes) if (box.alive) yield* hit(box, 'Jackpot');
    yield* land(76, 0);
  }
  yield* land(86, -4.55);
  if (mode !== 'shortcut') yield* raid(83, () => !named('Unclaimed tickets').alive);
  if (mode === 'full' || late) {
    yield* c.clearAll();
    yield* c.finish();
  } else {
    yield* until(() => p.state === 'finished', { moveX: 1 }, { label: 'Leave prizes behind', limit: 230 });
    check(p.cratesBroken < l.totalCrates && !p.gemEarned, 'Incomplete clear awarded a gem');
    if (mode === 'shortcut') check(p.cratesBroken === 2, 'Lower route picked up a prize');
    if (mode === 'early') check(p.cratesBroken === l.totalCrates - tickets.length, 'Only the flying tickets should remain');
    if (spinEarly || skipGallery) {
      const missed = [...(spinEarly ? stubs : []), ...(skipGallery ? prizes : [])];
      check(missed.every(b => b.alive) && p.cratesBroken === l.totalCrates - missed.length, 'Wrong missed prizes');
    }
  }
  check(!p.totalDeaths, 'Unexpected reset');
  return { state: p.state, cratesBroken: p.cratesBroken, gem: p.gemEarned };
}
