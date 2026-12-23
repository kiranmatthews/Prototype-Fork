// A scripted player for Jungle Ruins' grey box: the game's own Player and Level, played move by move along the route the
// layout records (see Leg.run, Leg.hop and Leg.act in kit.mjs). A failed move is told, he is put down where it should have
// ended, and he goes on, so one run tests the whole course.
//   node tools/jungle-ruins-greybox/bot.mjs [place,place] [--early=0.35] [--trace]
// `--early` moves every take-off that many metres back from its edge: the course must hold from 0.1 to 0.9.

const HELD = ['jump', 'spin', 'grind', 'grab'];
export function makePlayer({ THREE, Level, Player, CONST }, data, { id = 'jungle-ruins-greybox', early = .35, trace = false, log = console.log, pose = true, clumsy = 0, seed = 1 } = {}) {
  const scene = new THREE.Scene(), L = new Level(scene, { id, name: data.name, data });
  L.update(0); scene.updateMatrixWorld(true);
  const dt = CONST.fixedStep, V = (...a) => new THREE.Vector3(...a); let frame = 0, prev = {}, lost = null, now = '';
  // clumsy 1: an ordinary hand. He lets go of Jump anywhere from a little late to over a metre early, holds it too long or too
  // short, runs a few degrees off, and misjudges a timed thing by a tenth of a second. `seed` picks his mistakes.
  let dice = (seed * 7919 + 13) % 2147483647, err = 0; const rnd = () => (dice = (dice * 16807) % 2147483647) / 2147483647, jig = n => clumsy * n * (rnd() + rnd() - 1);
  const p = new Player(scene); p.enterLevel(id); p.endlessDeaths = true; p.rawInput = blank();
  if (!pose) { p.finishVisualStep = () => {}; p.syncVisual = () => {}; p.refreshCharacterBounds = () => {}; } // a quarter faster, but crates are air to him then
  p.respawn(L, true);
  const die = p.die.bind(p); p.die = (...a) => { lost ??= `died (${a.filter(q => typeof q !== 'object').join(', ') || 'no cause given'})`; return die(...a); };
  const f2 = v => +v.toFixed(2);
  const say = () => `(${p.pos.x.toFixed(1)}, ${p.pos.y.toFixed(2)}, ${p.pos.z.toFixed(1)}) ${p.state}${p.freeSkate ? ' board' : ''}${p.grounded ? '' : ' air'}${p.isBailing ? ' BAIL' : ''} v${p.speed.toFixed(1)} on ${p.groundHit?.name ?? p.surfaceName ?? '-'}`;
  function blank(q = {}) {
    const i = { moveX: q.x ?? 0, moveY: q.y ?? 0, transferHeld: false, transferPressed: false, restartPressed: false };
    for (const k of HELD) { i[`${k}Held`] = !!q[k]; i[`${k}Pressed`] = !!q[k] && !prev?.[k]; i[`${k}Released`] = !q[k] && !!prev?.[k]; }
    i.consumeEdges = () => { for (const k of Object.keys(i)) if (/Pressed|Released/.test(k)) i[k] = false; };
    return i;
  }
  let watch = null; // looks on with the game's camera, when one is given (see `watchWith`)
  const tick = (q = {}) => {
    const n = Math.hypot(q.x ?? 0, q.y ?? 0); if (n > 1) q = { ...q, x: q.x / n, y: q.y / n };
    const i = blank(q); prev = q; p.rawInput = i;
    if (!watch?.cam) { const h = L.laneDirAt(p.pos.x, p.pos.y, p.pos.z, p.laneCursor && { ...p.laneCursor }); if (h) p.camDir.set(h.x, 0, h.z).normalize(); } // no camera looks on: it would stand behind him
    p.step(dt, i, L); L.update(dt); p.flushLevelCrateRewards?.(L); p.commitRenderStep?.(L); i.consumeEdges(); frame++;
    watch?.tick(q);
    if (trace && frame % 6 === 0) log('    ', say(), JSON.stringify(q, (k, v) => typeof v === 'number' ? f2(v) : v));
    if (lost || ['dead', 'gameover'].includes(p.state)) throw new Error(lost ?? 'died');
    if (p.isBailing) throw new Error('fell off his board');
  };
  /** The stick that sends him to (x, z), as the camera lane turns it. */
  const aim = (x, z, pace = 1) => {
    const dx = x - p.pos.x, dz = z - p.pos.z, n = Math.hypot(dx, dz); if (n < 1e-3) return { x: 0, y: 0 };
    const h = L.laneDirAt(p.pos.x, p.pos.y, p.pos.z, p.laneCursor && { ...p.laneCursor }) ?? { x: 0, z: -1 }, k = Math.hypot(h.x, h.z) || 1, fx = h.x / k, fz = h.z / k;
    if (err && n > 1.5) { const c = Math.cos(err), q = Math.sin(err), a = (dx * -fz + dz * fx) / n, b = (dx * fx + dz * fz) / n; return { x: (a * c - b * q) * pace, y: (a * q + b * c) * pace }; }
    return { x: (dx * -fz + dz * fx) / n * pace, y: (dx * fx + dz * fz) / n * pace };
  };
  const flat = (a, b = p.pos) => Math.hypot(a[0] - b.x, a[2] - b.z);
  const until = (met, input, most, what) => { for (let i = 0; i < most; i++) { if (met(i)) return i; tick(input(i)); } throw new Error(`${what} never came`); };
  const wait = n => { for (let i = 0; i < n; i++) tick({}); };
  /** Metres he has still to go to a point, along the line he set out on. */
  const line = to => { const x = p.pos.x, z = p.pos.z, n = Math.hypot(to[0] - x, to[2] - z) || 1, ux = (to[0] - x) / n, uz = (to[2] - z) / n; return () => (to[0] - p.pos.x) * ux + (to[2] - p.pos.z) * uz; };
  /** In the air: steer at the landing and slow down over it. */
  const over = (to, near = 1.1) => { const d = flat(to); return aim(to[0], to[2], Math.min(1, d / near)); };
  const land = (m, dbl) => {
    let two = false, hung = 0;
    until(i => i > 3 && (p.grounded || p.state === 'rope' || p.state === 'grind'), i => {
      if (p.state === 'hang') { hung++; return { ...aim(m.to[0], m.to[2]) }; }
      const s = over(m.to); if (dbl && !two && i > 4 && p.vVel < (dbl === 'late' ? -4 : 1.5)) { two = true; return { ...s, jump: true }; } return s;
    }, 420, 'a landing');
    if (m.onto === 'net') { if (p.state !== 'rope') throw new Error('missed the net'); return; }
    if (m.onto === 'rail') { if (p.state !== 'grind') throw new Error('missed the rail'); return; }
    if (p.state === 'rope') throw new Error('caught a net instead of the landing');
    if (Math.abs(p.pos.y - m.to[1]) > (m.slack ?? .8)) throw new Error(`landed ${(p.pos.y - m.to[1]).toFixed(1)} m off the landing's height`);
    if (hung && !m.hang) notes.push(`${m.in}: ledge hang on the way to ${m.to.map(f2)}`);
  };
  const notes = [];
  /** Is a timed thing ready? { slot: name, out } a slot step out for `for` seconds from `in` seconds on · { crusher: name } hanging that long */
  const named = nm => data.components.find(c => c.nm === nm || c.nm?.endsWith(`: ${nm}`)) ?? (() => { throw new Error(`nothing is called "${nm}"`); })();
  const ready = w => {
    const span = w.for ?? 1, from = (w.in ?? .5) + (w.slip ?? 0), at = [0, .25, .5, .75, 1].map(k => L.time + from + span * k);
    if (w.slot) { const c = named(w.slot), s = L.slotSteps.find(q => Math.hypot(q.holder.position.x - c.p[0], q.holder.position.z - c.p[2]) < (c.s?.[2] ?? 5) && Math.abs(q.holder.position.y - c.p[1]) < .1); return at.every(t => L.slotStepOut(s, t).out > (w.out ?? .7)); }
    if (w.crusher) { const c = named(w.crusher), k = L.crushers.find(q => Math.hypot(q.x - c.p[0], q.z - c.p[2]) < .2); return at.every(t => { const f = ((t + k.phase) % k.cycle) / k.cycle; return f < .36 || f > (w.rise ?? .93); }); }
    if (w.mover) { const c = named(w.mover), m = L.movers.find(q => Math.hypot(q.base.x - c.p[0], q.base.z - c.p[2]) < .2); const o = m.base.clone().addScaledVector(m.axisV, m.amp * Math.sin(m.speed * (L.time + from) + m.phase)); return Math.hypot(o.x - w.near[0], o.z - w.near[2]) < (w.within ?? 1.5) && Math.abs(o.y - w.near[1]) < (w.within ?? 1.5) + 1; }
    throw new Error('unknown wait');
  };
  const DO = {
    /** Walk or ride to a point. spin: hit what stands near it. */
    run(m) {
      const left = line(m.to), low = Math.min(p.pos.y, m.to[1]) - 3.4, far = flat(m.to), pace = m.pace ?? 1;
      until(() => (left() < .35 && flat(m.to) < (m.near ?? 1.2)) || flat(m.to) < .5, i => { if (p.pos.y < low) throw new Error('fell off the way'); const s = p.freeSkate ? aim(m.to[0], m.to[2]) : aim(m.to[0], m.to[2], Math.min(pace, Math.max(.6, flat(m.to) / 1.2))); return { ...s, spin: m.spin && flat(m.to) < (m.spin === true ? 3.6 : m.spin) && i % 26 < 4 }; }, 240 + far / 9 / pace * 60 * 2.2, `(${m.to.map(f2)})`);
    },
    /** Jump: run at the edge, let go of Jump there, steer to the landing. hold 'tap' | 'full' · dbl true | 'late' · onto 'net' | 'rail' */
    hop(m) {
      const full = (m.hold ?? (m.to[1] - m.edge[1] > 1.5 || Math.hypot(m.to[0] - m.edge[0], m.to[2] - m.edge[2]) > 5.2 ? 'full' : 'tap')) === 'full', need = full ? 24 + Math.round(jig(5)) : 3 + Math.round(clumsy * rnd() * 6), off = m.early ?? (clumsy ? -.15 * clumsy + rnd() * (.5 + .75 * clumsy) : early);
      let left = line(m.edge)() < .2 ? () => -1 : line(m.edge), held = 0; const start = left();
      if (p.freeSkate) { until(() => left() < off || !p.grounded, () => ({ ...aim(m.to[0], m.to[2]), jump: left() < (full ? 9 : 2) }), 700, 'the edge'); tick(aim(m.to[0], m.to[2])); until(i => i > 3 && (p.grounded || p.state === 'grind'), () => aim(m.to[0], m.to[2]), 420, 'a landing'); if (Math.abs(p.pos.y - m.to[1]) > (m.slack ?? 1.2)) throw new Error('landed at the wrong height'); return; }
      const pace = () => Math.max(3, flat([was.x, 0, was.z]) / dt), was = p.pos.clone(), brake = need * .15 + .3; // the run-up that a full charge needs
      if (start > brake) until(() => { const v = pace(); was.copy(p.pos); return left() - off < need * v * dt + .05 || !p.grounded; }, () => aim(m.edge[0], m.edge[2]), 700, 'the run-up');
      else while (held < need - Math.max(0, start - off) / .13) { tick({ jump: true }); held++; } // little room: he winds up where he stands
      until(() => (left() < off && held >= need) || !p.grounded || held > 32, () => { held++; return { ...(left() < off ? { x: 0, y: 0 } : aim(m.edge[0] + (m.edge[0] - p.pos.x) * .01, m.edge[2])), jump: true }; }, 200, 'the edge');
      if (!p.grounded && held < 2) throw new Error('walked off the edge before he jumped');
      watch?.leave(m);
      tick(aim(m.to[0], m.to[2])); land(m, m.dbl);
    },
    /** Up (or down) a net or ladder that starts in front of him, to a height. off: walk on to `to` from its top. */
    climb(m) {
      const up0 = m.to[1] > p.pos.y ? 1 : -1;
      // a net on a side wall is taken with Up, standing beside it; walking sideways into it does nothing
      if (p.state !== 'rope') { const g = m.at ?? m.to; until(() => p.state === 'rope', () => m.at && flat(g) < .8 ? { y: up0 } : aim(g[0], g[2], .8), 420, 'the net'); }
      const up = m.to[1] > p.pos.y;
      until(() => up ? (m.off === false ? p.pos.y >= m.to[1] - .15 : p.grounded && p.state !== 'rope' && p.pos.y > m.to[1] - .5) : p.pos.y <= m.to[1] + .15 || p.state !== 'rope', () => ({ y: up ? 1 : -1 }), 1200, 'the top of the net');
      if (m.off !== false && up) until(() => flat(m.to) < 1, () => over(m.to), 200, 'the landing');
    },
    /** Sideways along a net. */
    shift(m) { const left = line([m.to[0], 0, m.to[2]]); until(() => left() < .15, () => { if (p.state !== 'rope') throw new Error('let go of the net'); const s = aim(m.to[0], m.to[2]); return { x: Math.sign(s.x) }; }, 900, 'the far side of the net'); },
    /** Off a net: hold 'tap' | 'full', then steer. */
    leap(m) {
      if (p.state !== 'rope') throw new Error('not on a net');
      const s = () => { const a = aim(m.to[0], m.to[2]); return m.up ? { x: 0, y: 1 } : Math.abs(a.x) > .35 ? { x: Math.sign(a.x), y: 0 } : a; }, n = (m.hold ?? 'full') === 'full' ? 24 : 3;
      watch?.leave(m);
      const was = p.ropeObj; for (let i = 0; i < n; i++) tick({ ...s(), jump: true }); tick(s());
      if (m.onto === 'net') { let two = false; until(i => i > 4 && (p.grounded || p.state === 'rope'), i => { if (m.dbl && !two && i > 4 && p.vVel < 1.5) { two = true; return { ...s(), jump: true }; } return s(); }, 300, 'the net'); if (p.state !== 'rope') throw new Error('missed the net'); if (m.up && p.pos.y < m.to[1] - 3 && p.ropeObj === was) throw new Error('fell back on the lower net'); } else land(m, m.dbl);
    },
    /** From one net round a corner onto the next: Up and `side` (1 right, -1 left) held, one jump. `to` is where he should hang then. */
    wrap(m) {
      if (p.state !== 'rope') throw new Error('not on a net'); const s = { x: .7 * (m.side ?? 1), y: .7 }, was = p.ladderGrip?.ladder ?? p.ladderSpot?.ladder ?? p.pos.clone(); watch?.leave(m);
      for (let i = 0; i < 12; i++) tick({ ...s, jump: true }); tick(s);
      until(i => i > 4 && (p.state === 'rope' || p.grounded), () => s, 200, 'the net round the corner');
      if (p.state !== 'rope') throw new Error('missed the net round the corner'); if ((p.ladderGrip?.ladder ?? p.ladderSpot?.ladder) === was || flat(m.to) > 5) throw new Error('caught the first net again');
    },
    /** Onto the mover called `lift` when it is at its lowest (or highest, `at: 'high'`). `to` is the middle of its top. */
    board(m) {
      const c = named(m.lift), v = L.movers.find(q => Math.hypot(q.base.x - c.p[0], q.base.z - c.p[2]) < .2), y = t => c.p[1] + v.amp * v.axisV.y * Math.sin(v.speed * t + v.phase), end = c.p[1] + (m.at === 'high' ? 1 : -1) * v.amp * Math.abs(v.axisV.y);
      until(() => Math.abs(y(L.time) - end) < .35 && Math.abs(y(L.time + .7) - end) < .5, () => m.stay ? over(m.stay, 2) : {}, 1500, 'the lift'); until(() => flat(m.to) < .5, () => aim(m.to[0], m.to[2]), 240, 'the middle of the lift');
    },
    /** Rides it till he is `y` high, then a jump to `to`. */
    ride(m) { until(() => p.pos.y >= m.y, () => ({}), 1500, 'the top of the ride'); for (let i = 0; i < 3; i++) tick({ ...aim(m.to[0], m.to[2]), jump: true }); tick(aim(m.to[0], m.to[2])); land(m); },
    /** Onto a rail that starts at `on` and along it to its end, or to `to` when `hop` leaves it early. */
    grind(m) {
      if (p.state !== 'grind') until(() => p.state === 'grind', () => { if (p.pos.y < m.on[1] - 4) throw new Error('missed the rail'); return { ...aim(m.on[0], m.on[2]), grind: flat(m.on) < (m.reach ?? 4) }; }, 600, 'the rail');
      const bal = () => Math.max(-1, Math.min(1, -p.balance * 5 - (p.balanceVel ?? 0) * .7));
      if (m.off) { // jump from here towards the next rail or a deck
        until(() => { if (p.state !== 'grind') throw new Error('the rail ended first'); return flat(m.off) < (m.near ?? 1); }, () => ({ x: bal(), grind: true }), 2400, 'the place to jump');
        watch?.leave(m);
        const n = m.hold === 'full' ? 20 : 3; for (let i = 0; i < n; i++) tick({ x: i > n - 4 ? aim(m.to[0], m.to[2]).x : bal(), grind: m.onto === 'rail', jump: true });
        const t = () => m.onto === 'rail' ? { ...aim(m.to[0], m.to[2]), grind: true } : over(m.to); tick(t());
        const was = p.grindRail; until(i => i > 4 && (p.grounded || (p.state === 'grind' && (p.grindRail !== was || i > 12))), t, 300, 'the next rail');
        if (m.onto === 'rail' && p.state !== 'grind') throw new Error('missed the next rail'); return;
      }
      until(() => p.state !== 'grind', () => ({ x: bal(), grind: true }), 3600, 'the end of the rail');
      until(i => p.grounded || p.state === 'rope', () => p.freeSkate || p.airFromSkate ? {} : over(m.to), 400, 'a landing'); for (let i = 0; i < 12 && p.freeSkate; i++) tick(); if (Math.abs(p.pos.y - m.to[1]) > (m.slack ?? 1.5)) throw new Error('left the rail at the wrong place');
    },
    /** On the board: hold Jump on the run till he pushes off. */
    mount(m) { until(() => p.freeSkate, () => ({ ...aim(m.to[0], m.to[2]), jump: true }), 200, 'the board'); tick(aim(m.to[0], m.to[2])); },
    /** Off it: hold Circle till he walks (he needs 10 m from 14 m/s, 15 m from 19, 28 m from 30). */
    dismount() { until(() => !p.freeSkate, () => ({ grab: true }), 400, 'walking'); wait(10); },
    wait(m) { wait(Math.round((m.s ?? .5) * 60)); },
    /** Hit something at `to`. */
    hit(m) { until(() => flat(m.to) < 1.8, () => aim(m.to[0], m.to[2]), 300, 'his target'); for (let i = 0; i < 30; i++) tick({ ...aim(m.to[0], m.to[2], .4), spin: i < 4 }); },
    /** Through the gate. */
    gate(m) { until(() => p.state === 'finished', () => aim(m.to[0], m.to[2]), 900, 'the gate'); },
  };
  const place = (at, heading = null) => {
    lost = null; prev = {}; p.respawn(L, true, false, { position: V(at[0], at[1] + .12, at[2]), heading: heading ? V(...heading) : V(0, 0, -1) }); lost = null;
    for (let i = 0; i < 6; i++) tick({});
    watch?.settle();
  };
  const play = moves => {
    let failed = 0, t0 = frame; const times = {}, lines = [];
    for (const m of moves) {
      if (m.in !== now) { if (now) times[now] = f2((times[now] ?? 0) + (frame - t0) * dt); now = m.in; t0 = frame; }
      err = jig(.09); const slip = jig(.14);
      try { if (m.when) { until(() => [m.when].flat().map(w => ({ ...w, slip })).every(ready), () => p.state === 'rope' || !m.stay ? {} : over(m.stay, 2), 1500, 'the right moment'); } if (!DO[m.do]) throw new Error(`no such move: ${m.do}`); DO[m.do](m); }
      catch (e) {
        failed++; lines.push(`✗ ${m.in} · ${m.do} → ${m.to?.map(f2)}: ${e.message}; he is at ${say()}`); log(lines.at(-1));
        const at = m.to ?? [p.pos.x, p.pos.y, p.pos.z]; try { place(at); } catch (e2) { log(`   (and could not stand at ${at.map(f2)}: ${e2.message})`); lost = null; p.respawn(L, true); lost = null; }
      }
    }
    if (now) times[now] = f2((times[now] ?? 0) + (frame - t0) * dt); now = '';
    return { moves: moves.length, failed, lines, times, notes, views: watch?.report?.() ?? null, seconds: f2(frame * dt), crates: L.crates?.filter(c => !c.alive).length, of: L.crates?.length };
  };
  return { watchWith(w) { watch = w; }, dt, L, p, DO, tick, wait, until, aim, over, place, play, say, ready, scene, get frame() { return frame; }, dispose: () => L.dispose() };
}

