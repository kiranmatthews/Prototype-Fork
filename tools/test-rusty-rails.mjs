import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { withBlockworksRuntime } from './blockworks-runner.mjs';

// Rusty Rails: Madame Petra Fye, the Spooky Shores boss. A chase down a ruined sea viaduct after a gorgon's
// train, seen from behind the rider, in which every one of her ten points is taken by grinding. The whole
// fight runs on the production Level and Player.
//
// Part one leaves the controls alone: nothing may be won that way, and one of her strikes (not a fall) kills a
// rider who stands still, then stands him back at the spawn.
// Part two steps the debug stops (K and L): the three rounds and the finale, each on its own line, with ground
// under him.
// Part three plays the fight by device input alone: dodging her strikes and grinding the lock that sticks;
// grinding both broods to pieces; keeping behind the statues and climbing her hair where it has turned to
// stone; wearing her last three locks through while she shakes them and throws things; and in the finale,
// lighting her mirror by grinding, up her tail, past the look, and away from her head to the end of the line.
// Part four dies in that getaway: she stays beaten, and only the getaway is to do again.
const ID = 'rusty-rails', SLOT = 'ghost-train';
const LINES = [0, 400, 800, 1200], HEALTH = [10, 7, 4, 1];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), laneX = lane => (lane - 1) * 3.2, round = v => +v.toFixed(2);

