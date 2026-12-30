// The scripted player: what a person's hands do, one input a step, timed off what he sees and never off a clock. The moves of
// the side view are those of tools/pier-pressure-bot.mjs, whose notes on the game hold here too: a jump leaves the ground when
// Jump is LET GO; walked up to a pipe's lip he is put on the board and waits, and Jump drops him in; out of a hang over a lip
// Jump pops him out over it at 4.5 m/s; a rope takes the board from him, a ladder lets him keep it. Runs in Node and in the page.
//
// `late` steps are added to every press. `shaky` throws the dice for each: up to that many steps early or late, mostly less.
export const DT = 1 / 60;
const at = p => `x${p.pos.x.toFixed(2)} y${p.pos.y.toFixed(2)} z${p.pos.z.toFixed(2)} v${p.speed.toFixed(1)} up ${p.vVel.toFixed(1)} ${p.state}${p.freeSkate ? ' on the board' : ''}${p.grounded ? '' : ' in the air'}${p.isBailing ? ' BAILING' : ''}`;
/** What he has in his hands. */
const holding = p => p.state !== 'rope' ? null : p.ladderGrip ?? p.ropeObj;
const near = (v, m = 1) => Math.max(-m, Math.min(m, v));

export function hands(p, level, { late = 0, shaky = 0, seed = 1 } = {}) {
  let t = Math.imul(seed, 0x9E3779B1);
  const dice = () => { t = t + 0x6D2B79F5 | 0; let q = Math.imul(t ^ t >>> 15, 1 | t); q = q + Math.imul(q ^ q >>> 7, 61 | q) ^ q; return ((q ^ q >>> 14) >>> 0) / 4294967296; };
  const R = { x: 1 }, way = (aim, i) => typeof aim === 'function' ? aim(i) : aim;
  const M = {
    p, level, at: () => at(p), mark: () => {},
    /** How many steps this press comes too late (or too early, below 0). */
    slip: () => late + Math.round((dice() + dice() - 1) * shaky),
    fail(what) { throw new Error(`${what}: ${at(p)}`); },
    *hold(input, steps) { for (let i = 0; i < steps; i++) yield way(input, i); },
    *until(met, input = {}, most = 300, what = 'it') { for (let i = 0; i < most; i++) { if (met(i)) return i; yield way(input, i); } M.fail(`${what} never came`); },
    /** Run, ride or steer until x is passed; back to it, if it lies behind him. */
    *to(x, input) { const back = x < p.pos.x; yield* M.until(() => back ? p.pos.x <= x : p.pos.x >= x, input ?? { x: back ? -1 : 1 }, Math.max(600, Math.abs(x - p.pos.x) * 14), `x ${x.toFixed(1)}`); },
    /** Comes to a stand about there. */
    *stop(x) { const d = Math.sign(x - p.pos.x) || 1; yield* M.until(() => (x - p.pos.x) * d <= p.speed ** 2 / 42, { x: d }, 600, `x ${x.toFixed(1)}`); yield* M.until(() => p.speed < .3, {}, 90, 'a stand'); },
    /** Jump goes down `short` metres before x and comes up `hold` steps later, and with that he leaves the ground. Without x: now. */
    *jump(x, { hold = 2, short = 1, aim = R } = {}) {
      M.left = holding(p); const s = M.slip();
      if (x !== undefined) yield* M.until(() => p.pos.x >= x - short + s * p.speed * DT || !p.grounded, aim, 900, `the edge at ${x.toFixed(1)}`); else yield* M.hold(aim, Math.max(0, s));
      yield* M.hold(i => ({ ...way(aim, i), jump: true }), hold); yield way(aim, hold);
    },
    *land(aim = R, most = 300) { yield* M.until(() => p.grounded, aim, most, 'a landing'); },
    /**
     * On the board, over the fire that begins at x: a tap. He is carried 8.4 m by it, so there are 19 steps in which it may come; he means the middle of them.
     * `back`: how many steps before the last moment. `way` -1: coming from the right, over the fire that begins (for him) at x.
     */
    *hop(x, { back = 11, hold = 3, way = 1 } = {}) { const s = M.slip(), aim = { x: way }; yield* M.until(() => (p.pos.x - x) * way >= -.3 - (back + hold - s) * p.speed * DT, aim, 400, `the hop at ${x.toFixed(1)}`); yield* M.hold({ ...aim, jump: true }, hold); yield aim; M.mark('hop'); },
    /** Until his hands close on something, and not on what he has just let go. */
    left: undefined,
    *caught(aim = R, most = 180) { const from = M.left === undefined ? holding(p) : M.left; M.left = undefined; yield* M.until(() => holding(p) && holding(p) !== from, aim, most, 'a hold'); },
    /** Up (or down) what he holds to height y. */
    *climb(y, x = 0, most = 400) { const up = y > p.pos.y; yield* M.until(() => up ? p.pos.y >= y || p.grounded : p.pos.y <= y, { x, y: up ? 1 : -1 }, most, `height ${y.toFixed(1)}`); },
    /** Off a ladder, rope or net: Jump held for `hold` steps while he aims, then let go. */
    *leap({ hold = 3, aim = R, wait = 0 } = {}) { M.left = holding(p); yield* M.hold({}, Math.max(1, wait + M.slip())); yield* M.hold(i => ({ ...way(aim, i), jump: true }), hold); yield way(aim, 0); },
    /** Down on a net, until it has thrown him. `jump: true` in the aim holds Jump for the high throw. */
    *bounce(aim = R, most = 240) { const last = p.trampolineLaunchId; yield* M.until(() => p.trampolineLaunchId !== last, aim, most, 'the net'); },
    /** Down on a steel arrow, until it has thrown him. */
    *spring(aim = R, most = 200) { yield* M.until(() => p.vVel > 14.5, aim, most, 'the arrow'); },
    /** Into a pipe over its near lip: walked up to (put on the board, a breath, dropped in) or ridden straight over. */
    *enter(lip) {
      yield* M.until(() => p.dropInPerch || p.vertAir || p.pos.x > lip + 1.2, R, 500, `the lip at ${lip.toFixed(1)}`);
      if (p.dropInPerch) { yield* M.hold(R, Math.max(1, 6 + M.slip())); yield* M.hold({ x: 1, jump: true }, 3); yield R; }
    },
    /** On to the right; and if he came to a lip on foot after all and is stood on it, a press to drop in after a second and a half. */
    perched: 0,
    across: () => { M.perched = p.dropInPerch ? M.perched + 1 : 0; const n = M.perched % 90; return { x: 1, jump: n > 80 && n < 84 }; },
    /** Up the far wall and out of the hang over its lip, `wait` steps after he is over it. `y` is the lip's height. `pump`: Jump held up the wall, which takes him higher. */
    *out(lip, y, { wait = 3, pump = false } = {}) {
      M.left = null; if (pump) yield* M.until(() => p.vertAir || p.pos.y > y - .8, { x: 1, jump: true }, 300, 'the top of the wall');
      yield* M.until(() => p.vertAir && p.pos.x > lip - 3 && p.pos.y > y - .3 && p.vVel > 0, M.across, 700, `the hang over ${lip.toFixed(1)}`);
      yield* M.hold(R, Math.max(0, wait + M.slip())); yield* M.hold({ x: 1, jump: true }, 4); yield R; M.mark('out');
    },
    *balance(on = () => true) { for (let i = 1; p.state === 'grind' && on(); i++) { const lean = p.balance + p.balanceVel * .12; yield { x: i < 4 || Math.abs(lean) < .05 ? 0 : -Math.sign(lean), grind: true }; } },
    /** One Spin, whatever else he does meanwhile. */
    *spin(aim = R) { yield* M.hold(i => ({ ...way(aim, i), spin: true }), 3); yield { ...way(aim, 3), spin: false }; },
    /** A move with a Spin begun as soon as `met` says so. */
    *spinning(move, met) { let left = 0, done = false; for (const want of move) { if (!done && met()) { done = true; left = 3; } yield left-- > 0 ? { ...want, spin: true } : { spin: false, ...want }; } },
    /** Up between two bare faces (`left` and `right` are where they are) until he stands on what lies over the right one: he flies from one to the other and presses as he meets it, and where something hangs he takes hold of it for a moment. */
    *faces(left, right, topY, { first = 1, most = 24, climb = 8 } = {}) {
      let w = first; const held = () => holding(p) && holding(p) !== M.left;
      for (let k = 0; k < most; k++, w = -w) {
        const s = M.slip(); yield* M.until(() => held() || p.grounded || (w > 0 ? p.pos.x > right - .62 + Math.min(0, s) * .13 : p.pos.x < left + .62 - Math.min(0, s) * .13), { x: w }, 160, `face ${k + 1}`);
        if (p.grounded) return; if (held()) { M.left = undefined; yield* M.hold({ y: 1 }, climb); yield* M.leap({ hold: 3, aim: { x: -w } }); continue; }
        if (w > 0 && p.pos.y > topY) { yield* M.until(() => p.grounded || p.pos.y < topY - .1, R, 120, 'the edge'); if (p.grounded) return; } yield* M.hold({ x: w }, Math.max(0, s));
        // (pressed too soon the wall does not take it: he keeps the stick at it and presses again)
        const chain = p.wallPlantChain; for (let n = 0; n < 24 && p.wallPlantChain === chain && !p.grounded && !held(); n++) yield { x: w, jump: n % 8 < 2 }; M.mark('kick'); yield { x: -w };
      }
      M.fail('never came out on top');
    },
    /** Along a rail he has, to `x`, and off it with a hop (or, without x, to its very end). */
    *ride(x) { const s = M.slip(); yield* M.balance(() => x === undefined || p.pos.x < x - (4 - s) * p.speed * DT); if (x !== undefined && p.state === 'grind') { yield* M.hold({ jump: true }, 4); yield {}; } },
    /** Grind tapped, as a person taps it, until a rail has him. */
    *tap(aim = R, most = 90) { yield* M.until(() => p.state === 'grind', i => ({ ...way(aim, i), grind: i > 1 && i % 6 < 3 }), most, 'the rail'); },
    // ---- a rope swing or a swinging ladder, by what he holds or by its index
    angle: (q, ahead) => q.amp * Math.sin(q.speed * (level.time + ahead) + q.phase),
    /** Which sign of a rope's angle lies to the right. */
    way(q) { if (q.wayOn === undefined) { const o = p.pos.clone(); level.ropePointAt(q, q.len, o); const along = o.x - q.anchor.x; if (Math.abs(along) > .05) q.wayOn = Math.sign(along) * Math.sign(q.theta); } return q.wayOn ?? 1; },
    /** Holds the rope for a beat, and lets go of it when it is out over the far half of its swing (`part` of it). `y`: how high he climbs meanwhile. */
    *swing({ part = .2, y, least = 28, hold = 3, aim = R } = {}) {
      const q = p.ropeObj; if (!q || p.state !== 'rope') M.fail('holds no rope'); yield* M.until(i => i >= least && M.angle(q, .05) * M.way(q) > part * q.amp, () => ({ y: y === undefined ? 0 : near((y - p.pos.y) * 3) }), 700, 'the far half of its swing'); yield* M.leap({ hold, aim });
    },
  };
  return M;
}

