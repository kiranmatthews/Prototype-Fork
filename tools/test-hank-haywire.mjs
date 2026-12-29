import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { withBlockworksRuntime } from './blockworks-runner.mjs';
import { HANDS, pilot } from './hank/pilot.mjs';

// The Last Straw: Hank Haywire, the Maynard Quay boss. Two kites over a wheat field, seen from behind the rider, and every one of
// Hank's ten points is taken by swinging into him.
//
// rules   The fight as numbers, on the game's own swing. Whoever leaves the red as he sees it and holds is never struck: not by one blow
//         and not by a run of them, from any state of the swing, a fifth to more than half a second late. What is green is never in what
//         is red. One who only leans gets to nothing. A tap of Jump is enough, and neither holding nor tapping it is a way to stay up. The
//         first wire comes cold and only trips. No opening shuts on somebody who is on his way to it, and boots count wherever they
//         touch him. A very slow thumb still gets over the top in the last act.
// hands   Whole fights flown by thumbs of every kind (tools/hank/pilot.mjs): all who swing win; who does nothing, holds one side or
//         mashes never takes a point.
// fight   The production Level and Player from the first step to the results, by device input alone; and a rider who leaves the
//         controls alone, who is struck by the scythe (not a fall) and stood back at the start.
// stops   K and L; a death in each round goes back to the start of that round.
// deaths  Each of the ends he can come to under the kite leaves him in the middle of the picture, and leaves nothing on him.
// verbs   Who never touches the stick, and who never presses Jump, get no further than the round that asks for it.
// look    What is to be seen is in the picture at every shape of screen, and what is seen in the fight has been shown to the loading screen.
//
// node tools/test-hank-haywire.mjs [part,part...] runs only those, in this process.
const PARTS = ['rules', 'hands', 'fight', 'stops', 'deaths', 'verbs', 'look'], ID = 'the-last-straw';
const only = process.argv[2]?.split(',') ?? null;
if (!only) { for (const name of PARTS) { const { status } = spawnSync(process.execPath, [fileURLToPath(import.meta.url), name], { stdio: 'inherit' }); if (status) process.exit(status); } process.exit(0); }
const part = name => only.includes(name), DEG = 180 / Math.PI, STEP = 1 / 60;

// ------------------------------------------------------------- the fight as numbers --

async function withRules(run) {
  const server = await createServer({ appType: 'custom', logLevel: 'silent', server: { middlewareMode: true, hmr: false, watch: null } });
  try { await run({ ...await server.ssrLoadModule('/src/boss/hankFight.ts'), ...await server.ssrLoadModule('/src/kiteRoute.ts') }); } finally { await server.close(); }
}

/** A rider on the game's own swing, and on a flat road; no game round him. */
function bench({ HankFight, KiteSwing }) {
  const fight = new HankFight(), swing = new KiteSwing(); fight.reset(true);
  let x = 0, y = 0, vy = 0, vx = 0, air = false, charge = 0, held = false, grace = 0, how = '';
  const one = {
    fight, swing, t: 0, clips: 0, get how() { return how; },
    step({ stick = 0, jump = false, spin = false }) {
      const r = fight.rider; grace = Math.max(0, grace - STEP);
      if (r.alive) {
        if (fight.gone) { swing.reset(); vy -= 24 * STEP; y = Math.max(0, y + vy * STEP); }
        else if (fight.flight) {
          if (!swing.active) swing.begin(x, y, vx, air ? vy : 0, fight.flight);
          swing.step(STEP, stick, jump, fight.flight, 1e9, 0); x = swing.x; y = swing.rise; vx = swing.vx; vy = swing.vy; air = true; charge = 0;
        } else {
          if (swing.active) { swing.reset(); vx = 0; }
          vx += (stick * (air ? 4.5 : 9) - vx) * 16 * STEP; x = Math.max(-7, Math.min(7, x + vx * STEP));
          if (jump) charge = Math.min(1, charge + STEP / .4); else { if (held && !air) { vy = 6.5 + 4.5 * charge; air = true; } charge = 0; }
          if (air) { vy -= (vy > 0 ? 16 : 24) * STEP; y += vy * STEP; if (y <= 0 && vy < 0) { y = vy = 0; air = false; } }
        }
        held = jump;
        for (const o of fight.orders.splice(0)) {
          if (o.do === 'push' && swing.active) swing.spin += o.spin;
          else if (o.do === 'kick' && swing.active) { swing.bump(o.side, swing.x); swing.spin = o.side * Math.max(o.spin, Math.abs(swing.spin)); }
          else if (o.do === 'launch') { vy = Math.max(vy, o.speed); air = true; }
          else if (o.do === 'stagger' && !grace) { grace = o.grace; one.clips++; }
          else if (o.do === 'kill') { r.alive = false; how = o.how; }
        }
        Object.assign(r, { flying: swing.active, angle: swing.angle, spin: swing.spin, lift: swing.lift, slipping: swing.slipping, stick, x, y, climb: vy, pace: 18, onGround: !air && !swing.active, spinning: spin, started: true });
      }
      fight.step(STEP); fight.hitStop = 0; fight.bankDue = false; one.t += STEP;
      if (!r.alive && fight.deadT > 2.2) { x = y = vx = vy = 0; air = false; swing.reset(); fight.reset(false); }
    },
  };
  return one;
}

