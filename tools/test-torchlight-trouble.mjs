// Torchlight Trouble: what the course promises is checked on its data, and then the REAL Player and Level ride it.
//
//   node tools/test-torchlight-trouble.mjs        (npm run check:torchlight; about three minutes, five parts side by side)
//   node tools/test-torchlight-trouble.mjs data   one part alone: data, ride, boxes, clock or late
//
// What is asserted:
//   · ONE CAMERA: nothing steers the picture or the stick. Every leg across the picture has one view with the tilt and lens of the camera behind him,
//     a zone in which a held stick means "on" from four metres before the brink to the far end of whatever he rides there, and an unseen groove
//     whose funnel leaves no corner to stand in. No post stands between the lens and his way;
//   · ONE CLOCK: whatever moves has a round of eight beats (the wheel sixteen), and in a row each stone runs one jump behind the one before it;
//   · WHAT STANDS ON IT: 125 boxes, none moved or pressed into another by the game; every '!' has outlines of its own; the lamps of the fuse light one another and stand out of
//     reach of his line; no box hangs at the height of his head where he runs; whoever stands in the way waits for him and never comes near a checkpoint;
//   · THE RIDE: from the spawn to the gate in one go, from two moments of the clock, without a fall and hardly ever standing still, on the line wherever the view is from the side.
//     No empty run in it is longer than five beats, and over a gap the fruit is touched at the take-off and half a beat after it;
//   · EVERY BOX and the crystal can be had in one such ride, with the exact bodies of the drawn figure (a box met with the head knocks him over), and the clean way wins the gold against the stopwatch;
//   · WHATEVER THE CLOCK SAYS: every phrase from eight points of it, two beats and an eighth apart, so that each falls on another part of the beat;
//   · A HELD STICK: whoever never lets go of it, from the run-up to the far side, is not thrown from the bars, with the TNT before them and without it;
//   · THE GROOVE brings him to the line from wherever he comes, on foot and on the board, without ever stopping him, and at the brink he can stand and turn back, on the far side as well;
//   · THE FACES of the cliff and its steps, the great wall, the boulders and the crown, and the corner beside the right gate post: whoever runs on against one is stopped by it and does not drop behind the floor;
//   · THE WALLS that shut a way (the back of the horn, the court's, the parapet): the stick merely held against one carries nobody over it;
//   · UP THE STEPS behind them: a hop with the stick held, and held on for a moment after it, ends up there and not over the next brink;
//   · OFF THE BARS: whoever comes off one on the board stays on the island there, whether he lets go of the stick at once, a moment later or never;
//   · THE BOUNCE: the TNT at the head of the fuse throws him on to the yard, north, at the first rock, to either side or towards the lamps, and not among them or over the brink;
//   · LATE HANDS: every phrase with every button a fifteenth of a second late, which he does not know of.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { tell, withTorchlightBot } from './torchlight-trouble-bot.mjs';

const started = Date.now(), part = process.argv[2], PARTS = ['data', 'ride', 'boxes', 'clock', 'late'];
if (!part) {
  const run = name => new Promise(done => spawn(process.execPath, [fileURLToPath(import.meta.url), name], { stdio: 'inherit' }).on('exit', code => done(code ?? 1)));
  process.exit(Math.max(...await Promise.all(PARTS.map(run))));
}
assert.ok(PARTS.includes(part), `there is no part ${part}`);
const near = (a, b, by, what) => assert.ok(Math.abs(a - b) <= by, `${what}: ${a} and not ${b}`), median = a => [...a].sort((x, y) => x - y)[a.length >> 1];

