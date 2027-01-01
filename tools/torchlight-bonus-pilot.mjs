import { puzzleControls } from './puzzle-controls.mjs';

// Same input samples for the production browser and the headless player.
export function* runTorchlightBonus(r, { skipSwitch = false, skipMatch = false, spendStripe = false, spinMatch = false, rushFuse = false } = {}) {
  const { p, l } = r, c = puzzleControls(r), box = c.crateNamed, deaths = p.totalDeaths;
  const bounce = !skipSwitch && !spendStripe, lightDescent = bounce && !skipMatch;
  const point = x => [x, 0, 0];
  const wait = function* (predicate, label, sample = {}) {
    yield* c.until(predicate, sample, { label, limit: 360 });
  };
  const walk = function* (x, label, sweep = false) {
    yield* wait(() => Math.abs(p.pos.x - x) < .11, label, i => ({ ...c.steer(point(x)), spinHeld: sweep && i % 28 < 3 }));
    yield* c.stepFor(4);
    c.check(p.grounded, label);
  };
  const jump = function* (x, label) {
    yield* c.charge();
    yield* c.tick({ jumpReleased: true });
    yield* wait(() => p.grounded, label, () => c.steer(point(x)));
  };
  const double = function* (x) {
    yield* wait(() => p.vVel < .6, 'find the apex', () => c.steer(point(x)));
    yield* c.tick({ jumpHeld: true });
    yield* c.tick({ jumpReleased: true });
    c.check(p.airJumpUsed && p.doubleJumpAir, 'double jump did not fire');
  };
  const ride = function* (index, sweep) {
    const m = l.movers[index], x = m.base.x - .3, up = index === 0;
    // Charge as the stone comes through the middle, landing near its turn.
    yield* wait(() => Math.abs(m.mesh.position.y - m.base.y) < .35 &&
      (up ? m.lastDelta.y < 0 : m.lastDelta.y > 0), 'watch the torch');
    yield* jump(x, 'catch the lit stone');
    c.check(p.groundHit?.moverId === index, 'missed the lift');
    yield* wait(() => (up ? p.pos.y > 4 : p.pos.y < -1), 'ride the lift',
      i => ({ ...c.steer(point(x)), spinHeld: sweep && i % 28 < 3 }));
    yield* walk(x + 2, 'step to the rim');
    yield* jump(up ? 17.4 : 55.5, 'step off the lift');
  };
  yield* c.stepFor(20);
  const match = box('The match'), spring = box('Raise the springboard'), top = box('Light the descent');
  const stripe = box('Springboard stripe'), foot = box('Springboard foot'), x = top.mesh.position.x;
  const bell = box('Load the fuse'), turn = bell.mesh.position.x;
  const pockets = [box('First fuse pocket'), box('Second fuse pocket')];
  const high = top.box.min.y;
  c.check(p.grounded && stripe.pending && box('Ember life').pending, 'bad spawn or puzzle already solved');
  yield* walk(4, 'spin through the kindling', true);
  yield* ride(0, !skipSwitch);
  c.check(!!spring.bangUsed === !skipSwitch && !!stripe.pending === skipSwitch, 'first switch');
  yield* walk(match.mesh.position.x - (spinMatch ? 1.1 : 2), 'read the fuse');
  if (spinMatch) {
    yield* c.until(() => p.state === 'dead', { spinHeld: true }, { label: 'spin into TNT', limit: 100, allowDeath: true });
    return { state: p.state };
  }
  if (skipMatch) {
    yield* jump(26, 'clear the match');
    yield* walk(30, 'bypass the fuse', true);
    c.check(match.alive && match.fuse === undefined, 'accidentally lit the match');
  } else {
    yield* c.charge();
    yield* c.tick({ jumpReleased: true });
    yield* wait(() => match.fuse !== undefined, 'light the match with a stomp', () => c.steer(point(match.mesh.position.x)));
    if (!rushFuse) {
      yield* double(turn);
      yield* wait(() => bell.bangUsed, 'turn left and spin the fuse bell', () => ({ ...c.steer(point(turn)), spinHeld: true }));
      c.check(match.alive && pockets.every(b => b.alive && !b.pending), 'missed the fuse window');
    }
    yield* wait(() => p.grounded, 'rebound to safety', () => c.steer(point(rushFuse ? 30 : 17.4)));
    c.check(match.alive, 'missed the escape');
    yield* wait(() => !box('Fuse tail').alive && !l.explosions.length, 'watch the fuse burn');
    c.check(!box('Fuse head').alive && !box('Upper support').alive && !box('Lower support').alive, 'supports survived');
    yield* wait(() => top.box.min.y < high - 2, 'watch the switch drop');
    if (rushFuse) {
      // Try coming back and mashing jumps and spins under the switch after
      // the blast. Even an apex double jump can't replace the spent TNT.
      yield* walk(turn, 'backtrack after the blast', true);
      for (let i = 0; i < 3; i++) {
        yield* c.charge();
        yield* c.tick({ jumpReleased: true });
        yield* double(turn);
        yield* wait(() => p.grounded, 'spam spin under the fuse bell', j => ({ spinHeld: j % 4 < 2 }));
      }
      c.check(!bell.bangUsed && pockets.every(b => b.alive && b.pending), 'spent match recovered');
    } else c.check(pockets.every(b => !b.alive && b.lostToBlast), 'missed a fuse pocket');
  }
  c.check(!top.bangUsed && box('Ember life').pending, 'fuse bypassed high switch');
  yield* walk(x - 2, 'approach the high switch');
  if (spendStripe) {
    yield* c.hit(foot, 'destroy the springboard early');
    if (stripe.alive) yield* c.hit(stripe, 'spend the stripe');
    yield* walk(x, 'stand under the switch');
  }
  yield* c.charge();
  yield* c.tick({ jumpReleased: true });
  const steer = () => c.steer(point(x));
  if (bounce) yield* wait(() => stripe.hitsRemaining < 5, 'bounce on the stripe', steer);
  yield* double(x);
  if (lightDescent) yield* wait(() => top.bangUsed, 'air spin the high switch', () => ({ ...steer(), spinHeld: p.pos.y > 9.8 }));
  else yield* wait(() => p.vVel < 0, 'try to spin the unreachable switch', () => ({ ...steer(), spinHeld: p.pos.y > (bounce ? 9.8 : 8) }));
  yield* wait(() => p.grounded, 'land next to the stack', () => c.steer(point(x - 2)));
  c.check(!!top.bangUsed === lightDescent && !!box('Ember life').pending !== lightDescent, 'high switch dependency');
  if (bounce) {
    c.check(stripe.alive && foot.alive, 'springboard consumed before high switch');
    yield* c.hit(foot, 'cash out the springboard');
    if (stripe.alive) yield* c.hit(stripe, 'clear stripe');
  }
  yield* walk(42, 'descent takeoff');
  yield* ride(1, lightDescent);
  yield* walk(62.2, 'read the last stone');
  const pad = l.phasePads[0];
  yield* wait(() => !pad.on, 'see the ghost');
  yield* wait(() => pad.on, 'wait for the stone');
  yield* jump(68.3, 'jump onto the solid stone');
  yield* walk(70.8, 'cross the stone');
  yield* c.charge();
  yield* c.tick({ jumpReleased: true });
  yield* wait(() => p.grounded, 'spin through the last coal', () => ({ ...c.steer(point(77)), spinHeld: p.pos.y > .3 }));
  c.check(!box('Last coal').alive, 'missed the last coal');
  if (lightDescent && !rushFuse) {
    yield* c.clearAll();
    yield* c.finish();
  } else yield* wait(() => p.state === 'finished', 'take the exit without the prize', { moveX: 1 });
  return { id: r.id, state: p.state, gemEarned: p.gemEarned, totalCrates: l.totalCrates, cratesBroken: p.cratesBroken, deaths: p.totalDeaths - deaths };
}