/** A rider with a thumb and a reaction time, who reads the fight off its diagnostics as a player reads it off the screen. */
class Pilot {
  constructor(r) { Object.assign(this, { r, p: r.p, boss: r.l.boss, plan: null, seen: new Map(), past: [], tapUntil: 0, tapDir: 0, goalUntil: 0 }); }
  get x() { return this.p.pos.x - this.boss.origin; } get s() { return -this.p.pos.z; } get t() { return this.r.frame / 60; } get on() { return this.p.state === 'grind'; }
  /** True once `now` has been true for a quarter of a second. */
  aware(key, now) { if (!now) { this.seen.delete(key); return false; } if (!this.seen.has(key)) this.seen.set(key, this.t); return this.t - this.seen.get(key) >= .26; }
  /** The needle, seen a sixth of a second late, pushed back for a moment or let go. */
  balance() {
    this.past.push(this.p.balance + this.p.balanceVel * .12); if (this.past.length > 10) this.past.shift();
    if (this.t < this.tapUntil) return this.tapDir;
    const lean = this.past[0]; if (Math.abs(lean) <= .16) return 0;
    this.tapDir = -Math.sign(lean) * (Math.abs(lean) > .45 ? 1 : .6); this.tapUntil = this.t + .1; return this.tapDir;
  }
  keep() { return { moveX: this.balance(), grindHeld: true }; }
  do(plan) { this.plan = plan; return plan.next().value; }
  sample(d) { if (this.plan) { const n = this.plan.next(); if (!n.done) return n.value; this.plan = null; } return this.think(d); }
  /** Off a rail, the way held first, and a fresh press to catch whatever is under him on the way down. */
  *hop(to, charge = 2, at = 3) {
    const dir = Math.abs(to - this.x) < .6 ? 0 : Math.sign(to - this.x);
    for (let i = 0; i < 2 && dir; i++) yield { moveX: dir };
    for (let i = 0; i < charge; i++) yield { moveX: dir, jumpHeld: true };
    yield { moveX: dir };
    for (const from = this.t; this.t - from < 1.6;) {
      if (this.t - from > .06 && (this.p.state === 'grind' || this.p.grounded && this.p.state !== 'air')) return;
      yield { moveX: Math.abs(this.x - to) < .5 ? 0 : Math.sign(to - this.x), grindHeld: this.p.vVel < at && this.t - from > .1 };
    }
  }
  /** Toward x: on foot straight at it, on the board by turning. */
  steer(x, grindHeld = false) {
    const { p } = this, e = x - this.x;
    if (p.freeSkate && p.grounded) return { moveX: clamp((clamp(e * .55, -.7, .7) - Math.atan2(p.axisF.x, -p.axisF.z)) * 3, -1, 1), moveY: 1, grindHeld };
    return { moveX: Math.abs(e) < .12 ? 0 : clamp(e * 1.4, -1, 1), moveY: 1, grindHeld };
  }
  /** A tap of Grind now and then. */
  tap(every) { return this.r.frame % every < 3; }
  think(d) {
    const { p, on } = this, lane = d.rider.lane, keep = () => this.keep();
    if (on && this.was !== p.grindRail) this.landed = this.t; this.was = on ? p.grindRail : null;
    if (on && this.t - this.landed < .13) return keep();
    if (p.state === 'dead' || p.isBailing) return { moveY: 1 };
    // (he ran off the deck with no Grind down and is walking the rail: on to his trucks)
    if (p.tightropeWalking && !on) return { moveX: 0, moveY: 1, grindHeld: this.tap(12) };
    if (d.finale) return this.last(d, d.finale, lane, on);
    if (d.mount) {
      const neck = d.stuck.find(one => one.index === d.mount.index), whip = Math.min(...(neck?.whips ?? []).filter(s => s > this.s - .5));
      if ((whip - this.s) / (p.speed + 7.5) < .28) return this.do(this.hop(this.x, 1));
      const gap = neck?.gaps.find(([from]) => from > this.s - .3);
      if (gap && (gap[0] - this.s) / Math.max(4, p.speed) < .1) return this.do(this.hop(this.x, 3, 1));
      return keep();
    }
    // Her hair down.
    const lying = d.tresses.filter(one => one.state === 'lies');
    if (lying.length || d.ride) {
      const mine = d.ride && d.tresses.find(one => one.i === d.ride.i);
      if (on && mine) {
        const near = lying.filter(one => one.i !== mine.i && Math.abs(one.x - this.x) < 4.2).sort((a, b) => (a.alarm > .4) - (b.alarm > .4) || (b.life > .15) - (a.life > .15) || Math.abs(a.x - this.x) - Math.abs(b.x - this.x))[0];
        const coming = Math.min(...[...mine.whips, ...(mine.last ? d.rolls : [])].map(([s, v]) => (s - this.s) / (p.speed + v)).filter(t => t > -.05));
        if (coming < .25) return this.do(this.hop(this.x, 1));
        if (near && (mine.state === 'dying' || this.aware(`alarm ${d.beat}`, mine.alarm > .3) || mine.life < .1 && !mine.last && near.alarm < .5)) return this.do(this.hop(near.x, 3));
        return keep();
      }
      if (on) {
        const same = lying.find(one => one.from < this.s - 2 && Math.abs(one.x - this.x) <= .6);
        return same ? this.do(this.hop(same.x)) : keep();
      }
      const to = lying.sort((a, b) => Math.abs(a.x - this.x) - Math.abs(b.x - this.x))[0];
      return this.steer(to.x, this.s > to.from + .6 && Math.abs(to.x - this.x) < 1.8 && this.tap(6));
    }
    // Her stare: be behind something that is stone already.
    const cover = d.covers.at(-1);
    if (cover && !(d.gaze.flare > 0 && d.covers.length === 1) && this.aware(`cover ${d.beat[0]}${cover.lane}`, /charge|dark|flare|torn|breathe|unmask/.test(d.beat))) {
      if (cover.lane === lane) return on ? keep() : this.steer(laneX(lane), this.tap(20));
      return on ? this.do(this.hop(laneX(lane + Math.sign(cover.lane - lane)), 3)) : this.steer(laneX(cover.lane));
    }
    // Her strike: be in another lane, and once making for one, get there.
    if (!on && this.goalUntil > this.t) return this.steer(this.goal);
    if (this.aware(`tell ${d.beat}`, /^tell/.test(d.beat) && this.boss.yankLane === lane)) {
      const to = laneX(lane === 1 ? (this.r.frame % 2 ? 0 : 2) : 1);
      if (on) return this.do(this.hop(to, 3));
      this.goal = to; this.goalUntil = this.t + .8; return this.steer(to);
    }
    const neck = d.stuck[0];
    if (this.aware('stuck', !!neck)) {
      const x = laneX(neck.lane), off = Math.abs(this.x - x);
      if (!on) return this.steer(x, off < 2 && this.s > neck.headS + 1.2 && this.tap(6));
      if (this.s > neck.nearS + 1 && off < 4) return this.do(off < .6 ? this.hop(x, 14, 9) : this.hop(x, 3));
    }
    // The brood: up behind one, or over the teeth of one, and stay on it.
    const prey = d.brood.filter(one => one.state !== 'arrive' && one.state !== 'dying' && one.far > this.s).sort((a, b) => a.near - b.near)[0];
    if (prey) {
      const x = laneX(prey.lane), off = Math.abs(this.x - x), ridden = d.brood.some(one => one.state === 'ridden');
      if (on && ridden) return keep();
      if (prey.way < 0) {
        const time = (prey.near - .5 - this.s) / (p.speed + 5);
        if (off > .6) return !on ? this.steer(x) : time > .9 ? this.do(this.hop(this.x + Math.sign(x - this.x) * 3.2, 3)) : keep();
        if (time > 0 && time < .27) return this.do(this.hop(x));
        return on ? keep() : this.steer(x, this.tap(20));
      }
      if (on) return off > .6 && this.s > prey.near - 3 ? this.do(this.hop(x, 3)) : keep();
      if (off < 1.9 && this.s > prey.near - 1.2) return this.steer(x, this.tap(6));
      return this.steer(off < 1.5 && this.s < prey.near ? x + (prey.lane === 2 ? -1.6 : 1.6) : x);
    }
    return on ? keep() : this.steer(laneX(lane), this.tap(40));
  }
  /** The finale: grind for light, leave the lanes she marks, hop what comes along the line, and up her tail. */
  last(d, f, lane, on) {
    const { p } = this, { track } = this.boss;
    if (f.on) { const whip = Math.min(...f.tail.whips.filter(s => s > this.s - .5)); return (whip - this.s) / (p.speed + 9.5) < .25 ? this.do(this.hop(this.x, 1)) : this.keep(); }
    const across = f.marked.find(one => one.lane < 0);
    if (across && across.s0 > this.s) return (across.s0 - this.s) / Math.max(5, p.speed) < .24 ? this.do(this.hop(this.x)) : on ? this.keep() : this.steer(laneX(lane));
    const go = to => on ? this.do(this.hop(laneX(to), 3)) : this.steer(laneX(to), this.tap(20));
    if (d.beat === 'reach') return this.aware('reach', true) && lane !== 1 ? go(1) : on ? this.keep() : this.steer(0, this.tap(20));
    const bad = at => f.beam.includes(at) || f.marked.some(one => one.lane === at), stands = at => track.railAt(at, this.s + 4) && track.railEnd(at, this.s + 4) > this.s + 14;
    const leave = this.aware(`marked ${d.beat}${lane}`, bad(lane)), short = on && d.beat !== 'curtain' && track.railEnd(lane, this.s) - this.s < Math.max(7, p.speed * .62);
    if (leave || short) { const to = [lane - 1, lane + 1].filter(at => at >= 0 && at <= 2 && !bad(at)).sort((a, b) => stands(b) - stands(a))[0] ?? (lane ? lane - 1 : 1); if (leave || stands(to)) return go(to); }
    return on ? this.keep() : this.steer(laneX(lane), this.tap(20));
  }
}

