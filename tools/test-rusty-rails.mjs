import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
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
// grinding both broods to pieces; keeping behind the barricades and climbing her hair where it has turned to
// stone; wearing her last three locks through while she shakes them and throws things; and in the finale,
// lighting her mirror by grinding, up her tail, past the look, and away from her head to the end of the line.
// Nothing of hers is seen in it that the loading screen has not been shown.
// Part four dies in that getaway: she stays beaten, and only the getaway is to do again.
// Part five takes what a rider may count on a scene at a time: the sides of the trough hold him; what is to be
// hopped is red; every snake comes at him, attacks him and is ground from the head; wherever he is in the gold he
// has a barricade between him and her light; the needle leaves him time however long he grinds; off the end of the
// deck in the middle of a lane he walks the rail; however busy his thumb is with the needle, a hop off a line of
// hers comes down on a line of hers; on foot in the finale he is shown what would light her mirror; her head keeps
// off a man who is down; and a rider with hands, who is a tenth of a second over a tap, is asked for nothing they
// cannot do.
//
// node tools/test-rusty-rails.mjs [part,part...] runs only those: `fight` (parts one to four), or a scene by its name.
const ID = 'rusty-rails', SLOT = 'ghost-train';
const only = process.argv[2]?.split(',') ?? null, part = name => !only || only.includes(name);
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
        if (near && (mine.state === 'dying' || this.aware('alarm', mine.alarm > .3) || mine.life < .1 && !mine.last && near.alarm < .3)) return this.do(this.hop(near.x, 3));
        return keep();
      }
      if (on) {
        const same = lying.find(one => one.from < this.s - 2 && Math.abs(one.x - this.x) <= .6);
        return same ? this.do(this.hop(same.x)) : keep();
      }
      const to = lying.sort((a, b) => Math.abs(a.x - this.x) - Math.abs(b.x - this.x))[0];
      return this.steer(to.x, this.s > to.from + .6 && Math.abs(to.x - this.x) < 1.8 && this.tap(6));
    }
    // Her stare: the lanes to be in are gold, and a barricade stands up in each of them. In behind the nearest.
    const cover = d.covers.filter(one => one.gap > 0).sort((a, b) => Math.abs(a.lane - lane) - Math.abs(b.lane - lane))[0];
    if (cover && (this.aware('cover', d.beat === 'charge') || d.beat === 'flare')) {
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
    // The brood: over the teeth of one as it lunges, down on its back, and off the end of it on to the next.
    const prey = d.brood.filter(one => one.state !== 'dying' && one.far > this.s + .5).sort((a, b) => a.near - b.near);
    if (prey.length) {
      const mine = prey.find(one => one.state === 'ridden'), next = prey.find(one => !mine || one.near > mine.near);
      if (mine) return next && (mine.far - this.s) / p.speed < .16 ? this.do(this.hop(next.x)) : keep();
      const off = Math.abs(next.x - this.x);
      if (next.state === 'lunge' && off < 1.4) { if ((next.near - this.s) / (p.speed + next.v) < .3) return this.do(this.hop(this.x)); }
      // (one that has missed him lies there to be got on)
      else if (this.aware('missed', next.near < this.s && next.far > this.s + 4 && off < 4)) return on ? this.do(this.hop(next.x)) : this.steer(next.x, this.tap(6));
      return on ? keep() : this.steer(laneX(lane), this.tap(20));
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

/** The same rider with a thumb that is still busy with the needle as he hops: over what comes at him he goes with the stick held against the way it leans, and lets go in the air. */
class Thumb extends Pilot {
  leant = 0;
  *hop(to, charge = 2, at = 3) {
    if (!this.on || Math.abs(to - this.x) >= .6) { yield* super.hop(to, charge, at); return; }
    const held = -Math.sign(this.p.balance || this.p.balanceVel || 1) * .8; this.leant++;
    for (let i = 0; i < charge; i++) yield { moveX: held, jumpHeld: true, grindHeld: true };
    yield { moveX: held };
    for (const from = this.t; this.t - from < 1.6;) {
      if (this.t - from > .06 && (this.p.state === 'grind' || this.p.grounded && this.p.state !== 'air')) return;
      yield { moveX: this.t - from < .2 ? held : Math.abs(this.x - to) < .5 ? 0 : Math.sign(to - this.x), grindHeld: this.p.vVel < at && this.t - from > .1 };
    }
  }
}

/** The same rider with a pair of hands. What is there gets through to him a tenth of a second later still. He has Jump down for five steps to hop, where the others have it down for one or two; his stick is a while on its way over,
 * and sets out from wherever the needle had it as his other thumb goes down. */
class Hands extends Pilot {
  stick = 0; hops = 0;
  /** How long before the edge of a break he puts his thumb down (s). */
  edge = .2;
  aware(key, now) { if (!now) return super.aware(key, now); super.aware(key, now); return this.t - this.seen.get(key) >= .37; }
  sample(d) { const s = super.sample(d); this.stick += clamp((s.moveX ?? 0) - this.stick, -.28, .28); return { ...s, moveX: this.stick }; }
  think(d) {
    const neck = d.mount && d.stuck.find(one => one.index === d.mount.index), edge = neck?.gaps.find(([from]) => from > this.s - .3);
    return edge && this.on && this.t - this.landed > .13 && (edge[0] - this.s) / (this.p.speed - d.wagon.v) < this.edge ? this.do(this.hop(this.x, 2, 1)) : super.think(d);
  }
  *hop(to, charge, at = 3) {
    if (!this.on) { yield* super.hop(to, charge, at); return; }
    const dir = Math.abs(to - this.x) < .6 ? 0 : Math.sign(to - this.x), way = () => dir || this.balance(); this.hops++;
    for (let i = 0; i < 5; i++) yield { moveX: way(), jumpHeld: true, grindHeld: true };
    const held = way(); yield { moveX: held };
    for (const from = this.t; this.t - from < 1.6;) {
      if (this.t - from > .06 && (this.p.state === 'grind' || this.p.grounded && this.p.state !== 'air')) return;
      yield { moveX: this.t - from < .2 ? held : 0, grindHeld: this.p.vVel < at && this.t - from > .1 };
    }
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

  const run = (pilot, limit, done) => { for (let i = 0; i < 60 * limit && !done(); i++) step(pilot.sample(d)); };
  const report = {};
  if (part('fight')) {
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
    boss.reset(true); p.respawn(l, true, false); settle(); events.length = 0; last.brood.fill(0);
    // (The curtain goes up on her train where it is, before a step is taken. And whatever of hers is seen from here on the loading screen has been shown before, and put away as it was: nothing is made ready in the middle of a fight.)
    assert.equal(boss.rig.root.position.z, -boss.wagonS, 'the first picture has her train down the line'); assert.ok(boss.straight, 'made ready for the screen itself');
    const were = [], ready = new Set(), named = o => o.name || named(o.parent); boss.root.traverse(o => were.push([o, o.visible, o.frustumCulled]));
    const seen = look => boss.root.traverseVisible(o => { if (o.isMesh && o.material.visible) look(`${o.material.uuid} ${[o.isInstancedMesh, o.instanceColor, o.morphTargetInfluences?.length].map(Boolean)}`, o); });
    boss.warm(true); seen((what, o) => { assert.equal(o.frustumCulled, false); ready.add(what); }); boss.warm(false);
    for (const [o, visible, culled] of were) assert.ok(o.visible === visible && o.frustumCulled === culled, `something of ${named(o)} is left showing`);
    boss.root.traverse(o => { if (o.material?.isShaderMaterial) assert.ok(o.userData.noShadow, `the light of ${named(o)} throws a shadow`); });
    assert.match(await readFile(new URL('../src/main.ts', import.meta.url), 'utf8'), /level\.boss\?\.straight\?'all'/, 'and the loading screen does as it asks');
    const from = r.frame, deaths = p.totalDeaths, pilot = new Pilot(r); let won = null;
    run(pilot, 300, () => {
      if (r.frame % 5 === 0) { boss.present(1); seen((what, o) => assert.ok(ready.has(what), `something of ${named(o)} is seen for the first time in the middle of it (stop ${d.stop}, ${d.beat})`)); }
      if (won === null && d.defeated) won = time(); return p.state === 'finished';
    });
    Object.assign(report, { killer, seconds: round((r.frame - from) * dt), deaths: p.totalDeaths - deaths, state: p.state, health: d.health, brood: last.brood, getaway: won === null ? null : round(time() - won), events });
    await writeFile(process.env.RUSTY_REPORT ?? join(tmpdir(), 'rusty-rails.json'), JSON.stringify(report, null, 2)); console.log(JSON.stringify(report));
    assert.equal(p.state, 'finished', `the end of the line finishes the level (${d.beat}, stop ${d.stop}, ${d.health} left)`);
    assert.equal(d.defeated, true); assert.equal(d.health, 0); assert.equal(d.stop, 3);
    assert.ok(report.deaths <= 2, `a rider who reads her survives (${report.deaths} deaths)`);
    assert.ok(report.seconds > 120 && report.seconds < 240, `between two and four minutes (${report.seconds} s)`);
    // (a death gives a round's points back, and they are taken again)
    const lows = events.filter(e => 'hit' in e).filter((e, i, all) => all.slice(0, i).every(was => was.hit > e.hit));
    assert.deepEqual(lows.map(e => [e.hit, e.by]), [...[9, 8, 7, 6, 5, 4].map(n => [n, 'lock']), ...[3, 2, 1].map(n => [n, 'tress']), [0, 'mirror']]);
    assert.deepEqual(last.brood, [0, 3, 5, 0], 'both broods, every one of them ground to pieces');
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
  }

  // Part five. What a rider may count on, a scene for each.
  const at = stop => { p.enterLevel(ID); p.endlessDeaths = true; boss.reset(true); p.respawn(l, true, false); for (let i = 0; i < stop; i++) p.warpCheckpoint(l, 1); settle(); assert.equal(d.stop, stop); };
  const scenes = { // (each may leave a number or two in the report)
    /** [pipe] The deck's sides hold him, whatever he does at them. */
    sides() {
      const { track } = boss, out = () => Math.abs(p.pos.x - boss.origin), alone = () => { boss.script = boss.idle(); };
      const ready = (stop, foot) => { // (on whole track, on the move, and nobody after him: only the stone acts on him)
        at(stop); alone(); for (let i = 0; i < 90 && !foot && !p.freeSkate; i++) step({ moveY: 1, jumpHeld: true });
        for (let i = 0; i < 40 || !p.grounded; i++) step({ moveY: 1 });
      };
      const lines = {
        'hard over': () => ({}), 'leaning on it': () => ({ moveX: .4 }), 'straight at it': () => ({ moveY: 0 }), 'hopping at it': i => ({ jumpHeld: i % 40 < 22 }),
        'knocked down on it': i => { if (i === 50) { p.invulnTimer = 0; boss.orders.push(rider => rider.tumble(-4)); } return {}; },
      };
      // (whoever is down slides to the bottom of it before he gets up: on the steep of it he never got to his feet)
      const up = what => { for (let i = 0; p.isBailing || !p.grounded; i++) { step({}); assert.ok(p.state !== 'dead' && i < 300 && !(p.bailRecoverT > 0 && out() > 4.8), `he is not up, on the flat (${what}: ${round(out())} m out after ${round(i * dt)} s)`); } };
      let slowest = 0, pace = 99, side = -1;
      for (const foot of [false, true]) for (const [name, line] of Object.entries(lines)) {
        side = -side; const what = `${name}, ${foot ? 'on foot' : 'on the board'}, ${side < 0 ? 'left' : 'right'}`; let high = 0, n = 0; ready(0, foot);
        for (let i = 0; i < 130; i++) {
          const { moveX = 1, moveY = 1, ...rest } = line(i); step({ moveX: side * moveX, moveY, ...rest }); high = Math.max(high, out());
          assert.ok(p.state !== 'dead' && p.pos.y > -.1, `he is over the side (${what}, ${round(i * dt)} s)`);
        }
        assert.ok(high > (foot ? 4.8 : 5.2), `he never got up it (${what}: ${round(high)} m out)`);
        up(what); for (; out() > 4.7 && n < 120; n++) step({}); // (hands off)
        slowest = Math.max(slowest, n * dt); if (!foot && name !== 'knocked down on it') pace = Math.min(pace, p.speed);
        assert.ok(n * dt < 1, `hands off, he is ${round(out())} m out after ${round(n * dt)} s (${what})`);
      }
      assert.ok(pace > 10, `and as fast as he went up it (${round(pace)} m/s)`); report.sides = { back: round(slowest), pace: round(pace) };

      // The lip of it is a line to grind: nothing pushes him off that, and off it he is back in the trough.
      const lip = side => { for (let i = 0; i < 120 && p.state !== 'grind'; i++) step({ moveX: side, moveY: 1, jumpHeld: i > 24 && i < 46, grindHeld: i > 52 }); assert.ok(track.isEdge(p.grindRail), 'he takes the lip'); };
      const hold = () => { p.balance = p.balanceVel = 0; step({ grindHeld: true }); };
      for (const side of [-1, 1]) {
        ready(0); lip(side); for (let i = 0; i < 60; i++) { hold(); if (i > 20) assert.ok(p.state === 'grind' && Math.abs(out() - 6.66) < .03, `something moves him on the lip (${round(out())} m out, ${p.state})`); }
        if (side > 0) { while (p.state === 'grind') { p.balance = 1.2; step({ grindHeld: true }); } assert.ok(p.isBailing, 'he lost his balance on the lip'); up('fallen off the lip'); }
        for (let i = 0; i < 150 && (i < 10 || !p.grounded || out() > 4.7); i++) step({ moveX: -side, moveY: 1, jumpHeld: i < 8 }); assert.ok(p.state === 'ride' && out() < 4.7, `off the lip, and down (${round(out())} m out, ${p.state})`);
      }
      // In the finale it is as good as a rail: what he makes on it lights her mirror.
      at(3); step({}); alone(); for (let i = 0; i < 90 && !p.freeSkate; i++) step({ moveY: 1, jumpHeld: true }); for (let i = 0; i < 40 || !p.grounded; i++) step({ moveY: 1 });
      assert.ok(boss.finale.active && !boss.finale.given); lip(1); for (let i = 0; i < 100; i++) hold(); assert.ok(track.isEdge(p.grindRail) && boss.finale.given > 0, `he lights nothing from the lip (${p.state}, ${boss.finale.given})`);
      // An ollie off it is an air off a pipe: up, and back down on the stone, with the stick held hard over or let go.
      for (const side of [-1, 1]) for (const [moveX, moveY] of [[.5, 1], [1, 1], [1, 0]]) for (const held of [true, false]) {
        const lean = { moveX: side * moveX, moveY }, what = `${side < 0 ? 'left' : 'right'}, ${moveX} across and ${moveY} on, ${held ? 'held' : 'let go'}`; let far = 0, high = 0, air = 0;
        ready(0); for (let i = 0; i < 120 && out() < 5.5; i++) step({ ...lean, jumpHeld: out() > 4.2 }); assert.ok(out() >= 5.5, `he gets up it (${what})`);
        for (; air < 100 && (air < 4 || !p.grounded); air++) { step(held ? lean : {}); far = Math.max(far, out()); high = Math.max(high, p.pos.y); }
        assert.ok(p.grounded && !p.isBailing && far < 6.5 && high > 1.8 && air > 30 && out() > 4.7, `an ollie off the side comes down on it (${what}: ${round(far)} m out, ${round(high)} m up, down ${round(out())} m out after ${round(air * dt)} s${p.isBailing ? ', thrown' : ''})`);
      }
      // Neither it nor the side is out of her reach: what she brings down on the outer lane goes up both.
      for (const high of [false, true]) {
        const stay = () => high ? hold() : step({ moveX: 1, moveY: 1 }); ready(0); if (high) lip(1); else for (let i = 0; i < 82; i++) stay(); // (it lands as he tops a carve)
        boss.script = boss.strikes({ tells: [1.25], whips: 0 }); for (let i = 0; i < 240 && p.state !== 'dead'; i++) stay();
        assert.ok(p.state === 'dead' && cause === 'contact' && out() > (high ? 6.5 : 5.3), `her strike finds him ${high ? 'on the lip' : 'up the side'} (${p.state}, ${round(out())} m out)`);
      }
      // Nor does he go off the back of it: not at the start of a round, nor where what is left of the line gives out behind him.
      // (He is set back most of the way there: it is only the end of it that matters.)
      for (const stop of [0, 1, 2, 3]) { ready(stop, true); p.pos.z += 20; for (let i = 0; i < 100; i++) step({ moveY: -1 }); assert.ok(p.state === 'ride' && p.grounded && -p.pos.z > track.tail, `stop ${stop}: he is held at the head of it (${p.pos.toArray().map(round)})`); }
      ready(0, true); for (let i = 0; i < 300; i++) step({ moveY: 1 }); p.pos.z += 28; for (let i = 0; i < 160; i++) step({ moveY: -1, jumpHeld: i < 14, grindHeld: i > 20 });
      assert.ok(p.state !== 'dead' && p.pos.y > -.1 && -p.pos.z > track.tail, `he ground back past the end of the line (${p.pos.toArray().map(round)}, it ends at ${-track.tail})`);
      // Where the deck is gone nothing holds him.
      ready(1); boss.leaves = { deck: false, rails: [true, true, true], frame: true }; for (let i = 0; i < 400 && track.deckAt(-p.pos.z); i++) p.state === 'grind' ? hold() : step({ moveY: 1, jumpHeld: i > 4 && i < 20, grindHeld: i > 26 });
      step({ grindHeld: true }); assert.ok(p.state === 'grind' && !l.containmentWalls.length, `no wall beside a bare rail (${p.state})`);
      for (let i = 0; i < 180 && p.state !== 'dead'; i++) step({ moveX: 1, moveY: 1, jumpHeld: i < 14 }); assert.equal(cause, 'pit', `and nothing under him (${p.pos.toArray().map(round)})`);
    },

    /** [lock] Only the strike that stays is there to be ridden. (A feint could be: he tore that out, and the one that was to stay lay in the line for ever, and the fight with it.) */
    feint() {
      let lived = 0;
      for (const early of [.4, .35, .3, .25, .2, .15]) { // (he goes for the first of two in the instant it bites, off his feet so long before it does, Grind going like a hammer; and then plays on)
        at(0); boss.shown.add('overture'); boss.health = 9; settle(); const pilot = new Pilot(r); let seen = null, left = null, lane = 1, second = false;
        run({ sample: () => {
          if (seen === null && d.beat === 'tell 1/2') { seen = r.frame; lane = boss.yankLane; } if (left === null && seen !== null && (r.frame - seen) * dt >= 1.4 - early) left = r.frame; // (a warning of 1.2 s, and .2 to come down)
          if (left === null || r.frame - left > 25) return pilot.sample(d); const n = r.frame - left, to = laneX(lane) - d.rider.x;
          return { moveX: Math.abs(to) < .5 ? 0 : Math.sign(to), jumpHeld: n < 3, grindHeld: n > 2 && n % 8 < 4 };
        } }, 14, () => {
          assert.ok(!boss.mount || boss.mount.caught, `he rides a feint (off his feet ${early} s before it bit)`); second ||= d.beat === 'tell 2/2';
          assert.ok(!boss.locks.some(one => one.mode === 'stuck' && one.t > 9.5), `one stays in the line (${early} s)`); return p.state === 'dead';
        });
        if (second) lived++;
      }
      assert.ok(lived > 3, `and is still there after it (${lived} of 6)`); report.feints = lived;
    },

    /** [ripple] What is to be hopped is red, and nothing else is. */
    ripples() {
      const hue = boss.ripples.mesh.material.uniforms.uHop.value; assert.ok(hue.r > .9 && hue.g < .1 && hue.b < .1, 'what is to be hopped is red');
      const { ripples: lights, finale, props } = boss, v = p.pos.clone(), way = v.clone(), since = new Map(), seen = { lock: 0, tress: 0, tail: 0, jar: 0, edge: 0 }, least = { lock: .85, tress: 1.2, tail: 1 };
      // (a body as it is drawn, ring by ring: where on the line it is and where across it, how far over where it would lie with no ripple in it, and how red)
      const rings = snake => { const { position: at, heat } = snake.hide.geometry.attributes, last = at.count / 13 - 1;
        return Array.from({ length: last + 1 }, (_, i) => { snake.spline(snake.drawn, i / last, v, way); return { s: -v.z, x: v.x - boss.origin, up: (at.getY(i * 13 + 3) + at.getY(i * 13 + 9)) / 2 - v.y, red: heat.getX(i * 13) }; }); };
      const look = () => {
        boss.present(1); const here = -p.pos.z, at = lights.mesh.instanceMatrix.array, due = [];
        const lit = [...lights.heat.array].flatMap((heat, i) => at[i * 16] ? [{ s: -at[i * 16 + 14], heat }] : []), round = s => lit.some(one => Math.abs(one.s - s) < .3 && one.heat > .9);
        for (const [name, { snake, whips }] of [...boss.locks.map(one => ['lock', one]), ...boss.tresses.all.map(one => ['tress', one]), ['tail', finale.tail]]) if (snake.shown) {
          const drawn = rings(snake), hot = [];
          for (const whip of whips) {
            const first = !since.has(whip), coming = whip.live && whip.s > here - .7, where = `${(whip.s - here).toFixed(1)} m ahead in her ${name}`;
            if (first) { const time = (whip.s - here) / (whip.v + p.speed); seen[name]++; assert.ok(time > least[name], `${time.toFixed(2)} s to see a ripple coming, ${where}`); }
            if (since.get(whip)?.coming !== coming) since.set(whip, { coming, t: r.frame }); const settled = (r.frame - since.get(whip).t) * dt > .12;
            if (coming || !settled) hot.push(whip.s); if (!coming || !settled) continue;
            const near = drawn.map((one, i) => ({ ...one, k: one.up * Math.abs((drawn[i + 1] ?? one).s - (drawn[i - 1] ?? one).s) })).filter(one => Math.abs(one.s - whip.s) < 3.2);
            assert.ok(near.some(one => one.red > .9), `a ripple ${where} is not red`); if (whip.s - here > 3.5) assert.ok(round(whip.s), `no light round a ripple ${where}`);
            const off = near.reduce((sum, one) => sum + one.k * one.s, 0) / near.reduce((sum, one) => sum + one.k, 0) - whip.s; assert.ok(Math.abs(off) < .3, `a ripple ${where} is drawn ${off.toFixed(2)} m from where it strikes`);
          }
          // (and where a stone neck breaks off, which is to be hopped as well: the edge he leaves, and not the one he comes down on)
          const lock = boss.locks.find(one => one.snake === snake); if (lock?.mode === 'stone') lock.gapsAlong().forEach(([from, to], i) => {
            const left = lock.gaps[i].from - lock.gone; if (left > -.2) hot.push(from - .3); if (left <= 0 || snake.stone < 1) return; seen.edge++; const red = (a, b) => Math.max(...drawn.filter(one => one.s > a && one.s < b).map(one => one.red));
            assert.ok(red(from - 1, from) > .8, `the edge ${(from - here).toFixed(1)} m ahead is not red (${red(from - 1, from).toFixed(2)})`); assert.ok(red(to, to + 3) < .2, `the far side of the break is red (${red(to, to + 3).toFixed(2)})`);
            if (from - here > 3.5) assert.ok(round(from - .3), `no light round the edge ${(from - here).toFixed(1)} m ahead`);
          });
          // (and where her tail is to come down across the line, for as long as it is to be hopped)
          if (snake === finale.tail.snake && finale.tail.heat) hot.push(finale.tail.s0);
          for (const one of drawn) if (one.red > .1) assert.ok(hot.some(s => Math.abs(s - one.s) < 5), `her ${name} is red ${(one.s - here).toFixed(1)} m ahead, where nothing runs`);
          due.push(...hot);
        }
        // (the jars are used again: what tells one from the next is the way it was given down her hair)
        for (const jar of props.rolls) if (jar.live) {
          due.push(-jar.at.z); if (jar.t < .13) continue; if (!since.has(jar.over)) { since.set(jar.over, jar); seen.jar++; }
          if (jar.s - here > 3.5) assert.ok(round(-jar.at.z), `no light round a jar ${(jar.s - here).toFixed(1)} m ahead`);
        }
        for (const one of lit) assert.ok(due.some(s => Math.abs(s - one.s) < .3), `a light ${(one.s - here).toFixed(1)} m ahead, round nothing`);
      };
      const watch = (limit, done) => run(new Pilot(r), limit, () => { if (r.frame % 2) look(); return done(); });
      at(0); boss.shown.add('overture'); boss.health = 8; settle(); watch(20, () => boss.mount && seen.lock && boss.mount.whips.every(one => one.s < -p.pos.z - 4));
      // (and pulled out with one still on its way down, there is nothing left of it)
      const lock = boss.mount; lock.whip(boss.wagonS - 2.5, 7.5); since.set(lock.whips.at(-1), { coming: true, t: r.frame }); for (let i = 0; i < 9; i++) { step({ grindHeld: true }); look(); }
      lock.tear(dt, 0, 9, 5); for (let i = 0; i < 9; i++) { step({}); look(); assert.ok(rings(lock.snake).every(one => !one.red && Math.abs(one.up) < .01), 'a ripple is left in a lock that is out'); }
      at(1); boss.shown.add('brood 1').add('stare'); boss.health = 5; settle(); watch(60, () => d.health < 5);
      at(2); boss.shown.add('brood 2'); watch(90, () => { if (seen.tress && boss.ride) for (const one of boss.tresses.left) if (!one.last) one.worn = Math.max(one.worn, 80); return seen.jar > 1; });
      at(3); watch(60, () => { if (finale.lit) finale.given = Math.max(finale.given, 15); return finale.launched; });
      // Her tail in low across all three lanes is a rope to be skipped: all of it that lies over the line is red a good half second before he is there, with a light in every lane, over bare rails and whole track; and there is no pink, for there is nowhere to go.
      const { tail } = finale, own = tail.snake; for (const whole of [false, true]) {
        at(3); const rider = new Pilot(r); let lain = 0; run(rider, 20, () => d.beat === 'glower' && p.state === 'grind'); finale.marked.length = 0; if (whole) boss.holdTo = boss.wagonS + 8 * 12;
        boss.script = boss.idle(); for (let i = 0; i < (whole ? 150 : 30); i++) step(rider.keep()); boss.marks.clear(); boss.script = (function* () { yield* finale.skip(1); yield* boss.idle(); })();
        run(rider, 3, () => {
          const here = -p.pos.z, time = (tail.s0 - here) / p.speed; if (!tail.heat) return lain > 0; look(); assert.ok(boss.marks.states.every(one => one.ride || one.heat < .05), 'it is marked pink as well'); if (time > .7 || time < .3) return false;
          const over = rings(own).filter(one => Math.abs(one.x) < 4.2); lain++; assert.ok(over.length > 6 && over.every(one => Math.abs(one.s - tail.s0) < .8 && one.red > .6), `it is not red across the line ${time.toFixed(2)} s before he is there (${over.map(one => one.red.toFixed(2))})`);
          const { array: at } = lights.mesh.instanceMatrix, lit = [...lights.heat.array].flatMap((heat, i) => heat > .8 && at[i * 16] ? [at[i * 16 + 12] - boss.origin] : []); assert.deepEqual(lit.sort((a, b) => a - b).map(round), [-3.2, 0, 3.2], 'a light in every lane'); return false;
        });
        for (let i = 0; i < 60 && p.state === 'air'; i++) step(rider.sample(d)); assert.ok(lain > 15 && p.state === 'grind' && boss.track.deckAt(-p.pos.z) === whole, `and he is over it (${lain}, ${p.state})`);
      }
      // One who lets it through under his trucks has his needle thrown by it, once, as by any ripple: over the sea he can do without more than that. One who has left the rail is over it, however late he left.
      for (const hops of [false, true]) {
        at(3); const rider = new Pilot(r); let most = 0, low = 9; run(rider, 20, () => d.beat === 'glower' && p.state === 'grind'); finale.marked.length = 0; boss.script = (function* () { yield* finale.skip(1); yield* boss.idle(); })();
        for (let i = 0; i < 200 && (i < 60 || tail.heat || p.state === 'air'); i++) {
          const gap = tail.s0 + p.pos.z; step(rider.plan ? rider.sample(d) : hops && tail.heat && gap > 0 && gap < 1.5 ? rider.do(rider.hop(rider.x)) : rider.keep());
          if (tail.heat && gap < .6) { most = Math.max(most, Math.abs(p.balance)); if (gap > -.6) low = Math.min(low, p.pos.y); }
        }
        for (let i = 0; i < 40; i++) step(rider.keep()); assert.ok(p.state === 'grind' && !p.isBailing && !boss.track.deckAt(-p.pos.z), `it has him in the sea, ${hops ? 'late' : 'not hopped'} (${p.state} ${cause})`);
        assert.ok(low < .7 && (hops ? most < .35 : most > .35), `${hops ? 'a late hop is a hop' : 'it throws his needle'} (${round(most)}, ${round(low)} m up)`);
      }
      assert.ok(seen.lock && seen.tress > 1 && seen.tail > 1 && seen.jar > 1 && seen.edge > 60, `too few to judge by: ${JSON.stringify(seen)}`); report.ripples = seen;
    },

    /** [brood] Every snake comes at him, attacks him, and is ground from the head. */
    brood() {
      const { brood, sparks, ring, ripples } = boss, find = state => brood.all.find(one => one.state === state), on = () => find('ridden'), corks = [], rings = [];
      const { burst } = sparks, { fire } = ring;
      sparks.burst = function (x, y, z, o) { if (o.count === 30 || o.count === 60) corks.push(p.pos.z - z); return burst.call(this, x, y, z, o); };
      ring.fire = function (x, y, z, size, ...rest) { rings.push({ size, off: Math.hypot(x - p.pos.x, z - p.pos.z) }); return fire.call(this, x, y, z, size, ...rest); };
      // Where on the screen, top to bottom, the eyes of one that is up are; the balance meter's arc, if he is in its lane, ends .372 of the way down.
      const eye = p.pos.clone(), target = p.pos.clone(), at3 = p.pos.clone(), right = p.pos.clone(), up = p.pos.clone(); let highest = 1, pairs = 0;
      const eyes = one => { const { fov } = boss.shot(p.pos, eye, target, 16 / 9); target.sub(eye).normalize(); right.set(-target.z, 0, target.x).normalize(); up.crossVectors(right, target); at3.copy(one.snake.headAt); at3.y += .5; at3.z += 1.2; at3.sub(eye); return .5 - at3.dot(up) / at3.dot(target) / Math.tan(fov * Math.PI / 360) / 2; };
      // One step of his, and the rule for all of theirs: teeth first and his way, until he is on one or it has gone by; the next one of a run in the lane beside the last; and no snake kills him.
      const go = sample => {
        const were = brood.all.map(one => [one.state, one.nose]), his = -p.pos.z; step(sample);
        brood.all.forEach((one, i) => {
          const [was, nose] = were[i], { lead } = one; if (was !== 'off' && !/off|ridden|dying/.test(one.state) && nose > his) assert.ok(one.nose < nose && one.nose < one.end, `it comes at him, teeth first (${was} to ${one.state}, ${round(nose)} to ${round(one.nose)})`);
          if (one.state !== 'rear') return; if (one.t > .25 && p.state === 'grind' && Math.abs(one.x - d.rider.x) < 1) highest = Math.min(highest, eyes(one));
          if (lead?.alive && lead.s < one.s && lead.end > his) { if (was !== 'rear') pairs++; assert.ok(Math.abs(one.lane - lead.lane) === 1 && Math.abs(one.x - laneX(one.lane)) < .8, `it comes up in the lane beside the one before it, and stays in it (${lead.lane}, then ${one.lane}, ${round(one.x)} across)`); }
        });
        assert.notEqual(p.state, 'dead', 'no snake kills him');
      };
      const until = (what, done, sample, seconds = 15) => { let n = 0; for (; !done() && n < 60 * seconds; n++) go(sample()); assert.ok(done(), `${what} (${d.beat}, ${p.state}, ${d.brood.map(one => one.state)})`); return n * dt; };
      const gold = () => Math.max(0, ...brood.all.filter(one => one.alive && one.state !== 'ridden').map(one => one.snake.glow)), red = () => { // (how red it is round him; and whatever light there is, it goes out towards the deck it stands on)
        boss.present(1); const m = ripples.mesh.instanceMatrix.array, lit = [...ripples.heat.array].map((heat, i) => ({ heat, at: i * 16 })).filter(one => m[one.at]); for (const { at } of lit) assert.equal(m[at + 10], 0, 'a light on a deck ends at the deck');
        return Math.max(0, ...lit.filter(({ at }) => Math.hypot(m[at + 12] - p.pos.x, m[at + 14] - p.pos.z) < .5).map(one => one.heat)); };
      const live = () => brood.all.filter(one => one.alive && one !== on()).length;
      for (const [stop, lates] of [[1, [.25]], [2, [0, .1, .18, .25]]]) {
        // He stands in its road: he is had over, and up he gets, and is had over again. (The one that comes alone the first time comes again, and alone, till he has been on it.)
        const stands = () => { assert.ok(stop > 1 || live() < 2, 'one, until he has been on it'); return {}; };
        at(stop); for (let k = 0; k < 2; k++) { until('up again', () => !p.isBailing, stands); assert.ok(gold() < 1.1, 'nobody is told what he may yet find out'); until('had over', () => p.isBailing, stands); }
        // And once a couple have gone by that he never was on, the backs of the rest blaze with gold: that is what they are there for. It takes only one ride to put it out.
        until('gold', () => gold() > 2.5, stands, 8); const late = new Pilot(r); until('on one at last', on, () => late.sample(d)); for (let i = 0; i < 24; i++) go(late.keep()); assert.ok(gold() < 1.3, `and it goes out (${round(gold())})`);
        // Straight at its teeth on a rail: he is on it from the snout, with a knock to the needle, and lives; and at the end of it the last of it goes off in front of him.
        at(stop); rings.length = 0; const rider = new Pilot(r), straight = () => p.state === 'grind' ? rider.keep() : rider.steer(0, rider.tap(20));
        const end = () => { corks.length = 0; until('ground to the tail', () => corks.length, straight); assert.ok(corks[0] > 0 && corks[0] < 3, `it goes off under his nose (${round(corks[0])} m ahead)`); };
        until('into its teeth', on, straight); assert.ok(p.grindRail === on().snake.rail && p.grindT < 1.2, `up over its snout (${round(p.grindT)} m along it)`); assert.ok(red() > .8, 'and the red has him');
        const was = p.balance; for (let i = 0; i < 12; i++) go({ grindHeld: true }); assert.ok(Math.abs(p.balance - was) > .3 && Math.abs(p.balance) < 1, `and he feels it (${round(was)} to ${round(p.balance)})`); assert.equal(rings.length, 0, 'nobody cheers at that'); end();
        // Over the teeth of the rest, from in good time to a quarter of a second late: down on its back, and no knock; and that is what gets the gold.
        for (const late of lates) {
          until('a lunge', () => { const one = find('lunge'); return one && (one.nose + p.pos.z) / (p.speed + one.v) < .4 - late; }, straight); rider.plan = rider.hop(rider.x); rings.length = 0;
          until(`over it ${late} s late`, on, () => rider.sample(d), 1.2); let most = 0; for (let i = 0; i < 12; i++) { go(rider.keep()); most = Math.max(most, Math.abs(p.balance)); if (!i) assert.ok(rings.length === 1 && rings[0].size > 3 && rings[0].off < 1 && on().snake.glow > 2 && red() < .1, `a clean landing is gold (${JSON.stringify(rings)})`); }
          assert.ok(p.grindRail === on()?.snake.rail && most < .3, `down on it clean, ${late} s late (${round(most)})`); end();
        }
        // Bitten, and off it with the stick hard over in the same breath: he comes down on its back.
        at(stop); until('bitten', on, straight); const bit = on(); for (let i = 0; i < 40 && (i < 6 || p.state === 'air'); i++) go({ moveX: i < 12 ? 1 : 0, jumpHeld: i < 3, grindHeld: i > 9 }); assert.equal(p.grindRail, bit.snake.rail, `a hop on its back comes down on it (${p.state}, x ${d.rider.x})`);
      }
      // Off the back of one with the next before him he comes down on that, from in good time to two fifths of a second early, whatever his thumb is doing.
      for (const [early, stick] of [[.4, .4], [.4, -1], [.3, 0], [.15, -.6], [.15, .6]]) {
        at(2); const pilot = new Pilot(r); until('on the first', on, () => pilot.sample(d)); const first = on(), next = () => brood.all.find(one => one.lead === first); until('nearly off it', () => (first.end + p.pos.z) / p.speed < early + .02, () => pilot.keep());
        const x = stick * Math.sign(next().lane - first.lane); for (let i = 0; i < 60 && (i < 6 || p.state === 'air'); i++) go({ moveX: i < 12 ? x : 0, jumpHeld: i < 3, grindHeld: p.vVel < 3 && i > 9 });
        assert.ok(p.state === 'grind' && p.grindRail === next().snake.rail && next().jerk < .1, `${early} s before the end of one with the stick at ${stick} he comes down on the next (${p.state}, x ${d.rider.x}, ${next().state} at ${round(next().x)})`);
      }
      // The first time one comes alone, and then two, the one at the tail of the other: he is across from that to this before he has to be five times over.
      const most = [0, 0]; at(1); let rider = new Pilot(r); until('the first of all', () => live(), () => rider.sample(d));
      const took = until('the first brood', () => !brood.busy, () => { const k = brood.killed ? 1 : 0; most[k] = Math.max(most[k], live()); return rider.sample(d); }, 12); assert.deepEqual(most, [1, 2], 'one, and then two'); assert.ok(took < 9.5, `and no longer about it than three one by one (${round(took)} s)`); report.pair = round(took);
      // The second time they are a stair: from the first of them to the last there is nothing else he need touch. The last goes off under him like all the corks there are, and she is beside herself; and it holds nothing up.
      at(2); rider = new Pilot(r); until('on the first', on, () => rider.sample(d)); let other = 0;
      report.stair = round(until('all the way up', () => brood.killed === 5, () => { assert.notEqual(boss.mood, 'rage'); if (p.grounded || p.state === 'grind' && !brood.rails.includes(p.grindRail)) other++; return rider.sample(d); })); assert.equal(other, 0, 'the end of each leads to the teeth of the next');
      assert.ok(boss.mood === 'rage' && p.state === 'air' && p.vVel > 6 && rings.at(-1).size > 5, `that was the last of them (${boss.mood}, ${p.state}, ${JSON.stringify(rings.at(-1))})`); const held = until('and on with it', () => !/brood/.test(d.beat), () => rider.sample(d), 4); assert.ok(held < 1.8, `nothing waits for it (${round(held)} s)`);
      // And one who will not stay in a lane has them come up one lane apart all the same.
      at(2); const were = pairs; let to = 0; for (let i = 0; i < 60 * 22; i++) { if (i % 50 === 0) to = [0, 1, 2, 1, 0, 2, 0, 1][i / 50 % 8]; const e = laneX(to) - d.rider.x; go({ moveX: Math.abs(e) < .3 ? 0 : clamp(e, -1, 1), moveY: 1, jumpHeld: i % 50 > 34 && i % 50 < 40 }); }
      assert.ok(pairs > were + 3, `(${pairs - were})`); assert.ok(highest > .378, `the face of one that comes up in his lane is under the balance meter, not behind it (${highest.toFixed(3)})`); report.eyes = +highest.toFixed(3);
      Object.assign(sparks, { burst }); Object.assign(ring, { fire });
    },

    /** [stare] There is a barricade to hide behind, in time, and it is never in his way. */
    stare() {
      // From the last lock of round one to the end of round two.
      at(0); boss.shown.add('overture').add('brood 1'); boss.health = last.health = 8;
      const { glasses } = boss.rig, lights = []; let light = null, shade = 1, worn = 0;
      const look = () => {
        if (d.health > 7) { assert.ok(glasses.visible, 'she keeps her glasses on for the first round'); worn = r.frame; return; }
        assert.ok(!glasses.visible || r.frame - worn < 60, 'and they go with the last lock of it');
        if (d.stop < 1 || p.state === 'dead') return;
        const up = boss.gaze.barricades.filter(one => one.top > .3), gaps = up.map(one => round(one.s - d.rider.s)), lane = d.rider.lane;
        assert.ok(gaps.every(gap => gap > 2), `none of them stands at his side, or behind him (${gaps} in ${d.beat})`);
        if (d.gaze.flare > 0) {
          if (!light) {
            lights.push(light = { stood: Math.max(0, ...d.covers.filter(one => Math.abs(one.lane - lane) <= 1).map(one => one.up)), shade });
            assert.ok(light.stood >= 1.1, `one stood no further off than the next lane, and in good time (from lane ${lane}: ${JSON.stringify(d.covers)})`);
          }
          if (up.some(one => one.lane === lane)) assert.ok(Math.max(d.gaze.open, light.shade) < .1, `behind one he is in its shade before the light, and to the end of it (${light.shade}, ${d.gaze.open})`);
        } else light = null;
        shade = d.gaze.open;
      };
      run(new Pilot(r), 90, () => { look(); return d.stop > 1; }); assert.equal(d.stop, 2, `round two is played to its end (${d.beat}, ${d.health} left)`);
      assert.ok(lights.length >= 10, `and the light let go ten times in it (${lights.length})`); report.stood = Math.min(...lights.map(one => one.stood));
      for (const stop of [1, 2, 3]) { at(stop); step({}); assert.ok(!glasses.visible, `and no glasses at stop ${stop}`); }
      // Behind one he is safe at any pace: at none, and flat out on his board.
      for (const [name, sample] of [['stands still', () => ({})], ['goes flat out', () => ({ moveY: 1, jumpHeld: p.freeSkate || r.frame % 60 < 42 })]]) {
        at(1); boss.shown.add('brood 1'); let pace = null; run({ sample }, 20, () => {
          if (d.gaze.flare > 0) { pace ??= d.rider.pace; assert.ok(d.gaze.open < .5, `the shade is over a rider who ${name}`); }
          assert.notEqual(p.state, 'dead', `a rider who ${name} is safe behind his`); return pace !== null && d.beat === 'breathe';
        });
        assert.notEqual(pace, null, `no light for a rider who ${name}`); report[name] = pace;
      }
      // Wherever he is in the gold he is in the shade, however he got there and whatever he does in it: with a barricade a stride in front of him or thirty metres off.
      for (const [name, along] of [['stops in it', () => 0], ['creeps along it', () => .3], ['strolls', () => .5], ['backs away in it', () => r.frame % 90 < 24 ? -1 : 0]]) for (const stand of [3, 2, 1]) {
        at(1); boss.script = (function* () { for (;;) { yield* boss.stare({ tell: 2.1, stand }); yield* boss.wait(.8); } })(); let lights = 0, was = false;
        const into = () => { const to = d.covers.map(one => laneX(one.lane) - d.rider.x).sort((a, b) => Math.abs(a) - Math.abs(b))[0]; return to === undefined ? { moveY: lights ? along() : 1 } : { moveX: Math.abs(to) < .5 ? 0 : clamp(to * 1.4, -1, 1), moveY: Math.abs(to) < .9 ? along() : 1 }; };
        run({ sample: into }, 45, () => {
          const lit = d.gaze.flare > 0; if (lit && !was) { lights++; assert.ok(d.covers.length === stand && d.covers.every(one => one.up > 0), `light ${lights}: a barricade in every lane that is gold (${JSON.stringify(d.covers)})`); } was = lit;
          if (lit) assert.ok(d.gaze.open < .1, `light ${lights} of ${stand}: he who ${name} is out in it (${d.gaze.open}, ${JSON.stringify(d.covers)}, lane ${d.rider.lane}, x ${d.rider.x})`);
          assert.notEqual(p.state, 'dead', `he who ${name} lives (${cause})`); return lights > 4 && !lit;
        });
        assert.ok(lights > 4, `five lights for him who ${name} (${lights})`);
      }
      // On foot he makes for the lane he is called to; and he is never called to one off a deck that would run out under him on the way.
      at(1); boss.shown.add('brood 1').add('stare'); const deck = ahead => boss.track.deckAt(d.rider.s + ahead); let calls = 0, was = '';
      run({ sample: () => { const to = d.covers.map(one => laneX(one.lane) - d.rider.x).sort((a, b) => Math.abs(a) - Math.abs(b))[0] ?? 0; return { moveY: 1, moveX: clamp(to * 2, -1, 1) }; } }, 20, () => {
        if (d.beat === 'charge' && was !== 'charge') { calls++; assert.ok(!deck(0) || deck(9), `called to lanes ${d.covers.map(one => one.lane)} with the end of the deck in front of him`); }
        was = d.beat; return calls > 0 && !deck(0); });
      assert.ok(calls > 0 && p.state !== 'dead', 'and comes to the end of it alive');
      // And out from behind them he is stone.
      at(1); boss.shown.add('brood 1').add('stare'); const blind = new Pilot(r); cause = null;
      run({ sample: d => blind.sample({ ...d, covers: [] }) }, 20, () => p.state === 'dead'); assert.deepEqual([cause, d.beat], ['stone', 'flare'], 'out in the open he is turned to stone');
    },

    /** Half a minute into a run of grinds, when the needle is at its worst, there is still time to see it go. */
    needle() {
      // (from a nudge to nearly over with no hands, `age` seconds into it: the quickest of five)
      const over = age => { let least = 9; for (let k = 0; k < 5; k++) {
        Object.assign(p, { balance: .1, balanceVel: 0, balanceAge: age, noisePhase: k * 1.3 }); let n = 0;
        for (; p.state === 'grind' && Math.abs(p.balance) < .85 && n < 60 * 9; n++) { p.invulnTimer = 1; for (const one of boss.tresses.all) one.worn = 0; r.tick({ grindHeld: true }); }
        least = Math.min(least, n * dt); p.balance = p.balanceVel = 0;
      } return round(least); };
      // (and on everything there is to grind)
      at(0); const lines = { locks: boss.locks.map(one => one.rail), 'stone necks': boss.uppers, tresses: boss.tresses.rails, brood: boss.brood.rails, tail: [boss.finale.tail.rail], line: [...boss.track.lanes, ...boss.track.edges].flatMap(line => line.rails) };
      for (const [name, rails] of Object.entries(lines)) { assert.ok(rails.length, name); for (const rail of rails) assert.ok(rail.needlePace === .5 && rail.catchEase === 1.2 && rail.wobble <= .4, `the needle on her ${name} (${rail.needlePace}, ${rail.catchEase}, ${rail.wobble})`); }
      for (const [stop, on, name] of [[2, () => d.ride && d.beat === 'torment', 'her hair'], [3, () => d.finale && p.state === 'grind' && d.beat !== 'rise', 'the last line']]) {
        at(stop); boss.shown.add('brood 2'); run(new Pilot(r), 60, on); assert.ok(on(), `never got on to ${name}`);
        boss.script = boss.idle(); boss.finale.marked.length = 0; for (const one of [...boss.locks, ...boss.tresses.all]) one.whips.length = 0;
        const late = over(30); assert.ok(late > 1.8 && late < 6, `half a minute in, the needle is over in ${late} s on ${name}`); report[name] = late;
      }
      // (where there is the most to look at it is no quicker than where there is the least)
      assert.ok(report['the last line'] > report['her hair'] - .1, `the needle is over sooner on the last line (${report['the last line']} s) than on her hair (${report['her hair']} s)`);
    },

    /** [tress] One that comes apart under him lies there for a second yet: he sees it, takes .85 s over it, and hops to another. */
    limp() {
      at(2); boss.shown.add('brood 2'); const pilot = new Pilot(r), on = () => d.ride && d.beat === 'torment'; run(pilot, 60, on); assert.ok(on(), 'never got on to her hair');
      const { health } = d; boss.ride.worn = 999; for (let i = 0; i < 51; i++) { step({ ...pilot.keep(), grindHeld: true }); assert.equal(p.state, 'grind', `it is gone from under him after ${round(i * dt)} s`); }
      assert.equal(d.health, health - 1, 'it came apart'); run(pilot, 5, () => p.state === 'dead'); assert.notEqual(p.state, 'dead', `and then he dies (${cause})`);
    },

    /** [hop] Over the sea, a hop off a line of hers comes down on a line of hers, wherever the stick was: across only when it was well over and there is one on that side. */
    hop() {
      const lean = (stick, name, want) => {
        p.invulnTimer = 9; for (let i = 0; i < 24; i++) { Object.assign(p, { balance: 0, balanceVel: 0 }); step({ grindHeld: true }); } // (caught from the side, he takes a moment to be over it)
        const x = d.rider.x, way = typeof want === 'function' ? want(stick) : want;
        for (let i = 0; i < 3; i++) step({ moveX: stick, jumpHeld: true, grindHeld: true }); step({ moveX: stick });
        for (let n = 0; n < 90 && (n < 8 || p.state === 'air'); n++) step({ moveX: n < 12 ? stick : 0, grindHeld: p.vVel < 3 && n > 6 });
        assert.equal(p.state, 'grind', `${name}, the stick at ${stick}: he is off it (${p.state}, x ${round(x)} to ${d.rider.x}, y ${d.rider.y})`);
        const went = d.rider.x - x; if (way !== null) assert.equal(Math.abs(went) < .9 ? 0 : Math.sign(went), way, `${name}, the stick at ${stick}: from ${round(x)} to ${d.rider.x}`); p.balance = p.balanceVel = 0;
      };
      const still = () => { boss.script = boss.idle(); boss.marks.clear(); boss.warnings.length = 0; boss.blow = null; for (const one of [...boss.locks, ...boss.tresses.all]) one.whips.length = 0; };
      const fresh = () => { for (const one of boss.tresses.all) one.worn = 0; };
      // Round three: three of them, then two, then the one she hauls him in by.
      at(2); boss.clock = 0; p.simSeed = 1; boss.props.dice.reset(0x3a7); boss.shown.add('brood 2'); let on = () => d.ride && d.beat === 'torment' && !boss.track.deckAt(d.rider.s + 12); run(new Pilot(r), 60, on); assert.ok(on(), 'never got on to her hair'); still();
      const over = stick => Math.abs(stick) > .6 && boss.tresses.left.some(one => (one.xAt(d.rider.s) - d.rider.x) * Math.sign(stick) > 1) ? Math.sign(stick) : 0;
      for (const stick of [-.35, .35, -.55, .55, 1, 1, .7, -1, -1, -.7, 1]) { fresh(); lean(stick, 'three left', over); }
      // (and never on the one she has marked: off it with next to nothing, and past it with the stick hard over)
      const middle = boss.tresses.nearest(0, d.rider.s); let marked = null; boss.script = (function* () { for (;;) { marked?.threaten(.9); yield; } })();
      while (boss.ride !== middle) lean(-Math.sign(d.rider.x), 'to the middle', null); marked = middle; for (let i = 0; i < 12; i++) step({ grindHeld: true }); lean(.35, 'the one she has marked', 1); lean(-1, 'the marked one beside him', 0); marked = null; for (let i = 0; i < 40; i++) step({ grindHeld: true, moveX: new Pilot(r).balance() }); boss.script = boss.idle();
      boss.ride.worn = 999; step({ grindHeld: true }); assert.equal(boss.ride.state, 'dying'); boss.tresses.gather(); lean(.4, 'one that comes apart', null); assert.equal(boss.ride?.state, 'lies', 'on to one that is whole');
      for (let i = 0; i < 90; i++) { fresh(); step({ grindHeld: true, moveX: new Pilot(r).balance() }); p.balance = 0; }
      for (const stick of [-.4, .4, 1, 1, -1, -1]) { fresh(); lean(stick, 'two left', over); }
      // Her tail, from one end to the other: it bends, and climbs. In the last of it a hop is the leap, begun early.
      at(3); on = () => d.finale?.on; run(new Pilot(r), 60, on); assert.ok(on(), 'never got on to her tail'); still(); boss.finale.tail.whips.length = 0;
      for (const [i, stick] of [-1, .5, 0, 1, -.4, .4, -1, 0, 1, -.5].entries()) { p.grindT = 3 + i * 5; lean(stick, `her tail, ${9 + i * 5} m up it`, null); assert.ok(on(), `off her tail, ${9 + i * 5} m up it, the stick at ${stick} (${p.state})`); }
      p.grindT = 66; for (let i = 0; i < 4; i++) step({ jumpHeld: i < 3, grindHeld: true }); assert.ok(boss.finale.launched && p.vVel > 12, 'and he leaps');
      // A lock of hers, which runs slantwise up to her head; and the bare line she leaves.
      at(0); boss.shown.add('overture'); settle(); on = () => !!d.mount; run(new Pilot(r), 40, on); assert.ok(on(), 'never got on to a lock'); still(); for (const stick of [-1, .5]) { lean(stick, 'a lock', null); assert.ok(on(), 'back on the lock'); }
      at(1); boss.script = boss.idle(); boss.track.plan = tile => ({ deck: tile < 5, rails: [true, true, true], frame: true }); p.pos.x = p.prevPos.x = boss.origin - 3.2; run({ sample: () => ({ moveY: 1, grindHeld: r.frame % 20 < 3 }) }, 12, () => p.state === 'grind' && d.rider.s > 44);
      for (const stick of [-1, -.4, .4, 1, 1, 1]) lean(stick, 'a bare lane', stick => stick < .6 || d.rider.x > 2 ? 0 : 1);
    },

    /** ...so whoever is still righting the needle as he hops gets through her worst: her hair, the climb and her tail. */
    thumb() {
      for (const [stop, end] of [[2, () => d.stop === 3], [3, () => d.defeated]]) {
        at(stop); boss.shown.add('brood 2'); const pilot = new Thumb(r), fell = p.totalDeaths; run(pilot, 200, end);
        assert.ok(end(), `never through stop ${stop}`); (report.thumb ??= []).push([pilot.leant, p.totalDeaths - fell]); assert.ok(pilot.leant > 1); assert.ok(p.totalDeaths - fell < 2, `${p.totalDeaths - fell} deaths at stop ${stop} (${cause})`);
      }
    },

    /** On his feet in the finale he lights nothing, and is shown what would: the line under him is gold, but where it is marked; a spark goes up it from his boots, and the next bulb sputters. It comes on when he grinds, and there is no more of that. */
    foot() {
      at(3); const { finale, marks } = boss, { setAt } = marks, asked = [], gold = () => marks.states.filter(one => one.ride && one.heat > .3); let lit = 0, most = 0, steps = 0, fled = 0, rode = 0;
      marks.setAt = (...a) => { asked.push({ x: a[1], ride: !!a[7] }); setAt.apply(marks, a); };
      run(new Runner(r), 24, () => {
        assert.equal(finale.lit, 0, 'he lights nothing on his feet'); assert.ok(p.state !== 'dead', `he runs on (${cause})`); steps++; if (p.tightropeWalking) rode++; most = Math.max(most, finale.glimmer); if (gold().length) lit++;
        const flee = [...asked.filter(one => !one.ride).map(one => one.x), ...finale.beamFor > 0 ? finale.beamLanes.map(laneX) : []], ride = asked.filter(one => one.ride); asked.length = 0; if (flee.some(x => Math.abs(x - d.rider.x) < 1.6)) fled++;
        for (const one of ride) assert.ok(!flee.some(x => Math.abs(x - one.x) < 1), `the lane at ${one.x} is gold and to be left at once (${d.beat})`);
        for (const one of gold()) { const lane = Math.round(one.x / 3.2) + 1; assert.ok(one.s1 <= boss.track.railEnd(lane, one.s0 + 2) + .1, 'there is a rail as far as it is gold'); } return false;
      });
      delete marks.setAt; assert.ok(rode > 600 && fled > 60 && lit > steps * .5 && most > .9, `the line he is to ride is gold and a bulb all but comes on (${round(lit / steps)} of the time, ${most}; on the wire ${rode}, in a bad lane ${fled})`); report.gold = round(lit / steps);
      const rider = new Pilot(r); let ground = 0; run(rider, 8, () => { if (p.state === 'grind') ground += dt; return finale.lit > 0; }); assert.ok(finale.lit > 0 && ground < 2.6, `and it comes on when he grinds (after ${round(ground)} s)`);
      for (let i = 0; i < 30 && p.state === 'grind'; i++) step(rider.sample(d)); assert.equal(gold().length, 0, 'which needs no telling once he does');
    },

    /** Her head keeps off a man it finds flat on the deck: he gets up with it behind him, and gets away. One who then only stands there it has. */
    head() {
      for (const stands of [false, true]) {
        at(3); const { boulder } = boss.finale, rider = new Pilot(r); run(rider, 60, () => boulder.live && p.state === 'grind'); assert.equal(d.beat, 'escape');
        p.invulnTimer = 0; boss.orders.push(rider => rider.tumble(-4)); step({}); assert.ok(p.isBailing, 'he is knocked down'); let near = 99;
        for (let i = 0; p.invulnTimer > 0 || p.isBailing; i++) { step(stands ? {} : rider.sample(d)); near = Math.min(near, d.rider.s - boulder.s); assert.ok(i < 300 && p.state !== 'dead', 'it has him before he is up'); } assert.ok(near > 6, `it is over him as he lies there (${round(near)} m behind)`);
        const up = r.frame; run({ sample: d => stands ? {} : rider.sample(d) }, 14, () => p.state === 'dead' || d.beat === 'curtain');
        if (stands) assert.deepEqual([p.state, cause], ['dead', 'contact'], 'it does not wait for ever'); else assert.equal(d.beat, 'curtain', `he is up and away from it (${p.state} of ${cause} after ${round((r.frame - up) * dt)} s)`);
      }
    },

    /** ...and whoever has hands, and not only a head, is asked for nothing they cannot do. (The riders above hop within a step or two of making up their minds; nobody saw what that hid.) */
    hands() {
      const fresh = (stop, ...shown) => { at(stop); boss.clock = 0; p.simSeed = 1; boss.props.dice.reset(0x3a7); for (const one of shown) boss.shown.add(one); settle(); };
      const quiet = () => { boss.script = boss.idle(); boss.marks.clear(); boss.warnings.length = 0; boss.blow = null; for (const one of [...boss.locks, ...boss.tresses.all]) one.whips.length = 0; };
      // His thumb has the stick right over with the needle, and he wants to go the other way: Jump is up again before the stick is there. He goes across all the same, over the deck, over the sea, and on her hair;
      // and so he does with the stick held on forward, as anybody holds it who is after somebody: a push into the corner is a push aside.
      const across = (name, dir, moveY = 0) => {
        let stick = -dir; for (let i = 0; i < 6; i++) { p.balance = p.balanceVel = 0; step({ moveX: stick, grindHeld: true }); } const x = d.rider.x;
        for (let i = 0; i < 90 && (i < 8 || p.state === 'air'); i++) { stick = clamp(stick + dir * .28, -1, 1); if (p.state === 'grind') p.balance = p.balanceVel = 0; step({ moveX: i < 14 ? stick : 0, moveY, jumpHeld: i < 5, grindHeld: p.vVel < 3 && i > 12 }); }
        for (let i = 0; i < 15 && p.state === 'grind'; i++) { p.balance = p.balanceVel = 0; step({ grindHeld: true }); } // (caught, he is a moment sliding on to it)
        assert.ok(p.state === 'grind' && (d.rider.x - x) * dir > 2, `${name}: he pushed ${moveY ? 'forward and ' : ''}${dir < 0 ? 'left' : 'right'}, and went from ${round(x)} to ${d.rider.x} (${p.state})`);
      };
      for (const [name, deck] of [['over the deck', () => true], ['over the sea', tile => tile < 5]]) {
        fresh(1); quiet(); boss.track.plan = tile => ({ deck: deck(tile), rails: [true, true, true], frame: true });
        run({ sample: () => ({ moveY: 1, grindHeld: r.frame % 20 < 3 }) }, 12, () => p.state === 'grind' && d.rider.s > 46); for (const dir of [1, -1, -1, 1]) across(name, dir); for (const dir of [1, -1]) across(name, dir, 1);
      }
      fresh(2, 'brood 2'); const lies = () => d.ride && d.beat === 'torment' && !boss.track.deckAt(d.rider.s + 12) && Math.abs(d.rider.x) < 1; run(new Pilot(r), 60, () => { if (d.ride && d.beat === 'torment') quiet(); return lies() || !!d.ride && !boss.track.deckAt(d.rider.s); });
      quiet(); while (Math.abs(d.rider.x) > 1) across('on her hair', -Math.sign(d.rider.x)); for (const dir of [1, -1]) across('on her hair', dir, 1);
      // Round one, from her second strike on: nothing in it is beyond him.
      fresh(0, 'overture'); boss.health = 9; settle(); let rider = new Hands(r), fell = p.totalDeaths; run(rider, 60, () => d.stop > 0); assert.ok(d.stop === 1 && rider.hops > 4, `through round one (${d.beat}, ${d.health} left, ${rider.hops} hops)`); assert.equal(p.totalDeaths - fell, 0, `he is dead in round one (${cause})`);
      // The last ripple on the way up to her meets him near the top. However long he hops it, and however late, she does not take the lock out from under him while he is over it.
      for (const [before, held] of [[.06, 16], [.12, 16]]) {
        fresh(0, 'overture'); boss.health = 8; settle(); const pilot = new Pilot(r); let on = false, air = 0, hops = 0;
        run({ sample: () => {
          const lock = boss.mount; if (!lock && !on) return pilot.sample(d); on = true; if (p.state !== 'grind') { hops += air ? 0 : 1; return { grindHeld: ++air > 18 }; } air = 0;
          const next = lock?.whips.filter(one => one.live && one.s > d.rider.s - .3).sort((a, b) => a.s - b.s)[0], left = next ? (next.s - d.rider.s) / (p.speed + 7.5) - before : 9; return { moveX: pilot.balance(), jumpHeld: left > 0 && left <= held * dt };
        } }, 40, () => d.health < 8 || on && !boss.mount && p.state !== 'air' || p.state === 'dead');
        assert.ok(hops > 0 && d.health === 7, `hopped ${before} s before the ripple, Jump down for ${round(held * dt)} s: up to her, and it does not count (${hops} hops, ${d.beat}, ${p.state})`);
      }
      // Thrown flat by a ripple he is let get up before she strikes again.
      fresh(0, 'overture'); boss.health = 9; settle(); let down = false, up = null, least = 9; rider = new Hands(r);
      run({ sample: () => boss.mount || p.isBailing ? { grindHeld: true, moveX: rider.balance() } : rider.sample(d) }, 14, () => { if (p.isBailing) { down = true; up = null; } else if (down) up ??= r.frame; if (down && /tell|strike/.test(d.beat)) assert.ok(up !== null, 'she takes aim at a man on his back'); if (up !== null && boss.blow) least = (r.frame - up) * dt; return least < 9 || p.state === 'dead'; });
      assert.ok(down && least > 1.3, `on his feet for ${round(least)} s before the next blow`);
      // Off the wrong way first, and on a rail: he comes to the back end of the line with his nose to it. Forward, and Jump held down to push off, and he is on his way again.
      fresh(2, 'brood 2'); quiet(); for (let i = 0; i < 40; i++) step({ moveY: -1 }); for (let i = 0; i < 300 && -p.pos.z > boss.track.tail + .7; i++) step({ moveY: p.state === 'grind' ? 0 : -1, grindHeld: p.state === 'grind' || i % 20 < 4 });
      for (let i = 0; i < 150; i++) step(i < 40 ? {} : { moveY: 1, jumpHeld: true }); assert.ok(-p.pos.z > boss.track.tail + 6, `he pushes at the back end of the line (${round(-p.pos.z - boss.track.tail)} m from it, on ${p.freeSkate ? 'his board' : 'foot'})`);
      // Her stone neck: over the breaks of the worst of them goes who hops at the red edge, though Jump is up a moment after it and not before; and not who has Grind down and leaves it at that.
      const neck = who => { fresh(1, 'brood 1', 'stare'); boss.health = 5; settle(); let on = false; run(who, 30, () => { on ||= !!d.mount; return d.health < 5 || on && !d.mount && p.state === 'grind' && boss.track.laneOfRail(p.grindRail) >= 0 || p.state === 'dead'; }); assert.ok(on, 'never got on to it'); return d.health < 5; };
      const pilot = new Hands(r); assert.ok(neck({ sample: () => (d.mount || p.state === 'air' && boss.left ? { moveX: pilot.balance(), grindHeld: true } : pilot.sample(d)) }) === false, 'he went over the breaks without a hop'); assert.ok(neck(Object.assign(new Hands(r), { edge: .05 })), `off her stone neck at a break (${d.beat}, ${p.state})`);
      // (the stick over with the needle till a third of a second after what he rides is at an end, or on to the other side in the middle of that)
      const over = (stick, name, done, then = stick) => {
        for (let i = 0, off = 0; i < 400 && !(off && done(off)); i++) { if (p.state === 'grind' && !off) p.balance = p.balanceVel = 0; else off++; step({ moveX: off > 18 ? 0 : off > 4 ? then : stick }); assert.ok(!p.isBailing && p.state !== 'dead', `he is flat on his face at ${name}, the stick at ${stick}${then !== stick ? ` and then at ${then}` : ''} (${d.beat}, ${p.state})`); }
      };
      // Up her tail, which has two bends in it: the stick is still over with the needle at every hop, and wherever it goes to under him he comes down on it.
      {
        // (as many bulbs lit as the line can light, and she lays it down for him at once)
        fresh(3); run(new Pilot(r), 60, () => { boss.finale.given = 15; return d.finale?.on; }); assert.ok(d.finale?.on, 'never got on to her tail'); const { tail } = boss.finale; let stick = 1, hops = 0;
        for (; tail.s0 + 60 > d.rider.s; stick = -stick, hops++) {
          tail.whips.length = 0; const from = d.rider.s - tail.s0; p.balance = p.balanceVel = 0; for (let i = 0; i < 3; i++) step({ moveX: stick, jumpHeld: true, grindHeld: true });
          for (let i = 0; i < 90 && (i < 8 || p.state === 'air'); i++) step({ moveX: i < 12 ? stick : 0, grindHeld: p.vVel < 3 && i > 6 });
          assert.ok(p.state === 'grind' && d.finale.on, `off her tail with the needle: from ${round(from)} m up it, the stick at ${stick} (${p.state}, ${round(tail.rail.closestXZ(p.pos).distXZ)} m beside it)`);
        }
        assert.ok(hops > 4, `${hops} hops up her tail`); over(stick, 'the end of her tail', () => p.state !== 'air' && d.beat !== 'look');
      }
      // The line ends at a quay, and it is over before anybody can have let go of the stick: he comes down on his board there, and does not lie in front of her head when she is beaten.
      for (const [stick, then] of [[1, 1], [-1, 1]]) {
        fresh(3); boss.shown.add('stone'); boss.reset(false); settle(); const ends = () => { const s = d.rider.s, end = boss.track.railEnd(boss.laneNow, s); return p.state === 'grind' && end < s + 2 && boss.track.deckAt(end + 4); };
        run(new Pilot(r), 30, ends); assert.ok(ends(), `never got to the quay (${d.beat}, ${p.state})`); over(stick, 'the end of the line', i => i > 60, then);
      }
      // And the last climb: one thing at a time, and none before he has his trucks down again after the last.
      fresh(2, 'brood 2'); rider = new Hands(r); fell = 0; const met = [], seen = new Set();
      run(rider, 90, () => {
        for (const one of boss.tresses.left) if (!one.last && one.t > 1.5) one.worn = Math.max(one.worn, 80 + one.lane * 5); if (d.beat !== 'climb') return d.beat === 'bald';
        for (const one of [...boss.tresses.left.flatMap(tress => tress.whips), ...boss.props.rolls.filter(jar => jar.live)]) { const id = one.over ?? one; if (one.s < d.rider.s && !seen.has(id)) { seen.add(id); met.push(r.frame * dt); } } if (p.state === 'dead') fell++; return fell > 0; });
      const apart = met.slice(1).map((t, i) => round(t - met[i])); assert.ok(d.beat === 'bald' && met.length > 2, `up the last climb (${fell ? `dead of ${cause}` : d.beat}, ${apart} s apart)`); assert.ok(Math.min(...apart) > .64, `what comes down it gets to him ${apart} s apart`); report.hands = { up: round(least), apart };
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
      // Hit where there is no more than a rail under him he goes to pieces, and does not sink past it on his feet; on the deck he is knocked flat.
      for (const [line, how] of [[44, 'blast'], [30, 'contact']]) { start(0); to(line); boss.blow = { x: 0, s0: s() - 1, s1: s() + 2, live: true }; step(forward); boss.blow = null; assert.deepEqual([p.state, cause], ['dead', how]); }
      // Nothing she does is only for a man on his trucks: her tail takes him up off his feet, and at a run he outruns her head.
      at(3); to(26); assert.equal(how(), 'walks'); boss.script = boss.finale.reach(); for (let i = 0; i < 60 * 8 && !d.finale.on; i++) step(forward); assert.ok(d.finale.on, `he runs up on to her tail (he ${how()})`);
      at(3); boss.script = boss.finale.play(false, true); let ran = 0; const dead = p.totalDeaths; run(new Runner(r), 30, () => { ran += how() === 'walks' ? dt : 0; return d.beat === 'curtain' || p.state === 'dead'; });
      assert.equal(p.totalDeaths, dead, `on foot he gets away from her head (${cause} after ${round(ran)} s on the rails)`); assert.ok(ran > 3, `and runs her rails on the way (${round(ran)} s)`); report.ran = round(ran);
    },
  };
  for (const [name, scene] of Object.entries(scenes)) if (part(name)) scene();
  for (const name of only ?? []) assert.ok(name === 'fight' || name in scenes, `there is no part "${name}": fight, ${Object.keys(scenes).join(', ')}`);
  console.log(JSON.stringify(report));
  assert.equal(JSON.stringify(r.TUNING), tuning, 'the pilot is input only');
  if (only) console.log(`PASS Rusty Rails, in part: ${only.join(', ')}.`);
  else console.log('PASS Rusty Rails: the boss slot, a strike for an idle rider, the round and finale stops, an input-only win in which only grinding hurts her, both broods, a death in the getaway that leaves her beaten; and the sides of the trough, the red of what is to be hopped, her snakes, the shade of the barricades, the needle, the walk along a bare rail, strikes she pulls back, a snake that comes apart, every hop off a line of hers, the gold under a man on foot in the finale, and her head behind one who is down.');
}, { modulePath: '/src/levels/rusty-rails.ts', source: m => m.RUSTY_RAILS_LEVEL, levelId: ID, endlessDeaths: true, maxFrames: 90000 });
