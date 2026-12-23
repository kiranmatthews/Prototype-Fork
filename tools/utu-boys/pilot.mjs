// A PILOT FOR THE UTU BOYS. It reads what the fight says of itself (`boss.diagnostics`) and answers with device input
// only. Left alone it is exact. `react`, `read`, `sigma` and `lapse` make a person of it: what it could not have foreseen
// it sees that much later, and where there is something to be made out first (which end is high, where the string is
// still, which line the flail has taken) later again; every press lands a little early or late, and now and then one
// lands badly late.
//
// `without` takes a verb away: a fight that can still be won without it does not need it.

const RUN = 13, LINK = .17;
/** How far the sloping string leans when it is still (m at its ends). */
const LEAN = 2;
/** When a press is best made, before the thing gets to him (s): each the middle of what is survived, as
 * tools/test-utu-boys.mjs measures it, less the moment a jump is held. */
const BEST = { hump: .335, pair: .38, tall: .57, rope: .34, twice: .3, flail: .35, fire: .37, knot: .26, tyre: .42 };
/** From one press to the second, in the air (s): over a wave; and over two ropes, a press for each as it comes. */
const AGAIN = { wave: .3, rope: .48 };

/** A small seeded generator, so that a run can be had again. */
function dice(seed) {
  let a = seed >>> 0 || 1;
  return () => { a = a + 0x6d2b79f5 >>> 0; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

/** @param {{react?: number, read?: number, sigma?: number, lapse?: number, seed?: number, without?: string, home?: number}} options
 *   react: seconds to answer something new; read: and to make out what it is, where that is a question; sigma: the spread of his timing (s); lapse: how often he is badly late;
 *   mix: how often he does the wrong thing where he did something else just before (a quarter as often where it is the same again);
 *   without: 'jump' | 'crouch' | 'crawl' | 'spin'; home: where he likes to stand;
 *   shift, kind: everything of that kind met so much too late (s; early is negative), to see how much of it can be borne;
 *   best, again: his timing, in place of BEST and AGAIN */
export function makePilot({ react = 0, read = 0, sigma = 0, lapse = 0, mix = 0, seed = 1, without = '', home = 0, shift = 0, kind = '.', best = {}, again = {} } = {}) {
  const good = { ...BEST, ...best }, second = { ...AGAIN, ...again };
  const roll = dice(seed), late = Math.round(react * 60), long = Math.round((react + read) * 60), seen = [], slips = new Map();
  const can = { jump: without !== 'jump', crouch: without !== 'crouch', crawl: without !== 'crawl' && without !== 'crouch', spin: without !== 'spin' };
  const m = { jump: 0, spin: 0, spinWait: 0, slide: 0, slideWait: 0, slideDir: 0, dir: 1, again: 0, aim: 0, stomp: 0, level: 0 };
  const shifted = new RegExp(kind);
  /** How far off his timing is for one thing, once and for all (s): late is positive. */
  const slip = key => {
    let v = slips.get(key);
    if (v === undefined) {
      if (shift) { slips.set(key, v = shifted.test(key) ? shift : 0); return v; }
      v = sigma * Math.sqrt(-2 * Math.log(1 - roll())) * Math.cos(Math.PI * 2 * roll());
      if (roll() < lapse) v += .1 + .12 * roll();
      slips.set(key, v);
    }
    return v;
  };
  /** Whether he gets this one wrong: he takes it for something else, or is still at the last thing. */
  const luck = dice(seed * 31 + 7), muddles = new Map();
  const wrong = (key, verb) => {
    let v = muddles.get(key);
    if (v === undefined) { v = mix > 0 && luck() < (verb === m.verb ? mix / 4 : mix); m.verb = verb; muddles.set(key, v); }
    return v;
  };
  const nodes = n => Array.from({ length: n - 1 }, (_, k) => -RUN + 2 * RUN * (k + 1) / n);
  const spin = wait => { m.spin = 3; m.spinWait = wait; };

  return function decide(p, b) {
    seen.push(b); if (seen.length > long + 2) seen.shift();
    /** What he has had time to take in, and what he has had time to make out. */
    const ago = n => seen[Math.max(0, seen.length - 1 - n)], old = ago(late), made = ago(long);
    const s = { moveX: 0, moveY: 0 }, x = p.pos.x, grounded = p.grounded && p.state === 'ride';
    if (grounded) m.doubled = false;
    let crouch = false, go = 0, slideTo = null;

    // Waves: seen coming, so met in time or a little out of it.
    for (const w of b.waves) {
      const ahead = (x - w.x) * w.dir, off = slip(`${w.kind}${w.height > 2 ? 'T' : ''}${w.id}.${w.returns}.${w.dir}`); // (ahead: how far it still has to come)
      if (w.kind === 'hump') {
        // (a tall one, or two one behind the other: a second jump in the air)
        const t = ahead / w.speed + off, tall = w.height > 2, pair = b.waves.some(v => v.kind === 'hump' && v.dir === w.dir && (w.x - v.x) * w.dir > .5 && (w.x - v.x) * w.dir < 4.6);
        if (t < .6 && ahead > 0 && wrong(`hump${w.id}`, 'jump')) { if (t < .3) crouch = true; continue; }
        if (t > -.1 && t < (tall ? good.tall : pair ? good.pair : good.hump) && ahead > 0 && grounded && m.jump <= 0) { m.jump = 4; m.over = w.id; if (tall || pair) m.again = 4 + Math.round(second.wave * 60); }
        // (one he only sees when he is already in the air: he jumps again)
        if (!grounded && m.jump <= 0 && m.again <= 0 && !m.doubled && m.over !== w.id && w.age > react && t > .02 && t < .3 && ahead > 0) { m.again = 4; m.doubled = true; }
      } else if (w.kind === 'dip') {
        const t = (ahead - .4 - w.width * .42) / w.speed + off;
        if (t < .6 && ahead > 0 && wrong(`dip${w.id}`, 'crouch')) { if (t < .28 && grounded && m.jump <= 0) m.jump = 4; continue; }
        if (t < .28 && ahead > -w.width * .62 - .6) crouch = true;
      } else if (w.speed > 0) {
        const t = ahead / w.speed + off;
        if (t < .6 && ahead > 0 && wrong(`cold${w.id}.${w.returns}.${w.dir}`, 'spin')) continue;
        if (t < good.knot && ahead > -.6 && m.spinWait <= 0) spin(30);
      }
    }

    if (b.fires.length && !m.burning) m.blazes = (m.blazes ?? 0) + 1;
    m.burning = b.fires.length > 0;
    const vx = (x - (m.x ?? x)) * 60; m.x = x;
    for (const f of b.fires) {
      const ahead = (x - f.x) * f.dir, t = ahead / f.speed + f.wait + slip(`fire${m.blazes}.${m.slams ?? 0}.${f.dir}`);
      // (with the flail at its heels it is a jump for the fire, and another in the air for that)
      if (t > -.1 && t < good.fire && ahead > 0 && ahead < f.left && grounded && m.jump <= 0) { m.jump = 4; if (f.dir > 0 && b.ball.heat > .5 && /stuck|mow/.test(b.ball.state)) m.again = 4 + Math.round(second.wave * 60); }
    }

    // The string: read a moment late, but by the way it is going, not only by where it is.
    // (it rattles before it tips: once he has seen what comes of that, he is only waiting for it to go)
    const knows = (m.turns ?? 0) > 2 ? late : long, c = b.chain, o = old.chain, lean = ago(knows).chain.tilt, leaning = lean - ago(knows + 1).chain.tilt, taut = o.slack < .5 && o.belly < .5;
    if (taut && old.bow !== 'armed' && o.heat > .3) {
      const at = xx => o.level + o.tilt * Math.max(-1, Math.min(1, xx / RUN)) - LINK, y = at(x);
      const falling = o.level < m.level - .002, rising = o.level > m.level + .002;
      if (Math.abs(o.tilt) > .15) {
        // (leaning further into the slope is only the wind-up of the way back)
        const tipping = Math.abs(leaning) > .004 && !(leaning * lean > 0 && Math.abs(lean) > LEAN - .02);
        const turn = Math.sign(tipping ? leaning : lean || o.tilt);
        // (each time it turns he is a little quicker or slower to follow)
        if (turn !== m.turn) { m.turn = turn; m.turns = (m.turns ?? 0) + 1; m.muddled = wrong(`turn${m.turns}`, 'slide'); m.follow = Math.max(0, Math.round(slip(`turn${m.turns}`) * 60)); }
        if (m.follow > 0) m.follow--; else m.high = m.muddled ? -turn : turn;
        const high = m.high ?? turn, to = high * 3.6;
        crouch = y < 2.8;
        // (a slide goes five metres: from the middle it would take him too far out to come back from in time, and he does
        // not leave there before that end is on its way up)
        if (Math.abs(to - x) > 3.8 && high * (to - x) > 0 && (Math.abs(x) > 2.2 || o.tilt * high > -.9)) slideTo = to;
        if (y < 2.2) go = high; // (and on his hands and knees until there is room to crouch: no further out than he must)
      } else if (y < 1.75 || falling && o.level < 2.31) { crouch = true; if (Math.abs(x) > 8) m.dir = -Math.sign(x); go = can.crawl ? m.dir : 0; }
      else if (y < 2.95 && !(rising && o.level > 2.7) || falling) crouch = true;
    }
    m.level = o.level;
    // A chord: to the nearest still point, and down. A slide goes five metres, which is about how far the next one is.
    const hums = r => r.foresee > .15 || r.amp > .1;
    if (!hums(b.ring)) m.rang = 0; else if (++m.rang === 1) m.chords = (m.chords ?? 0) + 1;
    if (hums(made.ring) && m.rang > slip(`chord${m.chords}`) * 60 + long && (b.ring.amp > .1 || b.ring.foresee > .02)) {
      const at = nodes(made.ring.n).reduce((a, v) => Math.abs(v - x) < Math.abs(a - x) ? v : a), d = at - x, far = Math.abs(d), low = p.crawling || p.sliding || m.slide > 0;
      if (wrong(`chord${m.chords}`, 'slide')) crouch = true; // (he thinks he is well where he is)
      else if (far > 3) slideTo = at;
      else if (far > 1.3 && !low) go = Math.sign(d); // (a run; and stopped before he goes down, or he would slide)
      else if (low || Math.abs(p.speed) < 2) { crouch = true; if (low && far > .3) go = Math.sign(d); } // (down first, and then along: both at once is a slide)
    }
    if (b.tyre.state === 'roll' && (x - b.tyre.x) * Math.sign(b.tyre.vx) > -.3) {
      if (!m.rolling) { m.rolling = true; m.tyres = (m.tyres ?? 0) + 1; }
      const t = Math.abs((x - b.tyre.x) / b.tyre.vx) + slip(`tyre${m.tyres}`);
      if (t < good.tyre && m.spinWait <= 0) spin(30);
    } else m.rolling = false;
    // The rope: he is in its rhythm, more or less.
    if (b.rope.rate > 0) {
      // (where it must be by now, going by how fast it was: so one that slows down can fool him. One that is let go from the
      // top falls as things do, and that he can judge.)
      const o = late && old.rope.rate > 0 && !b.rope.held ? old.rope : b.rope, turn = Math.PI * 2, phi = o === b.rope ? o.phi : (o.phi + o.rate * react) % turn;
      const left = (o === b.rope ? o.due : (turn - phi) / o.rate) + slip(`rope${b.rope.twice ? 'T' : ''}${b.rope.passes}.${b.health}.${b.beat}.${m.ropes ?? 0}`);
      if (left < (b.rope.twice ? good.twice : good.rope) && phi > 3 && grounded && m.jump <= 0 && !wrong(`rope${b.rope.passes}.${b.health}.${m.ropes ?? 0}`, 'jump')) { m.jump = 3; if (b.rope.twice) m.again = 3 + Math.round(second.rope * 60); }
    } else if (m.roped) m.ropes = (m.ropes ?? 0) + 1;
    m.roped = b.rope.rate > 0;

    // The Hog over him, and what hangs from it.
    if (b.hog.over && !m.under) m.hogs = (m.hogs ?? 0) + 1;
    m.under = b.hog.over;
    if (!b.hog.over) m.low = false;
    else {
      const v = b.hog.vx || .01, dir = Math.sign(v), nose = (x - b.hog.x) * dir - 5.6, off = slip(`hog${m.hogs}`), bottle = b.hog.x + b.hog.slung; // (nose: how far it still has to come)
      // (once he is down he stays down till it has gone by, even if his slide has taken him out ahead of it again: he who lets go of a slide is half a second getting up)
      m.low = nose > -11.6 && (m.low || nose < Math.max(1.2, Math.abs(v) * (.45 - off)));
      if (m.low) {
        crouch = true; m.dir = Math.abs(x) > 9 ? -Math.sign(x) : old.hog.parked && b.hog.bottle ? Math.sign(bottle - x) : m.dir; go = can.crawl ? m.dir : 0;
      }
      if (b.hog.bottle && Math.abs(bottle - x) < 1.3 + Math.abs(v) * (.03 - off) && m.spinWait <= 0) spin(26);
    }
    // The flail: which line it takes is read late, when it gets here is not.
    const k = b.ball;
    if (k.state !== 'off') {
      const ahead = (x - k.x) * Math.sign(k.vx || 1), v = Math.max(4, Math.abs(k.vx)), leg = Math.sign(k.vx || 1);
      if (leg !== m.leg) { m.leg = leg; m.legs = (m.legs ?? 0) + 1; }
      const up = made.ball.y > 2, high = k.state === 'mow' && ahead > 0 && ahead < 9 ? up !== wrong(`mow${m.legs}`, up ? 'crouch' : 'jump') : up;
      const off = slip(`mow${m.legs}`);
      if (k.poised > 0) {
        // (it hangs there: how fast it will come can be told from how fast it has been going)
        const t = k.poised + (Math.abs(x - k.x) - .4) / k.pace + slip(`mow${m.legs}+`);
        if (high) { if (t < .3) crouch = true; } else if (t < good.flail && grounded && m.jump <= 0) m.jump = 4;
      } else if (k.state === 'mow') {
        if (high) { if (ahead > -2.2 && (ahead - 1.1) / v + off < .3) crouch = true; }
        else if (ahead > 0 && ahead / v + off < good.flail && grounded && m.jump <= 0) m.jump = 4;
      }
      if (k.state === 'aim') {
        // Draw it his way for as long as it follows, and then slide the other way, out from under it: he hauls it home
        // along the slab, and that is no place to be.
        if (++m.aim === 1) m.slams = (m.slams ?? 0) + 1;
        if (m.aim > late && k.locks > .06 && x < 2) go = 1;
        if (k.locks < .012 - slip(`aim${m.legs}.${m.slams}`)) slideTo = x + (x > -6.4 ? -6 : 6);
      } else m.aim = 0;
      // (behind it, back to where there is room)
      m.hauled = k.state === 'mow' && (m.hauled || m.kind === 'stuck'); m.kind = k.state;
      if (m.hauled && k.x > x + 1.5 && x < 2 && !b.fires.some(f => f.dir > 0 && f.x > x - .5)) go = 1;
      if (k.state === 'stuck' && old.ball.cold > .4) { const d = k.x - x; if (Math.abs(d) > 1.8) go = Math.sign(d); if (Math.abs(d) < 2.2 && m.spinWait <= 0) spin(26); }
    }
    // His head: a run to it, a crouch, and a jump out of the crouch.
    if (b.bared || m.stomp > 0) {
      const hx = b.brute.head[0];
      if (m.stomp > 0) {
        m.stomp--;
        if (grounded && m.stomp > 40) { s.grabHeld = can.crouch; s.jumpHeld = can.jump && m.stomp > 46; return s; }
        s.moveX = !grounded && x < hx - .6 ? 1 : 0;
        if (grounded && m.stomp < 30) m.stomp = 0;
        return s;
      }
      const spot = hx - 3.4 + slip(`spot${m.tyres}.${m.legs}`) * 6;
      if (Math.abs(x - spot) > .7) { s.moveX = Math.sign(spot - x); return s; }
      if (grounded && Math.abs(p.speed) < 1.5) m.stomp = 100;
      return s;
    }
    if (b.whirl.on && m.spinWait <= 0) spin(30);
    // The string gone cold: on to it.
    if (old.bow === 'armed' && b.bow === 'armed' && grounded && m.jump <= 0 && c.level < 1.95 && c.cold > .7) m.jump = 26;

    // (a jump out of a slide goes on the way it was going, and so does the fire: back over it)
    if (!grounded && !p.sliding) for (const f of b.fires) if (vx * f.dir > 3 && Math.abs(x - f.x) < 5) s.moveX = -f.dir;
    if (m.again > 0 && --m.again < 4 && m.again > 0 && can.jump) s.jumpHeld = m.again > 1;
    if (m.jump > 0) { m.jump--; m.slide = 0; if (can.jump) s.jumpHeld = m.jump > 1; }
    if (m.spin > 0) { m.spin--; if (can.spin) s.spinHeld = true; }
    if (m.spinWait > 0) m.spinWait--;
    if (m.slideWait > 0) m.slideWait--;
    if (!can.crouch) { crouch = false; slideTo = null; }
    if (slideTo !== null && m.slide <= 0 && m.slideWait <= 0) { m.slide = 36; m.slideWait = 40; m.slideDir = Math.sign(slideTo - x); }
    if (m.slide > 0) { m.slide--; s.moveX = m.slideDir; s.grabHeld = m.slide < 35; return s; } // (a fresh press, held out of the slide into a crawl)
    if (crouch) { s.grabHeld = true; s.moveX = go; }
    else if (go) s.moveX = go;
    else if (Math.abs(home - x) > .8 && !b.waves.length && !b.fires.length && !b.rope.rate && !hums(b.ring) && b.bow !== 'armed' && !b.hog.over && !/mow|aim|slam|stuck/.test(k.state)) s.moveX = Math.sign(home - x) * .6;
    return s;
  };
}
