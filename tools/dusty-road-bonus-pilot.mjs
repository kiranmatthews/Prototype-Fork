import { puzzleControls } from './puzzle-controls.mjs';

function* enterYard(c) {
  yield* c.stepFor(20);
  yield* c.hit(c.crateNamed('Trail supplies · tier 1'), 'open the trail supplies');
  yield* c.walk([-.2, .3, 0], 'trail lip');
  yield* c.hop([4.8, 0, 0], 'drop into the loading yard');
}

/** Drive the same two switches in a standalone room or a live detour. */
export function* runCactusCache(r) {
  const c = puzzleControls(r), { p, l } = r, deaths = p.totalDeaths;
  const arrow = c.crateNamed('Hoist · arrow'), lift = c.crateNamed('Hoist · lift switch');
  const dispatch = c.crateNamed('Freight switch');
  const steps = l.crates.filter(b => b.wasOutline && b.mesh.position.x < dispatch.mesh.position.x);
  const freight = l.crates.filter(b => b.wasOutline && b.mesh.position.x > dispatch.mesh.position.x);
  const sealed = () => freight.length > 0 && freight.every(b => b.pending);
  yield* enterYard(c);
  c.check(steps.length && steps.every(b => b.pending) && sealed(), 'crates active before their switch');

  const x = arrow.mesh.position.x;
  yield* c.walk([x - 1.7, 0, 0], 'preserve the arrow');
  yield* c.charge();
  yield* c.tick({ jumpReleased: true });
  yield* c.until(() => lift.bangUsed, () => ({ ...c.steer([x, 0, 0]), jumpHeld: true, spinHeld: p.pos.y > 7 }), { label: 'bounce and spin at the top of the fruit trail', limit: 140 });
  c.check(arrow.alive && steps.every(b => !b.pending) && sealed(), 'the lift must reveal only the steps');
  yield* c.until(() => p.grounded, () => c.steer([x - 2, 0, 0]), { label: 'land beside the hoist', limit: 180 });
  yield* c.stepFor(20);
  yield* c.hit(arrow, 'dismantle the hoist');
  yield* c.walk([11.5, 0, 0], 'approach the steps');
  for (const step of steps.filter(b => b.metal)) {
    yield* c.hop([step.mesh.position.x, step.box.max.y, 0], 'spin the load and land on the steel', { airButtons: { spinHeld: true } });
  }
  c.check(steps.every(b => b.alive === !!b.metal), 'each step should retain only the steel');
  const deck = r.source.components.find(c => c.nm === 'High line · loading trestle');
  const landing = [deck.p[0] - deck.s[0] / 2 + 1, deck.p[1] + deck.s[1] / 2, 0];
  yield* c.charge();
  yield* c.tick({ jumpReleased: true });
  yield* c.until(() => p.vVel < .65, {}, { label: 'rise above the last steel step', limit: 60 });
  yield* c.tick({ jumpHeld: true });
  yield* c.tick({ jumpReleased: true });
  yield* c.until(() => p.grounded, () => c.steer(landing), { label: 'double jump to the trestle', limit: 120 });
  c.check(Math.abs(p.pos.y - landing[1]) < .05, 'missed the timber deck');

  const grind = () => {
    const lean = p.balance + p.balanceVel * .12;
    return { moveX: p.state !== 'grind' ? 1 : Math.abs(lean) < .05 ? 0 : -Math.sign(lean), grindHeld: true };
  };
  yield* c.until(() => p.pos.x >= 32, { moveX: 1 }, { label: 'run to the brass rail', limit: 180 });
  yield* c.until(() => p.state === 'grind', grind, { label: 'catch the freight rail', limit: 90 });
  c.check(!dispatch.bangUsed && sealed(), 'freight loaded before grinding the switch');
  yield* c.until(() => dispatch.bangUsed, grind, { label: 'grind through the freight switch', limit: 180 });
  c.check(p.state === 'grind' && freight.every(b => !b.pending && b.alive), 'switch missed its load');
  yield* c.until(() => freight.every(b => !b.alive), grind, { label: 'ride through the new load', limit: 200 });
  c.check(p.state === 'grind', 'left the rail before collecting its last crate');
  yield* c.until(() => p.grounded && p.state !== 'grind', grind, { label: 'land on the rollout', limit: 150 });
  yield* c.until(() => p.state === 'finished', { moveX: 1 }, { label: 'collect the roadside stacks and cross the gate', limit: 350 });
  c.check(p.cratesBroken === l.totalCrates && p.totalDeaths === deaths, 'incomplete freight delivery');
  c.check(p.gemEarned === !p.bonusMode, 'incorrect gem credit');
  return { id: r.id, state: p.state, cratesBroken: p.cratesBroken, totalCrates: l.totalCrates, deaths: p.totalDeaths - deaths, gemEarned: p.gemEarned };
}

// A charged crouch jump gets much higher than the ordinary hop. Include
// the second jump and the full spin reach when trying each switch.
function* tryFromBelow(c, p, label) {
  yield* c.charge(26, { grabHeld: true });
  yield* c.tick({ jumpReleased: true });
  yield* c.until(() => p.vVel < .65, {}, { label: 'crouch jump apex', limit: 90 });
  yield* c.tick({ jumpHeld: true });
  yield* c.tick({ jumpReleased: true });
  yield* c.until(() => p.grounded, { spinHeld: true }, { label, limit: 120 });
}

export function* runDryWash(r) {
  const c = puzzleControls(r), { p, l } = r, deaths = p.totalDeaths;
  yield* enterYard(c);
  const top = c.crateNamed('Hoist · arrow'), base = c.crateNamed('Hoist · base');
  const x = top.mesh.position.x;
  yield* c.hit(base, 'spin the arrow before bouncing');
  c.check(!top.alive && !base.alive, 'the stack is still available');
  yield* c.walk([x, 0, 0], 'stand under the switch');
  yield* tryFromBelow(c, p, 'try the lift switch without its arrow');
  c.check(!l.crates.some(b => b.bangUsed) && c.crateNamed('Trestle step 1').pending, 'floor jump bypassed the lift');
  const freightSwitch = c.crateNamed('Freight switch');
  for (const [edge, y] of [[23, -2.75], [34, -3.6], [44, -3.6], [52, -3.6]]) {
    yield* c.walk([edge-1, p.pos.y, 0], 'walk the lower road');
    if (Math.abs(edge - freightSwitch.mesh.position.x) < 2) {
      yield* tryFromBelow(c, p, 'try the freight switch from the wash');
      c.check(!freightSwitch.bangUsed, 'wash jump bypassed the high line');
    }
    yield* c.hop([edge+3.8, y, 0], 'jump to the next bench');
  }
  for (const side of ['near', 'far']) yield* c.hit(c.crateNamed('Lower canyon · ' + side + ' supplies · tier 1'), 'open the roadside supplies');
  yield* c.until(() => p.state === 'finished', { moveX: 1 }, { label: 'finish by the wash', limit: 300 });
  c.check(!p.gemEarned && p.cratesBroken < l.totalCrates && deaths === p.totalDeaths, 'lower road granted a full clear or hid a death');
  return { state: p.state, cratesBroken: p.cratesBroken, totalCrates: l.totalCrates, deaths: p.totalDeaths - deaths };
}