if (part('rules')) await withRules(async m => {
  const { HankFight, KiteSwing, feet, rad, HANG, ROPE } = m, W = HANG.rate, states = [];
  for (const far of [0, 12, 25, 40, 55, 70, 85, 97]) for (let k = 0; k < (far ? 16 : 1); k++) {
    const turn = k / 16 * 2 * Math.PI, a = rad(far) * Math.cos(turn); states.push({ far, a, w: -Math.sign(Math.sin(turn)) * Math.sqrt(Math.max(0, 2 * W * W * (Math.cos(a) - Math.cos(rad(far))))) });
  }
  /** One run of attacks against one who leaves each red `late` after it is lit, and holds the stick there. */
  const meet = (make, state, late) => {
    const fight = new HankFight(), swing = new KiteSwing(), r = fight.rider; fight.reset(true); swing.begin(0, 1.1, 0, 0, fight.line); swing.angle = state.a; swing.spin = state.w;
    const set = () => Object.assign(r, { flying: true, angle: swing.angle, spin: swing.spin, lift: swing.lift, x: swing.x, y: swing.rise, onGround: false, started: true, pace: 18 }); set();
    Object.assign(fight.hank, { x: 0, y: 8, z: -9 }); let over = false, stick = Math.sign(state.w), t = 0, warned = Infinity; const seen = new Map();
    fight.script = (function* () { yield* make(fight); over = true; for (;;) yield; })();
    for (; t < 14 && !over; t += STEP) {
      for (const red of fight.reds) if (!seen.has(red)) seen.set(red, t);
      const known = [...seen].filter(([, at]) => t >= at + late).pop(); if (known) stick = -known[0].side;
      swing.step(STEP, stick, false, fight.line, 1e9, 0); set(); fight.step(STEP); fight.notes.length = 0;
      if (fight.orders.some(o => o.do === 'kill')) { const [red, at] = [...seen].pop(); return { struck: true, warned: t - at, red }; }
      for (const o of fight.orders.splice(0)) if (o.do === 'push') swing.spin += o.spin;
    }
    return { struck: false, t, warned };
  };
  const all = function* (...some) { for (const one of some) yield* one; };
  const attacks = {
    'the first reap': f => f.reap(1.75), 'reap and reap': f => all(f.reap(1.45), f.reap(1.4)), 'three reaps': f => all(f.reap(1.35), f.reap(1.25), f.reap(1.2)),
    'three strings': f => f.volley([1.95, 1.65, 1.6]), 'four strings': f => f.volley([1.75, 1.6, 1.55, 1.5]), 'a reap and a string': f => all(f.reap(1.35), f.volley([1.7])), 'lightning': f => f.volley([2.2, 1.8, 1.8], 'bolt'),
  };
  for (const [name, make] of Object.entries(attacks)) for (const late of [.2, .33, .45, .55]) {
    const hit = states.filter(state => meet(make, state, late).struck); assert.equal(hit.length, 0, `${name}: one who left the red ${late} s after it was lit was struck from ${hit.length} of ${states.length} states of the swing, the first ${JSON.stringify(hit[0])}`);
  }
  // Whoever does not leave is struck, and never with less than 1.6 s of red before it.
  for (const [name, make] of Object.entries(attacks)) { const o = meet(make, { a: 0, w: 0 }, 99); assert.ok(o.struck, `${name}: one who hung there was not struck`); assert.ok(o.warned > 1.6, `${name}: struck after ${o.warned.toFixed(2)} s of red`); }

  // One who only leans gets to nothing; one who swings across comes to it.
  const reach = (from, stick) => { const swing = new KiteSwing(), f = new HankFight(); swing.begin(0, 1.1, 0, 0, f.line); swing.angle = rad(from); let far = 0; for (let t = 0; t < 4; t += STEP) { swing.step(STEP, stick, false, f.line, 1e9, 0); far = Math.max(far, swing.angle); } return far; };
  const wound = feet(rad(57)), nearest = a => { let d = 99; for (let q = 0; q <= a; q += .01) { const p = feet(q); d = Math.min(d, Math.hypot(p.x - wound.x, p.y - wound.y)); } return d; };
  assert.ok(nearest(reach(0, 1)) > 2.4, 'one who leaned from hanging still reached him'); assert.ok(nearest(reach(-23, 1)) < 1, 'one who swung across did not');

  // Jump is a move: the shortest tap has him up for the best part of a second, and however long it is held he comes down again until it is pressed afresh.
  const climb = held => { const swing = new KiteSwing(), f = new HankFight(); swing.begin(0, 1.1, 0, 0, f.line); let up = 0, last = 0; for (let t = 0; t < 4; t += STEP) { swing.step(STEP, 0, t < held, f.line, 1e9, 0); if (swing.lift > .7) up += STEP; last = swing.lift; } return { up, last }; };
  const tap = climb(.03), hold = climb(9); assert.ok(tap.up > .5 && tap.up < 1, `a tap has him up ${tap.up.toFixed(2)} s`); assert.ok(hold.up > 1.2 && hold.up < 1.9 && hold.last < .05, `held, ${hold.up.toFixed(2)} s, and still ${hold.last.toFixed(2)} up at the end`);
  // (tapped without a stop, he still comes down between one and the next)
  { const swing = new KiteSwing(), f = new HankFight(); swing.begin(0, 1.1, 0, 0, f.line); let low = 0; for (let t = 0; t < 20; t += STEP) { swing.step(STEP, 0, t % .35 < .12, f.line, 1e9, 0); if (feet(0, swing.lift).y < m.OVER_WIRE) low += STEP; } assert.ok(low > 2, `tapping Jump all the time he was low enough for a wire for ${low.toFixed(1)} s of 20`); }
  // The first wire is cold: it trips one who hangs there, and that is all. The next one is not.
  { const one = bench(m), clips = []; one.fight.debugRound(3); let cold = 0; while (one.fight.rider.alive && one.t < 30) { one.step({}); if (one.fight.reds.some(red => red.cold)) cold++; assert.ok(!one.fight.wire || !!one.fight.above === one.fight.reds.some(red => red.shape === 'low'), 'a wire without the sign over it'); for (const n of one.fight.notes.splice(0)) if (n.say === 'clip') clips.push(one.t); }
    assert.ok(cold > 60, 'no cold wire'); assert.equal(clips.length, 1, `tripped ${clips.length} times`); assert.equal(one.how, 'wire', `and then died of ${one.how}`); }
  // An opening that would shut on his way up to it waits for him; one that nobody is on his way to shuts. And boots count from his hat to his shins.
  const opening = (from, spin, seconds, at) => { const fight = new HankFight(), swing = new KiteSwing(), r = fight.rider; fight.reset(true); swing.begin(0, 1.1, 0, 0, fight.line); swing.angle = rad(from); swing.spin = spin; fight.does('wound', 0, 1); Object.assign(fight.hank, { x: at.x, y: at.y, z: -.6 }); let got = null;
    fight.script = (function* () { got = yield* fight.open('hank', 1, { ...at, r: 1.75 }, seconds); for (;;) yield; })(); for (let t = 0; t < 3 && got === null; t += STEP) { swing.step(STEP, 1, false, fight.line, 1e9, 0); Object.assign(r, { flying: true, angle: swing.angle, spin: swing.spin, lift: swing.lift, x: swing.x, y: swing.rise, started: true, stick: 1 }); fight.step(STEP); } return got; };
  assert.equal(opening(8, 4.2, .1, wound), true, 'it shut in his face'); assert.equal(opening(0, 0, .1, wound), false, 'it waited for one who hung there'); for (const up of [1.2, -1.3]) assert.equal(opening(-30, 3.2, 4, { x: feet(rad(48)).x + .9, y: feet(rad(48)).y - up }), true, `boots ${up > 0 ? 'over his hat' : 'through his shins'} did nothing`);
  // Somebody who answers a light only after seven tenths of a second gets over the top all the same.
  const slow = { react: .7, vary: .1, over: -.1, late: .12, rock: .5, wrong: 1 / 3, fix: .5, jump: [.45, .2, .3], knows: .8, pops: .1, haul: 0 }, took = []; for (let seed = 1; seed <= 12; seed++) { const one = bench(m), fly = pilot(slow, seed * 41); one.fight.debugRound(4); while (!one.fight.beaten && one.t < 200) { one.step(fly(one.fight, one.t)); one.fight.notes.length = 0; } took.push(one.t); }
  assert.ok(Math.max(...took) < 120, `a slow thumb was at the last act for ${Math.max(...took).toFixed(0)} s`);
  // Nobody leans his way over the wire: that is what Jump is for.
  assert.ok(feet(rad(HANG.lean + 1.5)).y < m.OVER_WIRE, 'one who only leans has his feet over the wire'); assert.equal(ROPE, 9);
  console.log(`rules: ${Object.keys(attacks).length} runs of attacks from ${states.length} states of the swing at four reaction times, nobody struck who left; the first wire only trips; a slow thumb is done with the last act in ${took.sort((a, b) => a - b)[6].toFixed(0)} s`);
});

