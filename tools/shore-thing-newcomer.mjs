// The one Shore Thing is for: somebody who has never played anything. They push on, and otherwise do what the friend says, a second
// later and clumsily: a tap comes early or late or is held, a hold is let go of too soon. `literal`: a button they were told to hold
// stays down until they are told to let go of it. Used by test-shore-thing.mjs.
const LEAP = 'leap', FLIP = 'flip', GRAB = 'grab';

export function newcomer({ course: C, place }, seed, { literal = false } = {}) {
  const S = C.SHORE, B = C.BEACH, A = C.GARDEN, L = -C.LINE, SAIL = (S.sail[0] + S.sail[1]) / 2, RAMPS = [...A.ramps, A.last];
  let s = 104729 * seed + 11; const rnd = () => (s = (s * 48271) % 2147483647) / 2147483647, between = (a, b) => a + rnd() * (b - a);
  const reaction = () => between(.35, 1.1), tap = () => between(.06, .2);
  /** What they have been told and not done yet. */
  const m = {};
  let v, p, plan = [], heard = 0;

  // ---- what the hands can do -----------------------------------------------------------------------------------------
  /** Presses to come: [after how long, the button, for how long]. */
  const press = (...list) => { if (m.holds && list.some(([, button]) => button === 'jump')) m.holds = null; plan = list.map(([after, button, long]) => ({ from: v.t + after, button, till: v.t + after + long })); };
  const once = (button, long = tap) => () => press([reaction(), button, long()]);
  const twice = () => { const a = tap(); press([.02, 'jump', a], [a + between(.12, .55), 'jump', tap()]); };
  const slam = () => { const a = tap(); press([.02, 'jump', a], [a + between(.1, .6), 'grab', between(.08, .3)]); };
  const hammer = () => { const n = 3 + Math.floor(rnd() * 4), gap = between(.11, .3); press(...Array.from({ length: n }, (_, i) => [i * gap, 'jump', gap * between(.35, .6)])); };
  const hold = () => { const from = v.t + reaction(); m.holds = { from, till: from + (literal ? 30 : between(1, 8)) }; };
  const letGo = () => { if (m.holds) m.holds.till = Math.min(m.holds.till, v.t + between(.5, 1.6)); };
  const soon = what => () => { m.next = { at: v.t + reaction(), what }; };
  const lipTap = () => { m.knows = true; m.drop = v.t + between(.5, 1.5); };

  // ---- what they make of what they hear ------------------------------------------------------------------------------
  const DOES = {}, on = (ids, what) => { for (const id of ids.split(' ')) DOES[id] = what; };
  on('hop.ask', () => { m.hopAt = B.log; }); on('ledge.first', () => { m.hopAt = B.ledge; }); on('hop.nudge hop.bump jump.move ledge.nudge ledge.nudge2 ledge.up ledge.push ledge.close', once('jump'));
  on('spin.ask spin.know', () => { m.spinAt = B.boxes; }); on('crab.ask', () => { m.spinAt = B.crab; }); on('spin.bump spin.nudge spin.box spin.button spin.close crab.bump crab.nudge', once('spin'));
  on('double.ask', () => { m.twiceAt = S.fence; }); on('wall.ask', () => { m.twiceAt = S.high; }); on('double.tall double.one double.one2 double.quick double.sooner double.push double.again double.nudge bet.ask bet.nudge', soon(twice));
  on('slam.ask', () => { m.slamAt = S.lid; }); on('sail.ask', () => { m.slamAt = SAIL; });
  on('slam.air slam.now slam.together slam.nudge slam.wall slam.on slam.spun sail.nudge sail.low sail.again', () => { soon(slam)(); m.stay = v.t + 2.5; }); on('sail.steer', () => { m.steer = v.t + between(.15, .5); });
  on('mount.ask mount.nudge mount.short mount.longer mount.hold mount.push mount.up mount.again mount.walks mount.top garden.mount garden.nudge spine.foot', hold); on('cruise.ask cruise.off cruise.again cruise.up cruise.free', letGo);
  on('off.ask', once('grab', () => between(.3, 1.3))); on('off.nudge off.hold off.back', once('grab', () => between(.7, 1.8)));
  on('grind.ask grind.more grind.next steps.ask', once('grind', () => between(1.5, 4))); on('grind.hold grind.nudge grind.landed grind.keep steps.nudge', once('grind', () => between(2, 5)));
  on('drop.nudge drop.nudge2', once('jump')); on('spine.ask out.ask out.near pools.ask pools.tap pools.far spine.tap spine.push spine.early spine.late spine.again spine.quick spine.carry spine.near', lipTap);
  // ("Now!" is for the thumb, whichever of the two walls it is about: at the high one they are in the middle of hammering already)
  on('spine.now', () => { if (!m.hammers) press([between(.18, .5), 'jump', tap()]); });
  on('home.fast', () => { m.fast = true; }); on('eject.ask', () => { m.hammerAt = S.high - between(3, 13); m.hammers = true; }); on('eject.nudge eject.count eject.here eject.soon', soon(hammer)); on('eject.yes turn2.ask turn2.up', () => { m.hammers = false; });
  on('turn.ask turn.right turn.nudge', () => { m.right = true; }); on('turn2.ask turn2.up', () => { m.hammers = false; m.up = v.t + reaction(); });
  on('garden.steer', () => { m.sway = [v.t + reaction(), v.t + 4]; });
  on('ramp.ask ramp.again ramp.flat ramp.held', () => { m.ramp = LEAP; }); on('flip.ask flip.again flip.late', () => { m.ramp = FLIP; }); on('grab.ask grab.again grab.late', () => { m.ramp = GRAB; }); on('trick.any last.ask', () => { m.ramp = rnd() < .5 ? FLIP : GRAB; });
  on('fly.now', () => { if (m.pump) m.pump.till = Math.min(m.pump.till, v.t + between(.12, .4)); });
  // (a hand is offered: they let go of everything and watch, for a while)
  on('offer offer2 offer3 offer4', () => { m.watch = { from: v.t + between(.6, 1.2), left: 9 }; });

  return now => {
    v = now; p = v.p; const { t } = v;
    for (; heard < v.lines.length; heard++) DOES[v.lines[heard].id]?.();
    const x = p.pos.x, z = -p.pos.z, d = z - L, u = x - A.x, side = place(p.pos).sideways, garden = x > S.end, onFoot = !p.freeSkate;
    if (m.watch) { if (t > m.watch.from && (m.watch.left -= v.dt) > 0 && (v.brain.offered || v.brain.driving)) return {}; if (t > m.watch.from + 1) m.watch = null; }
    const out = garden ? intoTheScreen() : side || z > L - 4 && (m.right || p.speed < 1) ? { moveX: 1 } : upTheBeach();
    if (m.next && t > m.next.at && (p.grounded || t > m.next.at + 1.5)) { m.next.what(); m.next = null; }
    /** Somewhere before the place it is about, sooner or later. */
    const reached = (key, left, a, b) => m[key] && left < (m[`${key}Lead`] ??= between(a, b)) && (m[key] = m[`${key}Lead`] = null, true);
    if (!side && !garden) {
      if (reached('hopAt', m.hopAt - z, .6, 4.5)) press([0, 'jump', tap()]);
      if (reached('spinAt', m.spinAt - z, .8, 4.5)) press([0, 'spin', tap()]);
    }
    // the ones nobody tells them about any more: they have seen what a log is
    const step = !side && !garden && z > B.log + 2 ? [B.log2, ...B.steps].find(q => q > z) - z : side && x < S.hop ? S.hop - x : NaN;
    if (step < (m.stepLead ??= between(1, 3)) && !plan.length && p.grounded) { press([0, 'jump', tap()]); m.stepLead = null; }
    if (side) alongTheShore();
    if (m.holds && t > m.holds.from) { if (t < m.holds.till) out.jumpHeld = true; else m.holds = null; }
    const end = garden ? RAMPS.find(e => d < e + 2 && d > e - 26) : undefined;
    const wanted = m.ramp;
    if (end && !onFoot && reached('ramp', end - d, 10, 24)) { m.pump = { from: t, till: t + (end - d) / Math.max(10, p.speed * 1.2) + between(-.35, .3) }; m.trick = wanted; }
    if (m.pump) { if (t > m.pump.from && t < m.pump.till) out.jumpHeld = true; else if (t >= m.pump.till) m.pump = null; }
    if (m.trick && garden && p.state === 'air' && !p.vertAir) { if (m.trick === FLIP) press([between(.08, .7), 'spin', tap()]); if (m.trick === GRAB) press([between(.08, .5), 'grab', between(.15, 1.1)]); m.trick = null; }
    if (p.coachRider.perched) { // on the edge of a pool: it takes a tap, told or not
      if (m.drop && t > m.drop) { press([0, 'jump', tap()]); m.drop = null; }
      if (!m.drop && !plan.length && (m.waits = (m.waits ?? 0) + v.dt) > 4) { press([0, 'jump', tap()]); m.waits = 0; }
    }
    // (once they know there is something up there they try it by themselves, too)
    if (p.vertAir && !m.up2 && m.knows && !plan.length && rnd() < .6) press([between(.05, .9), 'jump', tap()]); m.up2 = p.vertAir;
    if (p.state === 'grind' && Math.abs(p.balance) > .45 && v.lines.some(l => l.id.includes('lean'))) { if (t - (m.tips ??= t) > .3) { out.moveX = -Math.sign(p.balance); out.moveY = 0; } } else m.tips = null;
    plan = plan.filter(q => q.till > t); for (const q of plan) if (t >= q.from) out[`${q.button}Held`] = true;
    return out;

    function upTheBeach() {
      const [a, b] = B.rocks, aim = (z > 2 && z < a + 1.6 ? 4.8 : z >= a + 1.6 && z < b + 1.6 ? -4.8 : z < B.boxes - 9 ? -4.8 * Math.max(0, 1 - (z - b) / 16) : 0) + Math.sin(t * .7 + seed) * 1.6;
      return { moveX: Math.max(-1, Math.min(1, (aim - x) * .45)), moveY: 1 };
    }
    function alongTheShore() {
      if (reached('twiceAt', m.twiceAt - x, .8, 5)) twice();
      if (m.slamAt && m.slamAt - x < .6) { out.moveX = 0; m.next ??= { at: t + between(.2, 1), what: slam }; m.slamAt = null; m.stay = t + 1.8; }
      const pit = x < S.step ? S.lid : SAIL; if (m.stay > t && Math.abs(pit - x) < 4 && onFoot) out.moveX = Math.abs(pit - x) > .8 ? Math.sign(pit - x) : 0;
      // flung up by the trampoline they wait to see what happens, until they are told to push
      if (x > S.sail[0] - .3 && x < S.sail[1] && p.pos.y > S.sailY + 3 && onFoot) out.moveX = m.steer && t > m.steer ? 1 : 0; else if (p.grounded) m.steer = null;
      if (m.fast && x > S.down[0] - between(0, 25)) { m.pump = { from: t + reaction() * .6, till: t + between(1.2, 4.5) }; m.fast = null; }
      if (m.hammerAt && x > m.hammerAt) { hammer(); m.hammerAt = null; }
    }
    function intoTheScreen() {
      const go = d > 5 || m.up < t, way = { moveX: d < A.start - 6 && !(m.up < t) ? 1 : 0, moveY: go ? 1 : 0 };
      if (d <= A.start) return way;
      way.moveX = Math.sin(t * .9 + seed) * .35 - u * .08; if (m.sway && t > m.sway[0] && t < m.sway[1]) way.moveX = Math.sign(Math.sin(t * 3));
      for (const [i, pile] of A.piles.entries()) if (rnd() < .5 && d > pile - 20 && d < pile) way.moveX = i ? -.4 : .4;
      return way;
    }
  };
}
