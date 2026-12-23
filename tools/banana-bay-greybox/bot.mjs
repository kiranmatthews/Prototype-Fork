// A scripted player that runs Banana Bay (Grey Box) with the real Player and Level, move by move, off the route its acts
// record. A failed move is told and he is put down at its end to go on, so one run tests the whole course.
//   node tools/banana-bay-greybox/bot.mjs [--only=act,act] [--from=s] [--to=s] [--late=4] [--sides] [--trace] [--file=level.json]
// --late plays every press that many frames late; --sides plays the optional ways instead; --roam=12 leaves the way on purpose every 12 m and tells
// what happens to him (walks into scenery, sticks, dies, no way out of the water); --posed works out his pose in every frame.
// --clumsy=6 plays the course six times as a careless player does (presses early or late, short or long, runs off the middle) and lists what he misses.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { withSkateRuntime, makeInput } from '../jungle-cup-harness.mjs';
import { Coast, line } from './coast.mjs';
import { PLAY as CLIMB } from './recipes/climb.mjs';
import { PLAY as BOARD } from './recipes/board.mjs';
const DEG = Math.PI / 180;

/** Plays `course` (what Coast records) on `data` (the level file). Gives how many moves failed. */
export async function play({ server, scene, player: p, CONST }, data, course, { only, from = -1, to = 1e9, late = 0, sides = false, roam = 0, trace = false, posed = false, clumsy = 0, rnd, only1, level: ready, say = console.log } = {}) {
  const { Level } = await server.ssrLoadModule('/src/level.ts'), k = Object.assign(new Coast(), course), laneY = line([...k.lane].sort((a, b) => a[0] - b[0]));
  p.competitionMode = false; p.endlessDeaths = true; delete p.die; delete p.bail;
  const L = ready ?? new Level(scene, { id: 'banana-bay-greybox', name: data.name, data }); scene.updateMatrixWorld(true); p.respawn(L, true);
  const dt = CONST.fixedStep, queue = []; let frame = 0, prev = {}, here = 6, lost = null, wasSpin = false, failed = 0;
  const die = p.die.bind(p), bail = p.bail.bind(p); p.die = (...a) => { lost ??= `died (${a.filter(q => typeof q !== 'object').join(',')})`; return die(...a); }; p.bail = (...a) => { lost ??= `bailed (${a[1] ?? 'balance'})`; return bail(...a); };
  // His pose is only worked out where something could touch it: near crates and creatures, on a rope, in a bail. The path is the same and the run three times as quick.
  const pose3 = Object.getPrototypeOf(p).finishVisualStep, touch = () => L.crates.some(c => c.alive && c.box.distanceToPoint(p.pos) < 4) || L.enemies.some(e => e.alive && e.box.distanceToPoint(p.pos) < 5) || L.checkpoints.some(c => !c.active && c.box.distanceToPoint(p.pos) < 5);
  const stand = () => { p.group.position.copy(p.pos); p.group.updateMatrixWorld(true); p.measuredInteractionVersion = -1; }; // (with a renderer his limbs' matrices are renewed every frame; without this the box he touches crates with would reach from here to twice as far from the middle of the world)
  delete p.finishVisualStep; if (!posed) p.finishVisualStep = function (i, d) { if (this.isBailing || ['dead', 'gameover', 'rope'].includes(this.state) || touch()) return pose3.call(this, i, d); this.updateSurfaceAlignment(d); this.followCameraLie(d); stand(); };
  let seed = 0; const R = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }, off = most => seed ? (R() + R() - 1) * most : 0; // (0 unless he is clumsy)
  const near = (s, y) => { const q = k.at(s); return (q.x - p.pos.x) ** 2 + (q.z - p.pos.z) ** 2 + (laneY(s) - y) ** 2 * .02; };
  const place = () => { let best = 1e9, at = here; const y = p.pos.y, look = s => { const d = near(s, y); if (d < best) { best = d; at = s; } }; for (let s = Math.max(-4, here - 14); s < Math.min(k.S + 8, here + 22); s += .5) look(s); for (const f of [.25, .12, .06]) { const c = at; look(c - f); look(c + f); } return here = at; };
  const side = () => { const q = k.at(here), h = q.h * DEG; return (p.pos.x - q.x) * Math.cos(h) - (p.pos.z - q.z) * Math.sin(h); };
  const pose = () => `s${here.toFixed(1)} u${side().toFixed(1)} y${p.pos.y.toFixed(2)} v${p.speed.toFixed(1)} vV${p.vVel.toFixed(1)} ${p.state}${p.freeSkate ? ' board' : ''}${p.grounded ? '' : ' air'}${p.isBailing ? ' BAIL' : ''} on ${p.groundHit?.name ?? '-'}`;
  const lane = () => { const f = L.laneDirAt(p.pos.x, p.pos.y, p.pos.z, { ...p.laneCursor }) ?? { x: 0, z: -1 }, n = Math.hypot(f.x, f.z) || 1; return { x: f.x / n, z: f.z / n }; };

  /** One fixed step with the stick at x (right) and y (on), and buttons held or not. */
  const tick = q => {
    if (p.grounded && !('spin' in q) && p.state !== 'grind') { // he spins at what he can break or wake, never at what explodes
      const close = (o, r) => o.box.distanceToPoint(p.pos) < r, live = c => c.alive && !c.pending;
      if (!L.crates.some(c => live(c) && (c.tnt || c.nitro) && close(c, 3.6)) && (L.enemies.some(e => e.alive && e.spinKill && close(e, 2.6)) || L.checkpoints.some(c => !c.active && close(c, 2.4)) || L.crates.some(c => live(c) && !c.metal && close(c, 1.6)))) { wasSpin = p.spinning || !wasSpin; q = { ...q, spin: wasSpin }; }
    }
    if (p.freeSkate && !p.grounded && q.x && p.state !== 'grind') q = { ...q, x: 0, y: Math.min(1, Math.abs(q.y ?? 0) + .2) }; // (the stick to the side turns a board over in the air)
    queue.push(q); while (queue.length > late + 1) queue.shift(); if (late) q = { ...q, jump: queue[0].jump, spin: queue[0].spin };
    const key = (n, v) => ({ [`${n}Held`]: !!v, [`${n}Pressed`]: !!v && !prev[n], [`${n}Released`]: !v && !!prev[n] });
    const input = makeInput({ moveX: q.x ?? 0, moveY: q.y ?? 0, ...key('jump', q.jump), ...key('spin', q.spin), ...key('grind', q.grind), ...key('grab', q.grab) }), f = lane(); p.camDir.set(f.x, 0, f.z); prev = q; p.rawInput = input;
    p.step(dt, input, L); L.update(dt); p.flushLevelCrateRewards?.(L); p.commitRenderStep?.(L); input.consumeEdges(); frame++; place();
    if (trace && frame % 6 === 0) say(`    ${pose()} ${JSON.stringify(q)}`);
    if (lost || p.isBailing || ['dead', 'gameover'].includes(p.state)) throw new Error(lost ?? 'bailed');
  };
  /** The stick that heads for a place in the world. */
  const aim = (x, z, pace = 1) => { const dx = x - p.pos.x, dz = z - p.pos.z, n = Math.hypot(dx, dz) || 1, f = lane(); let mx = (dx * -f.z + dz * f.x) / n * pace, my = (dx * f.x + dz * f.z) / n * pace; if (Math.abs(mx) < .1 * pace) mx = 0; if (Math.abs(my) < .1 * pace) my = 0; return { x: mx, y: my }; };
  const at = (s, u, pace) => { const q = k.p(s, u, 0); return aim(q[0], q[2], pace); };
  const away = (s, u) => { const q = k.p(s, u, 0); return Math.hypot(q[0] - p.pos.x, q[2] - p.pos.z); };
  const until = (met, input, most, what) => { let still = 0; for (let i = 0; i < most; i++) { if (met(i)) return i; const q = typeof input === 'function' ? input(i) : input; still = p.grounded && p.state === 'ride' && Math.abs(p.speed) < .3 && Math.hypot(q.x ?? 0, q.y ?? 0) > .7 && !q.jump ? still + 1 : still > 40 && still < 52 ? still + 1 : 0; if (still === 41) say(`  ! stands still at ${pose()} and hops`); tick(still > 40 && still < 52 ? { ...q, jump: true } : q); } throw new Error(`${what} never came`); };
  /** Runs on along the course, drifting to `u` by the time he reaches `s`. */
  const follow = (s, u, more) => { const on = Math.min(3, Math.max(.6, s - here)); return { ...at(here + on, side() + (u - side()) * Math.min(1, on / Math.max(1.5, s - here))), ...more }; };
  /** In the air, bound for a place: slows as he comes over it, presses again at the top if the jump is a double. */
  const land = (s, u, y, twice, most = 300) => { let two = false; until(i => i > 3 && p.grounded, () => { const a = at(s, u, Math.min(1, away(s, u) / 1.1)); if (twice && !two && !p.grounded && p.vVel < 1.5) { two = true; return { ...a, jump: true }; } return { ...a, jump: two && p.vVel > 0 }; }, most, 'a landing'); if (y !== undefined && Math.abs(p.pos.y - y) > .75) throw new Error(`landed at the wrong height (wanted ${y.toFixed(2)})`); };
  /** The moving stage called `nm` nearest to a place on the course (several may share a name). */
  const mover = (nm, s, u = 0) => { const o = k.p(s, u, 0), all = data.components.filter(q => q.t === 'mover' && q.nm === nm).sort((a, b) => Math.hypot(a.p[0] - o[0], a.p[2] - o[2]) - Math.hypot(b.p[0] - o[0], b.p[2] - o[2])), c = all[0], m = c && L.movers.find(q => Math.hypot(q.base.x - c.p[0], q.base.z - c.p[2]) < .2 && Math.abs(q.base.y - c.p[1] + c.s[1] / 2) < .02); if (!m) throw new Error(`no mover ${nm}`); return m; };
  const soon = (m, t) => m.base.clone().addScaledVector(m.axisV, m.amp * Math.sin(m.speed * (L.time + t) + m.phase)), topOf = m => { m.mesh.geometry.computeBoundingBox(); return m.mesh.geometry.boundingBox.max.y * m.mesh.scale.y; };
  const ropeAt = q => L.ropeSwings.reduce((a, b) => Math.hypot(b.anchor.x - q[0], b.anchor.z - q[2]) < Math.hypot(a.anchor.x - q[0], a.anchor.z - q[2]) ? b : a);

  const DO = {
    run(m) { const u = (m.u ?? 0) + (m.tight ? 0 : off(1.1)); until(() => here >= m.s - .3, () => follow(m.s, u), 900, `s ${m.s.toFixed(1)}`); },
    hop(m) {
      const edge = m.s - .45, full = m.to - m.s > 4.4 || m.over || m.double || m.y > laneY(Math.max(0, m.s - 1)) + .6, hold = full ? 1.7 : 1.1;
      if (p.freeSkate) { until(() => here >= edge - 1.2 || !p.grounded, () => follow(m.s, m.u, { jump: here > edge - 5 }), 600, 'the edge'); tick(follow(m.to, m.u1)); until(i => i > 3 && p.grounded, { y: 1 }, 300, 'a landing'); return; }
      if (seed) { // presses up to .3 s too early or .1 s after the brink, holds too short or too long, and does not keep to the middle
        const u = (m.u ?? 0) + off(.9), u1 = (m.u1 ?? 0) + off(.9), when = edge - .9 + off(1.8), n = Math.round(full ? 12 + R() * 10 : 5 + R() * 9); until(() => here >= when, () => follow(m.s + 2, u), 600, 'the run-up'); for (let i = 0; i < n; i++) tick({ ...at(m.to, u1), jump: true }); tick(at(m.to, u1)); land(m.to, u1, m.y, m.double); return;
      }
      until(() => here >= edge - hold, () => follow(m.s, m.u), 600, 'the run-up'); until(() => here >= edge || !p.grounded, () => follow(m.s, m.u, { jump: true }), 120, 'the edge'); tick(at(m.to, m.u1)); land(m.to, m.u1, m.y, m.double);
    },
    /** Up a ladder, rope ladder or net whose foot he reaches at `s`; `y` is the floor at its top. */
    climb(m) {
      until(() => p.state === 'rope', () => { const by = m.s - here < 3; return by && Math.abs(side() - m.u) > .5 ? at(m.s - 1, m.u, .8) : by ? at(m.s + .6, m.u, .8) : follow(m.s - 1.6, m.u); }, 700, 'the ladder');
      until(() => p.grounded && p.state !== 'rope' && p.pos.y > m.y - .4, { y: 1 }, 700, 'the top'); until(i => i > 12, () => at(m.s + 2, m.u), 30, '');
    },
    /** From the brink at `s` onto the rope at `ropes[0]`, on to the next, and off to `to`. */
    swing(m) {
      const h = () => k.at(m.s).h * DEG, along = q => { const o = p.pos.clone(); L.ropePointAt(q, q.len, o); return -(o.x - q.anchor.x) * Math.sin(h()) - (o.z - q.anchor.z) * Math.cos(h()); }, reach = q => q.len * Math.sin(q.amp);
      m.ropes.forEach((r, i) => {
        const q = ropeAt(r); if (!i) { until(() => here >= m.s - 3.4, () => follow(m.s - 3, 0), 600, 'the brink'); let was = along(q); until(n => { const a = along(q), hit = n > 1 && a < was && a < reach(q) * .35 && a > -reach(q) * .2; was = a; return hit; }, {}, 900, 'the rope'); until(() => here >= m.s - .5 || !p.grounded, () => follow(m.s + 3, 0, { jump: here < m.s - .6 }), 90, 'the brink'); tick(at(m.s + 6, 0)); }
        until(() => p.state === 'rope' && p.ropeObj === q, () => ({ ...aim(q.anchor.x, q.anchor.z), y: 1 }), 120, `rope ${i + 1}`); let was = along(q); until(n => { const a = along(q), hit = n > 8 && a > reach(q) * .8 && a >= was - .002; was = a; return hit; }, {}, 500, 'the far end');
        for (let n = 0; n < 3; n++) tick({ ...at(m.to, m.u1 ?? 0), jump: true }); tick(at(m.to, m.u1 ?? 0));
      });
      until(i => i > 5 && p.grounded, () => at(m.to, m.u1 ?? 0), 300, 'a landing'); if (Math.abs(p.pos.y - m.y) > .7) throw new Error('missed the far side');
    },
    /** Onto a moving stage (`nm`), from the edge at `s` or from another stage (`from`). */
    raft(m) {
      const q = mover(m.nm, m.to, m.u), top = topOf(q), edge = m.s - .7, ride = m.from && mover(m.from, m.s, m.u0 ?? m.u), flat = Math.abs(q.axisV.y) < .5, AIR = .75, stay = () => ride ? aim(ride.mesh.position.x, ride.mesh.position.z, Math.min(.6, Math.hypot(ride.mesh.position.x - p.pos.x, ride.mesh.position.z - p.pos.z) / 2)) : {};
      if (!ride) until(() => here >= edge - 2.3, () => follow(edge, m.u ?? 0), 700, 'the edge'); else until(i => i > 10 && Math.hypot(ride.mesh.position.x - p.pos.x, ride.mesh.position.z - p.pos.z) < .7, stay, 200, 'the middle of the raft');
      until(() => { const t = soon(q, AIR + (ride ? .2 : .35)), y = ride ? soon(ride, 0).y : laneY(m.s - .5) - top; if (ride && flat) { const r = soon(ride, .2); return Math.hypot(t.x - r.x, t.z - r.z) < Math.hypot(q.base.x - ride.base.x, q.base.z - ride.base.z) + .4; } const c = k.p(m.to, m.u ?? 0, 0); return flat ? Math.hypot(t.x - c[0], t.z - c[2]) < 2.2 : t.y - y < 1.9 && t.y - y > -2.4; }, stay, 1500, `${m.nm} coming by`);
      if (!ride) until(() => here >= edge || !p.grounded, () => follow(m.s + 2, m.u ?? 0, { jump: true }), 90, 'the edge'); else for (let i = 0; i < 12; i++) { const t = soon(q, AIR); tick({ ...aim(t.x, t.z, .8), jump: true }); }
      const down = () => { const t = soon(q, p.vVel > 0 ? .4 : .12); return aim(t.x, t.z, Math.min(1, Math.hypot(t.x - p.pos.x, t.z - p.pos.z) / 1.1)); };
      tick(down()); until(i => i > 3 && p.grounded, down, 240, `a landing on ${m.nm}`); const o = q.mesh.position; if (Math.hypot(o.x - p.pos.x, o.z - p.pos.z) > 4.2 || p.pos.y < o.y - .5) throw new Error(`missed ${m.nm}`);
    },
    /** Off a moving stage onto firm ground at `to`. */
    off(m) {
      const q = mover(m.from, m.s, m.u), up = Math.abs(q.axisV.y) > .5, top = topOf(q), c = k.p(m.to, m.u1 ?? 0, 0), mid = () => aim(q.mesh.position.x, q.mesh.position.z, Math.min(.6, Math.hypot(q.mesh.position.x - p.pos.x, q.mesh.position.z - p.pos.z) / 2)); until(i => i > 12, mid, 20, '');
      until(() => { const t = soon(q, .1); return up ? t.y + top > m.y - 1.6 : Math.hypot(t.x - c[0], t.z - c[2]) < Math.hypot(q.base.x - c[0], q.base.z - c[2]) + .7; }, mid, 1200, 'the way off');
      for (let i = 0; i < 15; i++) tick({ ...at(m.to, m.u1 ?? 0), jump: true }); tick(at(m.to, m.u1 ?? 0)); land(m.to, m.u1 ?? 0, m.y);
    },
    /** Gets on the board and rides to `s`; `line` is [[s, u], …], the way he steers. */
    ride(m) { const U = m.line ? line(m.line) : () => m.u ?? 0; until(() => here >= m.s - .3, i => { if (!p.freeSkate && p.grounded) return { ...follow(m.s, U(here + 4)), jump: i % 50 < 24 }; const v = at(here + 4.5, U(here + 4.5)); return { x: Math.abs(v.x) < .08 ? 0 : v.x, y: 1 }; }, 2400, `s ${m.s.toFixed(1)}`); },
    /** Across a crossing pipe from lip to lip. */
    pipe(m) { until(() => p.dropInPerch || p.vertAir || here > m.lip + 1.2, () => follow(m.lip + 2, 0), 500, 'the near lip'); if (p.dropInPerch) { for (let i = 0; i < 6; i++) tick({ y: 1 }); for (let i = 0; i < 3; i++) tick({ y: 1, jump: true }); } until(() => p.vertAir && here > m.out - 3, { y: 1 }, 500, 'the far wall'); for (let i = 0; i < 3; i++) tick({ y: 1 }); for (let i = 0; i < 4; i++) tick({ y: 1, jump: true }); until(i => i > 5 && p.grounded, { y: 1 }, 300, 'a landing past the pipe'); },
    /** Off the edge at `s` onto something springy at `at`, and from it to `to`. */
    bounce(m) { const last = p.trampolineLaunchId; until(() => here >= m.s - 3, () => follow(m.s, m.u ?? 0), 700, 'the edge'); until(() => here >= m.s - .5 || !p.grounded, () => follow(m.s, m.u ?? 0, { jump: true }), 60, 'the edge'); tick(at(m.at, m.ua ?? 0)); until(() => p.trampolineLaunchId !== last, () => at(m.at, m.ua ?? 0, Math.min(1, away(m.at, m.ua ?? 0) / 1.2)), 300, 'the spring'); until(i => i > 5 && p.grounded, () => p.pos.y > m.y - .4 ? at(m.to, m.u1 ?? 0) : at(m.at, m.ua ?? 0, .3), 400, 'the landing'); if (Math.abs(p.pos.y - m.y) > .7) throw new Error('missed the landing'); },
    /** Waits for a swinging weight at `s` to be at its far end, then runs under it. */
    pendulum(m) { until(() => here >= m.s - 5, () => follow(m.s - 4.4, m.u ?? 0), 500, 'the weight'); const c = k.p(m.s, 0, 0), q = L.pendulums.find(o => Math.hypot(o.pivot.position.x - c[0], o.pivot.position.z - c[2]) < 2), a = t => q.amp * Math.sin(q.speed * (L.time + t) + q.phase); until(() => Math.abs(a(.55)) > .8 * q.amp && Math.abs(a(.8)) > .62 * q.amp && Math.abs(a(.4)) > .5 * q.amp, {}, 900, 'a way past'); until(() => here >= m.s + 4, () => follow(m.s + 5, m.u ?? 0), 300, 'past the weight'); },
    /** Through water to a place; he climbs out by himself where the floor rises, or up a ladder with `climb`. */
    swim(m) { until(() => away(m.s, m.u ?? 0) < (m.within ?? 1.2), () => at(m.s, m.u ?? 0), 1500, `the swim to ${m.s.toFixed(1)}`); },
    gate(m) { until(() => p.finished || L.finished || p.state === 'finished' || here >= m.s, () => follow(m.s + 3, 0), 900, 'the gate'); },
  };
  const ctx = { p, L, tick, at, aim, until, s: () => here, u: side, rnd };
  Object.assign(DO, {
    ropes: m => CLIMB.ropes(ctx, m), boards: m => CLIMB.boards(ctx, m), up: m => CLIMB.up(ctx, m),
    slide: m => BOARD.slide(ctx, m), pop: m => BOARD.pop(ctx, m), crossing: m => BOARD.crossing(ctx, m), grind: m => BOARD.grind(ctx, m), leap: m => BOARD.leap(ctx, m), cruise: m => BOARD.ride(ctx, m), recipe: m => CLIMB.recipe(ctx, m), bendwall: m => BOARD.bendwall(ctx, m),
    /** From the edge at `s` onto one spring or a chain of them (`pads` [[s, u], ...]) and on to (to, u1), whose floor is `y`. `jump`: he leaves the edge with a jump. */
    springs(m) {
      let last = p.trampolineLaunchId; const e = m.s, off = rnd ? .2 + rnd() * .7 : .45, hold = m.jump === 'tap' ? .5 : 1.6;
      until(() => here >= e - off - (m.jump ? hold : -.6) || !p.grounded, () => follow(e + 1, m.u ?? 0), 700, 'the edge');
      if (m.jump) until(() => here >= e - off || !p.grounded, () => follow(e + 1, m.u ?? 0, { jump: true }), 60, 'the edge');
      m.pads.forEach(([s, u], i) => { let two = false; until(n => p.trampolineLaunchId !== last || (n > 30 && p.state === 'swim'), () => { const q = at(s, u ?? 0, Math.min(1, away(s, u ?? 0) / 1.2)); if (m.second && !two && p.vVel < 1.5 && !p.grounded) { two = true; return { ...q, jump: true }; } return q; }, 420, `spring ${i + 1}`); if (p.trampolineLaunchId === last) throw new Error(`fell short of spring ${i + 1} (${m.told ?? ''} now ${pose()})`); last = p.trampolineLaunchId; m.told = `${m.told ?? ''} spring ${i + 1} at s ${here.toFixed(1)} u ${side().toFixed(1)};`; });
      let top = -99, two = false; until(i => { top = Math.max(top, p.pos.y); return i > 5 && (p.grounded || p.state === 'swim'); }, () => { const q = at(m.to, m.u1 ?? 0, Math.min(1, away(m.to, m.u1 ?? 0) / 1.1)); if (m.twice && !two && !p.grounded && p.vVel < 1.5) { two = true; return { ...q, jump: true }; } return q; }, 420, 'the landing'); m.told = `${m.told ?? ''} up to ${top.toFixed(1)}, down at ${here.toFixed(1)}`;
      if (Math.abs(p.pos.y - m.y) > .7) throw new Error(`missed the landing (top of his flight ${top.toFixed(1)})`); until(i => i > 8, {}, 12, '');
    },
    /** Runs on until he swims. */
    dive(m) { until(() => p.state === 'swim', () => follow(here + 3, 0), 900, 'the water'); m.told = `in the water at ${pose()}`; },
    /** Swims to a stone or a deck end at (s, u) and climbs out onto it, `y` high, with taps of Jump. */
    out(m) { let press = 0, wait = 0; until(() => p.grounded && p.state === 'ride' && p.pos.y > m.y - .3, () => { const q = at(m.s, m.u ?? 0); if (p.state === 'swim' && press <= 0 && away(m.s, m.u ?? 0) < 4.4 && --wait < 0) { press = 4; wait = 50; } if (press > 0) { press--; return { ...q, jump: true }; } return q; }, 1500, 'the way out'); },
    /** Along a straight beam from (s, u) to (to, u1). */
    beam(m) { const a = k.p(m.s, m.u ?? 0, 0), b = k.p(m.to, m.u1 ?? 0, 0), n = Math.hypot(b[0] - a[0], b[2] - a[2]), dx = (b[0] - a[0]) / n, dz = (b[2] - a[2]) / n, on = () => (p.pos.x - a[0]) * dx + (p.pos.z - a[2]) * dz; until(() => on() >= n - .3, () => { const t = on() + 2.4; return aim(a[0] + dx * t, a[2] + dz * t); }, 900, 'the end of the beam'); },
  });
  const put = (s, u, y) => { lost = null; prev = {}; queue.length = 0; p.respawn(L, true); const q = k.p(s, u, y + .15); p.pos.set(...q); p.laneCursor.s = -1; p.prevPos?.copy?.(p.pos); stand(); here = s; const h = k.at(s).h * DEG; p.heading?.set?.(-Math.sin(h), 0, -Math.cos(h)); for (let i = 0; i < 25; i++) tick({}); };
  const key = m => m.s ?? m.lip, end = m => m.to ?? (m.out !== undefined ? m.out + 4 : m.s + 1);
  const missed = new Map(), go = (moves, start) => {
    let now = '', t0 = frame; if (start) put(...start);
    for (let [i, m] of moves.entries()) {
      if (m.do === 'run' && moves[i + 1] && key(moves[i + 1]) > m.s - 2 && key(moves[i + 1]) < m.s + 2.6) m = { ...m, s: Math.max(m.s - 4, key(moves[i + 1]) - 2.6) }; // (a run right up to a brink ends before its run-up)
      if (seed) late = m.do === 'hop' ? 0 : Math.floor(R() * 6);
      if (m.section !== now) { if (now && !seed) say(`${now}: ${((frame - t0) * dt).toFixed(1)} s`); now = m.section; t0 = frame; }
      try { if (seed && m.do === 'hop') tries++; if (p.freeSkate && !m.board && !['ride', 'pipe', 'gate', 'run', 'slide', 'pop', 'crossing', 'grind', 'leap', 'cruise'].includes(m.do)) until(() => !p.freeSkate, { grab: true }, 160, 'getting off the board'); DO[m.do](m); if (m.told && !seed) say(`  · ${m.section ?? ''} ${m.do} s${key(m).toFixed(1)}: ${m.told}`); } catch (e) {
        failed++; if (seed) { const w = `${m.section} ${m.do} s${key(m).toFixed(1)}${m.to !== undefined ? `→${m.to.toFixed(1)}` : ''}`, o = missed.get(w) ?? []; o.push(/died/.test(e.message) ? 'a life' : p.state === 'swim' ? 'a splash' : e.message); missed.set(w, o); } else say(`✗ ${m.section} ${m.do} s${key(m).toFixed(1)}${m.to !== undefined ? `→${m.to.toFixed(1)}` : ''}: ${e.message} — ${pose()}`);
        try { if (m.do === 'raft') { const q = mover(m.nm, m.to, m.u); lost = null; prev = {}; p.respawn(L, true); p.pos.copy(q.mesh.position); p.pos.y += topOf(q) + .15; stand(); here = m.to; tick({}); } else put(end(m), m.u1 ?? m.u ?? 0, m.y ?? laneY(end(m))); } catch (e2) { say(`   (and could not be put down there: ${e2.message} ${pose()})`); lost = null; }
      }
    }
    if (!seed) say(`${now}: ${((frame - t0) * dt).toFixed(1)} s`);
  };
  /** Leaves the way on purpose: every `gap` metres he runs off to each side, then on, plainly and jumping, and then tries to come back. */
  const stray = gap => {
    const soft = /arch|rib|bore|vault|vine|crown|mapbanana|hibiscus|foliage|trunk|palm|lamp|lantern|terrace|pile/i, found = new Map(); let count = 0;
    const rocks = data.components.filter(c => c.t === 'decor' && c.s && !soft.test(c.dkind)).map(c => { const a = (c.yaw ?? 0) * DEG, cs = Math.cos(a), sn = Math.sin(a); return { c, has: (x, y, z) => { const dx = x - c.p[0], dz = z - c.p[2]; return y > c.p[1] && y < c.p[1] + c.s[1] * .8 && Math.abs(cs * dx - sn * dz) < c.s[0] * .34 && Math.abs(sn * dx + cs * dz) < c.s[2] * .34; } }; });
    for (let s = Math.max(4, from); s < Math.min(to, k.S - 6); s += gap) for (const q of [-1, 1]) for (const hop of [false, true]) {
      const tell = what => { const w = `${q < 0 ? 'left ' : 'right'} ${what}`; if (!found.has(w)) found.set(w, new Set()); found.get(w).add(Math.round(s)); }, seen = new Set();
      try { put(s, 0, laneY(s)); } catch { continue; } // (nothing to stand on here)
      if (!p.grounded || Math.abs(p.pos.y - laneY(s)) > 1.2) continue;
      const act = o => { tick(o); const r = rocks.find(e => !seen.has(e) && e.has(p.pos.x, p.pos.y + .9, p.pos.z)); if (r) { seen.add(r); tell(`walks into ${r.c.nm} (${r.c.dkind})`); } }; count++;
      try {
        for (let i = 0; i < 80; i++) act({ x: q, jump: hop && i % 44 < 14 }); for (let i = 0; i < 60; i++) act({ x: q * .7, y: .7, jump: hop && i % 44 < 14 });
        const wet = p.state === 'swim', far = Math.abs(side()), t0 = frame; let back = false;
        for (let i = 0; i < (wet ? 1100 : 420) && !back; i++) { act({ ...at(here + (wet ? 5 : 3), 0), jump: wet ? i % 40 < 5 : i > 80 && i % 50 < 14 }); back = p.grounded && p.state === 'ride' && (wet || Math.abs(side()) < 2); }
        if (!back) tell(wet ? 'NO WAY OUT of the water' : `CANNOT COME BACK from u ${side().toFixed(0)}, y ${p.pos.y.toFixed(0)}`); else if (wet) tell(`a splash, out again in ${(frame - t0) * dt < 5 ? 'under 5 s' : (frame - t0) * dt < 10 ? '5–10 s' : 'MORE THAN 10 s'}`); else tell(`firm ground out to ${far < 6 ? 'under 6' : far < 12 ? '6–12' : far < 20 ? '12–20' : 'OVER 20'} m`);
      } catch (e) { tell(e.message); }
    }
    for (const [w, at] of [...found].sort((a, b) => a[0] < b[0] ? -1 : 1)) say(`${w}: ${[...at].join(' ')}`); say(`(${count} tries, ${(frame * dt).toFixed(0)} s of play)`);
  };
  const mine = m => (!only || only.includes(m.section)) && key(m) >= from && key(m) <= to; let count = 0, tries = 0;
  try {
    if (roam) return stray(roam), 0;
    if (sides) for (const w of (k.sides ?? []).filter(mine)) { const was = failed; try { go(w.moves.map(m => ({ section: w.nm, ...m })), w.start); } catch (e) { failed++; say(`✗ ${w.nm}: ${e.message} — ${pose()}`); } count += w.moves.length; if (failed === was) say(`✓ ${w.nm} — ${pose()}`); }
    else { const moves = k.route.filter(mine).sort((a, b) => key(a) - key(b)); count = moves.length; if (moves.length) { const s = Math.max(1, (only || from > 0 ? key(moves[0]) - 8 : 2), only ? k.sections.find(q => q.id === moves[0].section).from + .6 : 0); const start = only || from > 0 || clumsy ? [s, 0, laneY(s)] : null; if (!clumsy) go(moves, start); else { for (let i = 1; i <= clumsy; i++) { seed = i * 7919; late = 0; go(moves.map(m => ({ ...m })), start); }
      const n = [...missed.values()].flat(); say(`${tries} careless jumps in ${clumsy} runs; ${n.length} moves missed, ${n.filter(w => w === 'a life').length} of them cost a life`); for (const [w, o] of [...missed].sort((a, b) => b[1].length - a[1].length)) say(`  ${o.length} of ${clumsy}  ${w}: ${[...new Set(o)].join('; ')}`); } } }
  } finally { say(`${count} moves, ${failed} failed, ${(frame * dt).toFixed(0)} s; crates ${L.crates.filter(c => !c.alive).length}/${L.crates.length}; end ${pose()}`); if (!ready) L.dispose(); delete p.die; delete p.bail; delete p.finishVisualStep; }
  return failed;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const flag = n => process.argv.find(a => a.startsWith(`--${n}=`))?.slice(n.length + 3), num = (n, d) => flag(n) === undefined ? d : Number(flag(n));
  for (const n of ['warn', 'error']) { const say = console[n]; console[n] = (...a) => { if (!/load|GLB|fetch/i.test(String(a[0]))) say(...a); }; }
  const { level, course } = flag('file') ? JSON.parse(readFileSync(flag('file'), 'utf8')) : await (await import('./layout.mjs')).buildLayout(); let failed = 1;
  await withSkateRuntime(async rt => { rt.level.dispose(); failed = await play(rt, level, course, { only: flag('only')?.split(','), from: num('from', -1), to: num('to', 1e9), late: num('late', 0), sides: process.argv.includes('--sides'), roam: num('roam', 0), trace: process.argv.includes('--trace'), posed: process.argv.includes('--posed'), clumsy: num('clumsy', 0) }); }, {});
  process.exit(failed ? 1 : 0);
}