if (part('hands')) await withRules(async m => {
  const whole = (kind, seed, limit = 620, habit = {}) => {
    const one = bench(m), fly = pilot(kind, seed, habit), out = { deaths: 0, swings: 0, opened: 0, shut: 0, hit: [], stop: 0 }; let was = true, hot = 0, cold = 0;
    while (one.t < limit && !one.fight.over && out.deaths < 16) {
      one.step(fly(one.fight, one.t)); const f = one.fight; out.stop = Math.max(out.stop, f.stop);
      for (const n of f.notes.splice(0)) { if (n.say === 'top') out.swings++; if (n.say === 'open') out.opened++; if (n.say === 'shut') out.shut++; if (n.say === 'tock' || n.say === 'throw') out.hit.push(f.health); }
      // (what is green is never in what is red)
      if (f.green && f.reds.some(red => red.shape === 'half' && !red.faint && red.side === f.green.side && Math.abs(f.green.x) > .5)) { hot += STEP; } else hot = 0; cold = Math.max(cold, hot);
      if (was && !f.rider.alive) out.deaths++; was = f.rider.alive; out.low = Math.min(out.low ?? 0, f.rider.y);
    }
    return { ...out, won: one.fight.over, time: one.t, cold };
  };
  const RUNS = 24, bounds = { good: [.35, 1], learned: [.8, 1], novice: [1.6, 1], stubborn: [2, .95], poor: [6, .85] };
  for (const kind of Object.keys(HANDS)) {
    const runs = Array.from({ length: RUNS }, (_, i) => whole(kind, 101 + i * 37)), won = runs.filter(r => r.won), deaths = runs.reduce((n, r) => n + r.deaths, 0) / RUNS, times = won.map(r => r.time).sort((a, b) => a - b), mid = times[times.length >> 1];
    console.log(`hands: ${kind.padEnd(8)} won ${won.length}/${RUNS}, ${mid?.toFixed(0)} s in the middle, ${deaths.toFixed(2)} deaths, ${(runs.reduce((n, r) => n + r.swings, 0) / RUNS).toFixed(0)} half swings, ${(runs.reduce((n, r) => n + r.shut, 0) / RUNS).toFixed(1)} openings missed`);
    const [most, least] = bounds[kind]; assert.ok(won.length >= RUNS * least, `${kind}: only ${won.length} of ${RUNS} got to the end`); assert.ok(deaths <= most, `${kind}: ${deaths.toFixed(2)} deaths a fight`);
    assert.ok(mid > 120 && mid < (kind === 'poor' ? 300 : 220), `${kind}: ${mid?.toFixed(0)} s`); for (const r of runs) assert.ok(r.cold < .1, `${kind}: for ${r.cold.toFixed(2)} s the green was in the red`);
    for (const r of won.filter(r => !r.deaths)) assert.deepEqual(r.hit, [9, 8, 7, 6, 5, 4, 3, 2, 1, 0], `${kind}: his points went ${r.hit}`);
  }
  // Habits that are nobody's fault: a key held forward with the stick (which leaves .71 of it), Jump tapped all the time, and hopping along the road. They win as anyone does, and nobody goes through the road.
  for (const [name, habit] of [['holds Forward', { tilt: .71 }], ['taps Jump', { tap: .5 }], ['taps it fast', { tap: .35 }], ['hops along', { hop: true }]]) {
    const runs = Array.from({ length: 12 }, (_, i) => whole(i % 2 ? 'novice' : 'good', 11 + i * 53, 620, habit)), won = runs.filter(r => r.won), low = Math.min(...runs.map(r => r.low)); assert.ok(won.length >= 11, `one who ${name} won ${won.length} of 12`); assert.ok(low > -.3, `one who ${name} was ${low.toFixed(1)} m under the road`);
    const times = won.map(r => r.time).sort((a, b) => a - b); console.log(`hands: one who ${name} won ${won.length}/12, ${times[times.length >> 1].toFixed(0)} s in the middle, ${(runs.reduce((n, r) => n + r.deaths, 0) / 12).toFixed(2)} deaths`);
  }
  for (const kind of ['idle', 'hugger', 'masher']) { const r = whole(kind, 5, 90); assert.equal(r.hit.length, 0, `${kind} took a point`); assert.ok(r.deaths >= 4, `${kind} died ${r.deaths} times in a minute and a half`); }
  console.log('hands: who does nothing, holds one side or mashes never takes a point');
});

