// Riders for the fight with Hank Haywire: a thumb each, with a reaction time, a habit of holding on too long, and wrong guesses. They
// read the fight as a player reads the screen (what is red and on which side, where the green is, what lies on the road) and never
// before they could have seen it. Nothing here knows how the fight is made: `fight` is `boss.fight`.

const DEG = 180 / Math.PI;

/** A seeded random: the same rider every time. */
export function dice(seed) {
  let s = seed >>> 0; const next = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 2 ** 32; };
  return { next, bell: () => { let sum = 0; for (let i = 0; i < 6; i++) sum += next(); return (sum - 3) / .7071; } };
}

/** `react`: from a thing showing to his thumb (s), and how much that varies. `over`: how much longer than that he keeps the stick over after the swing has
 * turned. `rock`: how likely he is, falling back, to push the other way (which is the pump); else he goes on holding. `wrong`: how often his first
 * guess is the wrong side, and how long before he sees it. `jump`: how early he goes for the wire (s), how much that varies, how long he keeps the
 * button; `knows`: how often he thinks of it at all; `pops`: how often he jumps off a ramp; `haul`: where in his swing he goes for it to get over the side of
 * the tyre (deg, short of the bottom or past it: the wire has taught him the bottom, and practice a little sooner). */
export const HANDS = {
  good: { react: .20, vary: .04, over: -.05, late: .05, rock: 1, wrong: .03, fix: .3, jump: [.40, .05, .60], knows: 1, pops: .95, haul: -30 },
  learned: { react: .30, vary: .05, over: .15, late: .10, rock: .9, wrong: .12, fix: .4, jump: [.42, .09, .50], knows: .95, pops: .6, haul: -12 },
  novice: { react: .30, vary: .05, over: .28, late: .12, rock: .5, wrong: 1 / 3, fix: .42, jump: [.42, .14, .35], knows: .8, pops: .25, haul: 0 },
  // one who never finds the pump: he holds the stick where he wants to be, and that is all
  stubborn: { react: .30, vary: .05, over: .28, late: .12, rock: 0, wrong: 1 / 3, fix: .42, jump: [.42, .14, .35], knows: .8, pops: .1, haul: 0 },
  poor: { react: .45, vary: .12, over: .40, late: .20, rock: .3, wrong: 1 / 3, fix: .8, jump: [.45, .20, .25], knows: .65, pops: .1, haul: 6 },
};

/** One of HANDS (or a hand of one's own), or: `idle`, who does nothing; `hugger`, who holds one side for good; `masher`, who does everything. `without`: 'swing' (he never touches the stick)
 * or 'jump'. `tilt`: how much of the stick gets through (.71 is a key held forward with it). `tap`: he has the habit of tapping Jump, so often (s). `hop`: and of hopping along the road. Give it the fight and the time; it gives back the stick and the buttons. */
