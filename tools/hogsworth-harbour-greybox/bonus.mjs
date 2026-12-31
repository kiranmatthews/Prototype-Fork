import { puzzleControls } from '../puzzle-controls.mjs';

// Ordinary inputs for the greybox detour. The campaign porch has its own pilot.
export function* runStormParlour(room) {
  const { p, l } = room;
  const c = puzzleControls(room);
  const steer = x => c.steer([x, 0, 0]);
  const run = (x, label, spin = false) => c.until(
    () => p.pos.x >= x,
    i => ({ moveX: 1, spinHeld: spin && i % 21 < 12 }),
    { label, limit: 450 },
  );
  const jump = function* (frames, input = {}) {
    yield* c.charge(frames, input);
    yield* c.tick(input);
  };
  const spring = x => c.until(() => p.vVel > 15, () => ({ ...steer(x), jumpHeld: true }),
    { label: 'Hold Jump on the arrow', limit: 90 });
  const beacon = c.crateNamed('Beacon · raise the sail');
  const green = l.crates.find(b => b.nitroBang);

  yield* c.stepFor(20);
  c.check(p.grounded, 'Unsupported arrival');
  yield* run(7, 'Clear the dispatch stack', true);
  yield* jump(23, { moveX: 1 });
  yield* c.until(() => p.grounded, () => steer(18), { label: 'Land at the sorting office' });
  yield* c.stepFor(10);
  yield* jump(26);
  yield* spring(21.5);
  yield* c.until(() => !c.crateNamed('Postmaster’s life').alive, { jumpHeld: true },
    { label: 'Hit the life from below', limit: 75 });
  yield* c.until(() => p.grounded, () => steer(23.45), { label: 'Leave the chimney' });
  yield* run(31, 'Collect outgoing mail', true);
  yield* run(55.8, 'Cross the empty belt');

  c.check(green.pending && !beacon.bangUsed, 'Sail open before lighting the beacon');
  c.check(!l.crates.some(b => b.chute), 'Freight moving before the winch');
  yield* c.hit(c.crateNamed('Winch · start the sorter'), 'Load the westbound belt');
  const arrows = l.crates.filter(b => b.metalBounce && b.chute);
  c.check(arrows.length > 0, 'Winch failed to load the springs');
  const approaching = x => arrows.some(b => Math.abs(b.mesh.position.x - x) < .06);
  // Walk against the belt to hold station. Time each jump from the approaching
  // spring itself, independent of how long the player spent on the first roof.
  const hold = x => ({ moveX: Math.min(1, Math.max(-1, .35 + .7 * (x - p.pos.x))) });
  yield* c.until(() => p.pos.x < 41.5, i => ({ moveX: -1, spinHeld: i % 22 < 14 }),
    { label: 'Intercept the mail on the way back' });
  yield* c.until(() => approaching(43.4), i => ({ ...hold(40), spinHeld: i % 22 < 14 }), { label: 'Wait under the fuse', limit: 250 });
  yield* jump(24, hold(40));
  yield* spring(40);
  yield* c.until(() => l.crates.some(b => b.fuse > 0), () => ({ ...steer(40), jumpHeld: true }),
    { label: 'Light the overhead fuse', limit: 60 });
  c.check(!beacon.bangUsed && green.pending, 'The jump bypassed the fuse');
  yield* c.until(() => p.grounded, () => steer(43), { label: 'Catch the second load' });
  yield* c.until(() => beacon.bangUsed, i => ({ ...hold(43), spinHeld: i % 22 < 14 }),
    { label: 'Wait for the chain reaction', limit: 230 });
  c.check(!green.pending && l.outlinedSurfaces.every(s => s.active), 'Beacon failed to raise the sail');

  yield* jump(20, { moveX: 1 });
  yield* c.until(() => p.grounded, () => ({ ...steer(45.8), spinHeld: true }), { label: 'Vault the spring' });
  yield* jump(14, { moveX: 1 });
  yield* c.until(() => p.grounded, () => steer(45.7), { label: 'Cross the returning spring' });
  yield* c.until(() => approaching(48.25), i => ({ ...hold(45.55), spinHeld: i % 22 < 12 }),
    { label: 'Line up with the sail', limit: 220 });
  yield* c.stepFor(12, () => ({ ...hold(45.55), jumpHeld: true }));
  yield* c.tick();
  yield* spring(45.5);
  yield* c.until(() => p.vVel < 1, { moveX: 1 }, { label: 'Rise clear of the sail', limit: 48 });
  yield* c.tick({ moveX: 1, jumpHeld: true });
  yield* c.tick({ moveX: 1, jumpReleased: true });
  yield* c.until(() => p.grounded, () => steer(53.15), { label: 'Land on the sail' });
  c.check(l.outlinedSurfaces.some(s => s.mesh === p.groundHit?.mesh) && !green.bangUsed,
    'Missed the topsail or cleared the rack from the lower route');
  yield* run(66.45, 'Sweep the sail', true);
  yield* c.hit(green, 'Blow the powder rack');
  yield* jump(23);
  c.check(l.setPieces.bodies.some(b => b.phase === 'broken'), 'Magazine still intact');
  yield* c.until(() => p.state === 'grind', () => ({ moveX: 1, grindHeld: p.pos.x > 69.5 }),
    { label: 'Catch the signal wire', limit: 90 });
  yield* c.until(() => p.pos.x > 91.8, () => ({
    moveX: p.state === 'grind' ? Math.max(-1, Math.min(1, -p.balance * 3 - p.balanceVel * .15)) : 1,
    grindHeld: true,
  }), { label: 'Ride the signal wire', limit: 190 });
  c.check(p.freeSkate, 'Lost the board on the market roof');
  yield* run(112.4, 'Skate through the market and customs');
  yield* c.clearAll('Storm Parlour');
  return yield* c.finish('Return to Pelican Point');
}