// ------------------------------------------------------------------ the game itself --

const runtime = (run, seconds = 400) => withBlockworksRuntime(g => run({ ...g, step: input => g.tick(input) }), { modulePath: '/src/levels/the-last-straw.ts', source: m => m.LAST_STRAW_LEVEL, levelId: ID, endlessDeaths: true, maxFrames: Math.round(seconds * 60) });
const flown = (g, fly, at = { t: 0 }) => { const u = fly(g.l.boss.fight, at.t); at.t += STEP; g.step({ moveX: u.stick, jumpHeld: u.jump, spinHeld: u.spin }); };

if (part('fight')) await runtime(g => {
  const { l, p } = g, boss = l.boss, fight = boss.fight; assert.equal(boss.diagnostics.kind, 'hank'); assert.equal(l.checkpoints.length, 3); assert.equal(boss.maxHealth, 10);
  // Hands off: he is struck, by the scythe, and stood back where he started.
  let t = 0; const start = p.pos.clone(); while (p.state !== 'dead' && t < 40) { g.step({}); t += STEP; }
  assert.equal(p.state, 'dead', 'one who left the controls alone was still there after 40 s'); assert.ok(t > 6 && t < 35, `struck after ${t.toFixed(1)} s`); assert.equal(boss.health, 10); assert.equal(fight.stop, 0);
  for (let k = 0; k < 60 * 6 && p.state === 'dead'; k++) g.step({}); assert.notEqual(p.state, 'dead'); assert.ok(p.pos.distanceTo(start) < 3, 'and not stood back at the start');
  // And the whole of it, without a death.
  const fly = pilot('good', 5), at = { t: 0 }, hits = []; let health = boss.health, worst = 0, last = p.pos.clone(), deaths = p.totalDeaths, far = 0; const says = new Set(), say = fight.notes.push.bind(fight.notes); fight.notes.push = (...n) => { for (const one of n) says.add(one.say); return say(...n); };
  while (p.state !== 'finished' && at.t < 300) {
    flown(g, fly, at); assert.ok(Number.isFinite(p.pos.x + p.pos.y + p.pos.z), 'he is nowhere');
    if (boss.health < health) { assert.equal(boss.health, health - 1, 'two points at once'); hits.push([boss.health, +at.t.toFixed(1)]); health = boss.health; }
    if (p.state !== 'dead') worst = Math.max(worst, p.pos.distanceTo(last)); last.copy(p.pos);
    // Where Hank is to be hit is where the green is.
    if (fight.green?.on === 'hank' && fight.act === 'wound' && fight.actT > .3) far = Math.max(far, Math.hypot(fight.hank.x - fight.green.x, fight.hank.y - fight.green.y));
  }
  assert.equal(p.state, 'finished', `the fight stood at ${JSON.stringify(boss.diagnostics)}`); assert.equal(p.totalDeaths, deaths, 'a good thumb died'); assert.equal(boss.health, 0); assert.ok(boss.defeated && boss.canFinish);
  assert.ok(at.t > 120 && at.t < 240, `won in ${at.t.toFixed(0)} s`); assert.ok(worst < 1.1, `he was moved ${worst.toFixed(2)} m in one step`); assert.ok(far < .6, `Hank hung ${far.toFixed(2)} m from the green`);
  for (const one of ['draw', 'reap', 'sling', 'boot', 'wire-by', 'tyre', 'ping', 'twang', 'whump', 'bolt', 'over', 'throw', 'thunk', 'perch', 'sigh']) assert.ok(says.has(one), `never came to '${one}'`);
  console.log(`fight: struck at ${t.toFixed(1)} s with hands off; won in ${at.t.toFixed(1)} s, points at ${hits.map(([h, s]) => `${s}`).join(', ')} s; at most ${worst.toFixed(2)} m a step`);
});