export function pilot(kind, seed = 1, { without = '', tilt = 1, tap = 0, hop = false } = {}) {
  const { next, bell } = dice(seed), hand = typeof kind === 'object' ? kind : HANDS[kind] ?? HANDS.novice, seen = new Set();
  let stick = 0, queue = [], mode = 'idle', side = 1, last = 0, still = 0, patience = 1.1 + .4 * next();
  let green = null, from = 1e9, till = -1, spin = 0, lump = null, over = null, flew = false, low = null, burnt = 0, atWire = false, tripped = false;
  const after = () => Math.max(.1, hand.react + hand.vary * bell()), at = (t, u) => { queue = queue.filter(e => e.t < t); queue.push({ t, u }); };
  const flee = (t, red) => {
    mode = 'hold'; side = -red; const when = t + after();
    if (next() < hand.wrong) { at(when, red); queue.push({ t: when + hand.fix + .1 * bell(), u: -red }); } else at(when, -red);
  };
  const go = (t, to) => { mode = 'swing'; side = to; at(t + after(), to); still = 0; };
  const thumb = (t, w) => {
    while (queue.length && t >= queue[0].t) stick = queue.shift().u;
    const way = Math.abs(w) > .12 ? Math.sign(w) : 0;
    if (way && way !== last) {
      if (last && mode === 'swing') { still = 0; if (next() < hand.rock) queue.push({ t: t + Math.max(.03, hand.react + hand.over + hand.late * bell()), u: way }); }
      last = way;
    }
    // (hanging nearly still, and nothing comes of it: after about a second he tries the other way, if he is the kind that does)
    if (mode === 'swing') {
      still = Math.abs(w) < .5 ? still + 1 / 60 : Math.max(0, still - 1 / 30);
      if (still > patience) { still = 0; patience = .8 + .6 * next(); if (next() < hand.rock) at(t + .02, -(stick || side || 1)); }
    }
    return stick;
  };
  return (fight, t) => {
    const r = fight.rider, angle = (r.angle - Math.round(r.angle / (2 * Math.PI)) * 2 * Math.PI) * DEG;
    // (whoever has been caught by the wire thinks of Jump a little more surely the next time)
    if (atWire && !r.alive || tripped && !fight.reds.some(red => red.cold)) burnt++; atWire = r.alive && fight.beat === 'wire'; tripped = r.alive && fight.reds.some(red => red.cold);
    if (!r.alive) { seen.clear(); green = null; stick = 0; queue = []; mode = 'idle'; till = -1; from = 1e9; lump = low = null; return { stick: 0, jump: false, spin: false }; }
    if (kind === 'idle') return { stick: 0, jump: false, spin: false };
    if (kind === 'hugger') return { stick: 1, jump: false, spin: false };
    if (kind === 'masher') return { stick: Math.sign(Math.sin(t * 9)), jump: Math.sin(t * 13) > 0, spin: Math.sin(t * 11) > 0 };
    if (r.flying && !flew && !fight.reds.length) mode = 'swing'; flew = r.flying;
    for (const red of fight.reds) if (!seen.has(red)) {
      seen.add(red);
      if (red.shape !== 'low') { flee(t, red.side); continue; }
      // (the wire: it hangs there till it comes, and he goes by how near it is)
      if (next() < Math.min(1, hand.knows + burnt * .2)) low = { red, near: Math.max(.12, hand.jump[0] + hand.jump[1] * bell()), after: t + after() }; mode = 'swing';
    }
    if (low && low.red.left <= low.near && t >= low.after) { from = t; till = t + low.near + hand.jump[2]; low = null; }
    if (fight.green && fight.green !== green) { green = fight.green; go(t, green.side); over = null; } if (!fight.green) green = null;
    let jump = t >= from && t < till;
    // (over the side of the tyre: hauled up on the way out to it)
    if (fight.green?.on === 'tyre') { const s = fight.green.side; if (r.spin * s > .3 && angle * s > hand.haul && angle * s < 60) { over ??= t + after() * .5; if (t >= over) jump = true; } else if (r.spin * s < 0) over = null; }
    if (!r.flying) {
      for (const one of fight.lumps) {
        const pace = r.pace + (one.kind === 'bale' ? 4 : 0); if (one.z > -1 || one === lump || one.z < -pace / 2) continue;
        lump = one; if (next() < (one.kind === 'ramp' ? hand.pops : hand.knows)) { const off = -one.z / pace - (one.kind === 'ramp' ? .02 + .06 * bell() : .28 + .09 * bell()); from = t + Math.max(0, off - .35); till = t + off; }
      }
      for (const crow of fight.crows) if (crow.mode === 'skim' && crow.z > -9 && crow.z < -6 && Math.abs(crow.x - r.x) < 1.6 && next() < .5 && till < t) { if (kind === 'good' || next() < .5) spin = t + .22 + .1 * bell(); else { from = t; till = t + .12 + .05 * bell(); } }
      jump = t >= from && t < till;
    }
    const u = thumb(t, r.spin);
    if (tap && r.flying) jump = t % tap < .12; if (hop && !r.flying) jump = t % .83 < .4;
    return { stick: tilt * (without === 'swing' ? 0 : r.flying ? u : fight.lumps.length || fight.beat === 'skims' ? 0 : u), jump: jump && without !== 'jump', spin: t >= spin && t < spin + .3 };
  };
}
