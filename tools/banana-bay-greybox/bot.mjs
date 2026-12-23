// A scripted player that runs Banana Bay (Grey Box) with the real Player and Level, move by move, off the route its
// layout records. A failed move is told, and he is put down at its end to go on, so one run tests the whole course.
//   node tools/banana-bay-greybox/bot.mjs [section[,section]] [--trace] [--late=4]
import { withSkateRuntime, makeInput } from '../jungle-cup-harness.mjs';
import { buildLayout } from './layout.mjs';
const only = process.argv[2]?.startsWith('--') ? null : process.argv[2]?.split(','), trace = process.argv.includes('--trace');
const late = Number(process.argv.find(a => a.startsWith('--late='))?.slice(7) ?? 0);
const { level: data, kit } = buildLayout(); kit.route = kit.route.filter(m => m.do).sort((a, b) => (a.s ?? a.lip) - (b.s ?? b.lip)); let failed = 0;
for (const k of ['warn', 'error']) { const say = console[k]; console[k] = (...a) => { if (!/load|GLB|fetch/i.test(String(a[0]))) say(...a); }; }
await withSkateRuntime(async ({ server, scene, player: p, level: stock, CONST }) => {
  const { Level } = await server.ssrLoadModule('/src/level.ts');
  stock.dispose(); p.competitionMode = false; p.endlessDeaths = true;
  const L = new Level(scene, { id: 'banana-bay-greybox', name: data.name, data }); scene.updateMatrixWorld(true);
  p.respawn(L, true); const dt = CONST.fixedStep; let frame = 0, prev = {}, here = 6, lost = null;
  const die = p.die.bind(p); p.die = (...a) => { lost ??= `died (${a.filter(q => typeof q !== 'object').join(',')})`; return die(...a); };
  const bail = p.bail.bind(p); p.bail = (...a) => { lost ??= `bailed (${a[1] ?? 'balance'}${trace ? new Error().stack.split('\n').slice(2, 4).join('').replace(/\(.*src/g, '(') : ''})`; return bail(...a); };
  let wasSpin = false;
  const nearest = () => { let best = 1e9, at = here; for (let s = Math.max(0, here - 14); s < Math.min(kit.S, here + 22); s += .5) { const q = kit.at(s), d = (q.x - p.pos.x) ** 2 + (q.z - p.pos.z) ** 2 + (kit.laneY(s) - p.pos.y) ** 2 * .02; if (d < best) { best = d; at = s; } }
    for (const f of [.25, .12, .06]) for (const s of [at - f, at + f]) { const q = kit.at(s), d = (q.x - p.pos.x) ** 2 + (q.z - p.pos.z) ** 2 + (kit.laneY(s) - p.pos.y) ** 2 * .02; if (d < best) { best = d; at = s; } } return here = at; };
  const lat = () => { const q = kit.at(here), h = q.h * Math.PI / 180; return (p.pos.x - q.x) * Math.cos(h) - (p.pos.z - q.z) * Math.sin(h); };
  const pose = () => `s${here.toFixed(1)} lat${lat().toFixed(1)} y${p.pos.y.toFixed(2)} v${p.speed.toFixed(1)} vV${p.vVel.toFixed(1)} ${p.state}${p.freeSkate ? ' board' : ''}${p.grounded ? '' : ' air'}${p.isBailing ? ' BAIL' : ''} on ${p.groundHit?.name ?? '-'}`;
  const queue = [];
  const tick = q => {
    if (p.grounded && !('spin' in q) && p.state !== 'grind') { const near = (o, r) => o.box.distanceToPoint(p.pos) < r, bang = L.crates.some(c => c.alive && !c.pending && (c.tnt || c.nitro) && near(c, 3.6)); if (!bang && (L.enemies.some(e => e.alive && e.spinKill && near(e, 2.6)) || L.checkpoints.some(c => !c.active && near(c, 2.4)) || L.crates.some(c => c.alive && !c.pending && !c.metal && near(c, 1.6)))) { wasSpin = p.spinning || !wasSpin; q = { ...q, spin: wasSpin }; } }
    if (p.freeSkate && !p.grounded && q.x) q = { ...q, x: 0, y: Math.min(1, Math.abs(q.y ?? 0) + .2) };
    queue.push(q); if (queue.length > late + 1) queue.shift(); const l = queue[0] ?? q; q = late ? { ...q, jump: l.jump, spin: l.spin } : q;
    const e = (k, v) => ({ [`${k}Held`]: !!v, [`${k}Pressed`]: !!v && !prev[k], [`${k}Released`]: !v && !!prev[k] });
    const input = makeInput({ moveX: q.x ?? 0, moveY: q.y ?? 0, ...e('jump', q.jump), ...e('spin', q.spin), ...e('grind', q.grind), ...e('grab', q.brake) }); { const f = L.laneDirAt(p.pos.x, p.pos.y, p.pos.z, { ...p.laneCursor }); if (f) p.camDir.set(f.x, 0, f.z).normalize(); } prev = q; p.rawInput = input;
    p.step(dt, input, L); L.update(dt); p.flushLevelCrateRewards?.(L); p.commitRenderStep?.(L); input.consumeEdges(); frame++; nearest();
    if (trace && frame % 6 === 0) console.log('   ', pose(), JSON.stringify(q));
    if (lost || p.isBailing || ['dead', 'gameover'].includes(p.state)) throw new Error(lost ?? 'bailed');
  };
  const aim = (x, z, pace = 1) => {
    const dx = x - p.pos.x, dz = z - p.pos.z, n = Math.hypot(dx, dz) || 1, f = L.laneDirAt(p.pos.x, p.pos.y, p.pos.z, { ...p.laneCursor }) ?? { x: 0, z: -1 }, k = Math.hypot(f.x, f.z) || 1, fx = f.x / k, fz = f.z / k;
    let mx = (dx * -fz + dz * fx) / n * pace, my = (dx * fx + dz * fz) / n * pace; if (Math.abs(mx) < .1 * pace) mx = 0; if (Math.abs(my) < .1 * pace) my = 0; return { x: mx, y: my };
  };
  const at = (s, x, pace) => { const q = kit.p(s, x, 0); return aim(q[0], q[2], pace); };
  const until = (met, input, most, what) => { let still = 0; for (let i = 0; i < most; i++) { if (met(i)) return i; const q = input(i); still = p.grounded && p.state === 'ride' && Math.abs(p.speed) < .3 && Math.hypot(q.x ?? 0, q.y ?? 0) > .7 && !q.jump ? still + 1 : still > 40 && still < 52 ? still + 1 : 0; tick(still > 40 && still < 52 ? { ...q, jump: true } : q); } throw new Error(`${what} never came`); };
  let wantLat = 0, spinUntil = -1;
  const follow = (s, x, on = {}) => { const ahead = Math.min(3, Math.max(.6, s - here)); return { ...at(here + ahead, lat() + (x - lat()) * Math.min(1, ahead / Math.max(1.5, s - here)), 1), ...on }; };
  const fly = (to, x, y, dbl) => { let two = false; until(i => i > 3 && p.grounded, () => { const q = kit.p(to, x, 0), d = Math.hypot(q[0] - p.pos.x, q[2] - p.pos.z), a = aim(q[0], q[2], Math.min(1, d / 1.1)); if (dbl && !two && p.vVel < 1.5) { two = true; return { ...a, jump: true }; } return { ...a, jump: two && p.vVel > 0 && !p.grounded && dbl }; }, 300, 'a landing');
    if (y !== undefined && Math.abs(p.pos.y - y) > .75) throw new Error(`landed at the wrong height (wanted ${y.toFixed(2)})`); };
  const mover = nm => { const c = data.components.find(q => q.nm === nm), a = L.movers.find(m => Math.hypot(m.base.x - c.p[0], m.base.z - c.p[2]) < .2); if (!a) throw new Error(`no mover ${nm}`); return a; };
  const soon = (m, t) => m.base.clone().addScaledVector(m.axisV, m.amp * Math.sin(m.speed * (L.time + t) + m.phase));
  const topOf = m => { m.top ??= new (m.mesh.position.constructor)(); m.mesh.geometry.computeBoundingBox(); return m.mesh.geometry.boundingBox.max.y * m.mesh.scale.y; };
  const DO = {
    run(m) { until(() => here >= m.s - .3, i => { void i; return follow(m.s, m.lat); }, 900, `s ${m.s.toFixed(1)}`); },
    hop(m) {
      const edge = m.s - .45, full = m.to - m.s > 4.4 || m.over || m.double || m.y > kit.laneY(Math.max(0, m.s - 1)) + .6, hold = full ? 1.7 : 1.1;
      if (p.freeSkate) { until(() => here >= edge - 1.2 || !p.grounded, () => follow(m.s, m.lat, { jump: here > edge - 5 }), 600, 'the edge'); tick(follow(m.to, m.lat1)); until(i => i > 3 && p.grounded, () => ({ y: 1 }), 300, 'a landing'); return; }
      until(() => here >= edge - hold, () => follow(m.s, m.lat), 600, 'the run-up'); until(() => here >= edge || !p.grounded, () => follow(m.s, m.lat, { jump: true }), 120, 'the edge'); tick(at(m.to, m.lat1)); fly(m.to, m.lat1, m.y, m.double);
    },
    climb(m) {
      until(() => p.state === 'rope', () => { const near = m.s - here < 3; return near && Math.abs(lat() - m.lat) > .5 ? at(m.s - 1, m.lat, .8) : near ? at(m.s + .6, m.lat, .8) : follow(m.s - 1.6, m.lat); }, 700, 'the ladder'); if (trace) console.log('on ladder', pose());
      until(() => p.grounded && p.state !== 'rope' && p.pos.y > m.y - .4, () => ({ y: 1 }), 700, 'the top'); until(i => i > 12, () => at(m.s + 2, m.lat), 30, '');
    },
    rope(m) {
      const go = (i, first) => { const q = L.ropeSwings[i], way = () => Math.cos(q.speed * L.time + q.phase); void way;
        const tip = t => { const o = p.pos.clone(), th = q.amp * Math.sin(q.speed * (L.time + t) + q.phase); o.set(q.anchor.x, q.anchor.y - q.len * Math.cos(th), q.anchor.z); return th; }; void tip;
        const along = () => { const o = p.pos.clone(); L.ropePointAt(q, q.len, o); const a = kit.at(m.s), h = a.h * Math.PI / 180; return -(o.x - q.anchor.x) * Math.sin(h) - (o.z - q.anchor.z) * Math.cos(h); };
        const reach = () => q.len * Math.sin(q.amp);
        if (first) { until(() => here >= m.s - 3.4, () => follow(m.s - 3, 0), 600, 'the brink'); let was = along(); until(i => { const a = along(), hit = i > 1 && a < was && a < reach() * .35 && a > -reach() * .2; was = a; return hit; }, () => ({}), 900, 'the rope'); until(() => here >= m.s - .5 || !p.grounded, () => follow(m.s + 3, 0, { jump: here < m.s - .6 }), 90, 'the brink'); tick(at(m.s + 6, 0)); }
        until(() => p.state === 'rope' && p.ropeObj === q, () => ({ ...aim(q.anchor.x, q.anchor.z), y: 1 }), 120, `rope ${i}`); if (trace) console.log('on rope', i, pose());
        let was = along(); until(n => { const a = along(), hit = n > 8 && a > reach() * .8 && a >= was - .002; was = a; return hit; }, () => ({}), 500, 'the far end'); };
      const leap = (s) => { for (let i = 0; i < 3; i++) tick({ ...at(s, 0), jump: true }); tick(at(s, 0)); };
      go(m.i, true); leap(m.land); if (m.then !== undefined) { go(m.then, false); leap(m.land); } until(i => i > 5 && p.grounded, () => at(m.land, 0), 300, 'a landing'); if (Math.abs(p.pos.y - m.y) > .7) throw new Error('missed the far side');
    },
    mover(m) {
      const q = mover(m.nm), top = topOf(q), edge = m.s - .7, ride = m.from && mover(m.from);
      if (!ride) until(() => here >= edge - 2.3, () => follow(edge, 0), 700, 'the edge'); else until(i => i > 10 && Math.hypot(ride.mesh.position.x - p.pos.x, ride.mesh.position.z - p.pos.z) < .7, () => { const o = ride.mesh.position; return aim(o.x, o.z, Math.min(.6, Math.hypot(o.x - p.pos.x, o.z - p.pos.z) / 2)); }, 200, 'the middle of the raft');
      const from = () => ride ? ride.mesh.position : null, horizontal = Math.abs(q.axisV.y) < .5, AIR = .75, stand = p.pos.clone();
      // wait until it will be in reach when he comes down
      until(() => { const t = soon(q, ride ? AIR + .2 : AIR + .35), y = ride ? soon(ride, 0).y : kit.laneY(m.s - .5) - top; if (ride && horizontal) { const r = soon(ride, .2); return Math.hypot(t.x - r.x, t.z - r.z) < Math.hypot(q.base.x - ride.base.x, q.base.z - ride.base.z) + .4; } const home = kit.p(m.to, 0, 0); return horizontal ? Math.hypot(t.x - home[0], t.z - home[2]) < 2.2 : t.y - y < 1.9 && t.y - y > -2.4; }, () => { const f = from(); return f ? aim(f.x, f.z, Math.min(.6, Math.hypot(f.x - p.pos.x, f.z - p.pos.z) / 2)) : {}; }, 1500, `${m.nm} coming by`); void stand;
      if (!ride) until(() => here >= edge || !p.grounded, () => follow(m.s + 2, 0, { jump: true }), 90, 'the edge'); else for (let i = 0; i < 12; i++) { const t = soon(q, AIR); tick({ ...aim(t.x, t.z, .8), jump: true }); }
      const land = () => { const t = soon(q, p.vVel > 0 ? .4 : .12), d = Math.hypot(t.x - p.pos.x, t.z - p.pos.z); return aim(t.x, t.z, Math.min(1, d / 1.1)); };
      tick(land()); until(i => i > 3 && p.grounded, land, 240, `a landing on ${m.nm}`); const o = q.mesh.position; if (Math.hypot(o.x - p.pos.x, o.z - p.pos.z) > 4.2 || p.pos.y < o.y - .5) throw new Error(`missed ${m.nm}`);
    },
    off(m) {
      const q = mover(m.from), vertical = Math.abs(q.axisV.y) > .5, top = topOf(q), home = kit.p(m.to, 0, 0); until(i => i > 12, () => ({}), 20, '');
      until(() => { const t = soon(q, .1); return vertical ? t.y + top > m.y - 1.6 : Math.hypot(t.x - home[0], t.z - home[2]) < Math.hypot(q.base.x - home[0], q.base.z - home[2]) + .7; }, () => { const o = q.mesh.position; return aim(o.x, o.z, Math.min(.6, Math.hypot(o.x - p.pos.x, o.z - p.pos.z) / 2)); }, 1200, 'the way off');
      for (let i = 0; i < 15; i++) tick({ ...at(m.to, 0, 1), jump: true }); tick(at(m.to, 0)); fly(m.to, 0, m.y, false);
    },
    ride(m) { const lane = () => { for (const [s, x] of m.avoid ?? []) if (here > s - 14 && here < s + 2) return x; return 0; }; until(() => here >= m.s - .3, () => { const v = at(here + 4.5, lane()); return { x: Math.abs(v.x) < .08 ? 0 : v.x, y: 1 }; }, 1800, `s ${m.s.toFixed(1)}`); if (trace) console.log('rode', pose()); },
    pipe(m) { until(() => p.dropInPerch || p.vertAir || here > m.lip + 1.2, () => follow(m.lip + 2, 0), 500, 'the near lip'); if (p.dropInPerch) { for (let i = 0; i < 6; i++) tick({ y: 1 }); for (let i = 0; i < 3; i++) tick({ y: 1, jump: true }); } until(() => p.vertAir && here > m.out - 3, () => ({ y: 1 }), 500, 'the far wall'); for (let i = 0; i < 3; i++) tick({ y: 1 }); for (let i = 0; i < 4; i++) tick({ y: 1, jump: true }); until(i => i > 5 && p.grounded, () => ({ y: 1 }), 300, 'a landing past the pipe'); },
    pendulum(m) { until(() => here >= m.s - 5, () => follow(m.s - 4.4, m.lat), 500, 'the stone'); const q = L.pendulums.find(o => { const c = kit.p(m.s, 0, 0); return Math.hypot(o.pivot.position.x - c[0], o.pivot.position.z - c[2]) < 1; }), a = t => q.amp * Math.sin(q.speed * (L.time + t) + q.phase); until(() => Math.abs(a(.55)) > .8 * q.amp && Math.abs(a(.8)) > .62 * q.amp && Math.abs(a(.4)) > .5 * q.amp, () => ({}), 900, 'a way past the stone'); until(() => here >= m.s + 4, () => follow(m.s + 5, 0), 300, 'past the stone'); },
    net(m) { const last = p.trampolineLaunchId; until(() => here >= m.s - 3, () => follow(m.s, 0), 700, 'the edge'); until(() => here >= m.s - .5 || !p.grounded, () => follow(m.s, 0, { jump: true }), 60, 'the edge'); tick(at(m.at, 0)); until(() => p.trampolineLaunchId !== last, () => { const c = kit.p(m.at, 0, 0); return aim(c[0], c[2], Math.min(1, Math.hypot(c[0] - p.pos.x, c[2] - p.pos.z) / 1.2)); }, 300, 'the spout'); until(i => i > 5 && p.grounded, () => p.pos.y > m.y - .4 ? at(m.land, 0) : { ...at(m.at, 0, .3) }, 400, 'the shelf'); if (Math.abs(p.pos.y - m.y) > .7) throw new Error('missed the shelf'); },
    spinner(m) { until(() => here >= m.s + 2, () => follow(m.s + 2, m.lat), 600, 'past the spinner'); },
    gate(m) { until(() => p.finished || L.finished || p.state === 'finished' || here >= m.s, () => follow(m.s + 3, 0), 900, 'the gate'); },
  };
  const put = (s, x, y) => { lost = null; prev = {}; p.respawn(L, true); const q = kit.p(s, x, y + .15); p.pos.set(...q); p.laneCursor.s = -1; p.prevPos?.copy?.(p.pos); here = s; const h = kit.at(s).h * Math.PI / 180; p.heading?.set?.(-Math.sin(h), 0, -Math.cos(h)); for (let i = 0; i < 25; i++) tick({}); };
  let now = '', t0 = 0; const moves = kit.route.filter(m => m.do && (!only || only.includes(m.section)));
  if (only) { const s = kit.sections.find(q => q.id === moves[0].section).from + 1; put(s, 0, kit.laneY(s)); }
  if (process.argv.includes('--extras')) {
    const check = (nm, f) => { try { f(); console.log(`✓ ${nm} — ${pose()}`); } catch (e) { failed++; console.log(`✗ ${nm}: ${e.message} — ${pose()}`); } }, gone = L.crystals ?? [];
    check('the catwalk shelf and its ladder', () => { const { s, y, up } = kit.SHELF; put(s, 0, y); DO.climb({ s: up, lat: 0, y: y + 5.1 }); });
    check('up the mast and across to the crystal', () => { const { mast, nest } = kit.NEST; put(mast - 5, 3.4, kit.laneY(mast)); DO.climb({ s: mast + .4, lat: 3.4, y: nest }); for (let i = 0; i < 30; i++) tick({ ...at(mast + 2.4, 2.3), }); until(() => lat() < 2.1, () => at(mast + 2, -3), 90, 'the edge'); for (let i = 0; i < 8; i++) tick({ ...at(mast + 2, -3), jump: true }); tick(at(mast + 2, -3.6)); until(i => i > 4 && p.grounded, () => { const q = kit.p(mast + 2, -3.6, 0); return aim(q[0], q[2], Math.min(1, Math.hypot(q[0] - p.pos.x, q[2] - p.pos.z))); }, 200, 'the perch'); if (p.pos.y < nest - .5) throw new Error('missed the perch'); }); void gone;
    moves.length = 0;
  }
  for (const m of moves) {
    if (m.section !== now) { if (now) console.log(`${now}: ${((frame - t0) * dt).toFixed(1)} s`); now = m.section; t0 = frame; }
    try { if (p.freeSkate && !m.board && !m.ride && !['ride', 'pipe', 'gate', 'run'].includes(m.do)) until(() => !p.freeSkate, () => ({ brake: true }), 160, 'getting off the board'); DO[m.do](m); } catch (e) {
      failed++; console.log(`✗ ${m.section} ${m.do} s${(m.s ?? m.lip).toFixed(1)}${m.to ? `→${m.to.toFixed(1)}` : ''}: ${e.message} — ${pose()}`);
      const s = m.to ?? m.land ?? (m.out ? m.out + 4 : m.s + 1), y = m.y ?? kit.laneY(s);
      try { if (m.do === 'mover') { const q = mover(m.nm); lost = null; prev = {}; p.respawn(L, true); p.pos.copy(q.mesh.position); p.pos.y += topOf(q) + .15; here = m.to; tick({}); } else put(s, m.lat1 ?? 0, y); } catch (e2) { console.log(`   (and could not be put down there: ${e2.message} ${pose()})`); lost = null; }
    }
  }
  console.log(`${now}: ${((frame - t0) * dt).toFixed(1)} s`); console.log(`${moves.length} moves, ${failed} failed, ${(frame * dt).toFixed(0)} s; crates ${L.crates.filter(c => !c.alive).length}/${L.crates.length}; end ${pose()}`);
  L.dispose();
}, {});
process.exit(failed ? 1 : 0);