if (part('stops')) await runtime(g => {
  const { l, p } = g, boss = l.boss, fight = boss.fight, HEALTH = [10, 7, 4, 1], Z = [0, -900, -1800, -2700];
  const warp = by => { g.step(by > 0 ? { warpForwardPressed: true } : { warpBackPressed: true }); };
  const go = stop => { p.respawn(l, true); boss.debugRound(stop + 1); if (stop) p.pos.copy(l.checkpoints[stop - 1].spawnPos); p.settle(l); boss.debugRound(stop + 1); };
  for (const stop of [0, 1, 2, 3]) {
    go(stop); for (let k = 0; k < 90; k++) g.step({}); assert.equal(fight.stop, stop); assert.equal(boss.health, HEALTH[stop]); assert.ok(Math.abs(p.pos.z - Z[stop]) < 60, `stop ${stop + 1} is at ${p.pos.z.toFixed(0)}`); assert.notEqual(p.state, 'dead'); assert.ok(p.kiteTowing, 'the kite has him');
    // Hands off, he dies of it, and comes back to the start of the same round.
    let t = 0; while (p.state !== 'dead' && t < 45) { g.step({}); t += STEP; } assert.equal(p.state, 'dead', `stop ${stop + 1}: still there after 45 s`); const z = p.pos.z; for (let k = 0; k < 60 * 6 && p.state === 'dead'; k++) g.step({});
    assert.notEqual(p.state, 'dead'); assert.equal(fight.stop, stop, 'back in another round'); assert.equal(boss.health, HEALTH[stop]); assert.ok(Math.abs(p.pos.z - Z[stop]) < 4, `stood back at ${p.pos.z.toFixed(0)} from ${z.toFixed(0)}`);
    console.log(`stops: round ${stop + 1} from ${Z[stop]} m, ${HEALTH[stop]} left; hands off he lasts ${(t + 1.5).toFixed(1)} s and comes back to it`);
  }
  // K and L, from the middle of things: in the swing, dead, and with Hank already on his way. Whatever was going on, the round begins and he is under his kite.
  const stands = (stop, when) => { assert.equal(fight.stop, stop, `${when}: in round ${fight.stop + 1}`); for (let k = 0; k < 200; k++) g.step({}); assert.equal(boss.health, HEALTH[stop], when); assert.ok(p.kiteRouteDistance >= 0 && fight.rider.started && fight.clock > 1, `${when}: he stands there and nothing begins`); };
  go(0); for (let k = 0; k < 420; k++) g.step({}); for (const [by, stop] of [[1, 1], [1, 2], [1, 3], [-1, 2], [-1, 1], [-1, 0]]) { warp(by); stands(stop, `${by > 0 ? 'L' : 'K'} to round ${stop + 1}`); }
  for (const [when, is] of [['K as he is thrown', () => fight.act === 'thrown' && fight.actT > .4], ['K on the pole', () => fight.act === 'pole' && fight.actT > 1]]) {
    go(3); const fly = pilot('good', 9), at = { t: 0 }; while (!is() && at.t < 60) flown(g, fly, at); assert.ok(is(), when); warp(-1); stands(2, when);
  }
  console.log('stops: K and L from the swing, from the ground, as he is thrown and from the pole');
  // The last act from its own start, to the results. Whatever he still holds as Hank lets go of him, he comes down on his board and rolls up to the pole.
  let quick = 99; for (const [hand, seed, held] of [['good', 9, {}], ['good', 1, { moveX: 1, jumpHeld: true }], ['novice', 1, { moveX: -1, spinHeld: true, grabHeld: true }], ['learned', 4, { moveX: 1, moveY: -1, grindHeld: true }]]) {
    go(3); const fly = pilot(hand, seed), at = { t: 0 }; while (!fight.gone && at.t < 90) flown(g, fly, at); assert.ok(fight.gone, JSON.stringify(boss.diagnostics));
    while (p.state !== 'finished' && at.t < 100) { assert.ok(!p.isBailing && p.freeSkate, `${hand} ${seed}: off his board ${fight.thrown.toFixed(1)} s after the throw`); g.step(held); at.t += STEP; }
    assert.equal(p.state, 'finished', JSON.stringify(boss.diagnostics)); const { pole } = boss.stage, z = p.pos.z - pole.z, x = pole.x - p.pos.x; assert.ok(z > .5 && z < 2.5 && x > 3 && x < 5, `${hand} ${seed}: he stands ${z.toFixed(1)} m short of the pole and ${x.toFixed(1)} beside it`); quick = Math.min(quick, at.t);
  }
  console.log(`stops: the last act alone in ${quick.toFixed(1)} s, and he rolls up to the pole on his board whatever he holds`);
});

