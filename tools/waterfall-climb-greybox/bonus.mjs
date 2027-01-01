// Ordinary one-frame inputs from spawn. Wait on the leaf itself so taking
// longer at the first stack doesn't change how to solve the hanging one.
import { puzzleControls } from '../puzzle-controls.mjs';

export function* runSpillway(r, { direct = false, retry = false, bellFirst = false, board = false, rush = false } = {}) {
  const { p, l } = r;
  const { stepFor, until, check, crateNamed } = puzzleControls(r);
  const x = () => p.pos.x;
  const steer = target => ({ moveX: Math.max(-1, Math.min(1, (target - x()) * .92)) });
  const wait = (when, input, label, limit = 500) => until(when, input, { label, limit });
  const stop = (at, label, spin = false) => wait(
    () => p.grounded && Math.abs(x() - at) < .2 && Math.abs(p.speed) < 1,
    i => ({ ...steer(at), spinHeld: spin && i % 23 < 5 }), label);
  function* tap(at) {
    yield* stepFor(7, { ...steer(at), jumpHeld: true });
    yield steer(at);
  }

  // Once the arrow is gone, try to steal the switch with a fully charged
  // double jump and a spin. Try again from the higher eastern lip.
  function* reachWithoutArrow(land) {
    const target = high.mesh.position.x, floor = p.pos.y;
    yield* stepFor(26, { jumpHeld: true });
    yield {};
    yield* stepFor(17, () => steer(target));
    yield* stepFor(7, () => ({ ...steer(target), jumpHeld: true }));
    yield* stepFor(14, () => ({ ...steer(target), spinHeld: true }));
    check(Math.abs(x() - target) < .75 && p.pos.y > floor + 4, 'Short attempt at the high bell');
    yield* wait(() => p.grounded, () => ({ ...steer(land), spinHeld: true }), 'Return without the arrow', 120);
    check(!high.bangUsed && rewards.every(c => c.pending), 'Skipped the arrow');
  }

  function* knock(at, label) {
    yield* tap(at);
    yield* wait(() => p.grounded, () => steer(at), label, 80);
  }

  const practice = l.crates.find(c => c.tnt);
  const plug = crateNamed('Bell · lower the switch');
  const wing = crateNamed('Bell · meet the switch');
  const balcony = crateNamed('West balcony · high crossing');
  const cargo = crateNamed('Bell · ride down on the switch');
  const arrow = crateNamed('Bell · save the arrow');
  const high = crateNamed('Ring the high bell');
  const east = crateNamed('East balcony · high crossing');
  const rewards = l.crates.filter(c => c.pending && c.groupIds?.some(id => high.groupIds?.includes(id)));
  const trigger = crateNamed('Call the bell');
  const release = crateNamed('Bell · release the return spring');
  const spring = crateNamed('Return spring');
  yield* stepFor(20);
  check(p.grounded, 'Arrival unsupported');
  check(balcony.pending && wing.pending && spring.pending, 'Puzzle started filled');
  yield* stop(8, 'Spin through the bank', true);
  if (!direct) {
    yield* stop(11.5, 'Below the practice stack');
    yield* knock(11.5, 'Knock out the practice plug');
    yield* knock(11.5, 'Light the fuse');
    check(practice.fuse > 0, 'Missed the practice charge');
    yield* stop(16, 'Leave the blast');
    yield* wait(() => !practice.alive, {}, 'Practice fuse');
  }
  yield* wait(() => x() > 20.9, { moveX: 1 }, 'First slope');
  yield* stepFor(6, { moveX: 1, jumpHeld: true });
  yield* wait(() => p.trampolineLaunchId > 0, { moveX: 1 }, 'First flower');
  yield* stop(50.8, 'Landing', true);

  const ferry = l.movers.find(m => m.mesh.name.endsWith('Bell ferry'));
  const mid = () => ferry.mesh.position.x;
  function* sail(dir) {
    // Catch an approaching leaf, or one that has only just turned away.
    yield* wait(() => dir * (mid() - 64) < (dir * ferry.lastDelta.x < 0 ? -5.3 : -5.96),
      {}, 'Ferry arrives', 700);
    yield* tap(mid());
    yield* wait(() => p.grounded, () => steer(mid()), 'Board the teal leaf', 90);
    check(l.movers[p.groundHit?.moverId] === ferry, 'Missed the ferry');
    if (!direct && dir === (bellFirst ? 1 : -1)) {
      // The same column can be worked on the outward or the return trip.
      const lineUp = () => wait(() => dir * (64 - x()) < .85,
        () => steer(dir > 0 ? Math.min(mid() + 3.4, 64) : Math.max(mid() - 3.4, 64)), 'Under the bell');
      yield* lineUp();
      yield* knock(64, 'Remove the bottom plug');
      check(!plug.alive && !release.bangUsed && spring.pending, 'Expected a falling switch');
      if (retry) {
        yield* wait(() => dir * (mid() - 64) > 6, () => steer(mid()), 'Let the switch pass');
        yield* wait(() => dir * (mid() - 64) < -6, () => steer(mid()), 'Ride back for another try');
        yield* lineUp();
      }
      yield* knock(64, 'Remove the middle plug');
      yield* knock(64, 'Remove the final plug');
      const brace = () => steer(64 - dir * .55);
      yield* wait(() => !release.fallVel && release.box.min.y < plug.box.min.y + .02,
        brace, 'Let the switch settle', 35);
      yield* stepFor(7, () => ({ ...brace(), jumpHeld: true }));
      yield { ...steer(64), spinHeld: true };
      yield* wait(() => p.grounded, () => ({ ...steer(mid() + 2.3 * dir), spinHeld: true }), 'Ring the bell', 100);
      check(release.bangUsed && !spring.pending && wing.pending, 'Check the spring and the unclaimed cargo');
    }
    yield* wait(() => dir * (mid() - 64) > 5.8, () => steer(mid() + 2 * dir), 'Ride to shore');
    yield* tap(mid() + 7 * dir);
    yield* wait(() => p.grounded, () => steer(64 + 13.3 * dir), 'Land on sandstone');
    check(dir * (x() - 64) > 12, 'Missed the sandstone');
  }

  yield* sail(1);
  yield* stop(78.15, 'Far switch', !direct);
  if (!direct) {
    check(trigger.bangUsed && !balcony.pending, 'Balconies stayed hollow');
    check(bellFirst ? release.bangUsed : spring.pending && wing.pending, 'Check the switch order');
    yield* stop(77.1, 'Return to ferry');
    yield* sail(-1);

    check(cargo.alive && wing.alive && balcony.alive, 'Collected upper boxes from below');
    check(Math.abs(cargo.box.min.y - wing.box.min.y) < .04, 'Cargo did not settle level with the landing');

    function* bounce() {
      yield* stop(48.25, 'Line up for the spring');
      yield* tap(46);
      yield* wait(() => p.vVel > 15, () => ({ ...steer(46), jumpHeld: true }), 'Use the steel spring', 100);
    }
    yield* bounce();
    yield* wait(() => p.grounded, () => ({ ...steer(p.vVel > 0 ? 46 : 49), spinHeld: p.pos.y > 11.4 }), 'Take the life');
    yield* bounce();
    yield* wait(() => p.grounded, () => ({ ...steer(54), jumpHeld: p.state === 'hang' }), 'Land on the west balcony');
    check(Math.abs(p.pos.y - balcony.box.min.y) < .1, 'Missed the west balcony');
    yield* stop(57.85, 'West pair', true);
    check(arrow.alive && !high.bangUsed && rewards.includes(wing) && rewards.includes(east) &&
      rewards.every(c => c.pending), 'High bell cargo missing or available early');
    yield* tap(61.96);
    yield* wait(() => p.grounded, () => ({ ...steer(61.96), spinHeld: rush && p.vVel < 0 }), 'Land beside the arrow');
    if (!rush) {
      yield* tap(arrow.mesh.position.x);
      yield* wait(() => p.vVel > 18, () => ({ ...steer(arrow.mesh.position.x), jumpHeld: true }), 'Ride the wooden arrow', 100);
      yield* wait(() => p.grounded, () => ({ ...steer(p.vVel > 0 ? high.mesh.position.x : 61.96), spinHeld: p.pos.y > 21 }), 'Ring the high bell');
      check(high.bangUsed && arrow.alive && rewards.every(c => !c.pending), 'High bell did not fill the crossing');
    }
    yield* stop(65.85, 'Cross the lowered pier', true);
    check(!arrow.alive && !cargo.alive, 'Missed the arrow');
    check(Math.abs(p.pos.y - wing.box.min.y) < .1, 'Missed the middle landing');
    if (rush) {
      yield* reachWithoutArrow(65.85);
      yield* stop(65.85, 'Line up for the east balcony');
    }
    yield* tap(71);
    yield* wait(() => p.grounded, () => ({ ...steer(71), spinHeld: p.vVel < 0 }), 'Land on the east balcony');
    if (rush) {
      yield* stop(69.5, 'Try from the east lip');
      yield* reachWithoutArrow(70);
    }
    yield* stop(75, 'East pyramid', true);
    yield* wait(() => x() > 76.4, { moveX: 1 }, 'Leave the balcony');
    yield* wait(() => p.grounded, () => steer(77.65), 'Rejoin the direct route');
  }
  yield* tap(82.7);
  yield* wait(() => p.grounded, () => steer(82.7), 'Clear switch');
  yield* stop(92, 'Spin through to the lock', true);
  if (direct) check(!trigger.bangUsed && !release.bangUsed, 'Direct run used a puzzle switch');
  yield* wait(() => l.spinBridges[0].deployed, i => ({ spinHeld: i % 22 < 6 }), 'Lower the lock');
  yield* wait(() => x() > 100.2, { moveX: 1 }, 'Cross the lock');
  const launch = p.trampolineLaunchId;
  yield* stepFor(6, { moveX: 1, jumpHeld: true });
  yield* wait(() => p.trampolineLaunchId !== launch,
    i => ({ ...steer(107.5), jumpHeld: !direct && i > 12 }), 'Meet the flower', 135);
  yield* wait(() => p.grounded, () => ({ moveX: 1, spinHeld: p.pos.y > 16.7 }), 'Reach the high shelf', 210);
  check(p.pos.y > 12, 'Missed the high shelf');
  yield* wait(() => p.state === 'finished', i => {
    if (x() > 140 && board) check(p.freeSkate, 'Missed the board runout');
    return { moveX: 1, spinHeld: !board && i % 23 < 6, jumpHeld: board };
  }, 'Outlet');
  if (rush) {
    check(!p.gemEarned && p.cratesBroken === l.totalCrates - rewards.length, 'Unexpected payout after losing the arrow');
  } else if (!direct) check(p.cratesBroken === l.totalCrates, 'Missing boxes');
}
