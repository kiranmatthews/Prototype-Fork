// A PILOT FOR KING TIDE. It reads what the fight says of itself (`boss.diagnostics`) and answers with device input only.
// Left alone it is exact. The options make a person of it: what is new to him he sees that much later, and what has to be
// made out later again; what is to be timed he does a little early or late, and now and then badly late; his thumb does not
// push quite where he means it to, and he does not come down quite where he thinks; and now and then he takes a thing for
// something else, for a while or until it is too late.
//
// `without` takes a verb away: a fight that can still be won without it does not need it.

/** How fast he runs, and flies (m/s); a stool's radius; half of him, for what comes along at his feet; and how far in front of the middle of a log he waits in the race (m). */
const RUN = 9, STOOL = 2.4, CORE = .4, FRONT = 1.2;
/** Leave a little room inside the visible ripple when aiming. */
const CROWN = 1.3, NAVEL = 1.5;
/** When a jump is best made, before the thing gets to him (s): the middle of what is survived, as tools/test-king-tide.mjs measures it. */
const BEST = { sand: .3, swell: .3, staff: .3 };
/** Once round with the staff (s), and the rock his throne stands on. */
export const ROUND = .8, HANGS = .62, ROCK = { z: -16.4, r: 4.6, top: 4.8 };

/** A small seeded generator, so that a run can be had again. */
function dice(seed) {
  let a = seed >>> 0 || 1;
  return () => { a = a + 0x6d2b79f5 >>> 0; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

// Two people. The first five of each are the same as they have against the Utu Boys (tools/utu-boys/pilot.mjs), where the one dies 4.0 times
// on the way through and the other 1.4; the rest is what a fight has to add in which he also has to come down on something.
export const AVERAGE = { react: .25, read: .1, sigma: .05, lapse: .03, mix: .05, aim: 13, miss: .8, saves: .45, rash: .08, leads: .5, taps: .3, press: 7 };
export const GOOD = { react: .22, read: .08, sigma: .04, lapse: .02, mix: .02, aim: 9, miss: .45, saves: .8, rash: .03, leads: .8, taps: .15, press: 4 };

/** @typedef {{react?: number, read?: number, sigma?: number, lapse?: number, mix?: number, aim?: number, miss?: number, saves?: number, rash?: number,
 *   leads?: number, taps?: number, press?: number, seed?: number, without?: string, keys?: boolean, glide?: boolean, shift?: number, kind?: string}} Person
 *   react: seconds to answer something new; read: and to make out what it is
 *   sigma: the spread of his timing (s); lapse: how often he is badly late
 *   mix: how often he takes a thing for something else
 *   aim: how far off his thumb is (degrees); miss: and how far from where he means to he comes down (m)
 *   saves: how often a second jump occurs to him when he sees that he will not get there
 *   rash: how often he is off to the next stool before he has looked where it is
 *   leads: how much he allows for the drift of a stool he jumps for (0..1)
 *   taps: how often he taps Jump as he is thrown; press: for how many steps more than he must he holds it, at most
 *   without: 'jump' | 'spin' | 'slam' | 'hop' (he never leaves the stool he is on)
 *   keys: eight ways and no more; glide: he holds Spin in every air
 *   shift, kind: everything of that kind met so much too late (s) */
/** @param {Person} person */
export function makePilot({ react = 0, read = 0, sigma = 0, lapse = 0, mix = 0, aim = 0, miss = 0, saves = 1, rash = 0, leads = 1, taps = 0, press = 0, seed = 1, without = '', keys = false, glide = false, shift = 0, kind = '.' } = {}) {
  const roll = dice(seed), luck = dice(seed * 31 + 7), late = Math.round(react * 60), long = Math.round((react + read) * 60), seen = [];
  const gauss = () => Math.sqrt(-2 * Math.log(1 - roll())) * Math.cos(Math.PI * 2 * roll()), shifted = new RegExp(kind);
  const can = { jump: without !== 'jump', spin: without !== 'spin', hop: without !== 'hop' && without !== 'jump' };
  const slips = new Map(), muddles = new Map();
  /** What his fingers are at, where he is off to, and how this air is going. */
  const m = { clock: 0, tries: 0, dead: false, press: 0, spin: 0, spun: 0, off: 0, offAt: 0, air: 0, doubled: false, saves: true, blind: false, far: false, x: 0, z: 0, hang: 0, to: null, him: false, ledge: false, thrown: 0, wakes: 0, spring: -1, over: 0, tap: -1, serial: 0, threat: null, nut: 0, held: false, rest: 0 };
  /** How far off his timing is for one thing, once and for all (s): late is positive. */
  const slip = key => { key += `.${m.tries}`; let v = slips.get(key); if (v === undefined) { v = shift ? (shifted.test(key) ? shift : 0) : sigma * gauss() + (roll() < lapse ? .1 + .14 * roll() : 0); slips.set(key, v); } return v; };
  /** Whether he takes this for something else: for as long as it matters, or for so long (s). */
  const wrong = (key, lasts = 99) => { key += `.${m.tries}`; let v = muddles.get(key); if (v === undefined) muddles.set(key, v = mix > 0 && luck() < mix ? m.clock + lasts * 60 * (.7 + .6 * luck()) : 0); return m.clock < v; };

  const decide = function (p, b) {
    seen.push(b); if (seen.length > long + 2) seen.shift();
    /** What he has had time to take in, and what he has had time to make out. */
    const ago = n => seen[Math.max(0, seen.length - 1 - n)], old = ago(late), made = ago(long);
    const s = { moveX: 0, moveY: 0 }, { x, y, z } = p.pos, ground = p.grounded && p.state === 'ride', logs = b.stools.filter(o => o.id < 9);
    m.clock++; if (m.spun > 0) m.spun--;
    const dead = p.state === 'dead' || p.state === 'gameover'; if (dead && !m.dead) m.tries++; m.dead = dead;
    if (dead || p.isBailing) { m.press = m.spin = 0; m.to = m.threat = null; return s; }

    // ---- his hands -------------------------------------------------------------------------------------------------------
    /** What his fingers do about it. */
    const done = () => {
      if (m.press > 0) { m.press--; if (can.jump && m.press > 0) s.jumpHeld = true; }
      if (m.spin > 0) { m.spin--; if (can.spin) s.spinHeld = true; }
      return s;
    };
    /** The stick toward a place, as well as he can. */
    const push = (tx, tz, pace = 1) => {
      let a = Math.atan2(tz - z, tx - x);
      if (aim) { if (m.clock >= m.offAt) { m.offAt = m.clock + 14; m.off = aim * Math.PI / 180 * gauss() * (m.blind ? 2.5 : m.air < 8 ? 1 : .55); } a += m.off; }
      if (keys) a = Math.round(a / (Math.PI / 4)) * Math.PI / 4;
      s.moveX = Math.cos(a) * pace; s.moveY = -Math.sin(a) * pace;
    };
    const jump = () => { if (m.press <= 0) m.press = 3 + Math.floor(roll() * press); };
    const spin = () => { if (m.spun <= 0) { m.spin = 3; m.spun = 22; } };
    const far = o => Math.hypot(o.at[0] - x, o.at[2] - z), near = (a, c) => Math.hypot(a[0] - c[0], a[2] - c[2]), me = [x, y, z];
    /** Where a stool will be in so long. */
    const lead = (o, t) => [o.at[0] + (o.row === 'near' ? b.race : o.row === 'far' ? -b.race : 0) * t * leads, o.at[2]];
    /** Off he goes to a stool. */
    const hop = o => { if (!can.hop || !o) return done(); const [ox, oz] = lead(o, .6); m.to = o.id; push(ox, oz); jump(); m.far = Math.hypot(ox - x, oz - z) > 7.3; return done(); };
    /** Now and then he is off before he has looked. */
    const leaves = () => { m.blind = roll() < rash; m.saves = !m.blind && roll() < (m.far || m.him ? 1 - (1 - saves) * .1 : saves); };

    // ---- a new air, a new throw --------------------------------------------------------------------------------------------
    // (what is plainly too far for one jump he sets out to do with two, and only now and then forgets the second)
    if (ground) m.air = 0; else if (++m.air === 1) { m.doubled = false; leaves(); m.x = miss * gauss(); m.z = miss * gauss(); }
    if (m.air > 18) m.blind = false; // (and then he does look)
    // A glide also breaks a fall. Only the contact step sets his speed to the throw's full impulse.
    if (b.flung && p.vVel === b.flung) {
      m.thrown = m.clock; m.blind = false; m.wakes = m.clock + Math.max(0, Math.round((react + slip(`throw${m.clock}`)) * 60));
      m.doubled = false; m.tap = roll() < taps ? m.clock + Math.floor(roll() * 12) : -1;
      m.x = miss * gauss(); m.z = miss * gauss();
    }
    const here = b.on >= 0 && b.on < 9 ? b.stools[b.on] : null;
    if (p.trampolineAir && p.trampolineLaunchId !== m.spring) {
      m.thrown = m.clock; m.wakes = m.clock + late; m.tap = -1; m.air = 1; m.him = m.doubled = m.blind = false;
      m.to = null; m.ledge = b.round === 3 && b.foam < 1 && z < -4 && Math.abs(x) < 5 && can.hop;
      if (b.round === 3 && !m.ledge && can.hop) {
        // Cross from a near net, or look for a firm deck while the surf clears.
        const next = row('far').filter(o => o.d < 9 && (z > -4 || !o.o.bounce))[0];
        if (next) m.to = next.o.id;
      }
    }
    m.spring = p.trampolineLaunchId; if (ground) m.thrown = 0;
    // Let go once he sees the yellow X inside the crown ripple, with his normal reaction time.
    m.over = b.open === 'crown' && y > b.openAt[1] && near(b.openAt, me) < CROWN ? m.over + 1 : 0;

    // ---- what is about to come down, and where he had better be ----------------------------------------------------------
    if (b.threat && (!m.threat || m.threat.stool !== b.threat.stool || b.threat.left > m.threat.left + .5)) m.serial++;
    m.threat = b.threat;
    if (b.nuts.some(n => n.state === 'held' && n.stool < 0) && !m.held) m.nut++; m.held = b.nuts.some(n => n.state === 'held' && n.stool < 0);
    const threat = b.threat && made.threat?.stool === b.threat.stool ? b.threat : null, his = seat(b);
    const bad = o => threat?.stool === o.id || o.id === his;
    /** The easiest to get to of those next door to one that are up and out of trouble. */
    const beside = from => from.next.map(i => b.stools[i]).filter(o => o.up && !bad(o)).map(o => ({ o, d: far(o) + (o.load > 1 ? 2 : 0) + (made.groms.some(g => live(g) && near(g.at, o.at) < STOOL) ? 3 : 0) })).sort((a, c) => a.d - c.d)[0]?.o;

    if (p.state === 'hang') { m.hang++; if (m.hang > 6 + late * .6) s.jumpHeld = m.hang % 12 < 4; return s; }
    m.hang = 0;
    if (!ground) return flies();
    m.him = m.ledge = m.far = false; m.to = null;

    // ---- on his feet -------------------------------------------------------------------------------------------------------
    // What comes along at the height of his shins: he jumps as it gets to him, or a little out of time.
    for (const w of b.waves) {
      if (!w.hurts || !old.waves.some(o => o.id === w.id)) continue;
      const t = (Math.hypot(x - w.x, z - w.z) - w.r - CORE) / w.speed + slip(`wave${w.id}`); if (t > -.15 && t < BEST[w.kind] && !wrong(`wave${w.id}`)) jump();
    }
    if (b.sweep && old.sweep) {
      // (he has it in view all the way round: he knows when. And when it stops at the king's side he knows that it is coming back)
      const turn = Math.PI * 2, d = near(b.king, me), back = b.act === 'sweep' && b.t > b.span, side = back ? -b.side : b.side, way = (((Math.atan2(x - b.king[0], z - b.king[2]) - b.swing) * side % turn) + turn) % turn;
      const t = way * ROUND / turn + (back ? b.span + HANGS - b.t : b.act === 'sweep' ? 0 : b.span - b.t) + slip(`staff${m.serial}.${side}`);
      if (d < 7.7 && t < BEST.staff && t > .05 && !wrong(`staff${m.serial}`)) jump();
      return done();
    }
    // Off the one that is marked, on to one next door to it; and there he stays.
    if (threat && here) {
      if (wrong(`threat${m.serial}`)) return done(); // (he takes it for something that has nothing to do with him)
      if (threat.stool === here.id) return hop(beside(here));
      if (threat.throws && !here.next.includes(threat.stool) && threat.left > .9) { const o = beside(b.stools[threat.stool]); if (o && here.next.includes(o.id)) return hop(o); }
      if (far(here) > .6) push(here.at[0], here.at[2], .5);
      return done();
    }
    if (made.open === 'belly' && b.open === 'belly') {
      if (wrong(`belly${m.serial}`, 1.2)) return done();
      const d = near(b.king, me), by = logs.filter(o => o.up && near(o.at, b.king) < 5).sort((a, c) => far(a) - far(c))[0];
      if (d < 2.8) spin(); else if (b.sand || !by || by === here) push(b.king[0], b.king[2], d > 3.4 ? 1 : .7); else return hop(by);
      return done();
    }
    if (made.open === 'crown' && b.open === 'crown' && !wrong(`crown${m.serial}`, 1.2)) {
      // (he was not thrown: up by himself, from next door, with a second jump)
      if (near(b.openAt, me) < 9.6 && b.openFor > .55) { m.him = true; push(b.openAt[0], b.openAt[2]); jump(); return done(); }
      const by = logs.filter(o => o.up && o !== here && near(o.at, b.openAt) < 9).sort((a, c) => far(a) - far(c))[0]; if (by) return hop(by);
    }
    if (b.round >= 3) return b.round === 3 ? races() : bounces();
    if (b.sand) { const o = logs.filter(o => o.up && !bad(o)).sort((a, c) => far(a) - far(c))[0]; if (o) { push(o.at[0], o.at[2]); if (far(o) < 5.2) { m.to = o.id; jump(); } } return done(); }
    if (fights()) return done();
    // Nothing to do: in the middle of it, and not for too long once they sink.
    if (here && here.load > .8 && b.health <= 10 && m.clock > m.rest) { m.rest = m.clock + 20 + Math.floor(roll() * 20); return hop(beside(here)); }
    if (here && far(here) > .7) push(here.at[0], here.at[2], .5);
    return done();

    /** Seconds until he is down at a height. */
    function falls(h) { const v = p.vVel, up = v > 0 ? v / 33 : 0, top = y - h + (v > 0 ? v * v / 66 : 0), v0 = v > 0 ? 0 : -v; return up + (Math.sqrt(v0 * v0 + 238 * Math.max(0, top)) - v0) / 119; }

    // ---- in the air --------------------------------------------------------------------------------------------------------
    function flies() {
      let to = null, wide = STOOL - .4, h = b.deck; const goal = m.to === null ? null : b.stools[m.to];
      // (when his belly goes off along the lane under him, he does not lose sight of it; when it goes under, there is nothing left of him but bubbles)
      const open = b.round === 4 ? b.open === 'navel' || OFF.test(b.beat) : made.open === 'crown' && b.open === 'crown';
      // If he surfaces too late to reach from a net, finish that bounce over the row
      // and try again on the next one.
      if (b.round === 4 && p.trampolineAir && b.open === 'navel' && made.open === 'navel' &&
          near(b.openAt, me) < RUN * falls(b.openAt[1]) + NAVEL) m.him = true;
      if (open && (m.him || m.thrown && !p.trampolineAir) && y > b.openAt[1] - 2.6 && !wrong(`air${m.serial}.${b.bounces}`, .5)) {
        to = [b.openAt[0], b.openAt[2]]; h = b.openAt[1]; wide = b.round === 4 ? NAVEL : CROWN;
      } else if (m.ledge && b.foam < 1) { to = [clamp(x, 2.4), ROCK.z + 2.4]; h = ROCK.top; wide = 1.7; } // (right up against the throne: that stops him)
      else if (goal?.up && !(threat?.stool === goal.id && threat.left < 1.2)) to = lead(goal, falls(goal.at[1]));
      else {
        // Nowhere in particular; or that is no place to be any more. (One that is marked will do if the others are too far, and there is time to be off it again.)
        // (After the bubbles, if there are any: to a stool that is near where they go.)
        const t = falls(b.deck), after = UNDER.test(b.beat) ? .6 : 0, o = logs.filter(o => o.up && (!bad(o) || o.id !== his && threat.left > t + .6 + react + read)).map(o => { const [ox, oz] = lead(o, t); return { ox, oz, d: Math.hypot(ox - x, oz - z) + after * Math.abs(ox - b.king[0]) + (bad(o) ? 4 : threat && o.next.includes(threat.stool) ? -1 : 0) + (Math.abs(ox) > 11 ? 5 : 0) + (falling(o.id, t) ? 4 : 0) }; }).sort((a, c) => a.d - c.d)[0];
        if (o) to = [o.ox, o.oz];
      }
      if (to && !(m.thrown && m.clock < m.wakes)) {
        const tx = to[0] + m.x, tz = to[1] + m.z, d = Math.hypot(tx - x, tz - z);
        const tapped = can.jump && b.flung && m.tap >= 0 && m.clock >= m.tap + 3;
        // In the flood a tap on takeoff can leave him short. If he won't glide, land back on the log under
        // the yellow X and jump again, provided he can get off it before the next blow.
        const back = tapped && !glide && !m.saves && b.round === 2 ? b.stools[b.last] : null;
        if (back?.up && back.id !== his && far(back) < STOOL && d - wide > RUN * falls(h) &&
            (threat?.stool !== back.id || threat.left > falls(b.deck) + .6)) {
          if (far(back) > .6) push(back.at[0], back.at[2], .5);
          return done();
        }
        if (d > .35 && m.over <= late) push(tx, tz, Math.min(1, d / .6));
        if (m.saves && p.vVel < 3 && m.air > 8 + late / 2 && y > h - 1.2 && d - wide > RUN * (falls(h) + (glide ? .3 : 0))) {
          // An early tap spent the second jump. Use a spin glide to cross the rest of a long gap.
          if (tapped) s.spinHeld = can.spin;
          else if (can.jump && !m.doubled) { m.doubled = true; m.press = 3; }
        }
      }
      // Follow the finisher prompt once the moving belly is underfoot.
      if (without !== 'slam' && made.bounces === 1 && b.open === 'navel' && y > b.openAt[1] && p.vVel < 2 && near(b.openAt, me) < 1.1) s.grabHeld = true;
      // A grom, or an urchin, where he is coming down.
      for (const g of made.groms) if (live(g) && near(g.at, me) < 2.3 && Math.abs(g.at[1] - y) < 2.4 && p.vVel < 0 && !wrong(`under${g.id}`)) spin();
      if (glide) s.spinHeld = can.spin;
      if (m.tap >= 0 && m.clock >= m.tap && m.clock < m.tap + 3) s.jumpHeld = can.jump;
      return done();
    }

    // ---- his groms -----------------------------------------------------------------------------------------------------------
    /** The nearest of them: he lets it come and spins it, or goes to it. True if there is one. */
    function fights() {
      const known = made.groms.filter(live).map(g => b.groms.find(o => o.id === g.id) ?? g).filter(live).sort((a, c) => near(a.at, me) - near(c.at, me)), g = known[0]; if (!g || !here) return false;
      const d = near(g.at, me), off = slip(`grom${g.id}.${b.beat}`);
      // (his stool is going down under him, and the thing is not on it yet: he does not wait for it there)
      if (here.load > .9 && d > 3 && b.health <= 10 && can.hop) { const to = here.next.map(i => b.stools[i]).filter(o => o.up && !bad(o)).sort((a, c) => near(a.at, g.at) - near(c.at, g.at))[0]; if (to) { hop(to); return true; } }
      if (g.act === 'lunge' ? d < 2.4 - 7 * off : d < 1.75) { if (!wrong(`grom${g.id}.${b.beat}`)) spin(); }
      else if (d < 3.7 && (g.act === 'crouch' || g.act === 'lunge')) { /* he waits for it */ }
      else if ((g.act !== 'climb' || g.t > .3) && can.hop) {
        const at = logs.filter(o => o.up && near(o.at, g.at) < STOOL).sort((a, c) => near(a.at, g.at) - near(c.at, g.at))[0];
        if (at === here) push(g.at[0], g.at[2], .8);
        else if (at) { const step = here.next.includes(at.id) ? at : here.next.map(i => b.stools[i]).filter(o => o.up && !bad(o)).sort((a, c) => near(a.at, g.at) - near(c.at, g.at))[0]; if (step && !bad(step)) hop(step); }
      }
      return true;
    }

    // ---- the race, and the end of it ---------------------------------------------------------------------------------------
    /** A coconut is meant for this one, that he has seen, and it will be there while he is. */
    function falling(id, after = .6) { return b.nuts.some(n => n.stool === id && n.state !== 'burst' && made.nuts.some(o => o.id === n.id && o.stool === n.stool) && lands(n) > after - .1 && lands(n) < after + .7); }
    function lands(n) { return 1 - (n.state === 'air' ? n.t : n.t - .35); }
    function row(name) { return logs.filter(o => o.row === name && o.up && o !== here && !falling(o.id) && Math.abs(lead(o, .8)[0]) < 11).map(o => { const [ox, oz] = lead(o, .6); return { o, d: Math.hypot(ox - x, oz - z), side: Math.abs(ox) }; }).sort((a, c) => a.d - c.d); }
    function races() {
      if (b.rock) {
        if (b.loose && made.loose && !wrong(`throne${b.health}`, 1.5)) { if (Math.hypot(x, z - ROCK.z) < 3.3) spin(); else push(0, ROCK.z, .8); }
        else if (b.foam) return hop(row('far')[0]?.o);
        return done();
      }
      if (!here) return done();
      const nut = b.nuts.find(n => n.stool === here.id && made.nuts.some(o => o.id === n.id && o.stool === n.stool)), left = nut && !wrong(`nut${m.nut}`) ? lands(nut) : 9;
      const ready = b.foam < .35, away = here.row === 'moored' ? 0 : (here.row === 'near' ? 1 : -1) * here.at[0], leaving = away > 8.4;
      const foe = made.groms.filter(live).map(g => b.groms.find(o => o.id === g.id) ?? g).find(g => near(g.at, me) < (g.act === 'lunge' ? 2.5 : 1.8)); if (foe) spin();
      if (here.row === 'far') {
        if (ready && Math.abs(x) < 3.4 && left > .3 && can.hop) { m.ledge = true; m.far = z - ROCK.z - Math.sqrt(ROCK.r ** 2 - x * x) > 5; push(clamp(x, 2.2), ROCK.z + 3.6); jump(); return done(); }
        if (leaving || left < 1) return hop([...row('far'), ...row('near').map(o => ({ ...o, side: o.side + 4 }))].filter(o => o.d < 9.4).sort((a, c) => a.side - c.side)[0]?.o);
      } else {
        const over = row(here.row === 'moored' ? 'near' : 'far').filter(o => o.d < (left < .8 || leaving ? 9 : 7.6))[0];
        if (over && (ready || here.row === 'moored' || left < 1.1 || leaving)) return hop(over.o);
        if (here.row === 'near' && (leaving || left < .7)) return hop(row('near').filter(o => o.d < 9.4).sort((a, c) => a.side - c.side)[0]?.o);
      }
      // (he waits at the front of it, where he means to go on from)
      if (Math.hypot(here.at[0] - x, here.at[2] - FRONT - z) > .5) push(here.at[0], here.at[2] - FRONT, .5);
      return done();
    }
    function bounces() {
      const d = near(b.openAt, me);
      // (he is still on his way down: anybody looks where that will be, and stays where he is)
      if (b.beat === 'topple' && here && Math.abs(here.at[0]) < 9.4) { if (far(here) > .7) push(here.at[0], here.at[2], .5); return done(); }
      if (b.open === 'navel' && made.open === 'navel' && d < 8.2 && !wrong(`navel${b.bounces}`, 1.5) && can.hop) { m.him = true; push(b.openAt[0], b.openAt[2]); jump(); return done(); }
      // (along the rows, to one that is nearer to him: as he has him in view, or the bubbles over him)
      if (b.rock || d > 7 || here && Math.abs(here.at[0]) > 9.4) { const to = [...row('far'), ...row('near')].filter(o => o.d < 9.4).map(o => ({ o: o.o, k: near(o.o.at, made.king) })).sort((a, c) => a.k - c.k)[0]; if (to && (b.rock || !here || to.k < d - .8 || Math.abs(here.at[0]) > 9.4)) return hop(to.o); }
      return done();
    }
  };
  /** The stool he is off to (its number), for whoever wants to know what he had in mind. */
  decide.goal = () => m.to;
  return decide;
}
const clamp = (v, most) => Math.max(-most, Math.min(most, v));
/** Under water on his way along the lane, or on it, belly up. */
const UNDER = /belly [24]/, OFF = /belly [35]/;
/** One that is still to be reckoned with. */
const live = g => !['spun', 'flat', 'gulped', 'yelp', 'off', 'heir', 'perch'].includes(g.act);
/** The stool he is on himself, if he is on one. */
const seat = b => b.round > 1 || /winded|land|crowned/.test(b.act) ? b.stools.find(o => o.id < 9 && o.state === 'whole' && Math.hypot(o.at[0] - b.king[0], o.at[2] - b.king[2]) < 1)?.id ?? -1 : -1;