if (part('deaths')) await runtime(g => {
  const { l, p, THREE: T } = g, boss = l.boss, fight = boss.fight, hips = new T.Vector3(), { relics } = boss;
  const paint = () => { const all = new Map(); p.bodyGroup.traverse(o => { if (o.isMesh) for (const m of [o.material].flat()) if (m.emissive) all.set(m.uuid, m.color.getHexString() + m.emissive.getHexString()); }); return all; }; let clean = null;
  for (const [how, stop] of [['pumpkin', 1], ['wire', 2], ['bolt', 3], ['bale', 0], ['scythe', 0], ['pumpkin', 1], ['wire', 2]]) {
    p.respawn(l, true); boss.debugRound(stop + 1); if (stop) p.pos.copy(l.checkpoints[stop - 1].spawnPos); p.settle(l); boss.debugRound(stop + 1);
    const fly = pilot('good', 5), at = { t: 0 }; for (let k = 0; k < 30; k++) flown(g, fly, at); clean ??= paint();
    if (how === 'bale') { fight.script = (function* () { yield* fight.wait(.3); yield* fight.bales(); })(); while (fight.rider.alive && at.t < 30) { g.step({}); at.t += STEP; } }
    else { while (!(fight.rider.flying && fight.clock > 2.5 && Math.abs(Math.sin(fight.rider.angle)) > .5) && at.t < 60) flown(g, fly, at); fight.fells(how, Math.sign(fight.rider.angle)); g.step({}); }
    assert.equal(p.state, 'dead', how); assert.equal(fight.by, how); let t = 0, far = 0; const seen = { lantern: false };
    while (p.state === 'dead' && t < 8) { g.step({}); boss.present(1); t += STEP; seen.lantern ||= relics.lantern.root.visible; if (t > 1.25 && how !== 'scythe') { p.kiteStage.puppet.hips.getWorldPosition(hips); far = Math.max(far, Math.abs(hips.x), Math.abs(hips.z - p.pos.z)); } }
    assert.notEqual(p.state, 'dead', `${how}: he stays dead`); assert.ok(far < 2.2, `${how}: he comes to rest ${far.toFixed(1)} m from the middle of the picture`); assert.equal(seen.lantern, how === 'pumpkin', `${how}: the pumpkin on his head`);
    for (let k = 0; k < 4; k++) { g.step({}); boss.present(1); } const now = paint(); for (const [id, was] of clean) assert.equal(now.get(id), was, `${how}: he came back another colour`);
    assert.ok(!relics.lantern.root.visible && !relics.lines.mesh.visible && !p.kiteStage.fate.active, `${how}: something of it is still about him`);
  }
  console.log('deaths: a pumpkin on his head, the current through him twice over, a bale over him, and the glass; each in the picture, and none of it left on him');
});