await withTorchlightBot(async ({ course, list, source }) => {
  const { NIGHTWORKS_LEVEL: LEVEL, PLACES: P, OWNERS, BEAT, HOP } = source, C = LEVEL.components, of = (...types) => C.filter(c => types.includes(c.t)), { level } = course;
  /** The legs across the picture: the z of the line, and the islands (west and east rim) they go from and to. */
  const legs = [['The swell', P.L1, P.spit, P.runwayQuay], ['The drawbridge', P.L3, P.horn, P.gateQuay], ['Three ropes', P.L5, P.balcony, P.yardQuay], ['The scales and the wheel', P.L7, P.wallSpit, P.lanternQuay], ['The encore', P.L9, P.plank, P.terrace]];

  if (part === 'data') {
    // ------------------------------------------------------------------------------------------------------- one camera
    assert.equal(level.cameraViews.length, 0, 'no view turns the stick'); assert.equal(level.cameraPresentationViews.length, legs.length);
    assert.equal(of('camnode').filter(c => !c.cameraView).length, 0, 'there is no camera spine');
    const { camPitch, camFov, camDist } = LEVEL.cameraRig;
    for (const [name, line, from, to] of legs) {
      const view = of('camnode').find(c => c.nm.startsWith(name)); assert.ok(view, `${name} has a view`);
      const [dx, dy, dz] = view.cameraTarget.map((v, i) => v - view.cameraPosition[i]);
      near(dx, 0, 1e-6, `${name} looks north`); assert.ok(dz < 0); near(Math.atan2(-dy, -dz) * 180 / Math.PI, camPitch, .05, `${name} has the tilt of the camera behind him`); near(view.cameraFov, camFov, 1e-6, `${name} has its lens`);
      assert.ok(view.cameraFollowDistance / camDist < 1.25, 'and stands hardly farther off');
      assert.ok(!view.yaw, `${name}: its volume lies along the leg and not across it`); assert.ok(view.cameraKeepDistance && view.cameraEaseSteps, `${name} keeps its distance, and is calm when hands close on something`);
      for (let x = from.w + 2; x < to.e - 2; x += 1) assert.ok(Math.abs(x - view.p[0]) < view.s[0] / 2 - view.radius, `${name} frames all of it: ${x}`);
      // (what he rides there: from four metres before the brink to the end of the last bar or row)
      const rides = [...of('rail').filter(c => c.yaw === 90 && Math.abs(c.p[2] - line) < .01).map(c => c.p[0] + c.len / 2), ...of('crate').filter(c => c.outline && Math.abs(c.p[2] - line) < .01).map(c => c.p[0])];
      for (let x = from.e - 3.8; x < Math.max(to.w - 1, ...rides); x += .5) { const zone = level.zoneAt(x, line); assert.ok(zone?.dir === 'E' && zone.line, `${name}: a held stick means "on" at x ${x.toFixed(1)}`); }
      // A post between the lens and his way hides him: the line of sight to his chest rises three tenths of a metre a metre.
      for (const q of of('torch')) { const d = q.p[2] - line; if (d > 1.2 && d < 13 && q.p[0] > from.w + 1 && q.p[0] < to.e - 1) assert.ok((q.rise ?? 1.35) + .9 * (q.w ?? 1) < 1.2, `${name}: the fire at ${q.p} stands before him`); }
    }
    // ------------------------------------------------------------------------------------------------------- one clock
    const round = 2 * Math.PI / (8 * BEAT);
    // (to the last digit: a round that is a third of a millisecond short is a tenth of a second out after ten minutes, and the level's clock is never set back)
    for (const c of of('mover', 'ropeswing')) near(Math.abs(c.speed), c.orbit ? round / 2 : round, 1e-12, `${c.nm} keeps time`);
    for (const c of of('rail')) if (c.amp) near(c.speed, round, 1e-12, `${c.nm} keeps time`);
    for (const c of of('phasepad')) assert.ok([4, 8].some(beats => Math.abs(c.cycle - beats * BEAT) < 1e-12), `${c.nm} takes its turn on the beat`);
    const lag = (a, b) => { const d = (C.find(c => c.nm === a).phase - C.find(c => c.nm === b).phase) % (2 * Math.PI); return d < 0 ? d + 2 * Math.PI : d; };
    for (const row of [['Snake 1', 'Snake 2', 'Snake 3', 'Snake 4'], ['Swell 1', 'Swell 2', 'Swell 3', 'Swell 4', 'Swell 5'], ['Bridge 1', 'Bridge 2'], ['Crossing 1', 'Crossing 2', 'The bar that sways'], ['Slow lift 1', 'Slow lift 2'], ['Nave lift 1', 'Nave lift 2'], ['Encore 1', 'Encore 2']])
      row.slice(1).forEach((name, i) => near(lag(row[i], name), Math.PI / 3, 2e-3, `${name} follows ${row[i]} by one jump`));
    near(HOP, 8.4, 1e-6, 'a hop is two beats of running');
    for (const [row, axis] of [[['Snake 1', 'Snake 2', 'Snake 3', 'Snake 4'], 2], [['Swell 1', 'Swell 2', 'Swell 3', 'Swell 4', 'Swell 5'], 0], [['Zipper 1 left', 'Zipper 2 left', 'Zipper 3 left', 'The zipper: the stone that stays', 'Zipper 4', 'Zipper 5'], 2], [['Crossing 1', 'Crossing 2'], 2],
      [['Nave 1', 'Nave 2', 'Nave 3', 'Nave 4', 'The nave: the stone that stays'], 2], [['Scale 1', 'Scale 2', 'Scale 3'], 0], [['Encore 1', 'Encore 2', 'Encore 3', 'Encore 4'], 0]])
      row.slice(1).forEach((name, i) => near(Math.abs(C.find(c => c.nm === name).p[axis] - C.find(c => c.nm === row[i]).p[axis]), HOP, .45, `${name} lies a hop from ${row[i]}`));
    // Whoever aims at the middle of either rock of a pair stands on both of them, so it does not matter which one is there when he comes down.
    for (const n of [1, 2, 3]) { const [a, b] = ['left', 'right'].map(s => course.pad(`Zipper ${n} ${s}`)); for (const [q, other] of [[a, b], [b, a]]) for (const deep of [-1.6, 0, 1.6]) { const { x, z } = q.at(); assert.ok(other.under(x, z + deep, 0, 0), `${other.name} carries whoever aims at ${q.name}`); } }
    // A box whose underside is at the height of his head knocks over whoever meets it without a Spin. So over a rock one hangs lower, or higher, or an arm's length beside the line.
    for (const box of course.boxes) { const { x, y, z } = box.at(), under = y - .576, tops = [...course.platforms, ...course.movers, ...course.pads].filter(q => q.under(x, z, 0, .3)).map(q => q.at().y).filter(top => top <= under + .05);
      const gap = under - Math.max(-Infinity, ...tops), held = course.boxes.some(q => q !== box && Math.abs(q.at().x - x) < .3 && Math.abs(q.at().z - z) < .3 && Math.abs(under - q.at().y - .576) < .3);
      if (!held && gap > .85 && gap < 1.85) assert.ok(legs.some(([, line]) => Math.abs(z - line) > 1.3 && Math.abs(z - line) < 1.7), `${box.name} hangs ${gap.toFixed(2)} m over the rock at x ${x.toFixed(1)}, z ${z.toFixed(1)}: he runs into it with his head`); }
    // A rock on the way that takes turns stands beside its partner (the zipper's pairs) or ALONE between two that stay: from a rock that goes nobody has the time to look at the next one.
    const pads = of('phasepad').filter(c => /^(Zipper|Nave|Encore)/.test(c.nm)), twin = c => c.nm.replace(/left|right/, w => w === 'left' ? 'right' : 'left');
    for (const a of pads) for (const b of pads) if (a !== b && Math.hypot(a.p[0] - b.p[0], a.p[2] - b.p[2]) < 1.3 * HOP) assert.ok(/left|right/.test(a.nm) && /left|right/.test(b.nm), `${a.nm} and ${b.nm} are neighbours that both go`);
    for (const c of pads) if (!/left|right/.test(c.nm)) assert.equal(c.amp, .75, `${c.nm} is there for three quarters of its round`); else assert.equal(C.find(q => q.nm === twin(c)).phase, c.phase);
    // From the line he rides on a Spin reaches every box of the scales (1.68 m), and no stone brushes them.
    for (const c of of('crate').filter(c => c.nm.startsWith('Scale '))) assert.ok(P.L7 - c.p[2] < 1.6 && P.L7 - c.p[2] > 1.3, `${c.nm} hangs in reach of the line`);
    // ------------------------------------------------------------------------------------------------------- what stands on it
    assert.equal(OWNERS.length + of('zone', 'camnode', 'wallpath', 'wall', 'pit').length, C.length, 'everything else belongs to a phrase');
    const counted = course.boxes.filter(q => q.counts), n = kind => of('crate').filter(c => c.kind === kind).length;
    assert.equal(counted.length, 125); assert.equal(level.checkpoints.length, 12); assert.equal(level.enemies.length, 12); assert.equal(level.totalCrates, 125 + 12 + 20); assert.equal(n('life'), 3);
    assert.equal(of('gate').length, 1); assert.equal(of('crystal').length, 1); assert.equal(of('bonusplatform').length, 1); assert.ok(of('clock')[0].p[2] > LEVEL.spawn[2], 'the stopwatch lies behind the start');
    const inner = level.crates.filter(c => c.alive || c.pending).map(c => c.box.clone().expandByScalar(-.02));
    inner.forEach((a, i) => inner.forEach((b, k) => { if (k > i) assert.ok(!a.intersectsBox(b), `${course.boxes[i].name} stands in ${course.boxes[k].name}`); }));
    // (a box in the air is put on the floor or on the box under it if that is near: what hangs has to hang where it was meant to)
    level.crates.forEach((c, i) => { const q = course.part(c.mesh); if (q?.t === 'crate') near(c.box.min.y, q.p[1], .4, `${course.boxes[i].name} is where the course puts it`); });
    const switches = of('crate').filter(c => c.kind === 'bang'), groups = new Set(switches.map(c => c.grp)); assert.equal(groups.size, switches.length, 'every "!" has a group of its own');
    for (const c of switches) { const fills = of('crate').filter(q => q.grp === c.grp && q.outline).length; assert.ok(fills >= 4, `${c.nm} fills in ${fills}`); assert.ok(of('crate').every(q => q.grp !== c.grp || q === c || q.outline)); }
    assert.ok(of('crate').every(c => !c.outline || groups.has(c.grp)), 'and no outline waits in vain');
    // (a Nitro takes the next one with it within 3.35 m, and him within 3.25 m; the rocks beside the fuse are two and a half metres wide on either side of the middle)
    const lamps = of('crate').filter(c => c.nm === 'A lamp of the fuse'), fuse = [C.find(c => c.nm === 'The head of the fuse'), ...lamps, C.find(c => c.nm === 'The end of the fuse: the !')];
    fuse.slice(1).forEach((c, i) => assert.ok(Math.hypot(...c.p.map((v, k) => v - fuse[i].p[k])) < 3.3, 'each lamp lights the next')); for (const c of lamps) assert.ok(c.p[0] - P.X7 > 2.48 + 3.25, 'and none reaches the rocks he runs on');
    for (const e of level.enemies) { assert.ok(e.wake !== undefined || e.kind === 'turtle', `${e.kind} waits for him`);
      for (const c of level.checkpoints) if (Math.abs(e.baseY - c.spawnPos.y) < 2) { const x = Math.max(e.x0 ?? e.group.position.x, Math.min(e.x1 ?? e.group.position.x, c.spawnPos.x)); assert.ok(Math.hypot(e.axis === 'z' ? e.group.position.x - c.spawnPos.x : x - c.spawnPos.x, e.group.position.z - c.spawnPos.z) >= 4.75, `${e.kind} comes near a checkpoint`); } }
    // Every island's rock is wider than the groove that leads off it, and the groove's walls begin outside it.
    // Over every gap two unseen boundaries, one on either side of the line: from before the brink, where he runs up, to where the island ends and beyond.
    for (const [name, line, brink] of [['the spit', P.L1, P.spit.e], ['the horn', P.L3, P.horn.e], ['the balcony', P.L5, P.balcony.e], ['the wall', P.L7, P.wallSpit.e], ['the hearth', P.L7, P.hearth.e], ['the plank', P.L9, P.plank.e]]) for (const side of [-1, 1])
      assert.ok(of('wallpath').some(w => Math.abs(w.p[2] - line) < .01 && Math.sign(w.pts.at(-1)[1]) === side && w.p[0] < brink - 7 && w.p[0] + w.pts.at(-1)[0] > brink + 2), `${name}: a boundary leads him to the line on the ${side < 0 ? 'far' : 'near'} side`);
    assert.ok(LEVEL.ledgeAssist > 0, 'hands on a lip stay on the line');
    for (const w of of('wallpath').filter(w => /side of the line$/.test(w.nm))) { assert.ok(Math.abs(w.pts[0][1]) >= 8, `${w.nm} begins outside its island`); assert.ok(w.glide && w.containment && w.invisible, `${w.nm} takes nothing from a rider`);
      const end = w.p[0] + w.pts.at(-1)[0], isle = [P.runwayQuay, P.gateQuay, P.hearth, P.lanternQuay, P.terrace].find(q => Math.abs(q.w - end) < 4); assert.ok(!isle || end < isle.w - 1, `${w.nm} ends before the far brink`); }
    assert.equal(of('wall').length, 0, 'the unseen walls have no seams');
    assert.equal(LEVEL.gasTorches, true); assert.ok(of('torch').length > 60);
    console.log(`PASS data: one heading and one tilt on ${legs.length} legs, one clock for ${of('mover', 'rail', 'phasepad', 'ropeswing').length} moving things, ${counted.length} boxes, ${switches.length} switches, ${level.enemies.length} enemies (${((Date.now() - started) / 1000).toFixed(0)} s)`);
    return;
  }

  /** On the line wherever the view is from the side: over the gap of each leg his feet stay within half a metre of it. */
  const drift = new Map(), watch = b => { const { x, z } = b.p.pos; for (const [name, line, from, to] of legs) if (x > from.e + 1 && x < to.w - 1 && Math.abs(z - line) < 8) { drift.set(name, Math.max(drift.get(name) ?? 0, Math.abs(z - line))); } };
  const stood = ride => ride.stands.filter(s => s.what.startsWith('stands')).reduce((n, s) => n + s.seconds, 0);
  if (part === 'ride') {
    const times = [];
    for (const clock of [0, 4.1]) {
      const ride = course.play(list, { clock, watch }); assert.ok(ride.finished, tell(ride, []));
      const first = ride.log.filter(e => e.what === 'checkpoint').map(e => e.name); assert.deepEqual(first, course.checkpoints.map(q => q.name), 'every checkpoint, in its order');
      assert.ok(stood(ride) < 5, `he hardly ever stands still: ${stood(ride).toFixed(1)} s`); assert.ok(ride.fruit.taken / ride.fruit.of > .92, `the fruit lies on his way: ${ride.fruit.taken} of ${ride.fruit.of}`); times.push(ride.seconds);
      // THE SILENCES: from one accent to the next (a take-off, a landing, a Spin at something, hands on a rope or a bar), without the holds on a rope and the rides on a stone.
      const accents = ride.log.filter(e => ['leap', 'land', 'double', 'grind', 'offrail', 'catch', 'letgo', 'stomp', 'box', 'checkpoint', 'foe'].includes(e.what));
      accents.forEach((e, i) => { const q = accents[i + 1]; if (q && e.what !== 'catch') assert.ok((q.t - e.t) / BEAT < 5.3, `nothing happens for ${((q.t - e.t) / BEAT).toFixed(1)} beats from ${e.what} ${e.name ?? ''} to ${q.what} ${q.name ?? ''}`); });
      // THE METRONOME: over the gaps between stones one fruit as he takes off and one half a beat later.
      const leaps = ride.log.filter(e => e.what === 'leap').map(e => e.t * 60), onTime = [], half = [];
      for (const e of ride.log) if (e.what === 'fruit') { const d = Math.min(...leaps.map(l => e.t * 60 - l).filter(d => d > -8)); if (d <= 6) onTime.push(d); else if (d < 24) half.push(d); }
      assert.ok(onTime.length > 20 && Math.abs(median(onTime)) <= 2, `the first fruit of a gap is touched at the take-off: ${median(onTime)} steps`); assert.ok(half.length > 20 && Math.abs(median(half) - 14) <= 2, `the second half a beat later: ${median(half)} steps`);
    }
    for (const [name, most] of drift) assert.ok(most < .5, `${name}: ${most.toFixed(2)} m off the line`);
    assert.equal(drift.size, legs.length);
    // Against the stopwatch there are no checkpoints, and the numbered boxes hold the clock. The clean way takes the gold with a tenth of it to spare and no more than a fifth.
    let read = 0; const gold = level.medalTimes.gold, raced = course.play([{ id: 'the stopwatch', *run(b) { level.runModesOn = true; level.setTimeTrial(true); Object.assign(b.p, { ttActive: true, ttTime: 0, ttFreeze: 0 }); yield {}; } }, ...list], { clock: 0, watch: b => { read = Math.max(read, b.p.ttTime); } });
    assert.ok(raced.finished, tell(raced, [])); assert.ok(read < gold * .9 && read > gold * .8, `the clean way reads ${read.toFixed(1)} s and gold is ${gold} s`);
    console.log(`PASS ride: ${times.map(t => t.toFixed(0)).join(' and ')} s clean, ${read.toFixed(0)} s on the stopwatch, no fall (${((Date.now() - started) / 1000).toFixed(0)} s)`);
    return;
  }
  if (part === 'boxes') {
    const all = course.play(list.map(q => ({ ...q, run: q.all })), { clock: 0 }); assert.ok(all.finished, tell(all, []));
    assert.deepEqual(all.boxes.left, [], 'every box'); assert.ok(all.crystal, 'and the crystal');
    console.log(`PASS boxes: all ${all.boxes.broken.length} and the crystal in ${all.seconds.toFixed(0)} s, no fall and no knock on the head (${((Date.now() - started) / 1000).toFixed(0)} s)`);
    return;
  }
  if (part === 'clock') {
    // From every depth of the first island, on foot and on the board, with the stick simply held to the right.
    const starts = [['the spit', P.L1, P.spit.e, .03], ['the balcony', P.L5, P.balcony.e, P.balconyY + .03], ['the wall', P.L7, P.wallSpit.e, P.wallY + .03], ['the hearth', P.L7, P.hearth.e, P.hearthY]];
    for (const [name, line, brink, y] of starts) for (const board of [false, true]) for (const off of [-2, -1, -.4, 0, .4, 1, 2]) {
      let slow = 99; const ride = course.play(function* (b) {
        if (board) { yield* b.hold(null, 2); b.p.freeSkate = true; }
        for (let i = 0; i < 160 && b.p.pos.x < brink - .3; i++) { yield { x: 1, y: 0, spin: i % 28 < 3 }; if (b.p.pos.x > brink - 8.4) slow = Math.min(slow, b.planar().v); }
      }, { from: [brink - 11.6, y + .1, line + off], clock: 20, seconds: 6 });
      assert.ok(ride.ok, tell(ride, [])); assert.ok(slow > 6, `${name}, ${off} m beside the line${board ? ' on the board' : ''}: he keeps his pace: ${slow.toFixed(1)} m/s`);
      assert.ok(Math.abs(ride.end.z - line) < .45 + Math.max(0, Math.abs(off) < .4 ? 0 : .3), `${name}, ${off} m beside the line: he is brought to it: ${(ride.end.z - line).toFixed(2)}`);
    }
    for (const [name, line, brink, y] of starts) for (const short of [.4, .25, .1]) {
      const ride = course.play(function* (b) { yield* b.until(() => b.p.pos.x > brink - short - 1.2, 'E', 200, 'the brink'); yield* b.until(() => b.p.pos.x > brink - short, () => ({ x: .3, y: 0 }), 200, 'the brink'); yield* b.hold(null, 60); const at = b.p.pos.x; yield* b.hold('W', 40); if (!(at < brink + .05 && b.p.pos.x < at - 1)) b.fail('was pushed'); }, { from: [brink - 3, y + .1, line + .1], clock: 20, seconds: 8 }); // (past the checkpoint's box and the robot)
      assert.ok(ride.ok, `${name}: he stands ${short} m before the brink and walks back: ${tell(ride, [])}`);
    }
    for (const [name, rim, line, y] of [['the gate stones', P.gateQuay.w, P.L3, P.gateY], ['the hearth', P.hearth.w, P.L7, P.hearthY], ['the lantern', P.lanternQuay.w, P.L7, P.lanternY], ['the last stone', P.last.w, P.L9, P.lastY]]) for (const off of [-.8, -.3, 0, .3, .8]) {
      let back = 99; const ride = course.play(function* (b) { for (let i = 0; i < 100 && b.p.pos.x > rim + .7; i++) { yield { x: -1, y: 0 }; back = b.p.pos.x - rim; } }, { from: [rim + 5, y + .15, line + off], clock: 20, seconds: 4 });
      assert.ok(ride.ok && back < 1, `${name}: whoever turns back gets to the brink, ${off} m beside the line: ${back.toFixed(1)} m before it`);
    }
    const faces = [['the cliff', -3, 7, P.L1 + .6, .2], ['the great wall', P.X7 - 7.4, P.X7 + 13, P.L7 - .6, P.wallY + .2], ['the crown', P.XC - 6, P.XC + 6, P.avenue.n + 4, P.avenue.y + .2],
      ['the back of the horn', P.X3 + 6, P.horn.e - 1.5, P.L3 + .6, P.runwayY + .2], ['the parapet', P.X5 - 4, P.X5 + 7, P.L5 + .6, P.balconyY + .2], ['the boulders at the plank', P.X9 - 5, P.X9 + 6, P.plankIn.n + 2.8, P.lanternY + .2], ['the steps up the cliff', -8.6, -4.4, P.L1 - .4, 2.1], ['the right gate post', P.X5 + 4.6, P.X5 + 6.1, P.L3 - 5, P.gateY + .2]];
    // Along the first cliff with the stick held into it at a slant, on foot and on the board: between its end and the unseen boundary nobody slips behind the rock.
    for (const board of [false, true]) for (const slant of [.3, .7, 2]) for (const x of [-2, 2, 6]) { const ride = course.play(function* (b) { if (board) { yield* b.hold(null, 2); b.p.freeSkate = true; } for (let i = 0; i < 150 && b.p.pos.x < P.spit.e - 2; i++) yield { ...b.stick(1, -slant), spin: i % 28 < 3 }; }, { from: [x, .13, P.L1 - 1.2], clock: 20, seconds: 5 });
      assert.ok(ride.ok, `along the cliff from x ${x}, the stick ${slant} into it${board ? ', on the board' : ''}: ${tell(ride, [])}`); }
    for (const [name, a, z, from, y] of faces) for (let i = 0; i <= 8; i++) { const x = a + (z - a) * i / 8;
      const ride = course.play(function* (b) { yield* b.hold('N', 90); yield* b.hold(null, 40); }, { from: [x, y, name === 'the cliff' && Math.abs(x - 5) < 1.6 ? from - 2 : from], clock: 21, seconds: 4 });
      assert.ok(ride.ok, `${name}: he runs on against it at x ${x.toFixed(1)} and drops behind the floor: ${tell(ride, [])}`); }
  }
  const from = part === 'clock' ? [...Array(8).keys()].map(k => 20 + k * 2.125 * BEAT) : [20.4, 23.3], lines = [];
  if (part === 'clock') {
    for (let i = 0; i <= 8; i++) { const z = P.L3 + 3 - 10 * i / 8, ride = course.play(function* (b) { yield* b.hold('E', 90); yield* b.hold(null, 40); }, { from: [P.X5 + 2, P.gateY + .2, z], clock: 21, seconds: 4 }); assert.ok(ride.ok, `the wall of the court, ${(z - P.L3).toFixed(1)} m from the line: ${tell(ride, [])}`); }
    // He rides the bars as always, and where they end he goes on holding the stick for so many seconds, and then does nothing at all.
    for (const [id, way, bars, isle] of [['drawbridge', 'E', 3, 'The gate stones: the court'], ['crossing', 'N', 1, 'The foot'], ['note', 'N', 1, 'The plank: the court'], ['encore', 'E', 1, 'The last stone']]) for (const keep of [0, .3, 4]) for (const clock of from.filter((_, i) => i % 3 === 0)) { const q = list.find(q => q.id === id);
      const ride = course.play(function* (b) { let left = bars, on = false; for (const hand = q.run(b); ;) { const { value, done } = hand.next(), rides = b.p.state === 'grind'; if (on && !rides) left--; on = rides; if (done || !left && !rides) break; yield value; }
        for (let i = 0; i < 90 && !b.p.grounded; i++) yield b.want(way); for (let i = 0; i < keep * 60; i++) yield b.want(way); yield* b.hold(null, 200); }, { from: q.from, clock, seconds: 60 });
      assert.ok(ride.ok && ride.end.on === isle, `off the bar on to ${isle}, the stick held on for ${keep} s, from ${clock.toFixed(1)} s: ${ride.ok ? `he is on ${ride.end.on}` : tell(ride, [])}`); }
    // And from the board on foot up a step: a hop with the stick held, and held on for a fifth of a second after it, ends on the step. (Fresh from the board it takes a hop: holding the stick does not lift him then.)
    for (const [name, way, up, line, at] of [['The last stone', [1, 0], P.lastY + .9, [-.6, 0, .6], v => [P.last.e - 8.8, P.lastY + .1, P.L9 + v]], ['The foot', [0, -1], P.footY, [-4, -2, 0, 2, 4], v => [P.X5 + v, P.footY - .9, P.foot.n + 10.3]]]) for (const v of line) for (const press of [3, 8, 14]) {
      let there = false; const ride = course.play(function* (b) { const p = b.p; yield* b.hold(null, 12); for (let i = 0; i < 60; i++) yield b.stick(...way, .3); p.airFromSkate = true; for (let i = 0; i < press; i++) yield { ...b.stick(...way), jump: true }; for (let i = 0; i < 170 && !(p.grounded && i > 3); i++) yield b.stick(...way); for (let i = 0; i < 12; i++) yield b.stick(...way); yield* b.hold(null, 40); there = p.grounded && p.pos.y > up - .2; }, { from: at(v), clock: 21, seconds: 8 });
      assert.ok(ride.ok && there, `a hop up the step on ${name}, ${v} m off the line, Jump held for ${press} steps: ${ride.ok ? 'he is not up there' : tell(ride, [])}`); }
    // The TNT of the fuse throws him six metres, wherever he holds the stick: north, straight at the first rock, to the left, to the right or at the lamps. And if he holds it north he has some metres left when he comes down.
    const fuse = course.box('The head of the fuse'), { x, z } = fuse.at(), first = course.pad('Nave 1').at();
    for (const [way, aim] of [['north', [0, -1]], ['at the first rock', [first.x - x, first.z - z]], ['to the left', [-1, 0]], ['to the right', [1, 0]], ['at the lamps', [1, -1]]]) { let lit = false, on = null;
      const ride = course.play(function* (b) { yield* b.to([x - .4, z + 5.4], { within: .5 }); yield* b.until(() => b.p.pos.z - z < 4.6, 'N', 100, 'the TNT'); yield* b.jump({ hold: 2, aim: 'N' });
        yield* b.until(() => { lit ||= fuse.crate.fuse !== undefined; return lit; }, 'N', 100, 'the fuse'); yield* b.until(() => b.p.grounded || b.p.vVel < 0 && b.p.pos.y < fuse.at().y + 1, () => b.stick(...aim), 200, 'the ground'); yield* b.until(() => b.p.grounded, null, 40, 'the ground'); on = course.surfaceUnder()?.name; if (b.p.pos.z < P.yard.n + 2.5) b.fail('comes down at the brink'); }, { from: 6, clock: 21, seconds: 20 });
      assert.ok(ride.ok && on === 'The yard', `the TNT of the fuse, the stick held ${way}: ${ride.ok ? `he comes down on ${on}` : tell(ride, [])}`); }
  }
  if (part === 'clock') for (const clock of from) for (const [name, start, way, brink, bars, far] of [['the drawbridge, past its TNT', 2, 'E', () => P.horn.e - course.p.pos.x < 5.6, 3, P.gateQuay], ['the long note', 9, 'N', () => course.p.pos.z - P.lantern.n < 1.4, 1, P.plankIn]]) {
    const ride = course.play(function* (b) {
      const p = b.p, on = b.want(way); yield* b.until(brink, () => on, 300, 'the brink'); for (let i = 0; i < 12; i++) yield { ...on, jump: true };
      for (let n = 0; n < bars; n++) { // (on the long note a Spin a beat, or the buffer at its end stops him)
        yield* b.until(() => p.state === 'grind', i => ({ ...on, grind: i % 8 > 2 }), 120, `bar ${n + 1}`);
        yield* b.until(() => p.state !== 'grind' || n < bars - 1 && b.toGo() < 2, i => ({ ...on, grind: true, spin: bars === 1 && i % 28 < 3 }), 500, 'its end');
        if (n < bars - 1) { for (let i = 0; i < 5; i++) yield { ...on, jump: true }; yield* b.until(() => p.state !== 'grind', () => on, 30, 'the hop'); }
      }
      yield* b.until(() => p.grounded && p.state === 'ride', () => on, 120, 'the far side');
    }, { from: start, clock, seconds: 20 });
    assert.ok(ride.ok && (way === 'E' ? ride.end.x > far.w - .3 : ride.end.z < far.s + .3), `${name}, the stick never let go, from ${clock.toFixed(1)} s: ${tell(ride, [])}`);
  }
  for (const q of list) {
    const rides = from.map(clock => course.play([q], { from: q.from, clock, seconds: 60, late: part === 'late' ? 4 : 0 }));
    for (const [k, ride] of rides.entries()) assert.ok(ride.ok, `${q.name} from ${from[k].toFixed(1)} s: ${tell(ride, [])}`);
    lines.push(`${q.id} ${median(rides.map(ride => ride.seconds)).toFixed(0)}`);
  }
  console.log(`PASS ${part === 'clock' ? 'clock: every phrase from eight points of it, the bars with a stick that is never let go, and the groove from everywhere' : 'late: every phrase with every button a fifteenth of a second late'} (${lines.join(', ')} s; ${((Date.now() - started) / 1000).toFixed(0)} s)`);
}, { exact: part === 'boxes' });
process.exit(0);
