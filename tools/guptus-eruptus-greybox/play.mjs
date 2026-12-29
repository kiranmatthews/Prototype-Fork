// Plays a level file with the real Player and Level in Node, at the fixed step, by stick and buttons alone.
//   node tools/guptus-eruptus-greybox/play.mjs [level.json] [--course=demo]     the legs of sections/ (or of another course folder)
//     --from=2 --to=4        from checkpoint 2 as far as checkpoint 4
//     --from=@131 --to=04:75 stations: @ counts from the start of the course, 04: from the start of that section. He is set down where
//                            the leg that holds the station begins
//     --leg=03               the legs of one section, or those with that text in their name, each from its own start
//     --restarts             every checkpoint in turn, from a standing start there to the next one
//     --late=3 / --early=3   every take-off and release that many frames late or early        --slow   stops before every jump
//     --keys                 eight directions only, as on a keyboard                          --clock=1.6   the level's clock when he starts
//     --sweep=8              the same run at 8 clock times spread over one bar (or --sweep=8,6.4 over 6.4 s)
//     --shaky=5              unsteady hands: every press a different number of frames wrong, up to 5 either way and mostly less
//     --tries=12             the same run 12 times, each with its own shaky hands and its own moment of the bar, and where it went wrong
//     --all                  the legs' way to every box and the crystal, which are then counted      --trial   with the stopwatch
//     --miss=02:19           stops trying at that station, and tells where that leaves him and what it costs
//     --hear                 what keeps the clock within his hearing on each leg, and how many of his moves fall on a knock
//     --trace / --trace=10   every move and catch, or also where he is every 10 frames        --record=take.json   a take the game can replay
//   node tools/guptus-eruptus-greybox/play.mjs level.json --stand               no legs: does he stand at the start and at every checkpoint?
// Without a file it builds the course and plays that. Stations printed for a leg are its section's own.
import { readFileSync, writeFileSync } from 'node:fs';
import { assemble, survey } from './course.mjs';
import { flags, openCourse } from './folder.mjs';
import { LEVEL_ID, bonusRoom, withGame } from './game.mjs';
import { DT, Run, choose, enter, legsOf, station } from './pilot.mjs';

const { file, has, text, num } = flags(), began = performance.now(), stand = has('stand');
const course = stand ? { modules: [], settings: {} } : await openCourse(text('course')), plan = stand ? null : survey(course.modules, course.settings), legs = stand ? [] : legsOf(plan, course.modules);
const data = file ? JSON.parse(readFileSync(file, 'utf8')) : assemble(course.modules, course.settings).level;
const blank = () => ({ moveX: 0, moveY: 0, consumeEdges() { for (const key of Object.keys(this)) if (/Pressed|Released/.test(key)) this[key] = false; } });
const tries = num('tries', 0), [turns, over] = (text('sweep', tries ? String(tries) : '1')).split(',').map(Number), options = { shaky: num('shaky', tries ? 5 : 0),  late: num('late', 0), early: num('early', 0), keys: has('keys'), slow: has('slow'), all: has('all'), trial: has('trial'), miss: station(plan, text('miss')), trace: has('trace') ? 1 : num('trace', 0) };
let failed = 0; const lost = new Map(), done = new Map();

