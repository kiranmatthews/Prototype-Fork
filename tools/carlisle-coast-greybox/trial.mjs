// One way of riding the course, told step by step to the real Player and Level. `play.mjs` runs it from the command line.

const KEYS = ['jump', 'spin', 'grind', 'grab', 'transfer'];
/** An ordinary pair of hands, the same one for the same number: 80 to 180 milliseconds behind with the buttons and 60 with the stick, a stick that
 * wanders about six degrees either way, an aim that is most of a metre out, jumps up to a metre early. Every other one plays on the keyboard: eight ways and no half. */
export function ordinary(seed) {
  let a = seed * 0x9e3779b1 | 0; const rnd = () => { a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const gauss = () => Math.max(-2.2, Math.min(2.2, Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(6.2832 * rnd()))); for (let i = 0; i < 5; i++) rnd();
  const late = 5 + Math.floor(rnd() * 7), keys = seed % 2 === 0, clock = rnd() * 24; let drift = 0; const held = [];
  return { late, keys, clock, gauss, stick(x, y) { held.push([x, y]); [x, y] = held.length > 4 ? held.shift() : [0, 0]; const far = Math.hypot(x, y); if (far < .05) return [0, 0]; drift += gauss() * .016 - drift * .022; const c = Math.cos(drift), q = Math.sin(drift), v = [x * c - y * q, x * q + y * c];
    return keys ? v.map(k => Math.abs(k) > .38 * Math.min(1, far + .25) ? Math.sign(k) : 0) : v; } };
}
/** Somebody who has no idea what is wanted: forward most of the time, to a side now and then, a jump or a Spin when he feels like it. He is
 * there to find the places nobody thought of: where one can stand about alive and not get out again. */
function* clueless(seed, seconds) {
  let a = seed * 0x9e3779b1 | 0; const rnd = () => { a = Math.imul(a ^ a >>> 15, 0x2c1b3c6d) + 0x297a2d39 | 0; const t = Math.imul(a ^ a >>> 12, 0x297a2d39); return ((t ^ t >>> 15) >>> 0) / 4294967296; };
  let x = 0, y = 1, next = 0, jump = 0, spin = 0;
  for (let i = 0; i < seconds * 60; i++) {
    if (i >= next) { const r = rnd(); [x, y] = r < .56 ? [0, 1] : r < .7 ? [-.8, .6] : r < .84 ? [.8, .6] : r < .9 ? [0, 0] : r < .95 ? [0, -1] : [r < .975 ? -1 : 1, 0]; next = i + 20 + rnd() * 70; }
    if (jump <= 0 && rnd() < .025) jump = 3 + rnd() * 22; if (spin <= 0 && rnd() < .015) spin = 4;
    yield { x, y, jump: jump-- > 0, spin: spin-- > 0 };
  }
}
/** The pose costs four fifths of a step, and only what touches him needs it. Away from every box, foe and marker it is left alone. */
function thrifty(p, level) {
  if (p.thrift) { p.thrift.level = level; return; }
  const t = p.thrift = { level, far: false }, pose = p.syncVisual, bounds = p.refreshCharacterBounds, place = q => q.mesh?.position ?? q.group?.position ?? q.spawnPos;
  p.syncVisual = function (...a) { t.far = p.state !== 'dead' && !p.isBailing && ![t.level.crates.filter(q => q.alive), t.level.enemies.filter(q => q.alive), t.level.checkpoints].some(l => l.some(q => { const o = place(q); return !o || Math.abs(o.x - p.pos.x) < 8 && Math.abs(o.z - p.pos.z) < 8 && Math.abs(o.y - p.pos.y) < 13; })); return t.far ? undefined : pose.apply(p, a); };
  p.refreshCharacterBounds = function (...a) { if (t.far) p.measuredInteractionVersion = p.interactionVersion; return bounds.apply(p, a); };
}
/** `course`: what bundle.mjs hands over. `options`: only, boxes, late, clock, hold, board, events, chain. Tells what happened, line by line. */
export function trial({ player: p, level, CONST, makeInput }, course, options = {}) {
  const { plan, start, sections, marks, hands } = course, hand = options.seed !== undefined ? ordinary(options.seed) : null, { only, late = hand?.late ?? 0, clock = hand?.clock ?? 0, say = console.log } = options, log = [], list = sections.filter(q => !only || only.includes(q.id)), out = [];
  if (!options.full) thrifty(p, level);
  const runs = only && !options.chain ? list.map(q => [q]) : [list];
  for (const run of runs) {
    const first = run[0], place = start(first.id), [x, z] = plan.world(place + 4), near = level.checkpoints.map((k, i) => [i, Math.hypot(k.spawnPos.x - x, k.spawnPos.z - z)]).sort((a, b) => a[1] - b[1])[0];
    level.time = clock; p.respawn(level, true); level.time = clock; level.update(0);
    if (first.id !== 'foam' && near && near[1] < 16) { level.activateCheckpoint(level.checkpoints[near[0]], 0, 0, 0, 'silent'); p.respawn(level, false); }
    if (options.watch) { level.setTimeTrial(true); p.ttActive = true; p.ttTime = p.ttFreeze = 0; } // (as if he had picked up the stopwatch)
    const b = hands(p, level, plan, { late, hand, held: !!options.hold, board: !!options.board, all: !!options.boxes, s: place }), deaths = p.totalDeaths, landings = [], row = [], broken = () => level.crates.filter(k => !k.alive && !k.metal && !k.metalBounce && !k.bang && !k.nitroBang).length + level.checkpoints.filter(k => k.active).length;
    const felt = []; let still0 = false, leapt = false, state = p.state; let frame = 0, prev = {}, queue = [], air = 0, still = 0, was = false, boxes = broken(), throws = p.trampolineLaunchId, foes = level.enemies.filter(e => e.alive).length; const before = boxes, start0 = log.length;
    b.record = target => { b.look(); landings.push(+Math.hypot(p.pos.x - target[0], p.pos.z - target[1]).toFixed(1)); };
    const step = asked => {
      const want = b.reflex(asked);
      queue.push(want); let w = want; if (late) { const sent = queue.length > late ? queue.shift() : {}; w = { ...want }; for (const k of KEYS) w[k] = !!sent[k]; } else queue.length = 0;
      if (hand) { const [x, y] = hand.stick(w.x ?? 0, w.y ?? 0); w = { ...w, x, y }; }
      const input = makeInput({ moveX: w.x ?? 0, moveY: w.y ?? 0 }); for (const k of KEYS) { input[k + 'Held'] = !!w[k]; input[k + 'Pressed'] = !!w[k] && !prev[k]; } input.jumpReleased = !w.jump && !!prev.jump; prev = w;
      log.push([+(w.x ?? 0).toFixed(2), +(w.y ?? 0).toFixed(2), KEYS.reduce((a, k, i) => a | (w[k] ? [1, 4, 2, 8, 16][i] : 0), 0)]);
      p.beginFixedStep(); p.rawInput = input; p.step(CONST.fixedStep, input, level); level.update(CONST.fixedStep); p.flushLevelCrateRewards(level); p.commitRenderStep(level); input.consumeEdges(); frame++; b.look();
      if (!p.grounded && p.state !== 'grind') air++; else if (Math.hypot(p.lastVelX, p.lastVelZ) < .5) still++;
      const n = broken(), e = level.enemies.filter(q => q.alive).length, thrown = p.trampolineLaunchId !== throws;
      if (options.events && (thrown || p.grounded !== was || n !== boxes || e !== foes)) say(`   ${(frame / 60).toFixed(2)}s ${b.at()}${n !== boxes ? ` · boxes ${n - before}` : ''}${e !== foes ? ' · a foe less' : ''}${thrown ? ' · THROWN' : ''}`);
      if (options.trace && frame >= options.trace[0] && frame <= options.trace[1]) say(`   ${frame} ${b.at()} stick ${(w.x ?? 0).toFixed(2)},${(w.y ?? 0).toFixed(2)} ${KEYS.filter(k => w[k]).join('+')}`);
      // What he feels: a throw, a landing, a leap, a catch, a box, a foe. Between two of them nothing happens to him.
      const mark = thrown ? 'throw' : n !== boxes ? 'box' : e < foes ? 'foe' : p.grounded && !was && still0 ? 'landing' : p.state !== state && (p.state === 'grind' || state === 'grind') ? 'rail' : w.jump && !leapt && p.grounded ? 'leap' : null;
      still0 = !p.grounded; leapt = !!w.jump; state = p.state; if (mark) felt.push([frame, mark, b.s, b.u]);
      throws = p.trampolineLaunchId; was = p.grounded; boxes = n; foes = e;
      if (p.totalDeaths > deaths && options.clueless === undefined) throw Error(`died: ${b.at()}`);
    };
    let ok = true;
    try {
      for (let i = 0; i < 20; i++) step({});
      if (options.board) for (let i = 0; i < 45; i++) step({ y: 1, jump: true });
      if (options.clueless !== undefined) { // where he has got to, how often he died, and where he was longest without getting away from it
        let far = b.s, anchor = [b.s, b.u, p.pos.y, frame], worst = [0], dead = p.totalDeaths;
        for (const want of clueless(options.clueless, options.seconds ?? 60)) { step(want); far = Math.max(far, b.s); if (p.totalDeaths !== dead || Math.hypot(b.s - anchor[0], b.u - anchor[1]) > 9) { dead = p.totalDeaths; anchor = [b.s, b.u, p.pos.y, frame]; } else if (frame - anchor[3] > worst[0]) worst = [frame - anchor[3], b.at()]; }
        row.push(`clueless ${options.clueless}: got ${(far - start(first.id)).toFixed(0)} m on, died ${p.totalDeaths - deaths} times, longest in one place ${(worst[0] / 60).toFixed(0)} s: ${worst[1]}`); out.push({ ok: true, id: first.id, far, worst: worst[0] / 60 }); say(row.at(-1)); continue;
      }
      if (options.pattern !== undefined) { // the stick only ever forward, Jump held on this throw and not on that one: `pattern` is one bit a throw
        const n = p.trampolineLaunchId, goal = plan.length > 0 ? course.slideAt(first.id) - 2 : 0; let k = 0;
        for (let i = 0; i < 3600 && b.s < goal; i++) { k = p.trampolineLaunchId - n; step({ y: 1, jump: !p.grounded && !!(options.pattern >> k & 1) }); }
        ok = b.s >= goal; row.push(`${first.id} ${options.pattern.toString(2).padStart(5, '0')} (the first throw is the last figure): ${ok ? `through after ${k} throws` : `stuck: ${b.at()}`}`); out.push({ ok, id: first.id }); if (!ok) say('FAIL ' + row.at(-1)); continue;
      }
      for (const q of run) { const f = frame, a = air, r = still; for (const want of (options.crystal && q.crystal ? q.crystal : options.boxes && q.boxes ? q.boxes : q.ride)(b, marks[q.id])) step(want); row.push(`${q.id} ${((frame - f) / 60).toFixed(1)}s (air ${((air - a) / 60).toFixed(1)}, still ${((still - r) / 60).toFixed(1)})`);
        if (options.rhythm) { const l = [[f], ...felt.filter(k => k[0] > f), [frame]], gaps = l.slice(1).map((k, i) => [(k[0] - l[i][0]) / 60, l[i], k]).sort((x, y) => y[0] - x[0]); say(`   ${q.id.padEnd(9)} ${((l.length - 2) / ((frame - f) / 60)).toFixed(1)} accents a second, longest pauses: ${gaps.slice(0, 3).map(([t, x, y]) => `${t.toFixed(1)} s ${x[1] ? `after a ${x[1]} at ${x[2].toFixed(0)}` : 'at the start'}`).join(', ')}`); } }
    } catch (e) { ok = false; if (options.pattern !== undefined) { out.push({ ok, id: first.id }); say(`FAIL ${first.id} with ${options.pattern.toString(2).padStart(5, '0')}: ${e.message}`); continue; } row.push(e.message); if (!/came|died/.test(e.message)) row.push(e.stack); }
    if (options.watch) row.push(` the watch shows ${Math.floor(p.ttTime / 60)}:${(p.ttTime % 60).toFixed(2).padStart(5, '0')}`);
    say(`${ok ? 'OK  ' : 'FAIL'} ${hand ? `hand ${options.seed}${hand.keys ? ' (keys)' : ''} ` : ''}clock ${clock.toFixed(2)}${late ? ` late ${late}` : ''}  ${row.join('  ')}  boxes ${broken() - before}/${level.totalCrates}${level.crystalPickup?.collected ? '  · the crystal' : ''}  landings ${landings.join(' ')}`);
    out.push({ ok, id: run.map(q => q.id).join('+'), seconds: frame / 60, boxes: broken() - before, landings, log: log.slice(start0), passed: options.left ? level.checkpoints.filter(k => !k.active).map(k => k.spawnPos.toArray().map(v => v.toFixed(0)).join(' ')) : undefined, left: options.left ? level.crates.filter(k => k.alive && !k.metal && !k.metalBounce && !k.bang && !k.nitroBang).map(k => { const v = k.mesh.position; return `${k.pending ? 'outline ' : ''}${v.x.toFixed(1)} ${v.y.toFixed(1)} ${v.z.toFixed(1)}`; }) : undefined });
  }
  return out;
}