/** The same rider with no Grind button, and the stick held on forward: he runs her rails, and hops from one to the next. */
class Runner extends Pilot { get on() { return super.on || this.p.tightropeWalking; } sample(d) { return { ...super.sample(d), moveY: 1, grindHeld: false }; } }

await withBlockworksRuntime(async r => {
  const { p, l } = r, boss = l.boss, dt = r.dt;
  const registry = await r.server.ssrLoadModule('/src/level.ts'), campaign = await r.server.ssrLoadModule('/src/campaign.ts');
  const { CameraFallHold } = await r.server.ssrLoadModule('/src/cameraRig.ts'), lens = new CameraFallHold();

  // The slot keeps its durable progress key; the level in it has an id of its own.
  assert.ok(registry.normalizeCustomLevelData(r.source), 'the source must survive the import rules');
  assert.equal(registry.findLevel(ID)?.data, r.source, 'the registry serves the source itself');
  assert.equal(registry.findLevel(SLOT), null, 'no level answers to the slot key');
  const slot = campaign.campaignLevelByKey(SLOT);
  assert.equal(slot.levelId, ID); assert.equal(slot.boss, true); assert.equal(slot.islandId, 'island-3'); assert.equal(!!slot.placeholder, false);
  assert.equal(campaign.campaignLevelByKey('crab-chief').levelId, 'caldera-vert', 'High Chief Uga Haku keeps his own');
  assert.equal(l.isBossLevel, true); assert.equal(l.allowsCrystal, false); assert.equal(l.allowsBonus, false);
  assert.notEqual(l.alwaysSkate, true, 'the rider gets on and off his board');
  assert.equal(r.source.encounter, 'gorgon'); assert.ok(boss, 'the level owns its encounter');
  const kinds = r.source.components.map(c => c.t);
  assert.equal(kinds.filter(k => k === 'gate').length, 1, 'one gate'); assert.equal(kinds.filter(k => k === 'checkpoint').length, 3, 'a checkpoint for rounds two and three, and the finale');
  assert.ok(!l.sideScroll, 'seen from behind, down the line'); assert.ok(r.source.killY < -13, 'killY is under the sea');
  assert.ok(p.grounded && !p.freeSkate, 'the rider starts on foot');
  const spawn = p.pos.clone(), tuning = JSON.stringify(r.TUNING), time = () => round(r.frame * dt), events = [];

  // (what killed him, written down as it does)
  let cause = null; const die = p.die; p.die = function (how, origin) { if (this.state !== 'dead') cause = how; return die.call(this, how, origin); };
  let tail = false, d = boss.diagnostics, last = { health: 10, stop: 0, state: p.state, brood: [0, 0, 0, 0] };
  /** One fixed step, its events written down and the fight's standing rules checked. */
  const step = sample => {
    const before = boss.diagnostics; r.tick(sample); d = boss.diagnostics;
    if (d.finale?.on) tail = true; else if (p.state !== 'air') tail = false;
    assert.ok(p.pos.toArray().every(Number.isFinite) && Number.isFinite(d.wagon.s), 'the rider and her train are somewhere');
    // (he is up with her only when her own hair has taken him there, and thrown him)
    assert.ok(d.wagon.gap > (d.mount || d.ride || p.state === 'air' ? -1.5 : 3) || d.finale || p.state === 'dead', `he never runs her down (${d.wagon.gap} m in ${d.beat})`);
    // (the lens goes on with him through every hop from rail to rail: a bail or a death stops it, and nothing else)
    const stalled = lens.shouldHold(p, l.killY, () => p.cameraLandingAhead(l), () => p.cameraCanRecoverFall(l));
    assert.ok(!stalled || p.isBailing || p.state === 'dead', `the lens stopped on a hop (${d.beat}, height ${round(p.pos.y)})`);
    // (what is drawn of the line ahead is what there is to ride: a rail she has broken never comes back as a picture)
    const { track } = boss;
    track.tileOf.forEach((tile, slot) => { const s = (tile + .5) * 8; if (s > -p.pos.z && p.state !== 'dead') track.state[slot].rails.forEach((drawn, lane) => assert.ok(!drawn || track.railAt(lane, s), `a rail that is not there is drawn in lane ${lane}, ${round(s + p.pos.z)} m ahead (${d.beat})`)); });
    if (d.health < last.health) {
      assert.equal(d.health, last.health - 1, 'one point at a time');
      // (her last is the look: he has just flown past her off the end of her own tail)
      events.push({ t: time(), hit: d.health, stop: d.stop, by: before.mount ? 'lock' : before.ride ? 'tress' : before.finale && before.beat === 'air' && tail ? 'mirror' : null });
      assert.ok(events.at(-1).by, `only a grind hurts her (${last.health} to ${d.health} in ${before.beat})`);
    }
    if (d.brood.length) last.brood[d.stop] = Math.max(last.brood[d.stop], boss.brood.killed);
    if (p.state === 'dead' && last.state !== 'dead') events.push({ t: time(), death: d.beat, stop: d.stop, how: cause, rider: p.pos.toArray().map(round) });
    Object.assign(last, { health: d.health, stop: d.stop, state: p.state });
    return d;
  };
  const settle = () => { d = boss.diagnostics; Object.assign(last, { health: d.health, stop: d.stop, state: p.state }); };

  // Part one. Nobody at the controls.
  for (let i = 0; i < 60 * 40 && p.state !== 'dead'; i++) step({});
  assert.equal(p.state, 'dead', 'a rider who never moves is killed'); assert.equal(d.health, 10, 'and has not scratched her');
  assert.ok(p.pos.y > -3, 'by a blow, not a fall'); const killer = events.at(-1);
  for (let i = 0; i < 60 * 12 && p.state === 'dead'; i++) step({});
  assert.notEqual(p.state, 'dead', 'the rider is stood back up'); assert.ok(p.pos.distanceTo(spawn) < 1.5, 'at the spawn'); assert.equal(p.totalDeaths, 1);

  // Part two. The debug stops, there and back.
  const stops = [];
  for (const dir of [1, 1, 1, 1, -1, -1, -1, -1]) {
    const moved = p.warpCheckpoint(l, dir); settle(); step({});
    stops.push([moved, d.stop, d.health]); assert.ok(Math.abs(p.pos.x - LINES[d.stop]) < 1 && p.grounded, `stop ${d.stop} has its own line, and ground (${p.pos.toArray().map(round)})`);
  }
  assert.deepEqual(stops, [1, 2, 3, 3, 2, 1, 0, 0].map((stop, i) => [i !== 3 && i !== 7, stop, HEALTH[stop]]));

  // Part three. The fight, by device input alone.
  const run = (pilot, limit, done) => { for (let i = 0; i < 60 * limit && !done(); i++) step(pilot.sample(d)); };
  boss.reset(true); p.respawn(l, true, false); settle(); events.length = 0; last.brood.fill(0);
  const from = r.frame, deaths = p.totalDeaths, pilot = new Pilot(r); let won = null;
  run(pilot, 300, () => { if (won === null && d.defeated) won = time(); return p.state === 'finished'; });
  const report = { killer, seconds: round((r.frame - from) * dt), deaths: p.totalDeaths - deaths, state: p.state, health: d.health, brood: last.brood, getaway: won === null ? null : round(time() - won), events };
  await writeFile(process.env.RUSTY_REPORT ?? join(tmpdir(), 'rusty-rails.json'), JSON.stringify(report, null, 2)); console.log(JSON.stringify(report));
  assert.equal(p.state, 'finished', `the end of the line finishes the level (${d.beat}, stop ${d.stop}, ${d.health} left)`);
  assert.equal(d.defeated, true); assert.equal(d.health, 0); assert.equal(d.stop, 3);
  assert.ok(report.deaths <= 2, `a rider who reads her survives (${report.deaths} deaths)`);
  assert.ok(report.seconds > 120 && report.seconds < 240, `between two and four minutes (${report.seconds} s)`);
  // (a death gives a round's points back, and they are taken again)
  const lows = events.filter(e => 'hit' in e).filter((e, i, all) => all.slice(0, i).every(was => was.hit > e.hit));
  assert.deepEqual(lows.map(e => [e.hit, e.by]), [...[9, 8, 7, 6, 5, 4].map(n => [n, 'lock']), ...[3, 2, 1].map(n => [n, 'tress']), [0, 'mirror']]);
  assert.deepEqual(last.brood, [0, 3, 3, 0], 'both broods, every one of them ground to pieces');
  assert.ok(report.getaway > 8, 'she is stone, and there is still her head to outrun');
  assert.ok(Math.abs(l.gateSpec.z - p.pos.z) < 6, 'the results stand him where the ride ended');

  // Part four. A death on the way out: the getaway again, and only that.
  p.enterLevel(ID); p.endlessDeaths = true; boss.reset(true); p.respawn(l, true, false); settle();
  for (let i = 0; i < 3; i++) p.warpCheckpoint(l, 1); settle();
  run(new Pilot(r), 60, () => d.beat === 'escape' && d.defeated); assert.equal(d.defeated, true, `beaten again (${d.beat})`);
  for (let i = 0; i < 90; i++) step({ moveY: 1 });
  p.die('pit'); step({}); assert.equal(p.state, 'dead'); for (let i = 0; i < 60 * 12 && p.state === 'dead'; i++) step({});
  assert.equal(d.defeated, true, 'she stays beaten'); assert.equal(d.health, 0); assert.equal(boss.canFinish, false);
  run(new Pilot(r), 40, () => p.state === 'finished'); assert.equal(p.state, 'finished', `and away (${d.beat})`);

  // Part five. What a rider may count on, a scene for each.
  const at = stop => { p.enterLevel(ID); p.endlessDeaths = true; boss.reset(true); p.respawn(l, true, false); for (let i = 0; i < stop; i++) p.warpCheckpoint(l, 1); settle(); assert.equal(d.stop, stop); };
  const scenes = { // (each may leave a number or two in the report)
    /** [pipe] The deck's sides hold him, whatever he does at them. */
    sides() {},

    /** [ripple] What is to be hopped is red, and nothing else is. */
    ripples() {},

    /** [brood] Every snake comes at him, attacks him, and is ground from the head. */
    brood() {},

    /** [stare] There is a barricade to hide behind, in time, and it is never in his way. */
    stare() {},

    /** Half a minute into a run of grinds, when the needle is at its worst, there is still time to see it go. */
    needle() {
      // (from a nudge to nearly over with no hands, `age` seconds into it: the quickest of five)
      const over = age => { let least = 9; for (let k = 0; k < 5; k++) {
        Object.assign(p, { balance: .1, balanceVel: 0, balanceAge: age, noisePhase: k * 1.3 }); let n = 0;
        for (; p.state === 'grind' && Math.abs(p.balance) < .85 && n < 60 * 9; n++) { p.invulnTimer = 1; for (const one of boss.tresses.all) one.worn = 0; r.tick({ grindHeld: true }); }
        least = Math.min(least, n * dt); p.balance = p.balanceVel = 0;
      } return round(least); };
      for (const [stop, on, name] of [[2, () => d.ride && d.beat === 'torment', 'her hair'], [3, () => d.finale && p.state === 'grind' && d.beat !== 'rise', 'the last line']]) {
        at(stop); boss.shown.add('brood 2'); run(new Pilot(r), 60, on); assert.ok(on(), `never got on to ${name}`);
        boss.script = boss.idle(); boss.finale.marked.length = 0; for (const one of [...boss.locks, ...boss.tresses.all]) one.whips.length = 0;
        const late = over(30); assert.ok(late > 1.8 && late < 6, `half a minute in, the needle is over in ${late} s on ${name}`); report[name] = late;
      }
    },

    /** Off the end of the deck in the middle of a lane he walks the rail, at a run and for as long as he likes; well off it he falls. */
    walk() {
      const whole = { deck: true, rails: [true, true, true], frame: true }, bare = { ...whole, deck: false }, forward = { moveY: 1 }, s = () => -p.pos.z, x = () => p.pos.x - boss.origin;
      const how = () => p.state === 'dead' ? cause : p.tightropeWalking ? 'walks' : p.state === 'ride' ? p.freeSkate ? 'rolls' : 'runs' : p.state;
      // (a run-up on the deck; then three tiles bare, and two whole, over and over)
      const start = (from, board, plan = tile => tile < 5 || (tile - 5) % 5 > 2 ? whole : bare) => {
        at(1); boss.script = boss.idle(); boss.track.plan = plan; p.pos.x = p.prevPos.x = boss.origin + from; p.pos.z = p.prevPos.z = board ? -10 : -20;
        for (let i = 0; board && !(i > 60 && p.grounded) && i < 120; i++) step({ ...forward, jumpHeld: i < 42 });
      };
      const to = (line, sample = forward) => { for (let i = 0; i < 60 * 6 && s() < line && p.state !== 'dead'; i++) step(sample); };
      const hop = (sample = forward, down = sample) => { for (let i = 0; i < 3; i++) step({ ...sample, jumpHeld: true }); step(sample); assert.equal(p.state, 'air', 'a hop'); for (let i = 0; i < 60 && p.state === 'air'; i++) step(p.vVel < 3 ? down : sample); };
      for (const lane of [0, 1, 2]) {
        const aside = lane === 2 ? -1 : 1;
        for (const off of [0, .9]) {
          const from = `off the deck in lane ${lane}, ${off} m from the middle`; start(laneX(lane) + aside * off); to(40.4); assert.equal(how(), 'walks', from);
          for (let i = 0; s() < 63.5 && i < 200; i++) { step(forward); assert.ok(how() === 'walks' && p.speed > 8.9 && d.rider.held, `${from}: he ${how()} at ${round(p.speed)} m/s, ${round(s() - 40)} m on`); if (i > 20) assert.ok(Math.abs(x() - laneX(lane)) < .01, `${from}: he is not on the line (${round(x())})`); }
          to(64.6); assert.ok(how() === 'runs' && p.speed > 8.9 && p.pos.y < .01, `${from}: and the deck comes back under him (he ${how()} at ${round(p.speed)} m/s)`);
        }
        start(laneX(lane) + aside * 1.4); to(60); assert.equal(how(), 'pit', `1.4 m off the middle of lane ${lane} there is only the sea`);
        start(laneX(lane) + aside * .9, true); assert.equal(how(), 'rolls'); to(40.8); assert.equal(how(), 'grind', `on his board he drops on to the rail of lane ${lane} with nothing pressed`);
        start(laneX(lane), false, () => whole); for (let i = 0; i < 150; i++) { step({ ...forward, jumpHeld: i % 45 > 41 }); assert.ok(!p.tightropeWalking, `there is no wire over a whole deck (lane ${lane})`); }
      }
      // From the rail: on along it, over to the next, and on to his trucks from the air and from his feet.
      start(0); to(44); hop(); assert.equal(how(), 'walks', 'he comes down on the rail he hopped from'); assert.ok(Math.abs(x()) < .01 && p.speed > 8.9); for (let i = 0; i < 30; i++) step(forward); assert.equal(how(), 'walks', 'and goes on');
      step({ ...forward, grindHeld: true }); step({ ...forward, grindHeld: true }); assert.equal(how(), 'grind', 'Grind puts him on his trucks');
      const over = { moveX: .6, moveY: .8 }; start(0); to(44); for (let i = 0; i < 20; i++) step(over); assert.ok(how() === 'walks' && p.speed > 8.9, 'with the stick over he keeps his pace'); hop(over); assert.equal(how(), 'walks', 'and a hop takes him to the next rail'); to(s() + 4); assert.ok(Math.abs(x() - laneX(2)) < .01, `(${round(x())})`);
      start(0); to(44); hop(forward, { ...forward, grindHeld: true }); assert.equal(how(), 'grind', 'and with Grind down he comes down grinding');
      // Nothing she does is only for a man on his trucks: her tail takes him up off his feet, and at a run he outruns her head.
      at(3); to(26); assert.equal(how(), 'walks'); boss.script = boss.finale.reach(); for (let i = 0; i < 60 * 8 && !d.finale.on; i++) step(forward); assert.ok(d.finale.on, `he runs up on to her tail (he ${how()})`);
      at(3); boss.script = boss.finale.play(false, true); let ran = 0; const dead = p.totalDeaths; run(new Runner(r), 30, () => { ran += how() === 'walks' ? dt : 0; return d.beat === 'curtain' || p.state === 'dead'; });
      assert.equal(p.totalDeaths, dead, `on foot he gets away from her head (${cause} after ${round(ran)} s on the rails)`); assert.ok(ran > 3, `and runs her rails on the way (${round(ran)} s)`); report.ran = round(ran);
    },
  };
  for (const scene of Object.values(scenes)) scene();
  console.log(JSON.stringify(report));
  assert.equal(JSON.stringify(r.TUNING), tuning, 'the pilot is input only');
  console.log('PASS Rusty Rails: the boss slot, a strike for an idle rider, the round and finale stops, an input-only win in which only grinding hurts her, both broods, and a death in the getaway that leaves her beaten.');
}, { modulePath: '/src/levels/rusty-rails.ts', source: m => m.RUSTY_RAILS_LEVEL, levelId: ID, endlessDeaths: true, maxFrames: 60000 });
