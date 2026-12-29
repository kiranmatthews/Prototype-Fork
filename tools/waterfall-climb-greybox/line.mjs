import { FALLS, MILL, UPPER, CROWN, LOCK, FOUNTAIN, frame, project } from './course.mjs';

// Distances in leap() name the take-off edge. The stick follows the live platform
// positions. A missed ferry comes round again on its own clock.
const clamp = (n, max = 1) => Math.min(max, Math.max(-max, n));
const val = v => typeof v === 'function' ? v() : v;

function* play(p, l, { from = 1, all = false, board = false, keys = false, high = false, late = 0, entry = 0, mark = () => {} } = {}) {
  // Read positions in metres along and across the same bends as the water.
  // Only the actual projected position advances the pilot. On the turning
  // aprons a held Up is north, not down the river, so roll the stick too.
  let origin = 0;
  let pos = project(p.pos.x, p.pos.z, 0, -12, FOUNTAIN + 412);
  const locate = () => {
    if (pos.x !== p.pos.x || pos.z !== p.pos.z) {
      pos = { ...project(p.pos.x, p.pos.z, pos.d), x: p.pos.x, z: p.pos.z };
    }
    return pos;
  };
  const s = () => locate().d - origin, u = () => locate().u;
  const drift = () => {
    const { tx, tz } = frame(locate().d);
    return -tz * p.lastVelX + tx * p.lastVelZ;
  };
  const stick = (a, b = 0) => {
    const scale = 1 / Math.max(1, Math.hypot(a, b));
    const zone = l.zoneAt(p.pos.x, p.pos.z);
    if (!zone) return { x: b * scale, y: a * scale };
    if (zone.dir === 'E') return { x: a * scale, y: -b * scale };
    const { tx, tz } = frame(locate().d);
    return { x: (tx * a - tz * b) * scale, y: -(tz * a + tx * b) * scale };
  };
  const go = (v = 0) => stick(1, clamp((val(v) - u()) * .65, .75));
  const aim = (a, b) => stick((val(a) - s()) * .68, (val(b) - u()) * .68);
  function* until(test, input, max = 390) {
    for (let i = 0; i < max; i++) { if (test(i)) return; yield input(i); }
    throw Error('Timed out at ' + s().toFixed(2));
  }
  function* run(a, b = 0) {
    yield* until(() => s() >= val(a), () => go(b), 1050);
  }
  function* stop(a, b = 0) {
    yield* until(() => Math.hypot(s() - val(a), u() - val(b)) < .32 && Math.abs(p.speed) < 1, () => aim(a, b));
  }
  function* leap(edge, b = 0, exit = b, { twice, spin, held = 5 } = {}) {
    yield* run(() => val(edge) - .85 - .15 * held, b);
    for (let i = 0; i < held + late; i++) yield { ...go(b), jump: true };
    yield go(exit);
    yield* until(i => i > 2 && p.grounded, i => ({
      ...go(exit), jump: !!twice && i >= 19 && i < 22, spin: !!spin && i >= 6 && i < 10,
    }), 420);
  }
  // Re-press Jump on the way down and carry it through contact. Spin at the
  // height of the cargo, or, at the eye, turn back towards the balcony.
  function* boost(edge, flower, cargo, returnTo) {
    const launch = p.trampolineLaunchId;
    yield* run(edge - 1.75);
    for (let i = 0; i < 6; i++) yield { ...go(), jump: true };
    yield* until(() => p.trampolineLaunchId !== launch, i => ({
      ...aim(flower, 0), jump: i >= 13,
    }), 150);
    let spun = false;
    yield* until(() => p.grounded, () => {
      const spin = !spun && cargo && p.pos.y > cargo - 2.65;
      if (spin) spun = true;
      return { ...(returnTo ? aim(returnTo, 0) : go()), spin };
    }, 240);
  }
  // Step off the main line and steer in the air, e.g. from a passing leaf to an islet.
  function* hop(a, b, twice = true) {
    for (let i = 0; i < 7; i++) yield { ...aim(a, b), jump: true };
    yield* until(i => i > 2 && p.grounded, i => ({
      ...aim(a, b), jump: twice && i >= 19 && i < 23,
      spin: i > (twice ? 34 : 15) && i < (twice ? 41 : 22),
    }), 160);
  }
  function* crystalClimb() {
    yield* boost(105.5, 111, null, 104.9);
    yield* stop(104.9);
    const bombs = l.crates.filter(c => c.nitro || c.tnt);
    const fuse = bombs.find(c => c.tnt);
    if (!fuse?.alive || bombs.some(c => !c.alive) || p.hasCrystal)
      throw Error('Expected a sealed crystal before lighting the fuse');
    // Stomp the red lid, retreat right on the bounce, then watch the
    // blast walk up the green stack. Keep spin off near the TNT.
    for (let i = 0; i < 7; i++) yield { ...aim(100.3, 0), jump: true };
    yield* until(() => fuse.fuse !== undefined, () => aim(100.3, 0), 90);
    yield* until(() => p.grounded && bombs.every(c => !c.alive), () => aim(105, 0));
    const step = l.crates.find(c => c.nitroBang);
    if (!step?.bangUsed) throw Error('TNT did not trip the switch under the Nitro');
    yield* until(() => s() <= 99.1, () => stick(-1));
    yield* until(() => p.state === 'rope', i => ({ ...stick(-1), jump: i < 7 || (i >= 24 && i < 27) }), 80);
    yield* until(() => p.pos.y > 110.42, () => ({ y: 1 }));
    for (let i = 0; i < 7; i++) yield { ...stick(1), jump: true };
    yield* until(() => p.hasCrystal, () => aim(102.4, 0), 140);
    yield* stop(102.4);
  }
  const m = nm => l.movers.find(k => k.mesh.name.endsWith('· ' + nm));
  const ferry = q => project(q.mesh.position.x, q.mesh.position.z, locate().d);
  const along = q => ferry(q).d - origin;
  const across = q => ferry(q).u;
  const approaching = q => {
    const { tx, tz } = frame(ferry(q).d);
    return q.lastDelta.x * tx + q.lastDelta.z * tz < 0;
  };
  const ride = (q, a = 0, b = 0) => aim(along(q) + a, across(q) + b);
  // The centre of each whirlpool is a two-way excursion. Wait on the rock
  // for a passing leaf at the far side to get back into the current.
  function* heart(q, centre, name, direction) {
    yield* until(() => along(q) >= centre - 1.35, () => ride(q));
    yield* hop(centre + .5, 0);
    yield* stop(centre + 1.4);
    yield* until(() => (q = l.movers.find(k => k.mesh.name.includes(name) &&
      along(k) > centre + 5.8 && across(k) * direction < -3 && across(k) * direction > -4.35)), () => ({}));
    yield* hop(centre + 7.4, 0, false);
    return q;
  }
  function* bridge(a, end, b = 0) {
    yield* run(a - 2.2, b);
    yield* until(i => s() > a + 1, i => ({ ...go(b), spin: i % 20 < 5 }));
    yield* leap(end, b);
  }
  // Approach a moving bar from dry stone. Once on the steel, charge a
  // pop, release at the double band and re-press Grind in the next air.
  function* current(upper) {
    const lane = upper ? 0 : 2.15, edge = upper ? 33.5 : 226;
    yield* stop(upper ? 29.6 : 220, lane);
    const first = upper ? 'Salmon · upstream' : 'Kingfisher · first catch';
    const bars = l.movingRails.filter(m => m.rail.object.userData.sourceName?.startsWith(first));
    yield* until(() => bars.some(m => {
      const { x, z } = m.rail.points[0];
      const q = project(x, z, locate().d);
      const distance = upper ? q.d - origin - edge : q.u - lane;
      // Leave room to run up. Vary the start relative to this live bar
      // independently of the clock at which the player reached the ledge.
      const target = (upper ? 3.1 : 4) - entry * Math.abs(m.lastDelta.x);
      return distance >= target && distance < target + .1;
    }), () => ({}));
    yield* run(edge - 1.6, lane);
    for (let i = 0; i < 5 + late; i++) yield { ...go(lane), jump: true };
    yield go(lane);
    let previous;
    for (let bar = 0; bar < (upper ? 3 : 2); bar++) {
      yield* until(() => p.state === 'grind', i => ({ ...(bar ? {} : go(lane)), grind: i >= 9 }), 75);
      const rail = p.grindRail;
      if (!rail?.floating || previous === rail || p.comboMult < bar + 1)
        throw Error('Missed floating rail combo at catch ' + (bar + 1));
      previous = rail;
      const left = () => p.grindDir > 0 ? rail.totalLength - p.grindT : p.grindT;
      yield* until(() => left() < .87, () => ({ jump: true }), 150);
      if (p.grindRail !== rail) throw Error('Washed out on rail ' + (bar + 1));
      if (upper && bar < 2 && !bars.some(m => m.rail.grindable && m.rail.points[0].x > rail.points.at(-1).x &&
        project(m.rail.points[0].x, m.rail.points[0].z, locate().d).d - origin <= 58.7 - 3))
        throw Error('Next upstream rail needs three metres in view before takeoff');
      yield {};
    }
    // Carry the last pop onto the slope before braking for the overlook.
    yield* until(() => p.grounded && (!upper || s() >= 63), () => stick(1), 185);
    yield* until(() => !p.freeSkate, () => ({ grab: true }));
    if (upper) yield* run(88);
  }
  if (from <= 1) {
    mark(1);
    yield* leap(37); yield* leap(46);
    yield* run(63); yield* leap(75, -2);
    if (all) {
      yield* hop(84.2, -10);
      yield* stop(86.3, -9.35);
      const q = m('The pair · in');
      yield* hop(89, () => across(q));
    } else yield* leap(83.35, -1.7, .6);
    yield* leap(92, .6, 0);
  }
  if (from <= 2) {
    mark(2);
    yield* run(106); yield* run(119, all ? -3.8 : -2.5);
    yield* run(133, -3.2);
    const q = m('Bank to bank');
    yield* stop(141, -5);
    yield* until(() => across(q) < -1.2 && q.lastDelta.x * -frame(149.7).tz + q.lastDelta.z * frame(149.7).tx < 0, () => ({}));
    yield* leap(144, -5, () => across(q));
    yield* until(() => across(q) > 3.5, () => ride(q, .35));
    yield* leap(153, () => across(q), 5);
    yield* leap(169, 4, 3.5, { spin: true });
    yield* run(177, 1.8); yield* leap(183, .3, 0);
    yield* leap(197);
  }
  if (from <= 3) {
    mark(3);
    yield* current(false);
    if (all) yield* stop(258, -2.15);
    yield* leap(263, -1.5);
    yield* leap(271.45, -1.5); yield* leap(280, -1.5);
    yield* leap(288, -1.5, -.75);
  }
  if (from <= 4) {
    mark(4);
    yield* bridge(322.65, 333.15);
    yield* run(344); yield* run(351, 1.5);
    yield* leap(362, 3); yield* leap(370.5, 3); yield* leap(378.5, 2.5, 1.7, { spin: true });
  }
  if (from <= 5) {
    mark(5);
    yield* run(395); yield* stop(407);
    let q;
    yield* until(() => (q = l.movers.find(k => k.mesh.name.includes('Clock ') && along(k) < 417.7 && across(k) > 4)), () => ({}));
    yield* leap(410, 0, () => across(q));
    if (all) q = yield* heart(q, 423, 'Clock ', 1);
    yield* until(() => along(q) > 429 && across(q) > -4, () => ride(q, .4));
    yield* leap(() => along(q) + 3.1, () => across(q), 0, { twice: true });
    yield* run(FALLS);
  }
  origin = FALLS;
  if (from <= 6) {
    mark(6);
    yield* leap(50); yield* leap(58.5);
    if (all) yield* boost(84, 89.5, 37.5);
    else yield* leap(84);
  }
  if (from <= 7) {
    mark(7);
    yield* bridge(112.65, 123.05);
    yield* leap(131.6); yield* leap(156); yield* leap(164.7); yield* leap(175.5, 0, 0, { spin: true });
  }
  if (from <= 8) {
    mark(8);
    yield* leap(208); yield* leap(225.4);
    yield* leap(257.4, 0, 0, { spin: true }); yield* leap(267.4, 0, 0, { spin: true });
  }
  if (from <= 9) {
    mark(9);
    yield* run(280);
    origin = MILL;
    yield* leap(306.5); yield* leap(320);
    yield* run(348.7);
    for (let i = 0; i < 6; i++) yield { ...go(), jump: true };
    for (let i = 0; i < 28; i++) yield { ...go(), spin: i < 5 };
    yield* leap(360.1);
  }
  origin = MILL;
  if (from <= 10) {
    mark(10);
    yield* leap(380); yield* run(405);
  }
  origin = UPPER;
  if (from <= 11) {
    mark(11);
    if (board) {
      // Start holding Jump just before the checkpoint. The board comes
      // out between the checkpoint and the first stack. Begin the long
      // carve left while momentum is still carrying the board right.
      if (all) yield* run(11, -.8);
      const second = all ? 4 : 3.65, exit = all ? -5.6 : 5;
      // Keyboard turns use full deflection. Straighten a little earlier.
      const straighten = keys ? .49 : .445;
      yield* until(() => s() > 145, () => {
        const turning = s() >= (all ? 73 : 72);
        const lane = s() < 49 ? -3.6 : turning ? exit : second;
        const lead = all && turning ? straighten : .55;
        return { ...go(lane - lead * drift()), jump: true };
      }, 1200);
      yield* until(() => !p.freeSkate, () => ({ jump: true, grab: true }));
      if (all) yield* stop(157);
    } else {
      yield* run(17); yield* run(25, -3.1); yield* run(44, -3.5); yield* run(62, -3.3);
      yield* run(74, 1.9); yield* run(91, 4.2); yield* run(105, all ? 4.65 : 3.5);
      yield* run(119, all ? -4.6 : 4.6); yield* run(145, all ? -5.5 : 5);
    }
  }
  if (from <= 12) {
    mark(12);
    yield* run(159);
    const q = m(all ? 'Port' : 'Starboard'), side = all ? -4.25 : 4.25;
    yield* stop(166, side);
    yield* until(() => along(q) < 176 && approaching(q), () => ({}));
    yield* leap(169, side);
    yield* until(() => along(q) > 184, () => ride(q, .4));
    yield* leap(() => along(q) + 3.5, side, side, { spin: true });
    yield* run(198, side); yield* leap(206);
    yield* leap(214.05, .4, .85);
  }
  if (from <= 13) {
    mark(13);
    yield* run(238, 1);
    for (const sign of [-1, 1]) {
      const centre = sign < 0 ? 260 : 290, edge = sign < 0 ? 247 : 277.6;
      if (all && sign > 0) yield* stop(275, -3.45);
      yield* stop(edge - 2.85);
      let q;
      yield* until(() => (q = l.movers.find(k => k.mesh.name.includes(sign < 0 ? 'Downstream' : 'Upstream') &&
        along(k) < centre - 5.35 && across(k) * -sign > 4.25)), () => ({}));
      yield* leap(edge, 0, () => across(q));
      if (all) q = yield* heart(q, centre, sign < 0 ? 'Downstream' : 'Upstream', -sign);
      yield* until(() => along(q) > centre + 6 && across(q) * sign < 4, () => ride(q, .3));
      yield* leap(() => along(q) + 3.1, () => across(q), 0, { twice: sign > 0 });
    }
  }
  if (from <= 14) {
    mark(14);
    yield* bridge(325.7, 335.9);
    yield* run(349, -2.6); yield* leap(357, -3.8, -3.6);
    yield* leap(366.4, -3.2, -2.1); yield* leap(381, 2.4, 2.9);
    yield* run(402, 2.7); yield* leap(411, 1.3); yield* leap(419.5, 1, 0);
    yield* run(442);
  }
  origin = CROWN;
  if (from <= 15) {
    mark(15);
    yield* current(true);
  }
  if (from <= 16) {
    mark(16);
    if (all) yield* crystalClimb();
    yield* leap(all ? 105.6 : 105.5); yield* leap(131); yield* leap(146);
  }
  origin = LOCK;
  if (from <= 17) {
    mark(17);
    yield* run(173.75);
    for (let i = 0; i < 6; i++) yield { ...go(), jump: true };
    for (let i = 0; i < 28; i++) yield { ...go(), spin: i < 5 };
    yield* leap(185.2); yield* leap(194.4);
    yield* leap(233.5);
    if (all) yield* boost(247.8, 254, 129.7);
    else yield* leap(247.8);
  }
  origin = FOUNTAIN;
  if (from <= 18) {
    mark(18);
    if (high) {
      yield* run(274.3);
      for (let i = 0; i < 6; i++) yield { ...go(), jump: true };
      yield* until(i => i > 8 && p.grounded, i => ({ ...go(), jump: i >= 12 }), 440);
    } else yield* leap(276);
  }
  if (from <= 19) {
    mark(19);
    if (all) yield* boost(337, 343.3, 172.2);
    else yield* leap(337);
  }
  yield* until(() => p.state === 'finished', () => go(), 600);
}