/** Plays the whole route, or some places of it: each place is started from its own first point. */
export async function playRoute(engine, course, data, { only = null, eye = null, ...more } = {}) {
  const b = makePlayer(engine, data, more); if (eye) b.watchWith(await eye(b)); const route = course.route.filter(m => !only || only.includes(m.in));
  if (only) { const s = course.sections.find(q => q.id === only[0]), c = s.start ?? course.lane[s.laneFrom]?.p; if (c) b.place(c, s.heading ?? null); }
  const r = b.play(route);
  for (const w of course.alts.filter(m => !only || only.includes(m.in))) { b.place(w.start, w.heading); const q = b.play(w.moves); r.moves += q.moves; r.failed += q.failed; r.times[`${w.in} / ${w.name}`] = +Object.values(q.times).reduce((n, t) => n + t, 0).toFixed(1); }
  b.dispose(); return r;
}

if (process.argv[1]?.endsWith('jungle-ruins-greybox/bot.mjs')) {
  const only = process.argv[2]?.startsWith('--') ? null : process.argv[2]?.split(',') ?? null, num = k => { const a = process.argv.find(q => q.startsWith(`--${k}=`)); return a ? +a.split('=')[1] : undefined; };
  const { withSkateRuntime } = await import('../jungle-cup-harness.mjs'), { buildLayout } = await import('./layout.mjs'); let bad = 0;
  await withSkateRuntime(async ({ THREE, Level, Player, CONST, level }) => {
    level.dispose(); const { data, course } = await buildLayout();
    for (const early of num('early') !== undefined ? [num('early')] : [.15, .5, .85]) { const r = await playRoute({ THREE, Level, Player, CONST }, course, data, { only, early, trace: process.argv.includes('--trace') }); bad += r.failed; console.log(`take-off ${early} m early: ${r.moves} moves, ${r.failed} failed, ${r.seconds} s, crates ${r.crates}/${r.of}`, JSON.stringify(r.times)); for (const n of r.notes) console.log('  note', n); }
  }, {});
  process.exit(bad ? 1 : 0);
}