await withGame(data, async env => {
  const { player: p, level: l, scene, CONST, game } = env, main = l.totalCrates - l.bonusCrateTotal, stations = plan ? l.checkpoints.map(c => plan.line.locate(c.spawnPos).s) : [];
  console.log(`${data.name}: ${data.components.length} parts, ${main} boxes, ${l.checkpoints.length} checkpoints; ready in ${((performance.now() - began) / 1000).toFixed(1)} s`);
  if (Math.abs(CONST.fixedStep - DT) > 1e-9) throw Error('The game no longer steps at 60 Hz');
  p.enterLevel(LEVEL_ID); p.rawInput = blank();
  const recorder = new game.replay.Recorder(), eye = { x: 0, z: -1, cursor: { s: -1 } };
  // The page turns its camera toward the lane at 3.5 a second, and the stick, the grips and the wall kicks read that heading.
  const look = snap => { const d = l.cameraDirAt(p.pos.x, p.pos.y, p.pos.z, eye.cursor) ?? { x: 0, z: -1 }, k = snap ? 1 : 3.5 * DT; eye.x += (d.x - eye.x) * k; eye.z += (d.z - eye.z) * k; const n = Math.hypot(eye.x, eye.z) || 1; eye.x /= n; eye.z /= n; const yaw = Math.round(Math.atan2(eye.x, eye.z) * 1e4) / 1e4; p.camDir.set(Math.sin(yaw), 0, Math.cos(yaw)); };
  const step = sample => {
    const input = Object.assign(blank(), sample); p.beginFixedStep(); look(p.state === 'dead'); recorder.record(input, p.camDir); p.rawInput = input;
    p.step(CONST.fixedStep, input, l); if (p.bailFeedback) recorder.recordBail(p.bailFeedback); l.update(CONST.fixedStep); p.flushLevelCrateRewards(l); p.commitRenderStep(l); input.consumeEdges();
  };
  const begin = start => { p.onTTFinish = v => { elapsed = v; }; elapsed = undefined; enter(plan, env, start); eye.cursor.s = -1; look(true); recorder.start(LEVEL_ID, true); };
  let elapsed;
  // A knock counts when it reaches him with a tenth of its strength or more: the game's own fall-off, from where he is.
  const heard = []; if (has('hear')) { const play = l.playNearbySound; l.playNearbySound = function (name, at, volume, rate, range) { const gain = Math.max(0, 1 - Math.hypot(at.x - p.pos.x, at.y - p.pos.y, at.z - p.pos.z) / range) ** 2; if (gain >= .1) heard.push({ clock: l.time, gain }); return play.call(this, name, at, volume, rate, range); }; }
  const listen = (k, clock) => {
    const from = clock + k.from * DT, to = from + (k.time ?? 0), all = heard.filter(h => h.clock >= from - .1 && h.clock <= to + .1), moves = k.marks.filter(m => !/^(land|catch)/.test(m.kind)), on = moves.filter(m => all.some(h => Math.abs(h.clock - m.clock) <= .12)).length;
    const times = [from, ...all.map(h => h.clock), to], quiet = Math.max(0, ...times.slice(1).map((v, i) => v - times[i])), loud = all.reduce((a, h) => a + h.gain, 0) / (all.length || 1);
    return `  hears ${`${k.leg.section.key} · ${k.leg.name}`.padEnd(36)} ${String(all.length).padStart(3)} knocks, ${(all.length / Math.max(.1, to - from) * plan.pulse.bar).toFixed(1)} a bar at ${Math.round(loud * 100)} %, silent for ${quiet.toFixed(1)} s at most, on ${on} of his ${moves.length} moves`;
  };
  const go = ({ name, legs: list, start, until, stop, whole, hint }, clock) => {
    begin({ ...start, clock }); const run = new Run(plan, env, { legs: list, options: { ...options, seed: Math.round(clock * 1000) + 1, until, stop }, log: t => console.log(t) }), cpu = performance.now(), track = [];
    for (let input; (input = run.input()) && run.frame < 54000;) { step(input); run.after(); if (text('track')) track.push([run.frame, ...p.pos.toArray().map(v => Math.round(v * 1e4) / 1e4), p.state]); if (run.done) break; }
    const short = run.failed || run.missedAt ? '' : until && !whole && run.checkpoint() !== until ? `the legs ran out before checkpoint ${until}` : whole && p.state !== 'finished' ? 'the legs ran out before the gate' : '', ok = !run.failed && !short; if (!ok) failed++; if (tries) { const { leg } = run.failed ?? {}, at = run.failed ? `${leg?.section.key} · ${leg?.name}: ${run.failed.move}: ${run.failed.why}` : short; if (!ok) lost.set(at, (lost.get(at) ?? 0) + 1); done.set(name.replace(/ \(clock.*/, ''), (done.get(name.replace(/ \(clock.*/, '')) ?? 0) + (ok ? 1 : 0)); if (!has('trace')) return; }
    console.log(`${ok ? 'PASS' : 'FAIL'} ${name}: ${run.time().toFixed(2)} s, ended at ${run.S.toFixed(1)} of ${plan.line.length.toFixed(0)} m, ${p.state === 'finished' ? 'through the gate, ' : ''}${run.boxes()} boxes${p.hasCrystal ? ', crystal' : ''}${elapsed ? `, stopwatch ${elapsed.toFixed(2)} s` : ''}  (${((performance.now() - cpu) / 1000).toFixed(1)} s to play)`);
    if (turns === 1 || !ok) console.log(run.report().replace(/^/gm, '  ')); if (short) console.log(`  ${short}`); if (hint && !ok) console.log(`  ${hint}`); for (const n of run.notes) console.log(`  ${n}`);
    if (has('hear')) console.log(run.out.map(k => listen(k, clock)).join('\n'));
    if (run.splits.length && turns === 1) console.log(`  checkpoints ${run.splits.map(k => `${k.cp} at ${k.time.toFixed(1)} s${k.jumped && start.at === undefined ? ' (out of turn)' : ''}`).join(', ')}`);
    if (options.all && whole && !start.cp && p.state === 'finished') { const left = l.crates.filter(c => c.alive && !c.metal && !c.metalBounce && !c.bang && !c.nitroBang); if (p.cratesBroken < main) failed++; console.log(`  ${p.cratesBroken} of ${main} boxes${left.length ? `; left: ${left.map(c => { const q = plan.line.locate(c.mesh.position); return `${q.s.toFixed(1)} m u ${q.u.toFixed(1)} up ${q.up.toFixed(1)}`; }).join(', ')}` : ''}; crystal ${p.hasCrystal ? 'taken' : 'NOT taken'}`); }
    if (text('record')) writeFileSync(text('record'), JSON.stringify(recorder.export())); if (text('track')) writeFileSync(text('track'), JSON.stringify(track));
  };
  if (stand) {
    for (let cp = 0; cp <= l.checkpoints.length; cp++) { begin({ cp }); const from = p.pos.clone(); for (let i = 0; i < 90; i++) step({ moveX: 0, moveY: 0 }); const ok = p.grounded && p.state === 'ride' && p.pos.distanceTo(from) < 1.5; if (!ok) failed++;
      console.log(`${ok ? 'PASS' : 'FAIL'} ${cp ? `checkpoint ${cp}` : 'start'} at ${from.toArray().map(v => v.toFixed(1)).join(', ')}: ${p.state}${p.grounded ? `, stands on ${p.surfaceName}` : ', in the air'}, moved ${p.pos.distanceTo(from).toFixed(2)} m`); } return;
  }
  for (let k = 0; k < turns; k++) { const clock = num('clock', 0) + k * (over || plan.pulse.bar) / turns; for (const test of choose(plan, legs, l, { text, has })) go({ ...test, name: `${test.name}${turns > 1 ? ` (clock ${clock.toFixed(2)})` : ''}` }, clock); }
}, { bonus: bonusRoom() });
if (tries) { for (const [name, n] of done) console.log(`${String(n).padStart(3)} of ${tries}  ${name}`); for (const [where, n] of [...lost].sort((a, b) => b[1] - a[1])) console.log(`     ${n} x  ${where}`); }
console.log(`${failed ? `${failed} FAILED` : 'All passed'} in ${((performance.now() - began) / 1000).toFixed(1)} s`); process.exit(failed ? 1 : 0);