// The same held-button samples work in the headless controller and a browser.
// Spin on approach, including the dry ground just in front of a lock.
export function* inputs(p, l, options = {}) {
  let frame = 0, nextSpin = 0, spinning = false;
  for (const q of play(p, l, options)) {
    let { x = 0, y = 0, spin = false } = q;
    if (options.keys) {
      const digital = v => Math.abs(v) > .13 ? Math.sign(v) : 0;
      x = digital(x); y = digital(y);
    }
    if (!spin && frame >= nextSpin && p.grounded) {
      spin = l.crates.some(c => c.alive && !c.pending && !c.bangUsed && !c.tnt && !c.nitro && c.box.distanceToPoint(p.pos) < 1.6)
        || l.checkpoints.some(c => !c.active && c.box.distanceToPoint(p.pos) < 1.65)
        || l.enemies.some(e => e.alive && e.spinKill && e.box.distanceToPoint(p.pos) < 2.25);
    }
    if (spin && !spinning) nextSpin = frame + 24;
    spinning = spin;
    frame++;
    const scale = Math.max(1, Math.hypot(x, y));
    yield { moveX: x / scale, moveY: y / scale, jumpHeld: !!q.jump, grindHeld: !!q.grind, spinHeld: !!spin, grabHeld: !!q.grab };
  }
}