if (part('verbs')) await withRules(async m => {
  for (const [without, stop, floor] of [['swing', 0, 10], ['jump', 2, 4]]) for (const seed of [3, 14, 41]) {
    const one = bench(m), fly = pilot('good', seed, { without }); if (stop) one.fight.debugRound(stop + 1); let least = 10; while (one.t < 150) { one.step(fly(one.fight, one.t)); least = Math.min(least, one.fight.health); one.fight.notes.length = 0; }
    assert.ok(least >= floor, `without '${without}' he took Hank to ${least}`);
  }
  console.log('verbs: nobody gets through round one without swinging, or takes a point in round three without Jump');
});

if (part('look')) await runtime(async g => {
  const { l, p, THREE: T } = g, boss = l.boss, fight = boss.fight, v = new T.Vector3(), { ColossusCamera } = await g.server.ssrLoadModule('/src/boss/colossusCamera.ts');
  // (the game's own camera, late as it is, and not only where it is told to go)
  const shapes = [[16, 9], [4, 3], [1, 1], [9, 16], [21, 9]], outside = {}; const lens = shapes.map(([w, h]) => ({ c: new T.PerspectiveCamera(58, w / h, .1, 900), rig: new ColossusCamera(), name: `${w}:${h}` }));
  const fly = pilot('good', 7), clock = { t: 0 }; let frames = 0;
  while (p.state !== 'finished' && clock.t < 260) {
    flown(g, fly, clock); boss.present(1); for (const { c, rig } of lens) { rig.restore(c); rig.apply(c, boss, p.pos, STEP); } if (frames++ % 6 || fight.view === 'throw' || fight.view === 'pole') continue;
    // (when nothing is asked of him the lens may look at somebody else: as soon as anything can touch him, or he it, he is in the picture)
    if (!fight.reds.length && !fight.green && !fight.lumps.length && fight.beat !== 'skims') continue;
    lens.forEach(({ c, name }) => {
      const miss = (what, x, y, z, slack = 1) => { v.set(x, y, z).project(c); if (Math.abs(v.x) > slack || Math.abs(v.y) > slack) (outside[`${name} ${what}`] ??= []).push(`${fight.act} ${v.x.toFixed(2)},${v.y.toFixed(2)}`); };
      miss('the rider', p.pos.x, p.pos.y + 1.3, p.pos.z, .98); const h = fight.hank, z = p.pos.z;
      if (['draw', 'reap', 'wound', 'whirl', 'tyre', 'kite', 'conduct'].includes(fight.act) && fight.actT > .5) miss('Hank', h.x, h.y, z + h.z, 1);
      if (fight.green) miss('the green', fight.green.x, fight.green.y, z, 1); if (fight.above) miss('the way over the wire', fight.above.x, fight.above.y, z, 1);
    });
  }
  assert.equal(p.state, 'finished'); for (const [what, list] of Object.entries(outside)) console.log(`look: ${what} out of the picture ${list.length} times, as ${[...new Set(list)].slice(0, 3).join('; ')}`);
  const bad = Object.entries(outside).filter(([what, list]) => list.length > (what.startsWith('9:16') ? 40 : 6)); assert.equal(bad.length, 0, `${bad.map(([what, list]) => `${what} (${list.length})`).join(', ')} out of the picture`);
  // What the fight shows, the loading screen has been shown.
  const hidden = new Set(), seen = o => { for (let n = o; n; n = n.parent) if (!n.visible) return false; return true; }; boss.warm(true); boss.root.traverse(o => { if (o.isMesh && !seen(o)) hidden.add(o.name); }); boss.warm(false); assert.equal(hidden.size, 0, `not warmed: ${[...hidden]}`);
  let meshes = 0; boss.root.traverse(o => { if (o.isMesh) meshes++; }); console.log(`look: everything in the picture at ${shapes.length} shapes of screen; ${meshes} meshes, all of them made before the start`);
});
