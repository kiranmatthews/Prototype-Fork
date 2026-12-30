import assert from 'node:assert/strict';
import * as THREE from 'three';
import { withBlockworksRuntime } from '../blockworks-runner.mjs';

// The groms of King Tide, without the king: his stools, driven here through everything that happens to them (bobbing, leaning,
// sinking, kicked, broken, drifting, coming round again), and on them the real groms and, in the last part, the real rider.
//
// `soak`: twenty minutes of it, with a rider who goes wherever he likes. At every step: nobody stands in anybody, on nothing,
// or under water; nobody sets out for a stool that is marked, broken or sunk; nobody is somewhere else than he was a step ago;
// one lunges at a time, and none while it may not. Then that the same seed is the same run, and (with --expose-gc) that
// nothing is kept. `drift`: the same in the rows of round three. `scenes`: the opening, the lesson, the late one, the new king,
// and stools that go from under them. `windows`: how early and how late a press may come, on the real Player, by device input.
//   node --expose-gc tools/king-tide/check-groms.mjs [soak,drift,scenes,windows]
const PARTS = ['soak', 'drift', 'scenes', 'windows'], only = process.argv[2]?.split(',') ?? PARTS;
assert.ok(only.every(name => PARTS.includes(name)), `parts, with commas between them: ${PARTS.join(', ')}`);