/** Anything he can spin: when its Spin has to begin is told by when he will be in reach of it. */
const SPIN = { reach: .8, soon: 11, every: 28, press: 3 };
/** A Spin at whatever stands in his way, one a beat at the most, for hands that say nothing of Spin themselves (`want.spin`): as a person's other thumb does it. */
export function reflex(p, level, want, mind) {
  mind.n = (mind.n ?? 0) + 1;
  const v = mind.at ? [p.pos.x - mind.at[0], p.pos.y - mind.at[1], p.pos.z - mind.at[2]] : [0, 0, 0], went = mind.foes ?? new Map(), half = .35, tall = 1.7;
  mind.at = [p.pos.x, p.pos.y, p.pos.z]; mind.foes = new Map(); for (const e of level.enemies) if (e.alive) mind.foes.set(e, e.box.getCenter(p.pos.clone()));
  if ('spin' in want) { if (want.spin) mind.next = mind.n + SPIN.every; return want; }
  if (mind.n < (mind.held ?? 0)) return { ...want, spin: true };
  if (mind.n < (mind.next ?? 0) || p.kiteTowing) return want;
  const met = (box, w, soon) => { for (let k = 0; k <= soon; k++) { const x = p.pos.x + (v[0] - w[0]) * k, y = p.pos.y + (v[1] - w[1]) * k, z = p.pos.z + (v[2] - w[2]) * k, by = half + SPIN.reach - .1; if (x > box.min.x - by && x < box.max.x + by && z > box.min.z - by && z < box.max.z + by && y < box.max.y && y + tall > box.min.y) return true; } return false; };
  const place = c => c.mesh?.position ?? c.pos ?? c.group?.position;
  if (level.crates.some(c => c.alive && !c.pending && (c.tnt || c.nitro) && met(c.box, [0, 0, 0], 22))) return want;
  let now = level.enemies.some(e => { if (!e.alive || !e.spinKill) return false; const to = mind.foes.get(e), from = went.get(e) ?? to; return met(e.box, [to.x - from.x, to.y - from.y, to.z - from.z], SPIN.soon); });
  if (!now && p.state === 'grind') now = level.crates.some(c => c.bang && !c.bangUsed && met(c.box, [0, 0, 0], SPIN.soon));
  if (!now && p.grounded && !p.freeSkate && p.state === 'ride' && !want.jump && want.x) {
    const far = 1.8 + Math.hypot(v[0], v[2]) * 7, ahead = c => { const q = place(c); if (!q || Math.abs(q.y - p.pos.y) > 1.4) return false; const on = (q.x - p.pos.x) * Math.sign(want.x); return on > .3 && on < far && Math.abs(q.z - p.pos.z) < 1; };
    now = level.crates.some(c => c.alive && !c.pending && !c.metal && !c.metalBounce && !c.bangUsed && ahead(c)) || level.checkpoints.some(c => !c.active && ahead(c));
  }
  if (!now) return want; mind.held = mind.n + SPIN.press; mind.next = mind.n + SPIN.every; return { ...want, spin: true };
}
