import { puzzleControls } from './puzzle-controls.mjs';

/** Controller samples only, shared by the native and browser journeys. */
export function* runSkystreamBonus(r, { earlySpin = false, lowLine = false } = {}) {
  const c = puzzleControls(r), { p, l, islands } = r, deaths = p.totalDeaths, gem = p.gemEarned;
  const named = name => l.crates.filter(b => r.source.components[b.mesh.userData.editorIdx]?.nm === name);
  const [pearl, eye, life] = ['Pearl takeoff', 'Cloud eye switch', 'Cloud eye life'].map(c.crateNamed);
  const line = named('Heavenfall line');
  const catchBoxes = named('Heavenfall catch');
  const at = (x, y) => [x, y, 0];

  function* crossing(i) {
    const from = islands[i], to = islands[i + 1];
    yield* c.walk(at(from.right - .65, from.top), from.name + ' takeoff');
    yield* c.hop(at(to.left + .9, to.top), 'Cloud gap ' + (i + 1));
  }
  function* jump() {
    yield* c.charge();
    yield* c.tick({ jumpReleased: true });
  }
  function* doubleSpin(moveX) {
    yield* c.tick({ moveX, jumpHeld: true, spinHeld: true });
    yield* c.tick({ moveX, jumpReleased: true, spinHeld: true });
  }
  function* sweep(name) {
    for (const box of named(name)) if (box.alive) yield* c.hit(box, name);
  }
  function* stomp(box, label) {
    const target = at(box.mesh.position.x, box.box.max.y);
    yield* c.until(() => box.bang ? box.bangUsed : !box.alive, () => c.steer(target), { label, limit: 100 });
    c.check(p.vVel > 12 && !p.grounded, label + ' must give a rebound');
    r.report.evidence.push({ action: label, ...c.pose(), credit: p.cratesBroken });
  }

  yield* c.stepFor(24);
  c.check(p.grounded && life.pending && line.every(b => b.pending), 'Fresh cloud route');
  yield* sweep('Cloudhead trio');
  yield* crossing(0);
  yield* jump();
  yield* stomp(pearl, 'Pearl takeoff');
  yield* c.until(() => p.grounded, () => ({ ...c.steer(at(13.6, islands[1].top)), spinHeld: p.pos.x > 8.85 }),
    { label: 'Spin through the Pearl arc', limit: 110 });
  c.check(named('Pearl arc').every(b => !b.alive), 'Collect the Pearl arc');
  if (lowLine) {
    yield* jump();
    yield* c.until(() => p.grounded, () => c.steer(at(eye.mesh.position.x + (p.pos.y >= eye.box.min.y - 1 ? -1.6 : .8), islands[2].top)),
      { label: 'Drop short of the switch', limit: 95 });
    c.check(p.pos.x >= islands[2].left && p.pos.x < islands[2].right, 'Land below the shortcut');
    yield* c.stepFor(25);
    yield* c.walk(at(eye.mesh.position.x, islands[2].top), 'Stand under the switch');
    yield* jump();
    yield* c.until(() => p.vVel < 1.7, {}, { label: 'Jump from the low bank' });
    yield* doubleSpin(0);
    yield* c.until(() => p.grounded, { spinHeld: true }, { label: 'Try the switch from below' });
    c.check(!eye.bangUsed && life.pending && line.every(b => b.pending), 'Low double jump cannot activate the flight');
    yield* crossing(2);
  } else {
    yield* c.walk(at(islands[1].right - .6, islands[1].top), 'Cloud eye takeoff');
    yield* jump();
    yield* stomp(eye, 'Land on the Cloud eye switch');
    c.check(!life.pending && line.every(b => !b.pending), 'First landing reveals the whole flight');
    if (earlySpin) {
      yield* c.until(() => !life.alive, () => ({ ...c.steer(at(life.mesh.position.x, islands[2].top)), spinHeld: p.pos.x > life.mesh.position.x - .55 }),
        { label: 'Spend the life early', limit: 140 });
      c.check(p.vVel < 0, 'No rebound when the spin breaks the life');
      yield* doubleSpin(1);
      yield* c.until(() => p.grounded, { moveX: 1, spinHeld: true }, { label: 'Try to save the glide without a rebound' });
      c.check(line.every(b => b.alive), 'The double jump alone misses the falling line');
      c.check(p.pos.x > islands[3].left && p.pos.x < islands[3].right, 'The next bank catches the missed glide');
    } else {
      yield* stomp(life, 'Bounce from the life');
      // Start the spin with the double jump, before the rider's head
      // reaches the leading edge of the first box.
      yield* c.until(() => p.vVel < 1.7, { moveX: 1 }, { label: 'Rise from the life' });
      yield* doubleSpin(1);
      yield* c.until(() => !p.spinning && p.vVel < -8, { moveX: 1, spinHeld: true }, { label: 'Spin through Heavenfall', limit: 145 });
      yield* c.until(() => p.pos.x > catchBoxes[1].mesh.position.x - .85, { moveX: 1 }, { label: 'Above the catch', limit: 30 });
      yield* c.tick({ grabHeld: true });
      yield* c.until(() => p.grounded, {}, { label: 'Dive into the catch', limit: 120 });
      c.check(line.every(b => !b.alive), 'Collect the entire descending line in flight');
      c.check(p.pos.x > islands[3].left && p.pos.x < islands[3].right, 'Land on Heavenfall');
    }
  }
  yield* sweep('Heavenfall catch');
  yield* crossing(3);
  yield* c.walk(at(islands[4].right - .6, islands[4].top), 'Last flight takeoff');
  const bank = at(islands[5].left + 2.2, islands[5].top);
  yield* jump();
  yield* c.until(() => p.grounded, () => ({ ...c.steer(bank), spinHeld: true }), { label: 'Last flight spin', limit: 145 });
  c.check(p.pos.x > islands[5].left, 'Clear the last flight');
  if (lowLine || earlySpin) {
    yield* c.until(() => p.state === 'finished', { moveX: 1 }, { label: 'Low route to gate', limit: 300 });
    c.check(p.cratesBroken < l.totalCrates && p.gemEarned === gem, 'Low route keeps missed boxes unbanked');
  } else {
    yield* c.clearAll('All cloud rewards');
    yield* c.finish('Cloud return gate', { limit: 300 });
  }
  c.check(p.totalDeaths === deaths, 'Cloud route must not hide a restart');
  return { cratesBroken: p.cratesBroken, totalCrates: l.totalCrates, deaths: p.totalDeaths - deaths };
}