const DT = 1 / 60, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const round = v => +v.toFixed(2);
function dice(seed) {
  let a = seed >>> 0;
  return () => { a = a + 0x6d2b79f5 >>> 0; let t = Math.imul(a ^ a >>> 15, a | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

/** The stools, and the water round them. `dip`: how far each is down from where it floats, and `to`: where that is going. */
class Ring {
  constructor(KING, NAMES) {
    this.K = KING; this.t = 0;
    const { r, tall, out } = KING.stool;
    this.stools = NAMES.map((name, id) => ({
      id, name, kind: 'log', r, tall, at: V(), tiltX: 0, tiltZ: 0, turn: id * 2.399, rim: 'plain', heat: 0, arcs: 0, cracked: 0, state: 'whole', t: 0,
    }));
    this.world = {
      stools: this.stools, sand: 0, sea: KING.sea.low, rider: { at: V(0, out, 0), v: V(), alive: true, guarded: false }, hold: false, events: [], taken: null,
    };
    this.dip = this.stools.map(() => 0); this.to = this.dip.slice(); this.low();
  }
  low() { this.set(0, this.K.sea.low, this.K.stool.out); }
  flood() { this.set(null, this.K.sea.flood, this.K.sea.flood + this.K.stool.out); }
  set(sand, sea, rest) {
    Object.assign(this.world, { sand, sea }); this.rest = rest; this.race = 0; this.dip.fill(0); this.to.fill(0);
    this.stools.forEach((s, i) => { const at = this.K.ring[i]; s.state = at ? 'whole' : 'away'; s.rim = 'plain'; s.at.set(at?.[0] ?? 60, rest, at?.[1] ?? 0); });
    this.step(0);
  }
  /** Two rows, one each way. */
  row(speed) {
    const { near, far, gap } = this.K.race;
    this.set(null, this.K.sea.race, this.K.sea.race + this.K.stool.out); this.race = speed;
    this.stools.forEach((s, i) => { s.state = i < 8 ? 'whole' : 'away'; s.at.set((i % 4 - 1.5) * gap, this.rest, i < 4 ? near : far); });
    this.step(0);
  }
  step(dt) {
    this.t += dt; const { wrap, awash } = this.K.race, { sand } = this.world, afloat = sand === null ? 1 : 0;
    this.stools.forEach((s, i) => {
      // (kicked up at 7 m/s and driven down at 15, as they are in the fight; and slowly back)
      const to = this.to[i]; this.dip[i] += THREE.MathUtils.clamp(to - this.dip[i], -7 * dt, 15 * dt);
      if (Math.abs(this.dip[i] - to) < .001) this.to[i] -= THREE.MathUtils.clamp(to, -1.6 * dt, 1.3 * dt);
      let under = 0;
      if (this.race) {
        s.at.x += (i < 4 ? 1 : -1) * this.race * dt; if (Math.abs(s.at.x) > wrap / 2) s.at.x -= Math.sign(s.at.x) * wrap;
        s.turn += (i % 2 ? 1 : -1) * .15 * dt; under = 2 * THREE.MathUtils.smoothstep(Math.abs(s.at.x), awash - .6, awash + .8);
      }
      s.at.y = Math.max(sand ?? -9, this.rest - this.dip[i]) - under + afloat * .06 * Math.sin(this.t * 1.7 + i);
      s.tiltX = afloat * .12 * Math.sin(this.t * 1.3 + i * 2); s.tiltZ = afloat * .12 * Math.cos(this.t * 1.1 + i);
    });
  }
  /** How far a point is off the top of a stool as that lies there: leant about the level's own axes, as the log's collider is. */
  off(i, at) {
    const s = this.stools[i], up = V(0, 1, 0).applyEuler(new THREE.Euler(s.tiltX, 0, s.tiltZ));
    return Math.abs(V().subVectors(at, s.at).dot(up));
  }
}

const LOOSE = ['spun', 'yelp', 'flat', 'tossed', 'gulped'], AIR = ['hop', 'lunge', 'climb'], FEET = ['idle', 'crouch', 'dizzy'];
/** What must be so at every step; and the worst there has been of it. */
class Rules {
  constructor(ring, groms) {
    Object.assign(this, { ring, groms, was: new Map(), seen: new Map(), log: [], count: {}, lunged: -9, time: 0 });
    this.worst = { near: 9, air: 9, jump: 0, off: 0, apart: 9, shown: 9 };
  }
  look(note = '') {
    const { world } = this.ring, { states } = this.groms; this.time += DT;
    const holds = (is, what) => assert.ok(is, `${is ? '' : `${what}, at ${this.time.toFixed(2)} s ${note} ${JSON.stringify(this.groms.diagnostics)}\n${this.log.join('\n')}`}`);
    for (const g of states) this.one(g, holds);
    holds(states.filter(g => g.act === 'lunge' || g.act === 'crouch').length <= 1, 'two at once');
    const there = states.filter(g => g.act !== 'off' && !LOOSE.includes(g.act));
    for (const a of there) for (const b of there) {
      if (a.id >= b.id || a.other === b) continue;
      const d = a.at.distanceTo(b.at), air = AIR.includes(a.act) || AIR.includes(b.act), key = air ? 'air' : 'near';
      this.worst[key] = Math.min(this.worst[key], d); holds(d > (air ? .6 : .9), `grom ${a.id} (${a.act}) is in grom ${b.id} (${b.act}): ${d.toFixed(2)} m`);
    }
    world.events.length = 0;
  }
  one(g, holds) {
    const { ring, worst } = this, { world, stools } = ring, was = this.was.get(g.id), fresh = !was || was.serial !== g.serial;
    this.was.set(g.id, { act: g.act, serial: g.serial, at: g.at.clone(), stool: g.stool, yaw: g.yaw });
    if (g.act === 'off') { this.seen.delete(g.id); return; }
    if (fresh) {
      this.count[g.act] = (this.count[g.act] ?? 0) + 1;
      this.log.push(`${this.time.toFixed(2)} grom ${g.id} ${g.act} on ${g.stool} to ${g.goal} at ${g.at.toArray().map(v => v.toFixed(1))}`); if (this.log.length > 16) this.log.shift();
      if (g.act === 'climb') this.seen.set(g.id, this.time);
      if (g.act === 'crouch' || g.act === 'lunge') holds(!world.hold && world.rider.alive && !world.rider.guarded, 'it should have waited');
      if (was && g.act === 'hop' && g.end === 'stool' && g.goal !== was.stool) {
        const s = stools[g.goal]; holds(s.rim !== 'danger' && s.state === 'whole' && s.at.y > world.sea + .4 && g.goal !== world.taken, 'off to a stool that is no place to be');
      }
    }
    holds([g.at.x, g.at.y, g.at.z, g.yaw, g.t, g.span].every(Number.isFinite) && g.heat >= 0 && g.heat <= 1, 'a number that is none');
    if (was && was.act !== 'off') {
      const jump = was.at.distanceTo(g.at), turn = g.yaw - was.yaw; worst.jump = Math.max(worst.jump, jump);
      holds(jump < (LOOSE.includes(g.act) ? .56 : .42), `grom ${g.id} is ${jump.toFixed(2)} m from where it was (${was.act}, ${g.act})`);
      holds(Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) < .4, 'a turn too quick to see');
    }
    if (FEET.includes(g.act) && g.role === 'wave') {
      if (g.stool < 0) holds(world.sand !== null, 'it stands on the sea');
      else if (g.slack.length() < .01) {
        const off = ring.off(g.stool, g.at); worst.off = Math.max(worst.off, off);
        holds(stools[g.stool].state === 'whole' && flat(g.at, stools[g.stool].at) < stools[g.stool].r && off < .01, `grom ${g.id} stands on nothing`);
        holds(g.at.y > world.sea - .2, 'it stands under water');
      }
    }
    if (g.act !== 'lunge') return;
    if (fresh && this.lunged > 0) worst.apart = Math.min(worst.apart, this.time - this.lunged);
    if (fresh && this.seen.has(g.id)) worst.shown = Math.min(worst.shown, this.time - this.seen.get(g.id));
    this.lunged = this.time;
  }
  /** Put the worst of this run with the worst of those before it. */
  into(all) {
    for (const [k, v] of Object.entries(this.worst)) all.worst[k] = (k === 'jump' || k === 'off' ? Math.max : Math.min)(all.worst[k] ?? v, v);
    for (const [k, v] of Object.entries(this.count)) all.count[k] = (all.count[k] ?? 0) + v;
  }
}
const told = o => Object.entries(o).map(([k, v]) => `${k} ${round(v)}`).join(', ');

/** A rider who is only somewhere: he goes from stool to stool, and now and then stands about. */
function wanderer(ring, roll, pick) {
  const { rider } = ring.world; let to = 0, wait = 1;
  return () => {
    if ((wait -= DT) < 0) { const next = pick(to); if (next >= 0) to = next; wait = .8 + 3 * roll() * roll(); }
    const s = ring.stools[to], dx = s.at.x - rider.at.x, dz = s.at.z - rider.at.z, d = Math.hypot(dx, dz), k = Math.min(1, 9 * DT / (d || 1));
    rider.at.set(rider.at.x + dx * k, s.at.y + (d > s.r ? 1.4 : 0), rider.at.z + dz * k);
  };
}
/** What the groms ask of a rider, for that one: nothing hurts him, and it is counted. */
function ghost(ring) {
  const { rider } = ring.world, tally = { spin: false, killed: 0, spun: 0, flat: 0 };
  return { tally, position: rider.at, alive: true, holding: false, get guarded() { return rider.guarded; }, get spinning() { return tally.spin; },
    stomped() { }, bounce() { }, takedown(stomp) { tally[stomp ? 'flat' : 'spun']++; }, kill() { tally.killed++; } };
}

const source = m => { const { encounter, ...rest } = m.KING_TIDE_LEVEL; return rest; };
await withBlockworksRuntime(async r => {
  const { TideGroms } = await r.server.ssrLoadModule('/src/boss/tideGroms.ts'), { KING, STOOL_NAMES } = r.sourceModule;
  const make = seed => { const ring = new Ring(KING, STOOL_NAMES), groms = new TideGroms(seed); return { ring, groms, world: ring.world, stools: ring.stools, rules: new Rules(ring, groms), roll: dice(seed * 77) }; };

  if (only.includes('soak')) {
    const all = { worst: {}, count: {} }; let killed = 0, spun = 0, waves = 0, longest = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const { ring, groms, world, stools, rules, roll } = make(seed); if (seed % 3) ring.flood();
      const near = i => stools.filter((s, k) => k !== i && s.state === 'whole' && s.at.y > world.sea + 1 && flat(s.at, stools[i].at) < 9).map(s => s.id);
      const go = wanderer(ring, roll, i => { const list = near(i); return list[Math.floor(roll() * list.length)] ?? -1; }), him = ghost(ring), before = V();
      let blow = 4, struck = -1, sunk = 0, left = 0, since = 0;
      for (let n = 0; n < 60 * 60; n++) {
        go(); blow -= DT;
        // His landings: a mark for 1.9 s; then that stool goes down, and those next to it are kicked. Now and then it breaks.
        if (blow < 0 && struck < 0) { struck = Math.floor(roll() * 7); if (stools[struck].state === 'whole') { stools[struck].rim = 'danger'; blow = 1.9; } else struck = -1; }
        else if (blow < 0) {
          stools[struck].rim = 'plain'; if (roll() < .5) groms.crush(struck);
          for (const k of near(struck)) { groms.toss(k); ring.to[k] = -.6; }
          ring.to[struck] = 2.4; if (roll() < .15 && struck && stools.filter(s => s.state === 'whole').length > 5) stools[struck].state = 'broken';
          sunk = struck; struck = -1; blow = 3 + 3 * roll();
        }
        world.hold = struck >= 0 && blow < .5 || blow > 5; world.taken = seed % 4 === 0 && !world.hold && stools[sunk].state === 'whole' ? sunk : null;
        // (and some that go down slowly, as under one who loiters; and a man who has been hurt)
        if (seed % 2 && n % 1500 > 1200) ring.to[1 + n % 3] += .06;
        if (n % 700 === 650) world.rider.guarded = true; if (n % 700 === 30) world.rider.guarded = false;
        ring.step(DT);
        if (!groms.alive) { left = 1 + Math.floor(roll() * 3); for (let k = 0; k < left; k++) groms.send(roll() < .3 ? 'urchin' : 'grom', Math.floor(roll() * 7), k * .8); waves++; since = 0; }
        since += DT; longest = Math.max(longest, since); him.tally.spin = since > 6 && n % 90 < 18;
        groms.contact(him, before, world); before.copy(world.rider.at);
        assert.ok(groms.alive <= left, 'more of them than were sent'); left = groms.alive;
        groms.update(DT, world); rules.look(`(seed ${seed})`);
      }
      rules.into(all); killed += him.tally.killed; spun += him.tally.spun;
    }
    assert.ok(all.worst.apart >= .6 && all.worst.shown >= 1.9, told(all.worst));
    console.log(`soak: 20 minutes, ${waves} waves (the longest took ${longest.toFixed(1)} s), he would have died ${killed} times and has spun ${spun}. ${told(all.worst)}. ${told(all.count)}`);

    const track = groms => {
      const ring = new Ring(KING, STOOL_NAMES), out = []; groms.send('grom', 3); groms.send('urchin', 5, .4); groms.send('grom', 6, .8);
      for (let n = 0; n < 1500; n++) {
        ring.world.rider.at.set(6 * Math.sin(n / 200), 1.6, 5 * Math.cos(n / 310)); ring.step(DT); if (n % 400 === 300) groms.toss(0); groms.update(DT, ring.world);
        if (n % 25 === 0) out.push(groms.states.map(g => g.act === 'off' ? 0 : [g.act, g.at.toArray(), g.yaw]));
      }
      return JSON.stringify(out);
    };
    const one = new TideGroms(5), first = track(one); one.clear();
    assert.equal(first, track(new TideGroms(5)), 'the same seed is the same run'); assert.equal(first, track(one), 'and so it is after a clear'); assert.notEqual(first, track(new TideGroms(6)), 'another seed is another');
    if (globalThis.gc) {
      const { ring, groms, world } = make(9), used = () => { globalThis.gc(); return process.memoryUsage().heapUsed; }; let at = 0;
      for (let n = 0; n < 60 * 600; n++) { if (n === 60 * 60) at = used(); if (!groms.alive) groms.send('grom', n % 7); if (n % 500 === 499) groms.clear(); ring.step(DT); groms.update(DT, world); world.events.length = 0; }
      const more = (used() - at) / 1024; assert.ok(more < 200, `${more.toFixed(0)} KB more`); console.log(`memory: ${more.toFixed(0)} KB more after nine minutes`);
    }
  }

  if (only.includes('drift')) {
    const all = { worst: {}, count: {} }; let killed = 0, back = 0;
    for (let seed = 1; seed <= 9; seed++) {
      const { ring, groms, world, stools, rules, roll } = make(seed), him = ghost(ring), before = V(), own = new Map();
      ring.row([1.6, 2.2, 2.8][seed % 3]); groms.ride(true); groms.send('grom', 4); groms.send(seed % 2 ? 'urchin' : 'grom', 6);
      const go = wanderer(ring, roll, i => { const list = stools.filter((s, k) => k !== i && k < 8 && Math.abs(s.at.x) < 9); return list[Math.floor(roll() * list.length)]?.id ?? -1; });
      for (let n = 0; n < 60 * 60; n++) {
        go(); ring.step(DT); groms.contact(him, before, world); before.copy(world.rider.at); groms.update(DT, world); rules.look(`(drift ${seed})`);
        for (const g of groms.states) if (g.act === 'idle' && g.stool >= 0) { assert.equal(own.get(g.id) ?? g.stool, g.stool, 'each keeps to its own'); own.set(g.id, g.stool); }
      }
      assert.equal(groms.alive, 2 - him.tally.flat, `those he has not come down on are there yet: ${JSON.stringify(groms.diagnostics)}`);
      back += rules.count.climb - 2; rules.into(all); killed += him.tally.killed;
    }
    assert.ok(back > 60, `they come up again on the far side: ${back} times`);
    console.log(`drift: 9 minutes, up again ${back} times, he would have died ${killed} times. ${told(all.worst)}. ${told(all.count)}`);
  }

  if (only.includes('scenes')) {
    const { ring, groms, world, stools } = make(3), first = groms.states[0]; let heard = [];
    const run = (seconds, each) => {
      const rules = new Rules(ring, groms);
      for (let n = 0; n < seconds * 60; n++) { ring.step(DT); groms.update(DT, world); for (const e of world.events) heard.push([e.kind, round(n / 60)]); rules.look('(scenes)'); each?.(n / 60); }
    };
    const times = kind => heard.filter(h => h[0] === kind).length, empty = () => groms.states.every(g => g.act === 'off');

    // The opening: on the heap; then off it, and out of sight before he is on his feet.
    let gone = 0; groms.perch(V(KING.hollows.NE[0], 2.4, KING.hollows.NE[1])); assert.equal(first.act, 'perch'); run(2.6);
    assert.equal(groms.alive, 0, 'it is nobody he has to beat'); assert.ok(times('pat') >= 2, 'it jumps on him');
    groms.scatter(); run(4, t => { if (!gone && empty()) gone = t; }); assert.ok(gone > 1 && gone < 3.6, `it bolts, and is gone (${gone.toFixed(2)} s)`);

    // The lesson.
    heard = []; let turned = 0; world.rider.at.set(8.4, 1.6, 0); groms.lesson(3); assert.equal(groms.alive, 1);
    run(6, t => { if (!turned && times('gromYelp') && groms.states.some(g => g.kind === 'urchin' && g.act === 'hop')) turned = t; });
    const yelp = heard.find(h => h[0] === 'gromYelp')[1]; assert.equal(groms.alive, 1);
    assert.ok(yelp < 3.4 && turned > yelp + .4, `a yelp at ${yelp} s, and then it comes for him at ${turned.toFixed(2)} s`);

    // The late one, with the water rising round it; and the new king.
    heard = []; groms.clear(); groms.late(2.2, 9.4); run(2.2); assert.equal(groms.alive, 0);
    run(2, t => { world.sea = Math.min(KING.sea.flood, KING.sea.low + t * 1.3); ring.rest = 1.6 + Math.max(0, world.sea); }); groms.gulp(); run(1.2);
    assert.ok(times('gulp') === 1 && empty(), 'the fin has it');
    // (it is up on its stool, out in the middle of it, and has turned to the lens by the time the band is down there)
    ring.low(); heard = []; groms.heir(4); run(2.3); const heir = groms.states.find(g => g.role === 'heir');
    assert.ok(heir.act === 'idle' && heir.at.distanceTo(stools[4].at) < .02 && Math.abs(heir.yaw) < .05, 'in the middle of its stool, and its face to the lens');
    groms.crownHeir(); run(4); assert.ok(heir.act === 'heir' && heir.at.distanceTo(stools[4].at) < .02); assert.equal(times('pip'), 1, 'pip');

    // Stools that go from under them: nobody is left on one that is broken, or under water, or that he has come down on.
    for (const how of ['broken', 'under', 'crush']) {
      ring.flood(); groms.clear(); world.rider.at.set(0, 3.4, 0); for (const k of [0, .3, .6]) groms.send('grom', 5, k);
      run(1.7); stools[5].rim = 'danger'; assert.ok(groms.states.some(g => g.stool === 5));
      if (how === 'broken') stools[5].state = 'broken'; else ring.to[5] = 2.6; if (how === 'crush') groms.crush(5);
      run(2.5); assert.ok(groms.states.every(g => g.act === 'off' || g.stool !== 5), how);
    }
    // One whose stool goes while it is in the air falls in, and is out of it.
    ring.flood(); groms.clear(); groms.send('grom', 5); run(2); world.hold = true; groms.toss(5); run(.4); assert.equal(first.act, 'tossed');
    stools[5].state = 'broken'; run(2); assert.ok(groms.alive === 0 && empty(), 'out of the game'); world.hold = false;
    // One that is stamped on in mid-hop goes down on what is under it, and lies there; or it goes into the sea.
    for (const at of [.45, .7, .95]) {
      ring.flood(); groms.clear(); world.rider.at.set(0, 3.4, 0); groms.send('grom', 5); let hit = false;
      run(6, () => { if (!hit && first.airborne && first.goal === 0 && first.t > first.span * at) { hit = true; first.flatten(groms.f); } });
      assert.ok(hit && groms.alive === 0 && empty(), `stamped on ${at} of the way`);
    }
    // Tossed: three metres up, and dizzy for a second.
    let top = 0, up = 0, out = 0; ring.flood(); groms.clear(); groms.send('grom', 1); run(2); world.hold = true; heard = []; const from = first.at.y; groms.toss(1); ring.to[1] = -.6;
    run(3, () => { top = Math.max(top, first.at.y - from); if (first.act === 'tossed') up += DT; if (first.act === 'dizzy') out += DT; }); world.hold = false;
    assert.ok(Math.abs(top - 3) < .7 && Math.abs(out - 1) < .05 && times('gromYelp') === 1, `up ${top.toFixed(2)} m, dizzy ${out.toFixed(2)} s`);
    console.log(`scenes: off the king in ${gone.toFixed(1)} s; a yelp at ${yelp} s, and it turns at ${turned.toFixed(1)} s; a gulp; a pip; nobody on a stool that has gone; tossed ${top.toFixed(1)} m up for ${up.toFixed(2)} s, dizzy ${out.toFixed(2)} s`);
  }

  if (only.includes('windows')) await windows(r, make(1), KING, STOOL_NAMES);
}, { modulePath: '/src/levels/king-tide.ts', source, levelId: 'grom-check', endlessDeaths: true, maxFrames: 2_000_000 });

/** The real rider on the real stools. The fight is no more than the ring and the groms. */
async function windows(r, { ring, groms, world, stools }, KING, NAMES) {
  const { p, l } = r, { JAK_DIRECT_PHYSICS } = await r.server.ssrLoadModule('/src/animation/jakDirectMotion.ts'); p.onFootJumpStudy = { ...JAK_DIRECT_PHYSICS, flip: true };
  const names = r.source.components.filter(c => c.t === 'mover').map(c => c.nm), movers = NAMES.map(name => l.movers[names.indexOf(`Stool ${name}`)]), sand = l.movers[names.indexOf('The sandbar')];
  assert.ok(movers.every(Boolean) && sand, 'the stools are where the level says');
  const before = V(), heard = [], gone = () => p.state === 'dead' || p.state === 'gameover'; let him = null;
  const put = () => { movers.forEach((m, i) => { const { at, tall } = stools[i]; m.base.set(at.x, at.y - tall / 2, at.z); }); sand.base.y = world.sand === null ? -60 : -1; };
  const cut = () => { put(); for (const m of l.movers) { m.mesh.position.copy(m.base); m.lastDelta.set(0, 0, 0); m.carry?.identity(); m.mesh.updateWorldMatrix(true, false); } };
  l.boss = {
    checkpointStop: 0, reset: put, debugRound() { }, dispose() { }, carryDelta: () => null,
    update(dt) {
      for (const e of world.events) heard.push(e.kind); world.events.length = 0;
      ring.step(dt); world.rider.at.copy(p.pos); if (him) Object.assign(world.rider, { alive: him.alive, guarded: him.guarded }); groms.update(dt, world); put();
    },
    interact(dt, rider) { him = rider; rider.frame(0, 0, dt); groms.contact(rider, before, world); before.copy(rider.position); },
  };

  /** He and one grom on the middle stool, `d` metres from each other, it on the bearing `a` from him. `back`: how far he is behind the middle. */
  const face = (kind, d, a, { flood = false, back = d / 2 } = {}) => {
    if (flood) ring.flood(); else ring.low(); groms.clear(); world.hold = false; cut();
    const x = Math.sin(a), z = Math.cos(a), g = groms.states[0]; p.respawn(l, true, false, { position: V(-x * back, ring.rest + .02, -z * back) });
    before.copy(p.pos); world.rider.at.copy(p.pos); for (let i = 0; i < 6; i++) r.tick({}); p.invulnTimer = 0; r.trace.length = 0;
    g.off(); g.kind = kind; g.stool = 0; g.calm = g.wait = 0; g.yaw = a + Math.PI;
    groms.f.place(0, x * (d - back), z * (d - back), g.place); groms.f.top(0, g.place.x, g.place.z, g.at); g.set('idle'); g.measure(true); return g;
  };
  /** From the step it crouches, with `keys(k)` for his fingers k steps later: what became of him, and of it. */
  const meet = (kind, d, a, keys) => {
    const g = face(kind, d, a), all = new Set(); let over = 0; for (let i = 0; i < 40 && g.act !== 'crouch'; i++) r.tick({});
    assert.equal(g.act, 'crouch', `it goes for one who is ${d} m off`); heard.length = 0;
    for (let k = 0; k < 120 && !gone(); k++) { r.tick(keys(k)); for (const e of heard.splice(0)) all.add(e); if (p.grounded && g.act !== 'crouch' && g.act !== 'lunge' && ++over > 3) break; }
    return { dead: gone(), heard: all };
  };
  /** The longest run of presses that all come out well: looked for four steps at a time, and then to the step at both its ends. */
  const span = (kind, d, a, press, good, from, to) => {
    const seen = new Map(), ok = k => { if (!seen.has(k)) seen.set(k, good(meet(kind, d, a, i => press(i - k)))); return seen.get(k); }; let best = [0, -1], run = null;
    for (let k = from; k <= to; k += 4) if (ok(k)) { run = [run?.[0] ?? k, k]; if (run[1] - run[0] >= best[1] - best[0]) best = run; } else run = null;
    let [first, last] = best; if (last < first) return [0, -1]; while (first > 0 && ok(first - 1)) first--; while (last < 120 && ok(last + 1)) last++; return [first, last];
  };
  const report = (what, [first, last], least) => {
    const ms = (last - first + 1) * DT * 1000; console.log(`windows: ${what}: ${ms.toFixed(0)} ms (from ${round(first * DT)} to ${round(last * DT)} s after it crouches)`);
    assert.ok(ms >= least - .5, `${what}: ${ms.toFixed(0)} ms, and it is to be ${least}`);
  };
  const spin = k => ({ spinHeld: k >= 0 && k < 3 }), tap = k => ({ jumpHeld: k >= 0 && k < 3 }), across = Math.PI / 2, spun = o => !o.dead && o.heard.has('gromSpun'), lives = o => !o.dead;

  for (const a of [0, Math.PI, 2.6]) assert.ok(meet('grom', 3.5, a, () => ({})).dead, 'one who only stands there is killed');
  report('spin at a grom that lunges from down the screen', span('grom', 3.5, 0, spin, spun, 42, 86), 430);
  report('spin at a grom that lunges from the side', span('grom', 3.5, across, spin, spun, 42, 86), 430);
  report('spin at a grom that lunges on a diagonal', span('grom', 3.5, Math.PI / 4, spin, spun, 42, 86), 430);
  report('spin at an urchin that lunges on a diagonal', span('urchin', 2.7, Math.PI / 4, spin, spun, 44, 96), 430);
  report('a tap of a jump over a grom, or on to it', span('grom', 3.5, across, tap, lives, 34, 84), 370);
  report('a jump over an urchin, and well past it', span('urchin', 2.7, across, k => ({ ...tap(k), moveX: k >= 0 ? 1 : 0 }), lives, 16, 94), 370);
  for (const [kind, d] of [['grom', 3.5], ['urchin', 2.7]]) {
    let late = 0; while (late < 90 && !meet(kind, d, across, k => k >= late + 4 ? { moveY: 1 } : {}).dead) late += 4;
    console.log(`windows: from ${kind === 'grom' ? 'a grom' : 'an urchin'} he may walk away as late as ${round(late * DT)} s after it crouches`); assert.ok(late * DT > .4);
  }

  /** He comes down on one that stands there dizzy, a little beside its middle. */
  const drop = (kind, keys = () => ({})) => {
    const g = face(kind, 2.4, across, { back: 2.2 }), all = new Set(), points = p.points + p.comboPoints; let up = -9, top = 0;
    world.hold = true; g.set('dizzy', 2); p.respawn(l, true, false, { position: V(g.at.x + .3, ring.rest + 3.4, g.at.z) }); before.copy(p.pos); p.invulnTimer = 0; heard.length = 0;
    for (let k = 0; k < 150 && !gone(); k++) { r.tick(keys(k)); for (const e of heard.splice(0)) all.add(e); if (all.has('gromFlat')) { up = Math.max(up, p.vVel); top = Math.max(top, p.pos.y - ring.rest); } }
    world.hold = false; return { dead: gone(), all, up, top, act: g.act, points: p.points + p.comboPoints - points };
  };
  const stomp = drop('grom'); assert.ok(!stomp.dead && stomp.all.has('gromFlat') && stomp.act === 'off' && stomp.up > 12 && stomp.points > 0, `stamped flat: ${JSON.stringify(stomp)}`);
  const slam = drop('grom', k => ({ grabHeld: k >= 1 && k < 6 })); assert.ok(!slam.dead && slam.all.has('gromFlat'), 'a slam does it too');
  assert.ok(drop('urchin').dead, 'spines'); assert.ok(drop('urchin', k => ({ spinHeld: k % 24 < 3 })).all.has('gromSpun'), 'but not for one who comes down spinning');
  console.log(`windows: a stomp throws him up at ${stomp.up.toFixed(1)} m/s, ${stomp.top.toFixed(1)} m over the stool, for ${stomp.points} points; a slam flattens; spines kill, and spin`);

  // From the first of it that is seen to its first harm; and room for one who has been hurt.
  for (const flood of [false, true]) {
    face('grom', 3, 0, { flood }).off(); groms.send('grom', 0); let shown = 0;
    for (let k = 0; k < 400 && !gone(); k++) { r.tick({}); if (groms.states[0].act !== 'off') shown += DT; }
    console.log(`windows: over the rim of his own stool, out of the ${flood ? 'sea' : 'sand'}: in sight for ${shown.toFixed(2)} s before it can hurt him`); assert.ok(gone() && shown > 1.9);
  }
  const g = face('grom', 1.6, 1); let room = 0; p.invulnTimer = 3;
  for (let k = 0; k < 150; k++) { r.tick({}); assert.ok(g.act !== 'crouch' && g.act !== 'lunge', 'not at a man who has been hurt'); if (k > 90) room = Math.max(room, flat(g.at, p.pos)); }
  console.log(`windows: a man who has been hurt is given ${room.toFixed(1)} m`); assert.ok(room > 2.4);
}
