// Rides the course with the real Player and Level in Node, at the fixed step, by stick and buttons alone.
//   node tools/guptus-eruptus-greybox/play.mjs                    from the first step to the gate, with the beats between its accents
//     --from=03 --to=05       those scenes, from the checkpoint of the first          --all     every box of them
//     --late=8 / --late=-5    every press that many steps late or early                --shaky=7 --tries=16   sixteen rides with unsteady hands, and where they went wrong
//     --rounds=8              the ride begun at eight points of ten beats               --restarts   from every checkpoint, each to the end of its scene
//     --trial                 with the stopwatch                                        --stand      does he stand (or hang) still at every checkpoint?
//     --trace, --trace=6      every event, or also where he is every six steps          --record=take.json   a take the game can replay
//     --fruit                  writes the folder's fruit.json from this ride: a fruit to every half beat he is in the air, on his own line
//     --verses=folder         another folder of scenes than verses/                     --level=file.json    that level file instead of a fresh build
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { assemble } from './course.mjs';
import { flags, hangFruit, openVerses, sceneOf } from './folder.mjs';
import { LEVEL_ID, bonusRoom, withGame } from './game.mjs';
import { DT } from './hands.mjs';
import { Run, enter } from './run.mjs';

const { has, text, num } = flags(), began = performance.now(), scenes = (await openVerses(text('verses'))).map(k => has('fruit') ? { ...k, fruit: undefined } : k), built = assemble(scenes), { plan } = built, data = text('level') ? JSON.parse(readFileSync(path.resolve(text('level')), 'utf8')) : built.level;
const asked = sceneOf(plan, text('from'), 0), to = sceneOf(plan, text('to'), text('from') && !text('to') ? asked : plan.scenes.length - 1), from = plan.scenes.findLastIndex((k, i) => i <= asked && (k.cps || !i)) /* (a scene without a checkpoint is ridden from the one before it) */, seconds = v => `${v.toFixed(2)} s`; let failed = 0;
await withGame(data, async env => {
  const { player: p, level: l, CONST, game } = env, blank = () => ({ consumeEdges() { for (const k of Object.keys(this)) if (/Pressed|Released/.test(k)) this[k] = false; } }), recorder = new game.replay.Recorder(), hips = p.animationRig?.jointsById.get('hips')?.node, belt = hips?.position.clone();
  console.log(`${data.components.length} parts, ${l.totalCrates - l.bonusCrateTotal} boxes, ${l.checkpoints.length} checkpoints, ${plan.scenes.length} scenes, ${plan.top.x.toFixed(0)} m long and ${plan.top.y.toFixed(0)} m high to the kite; ready in ${((performance.now() - began) / 1000).toFixed(1)} s`);
  if (l.checkpoints.length !== plan.cps) throw Error(`the plan knows ${plan.cps} checkpoints, the level ${l.checkpoints.length}`); p.enterLevel(LEVEL_ID); const eye = { x: 0, z: -1 };
  const step = pad => { // (the camera looks north all the time but under the kite, where it follows the line)
    const input = Object.assign(blank(), pad); if (hips) hips.position.copy(belt); p.beginFixedStep(); const h = p.kiteTowing && plan.path ? plan.path.at(plan.path.locate(p.pos).s).h : 0; eye.x += (Math.sin(h) - eye.x) * .06; eye.z += (-Math.cos(h) - eye.z) * .06; const n = Math.hypot(eye.x, eye.z); p.camDir.set(eye.x / n, 0, eye.z / n);
    recorder.record(input, p.camDir); p.rawInput = input; p.step(CONST.fixedStep, input, l); if (p.bailFeedback) recorder.recordBail(p.bailFeedback); l.update(CONST.fixedStep); p.flushLevelCrateRewards(l); p.commitRenderStep(l); input.consumeEdges(); };
  const ride = (how, start = {}) => { if (hips) belt.copy(hips.position); enter(env, plan, { scene: how.from, cp: how.cp ?? 0, ...start }); recorder.start(LEVEL_ID, true); const run = new Run(env, plan, { log: console.log, ...how }); for (let pad; (pad = run.input());) { step(pad); run.after(); if (run.frame > 60 * 420) { run.end('seven minutes and no end'); break; } } if (run.failed) failed++; return run; };
  const say = (run, name) => `${run.failed ? 'FAIL' : 'PASS'} ${name}: ${seconds(run.time())}${p.state === 'finished' ? ', through the gate' : ''}, ${run.boxes()} boxes${p.hasCrystal ? ', the crystal' : ''}${run.failed ? `; ${run.failed.why}, at ${run.failed.where}` : ''}`;
  const options = { all: has('all'), late: num('late', 0), shaky: num('shaky', num('tries') ? 7 : 0) };
  if (has('stand')) { for (let i = 0; i < plan.scenes.length; i++) if (plan.scenes[i].cps || !i) for (let cp = 0; cp < Math.max(1, plan.scenes[i].cps); cp++) { if (!i && !cp && plan.scenes[0].cps) { /* the start */ } enter(env, plan, { scene: i, cp }); const at = p.pos.clone(); for (let k = 0; k < 100; k++) step({ moveX: 0, moveY: 0 }); const ok = p.state !== 'dead' && p.pos.distanceTo(at) < 1.6; if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${plan.scenes[i].key} ${cp || !i ? `(${cp})` : ''}: ${p.state}${p.grounded ? ` on ${p.surfaceName ?? 'the floor'}` : p.kiteTowing ? ', under the kite' : ', in the air'}, moved ${p.pos.distanceTo(at).toFixed(2)} m`); } return; }
  if (has('restarts')) { for (let i = from; i <= (text('to') || !text('from') ? to : plan.scenes.length - 1); i++) if (plan.scenes[i].cps || !i) for (let cp = 0; cp < Math.max(1, plan.scenes[i].cps); cp++) { const last = plan.scenes.findIndex((k, j) => j > i && k.cps), run = ride({ ...options, from: i, to: (last < 0 ? plan.scenes.length : last) - 1, cp }); /* (a scene without a checkpoint is ridden with the one before it) */ console.log(say(run, `${plan.scenes[i].key}${cp ? `, checkpoint ${cp + 1}` : ''}`)); } return; }
  if (num('tries') || num('rounds')) {
    const n = num('tries', num('rounds')), lost = new Map(); let ok = 0; for (let k = 0; k < n; k++) { const run = ride({ ...options, from, to, seed: k + 1 }, { clock: num('rounds') ? k * 10 * 28 / 60 / n : k * .37 }); if (!run.failed) ok++; else { const at = `${run.failed.key}: ${run.failed.why}`; lost.set(at, (lost.get(at) ?? 0) + 1); if (has('trace')) console.log(say(run, `try ${k + 1}`)); } }
    failed = 0; console.log(`${ok} of ${n} came through${num('tries') ? ` with hands up to ${options.shaky} steps off` : ''}`); for (const [at, k] of [...lost].sort((a, b) => b[1] - a[1])) console.log(`   ${k} x  ${at}`); return;
  }
  const run = ride({ ...options, from, to, trial: has('trial'), trace: has('trace') ? 1 : num('trace', 0) }, { clock: num('clock', 0) }); console.log(run.report({ beats: !has('quiet') })); if (has('trial')) console.log(run.p.ttTime ? `The stopwatch shows ${run.p.ttTime.toFixed(2)} s` : 'He never took the stopwatch'); console.log(say(run, from || to < plan.scenes.length - 1 ? `${plan.scenes[from].key} to ${plan.scenes[to].key}` : 'the whole course'));
  if (options.all) { const left = l.crates.filter(c => c.alive && !c.metal && !c.metalBounce && !c.bang && !c.nitroBang), near = plan.scenes.slice(from, to + 1), of = c => near.find(k => k.kite ? false : c.mesh.position.x >= k.x0 && c.mesh.position.x < k.x1 && Math.abs(c.mesh.position.z - k.z0) < 6); const mine = left.map(c => [c, of(c)]).filter(([, k]) => k); if (mine.length) console.log(`  left standing: ${mine.map(([c, k]) => `${k.key} ${(c.mesh.position.x - k.x0).toFixed(1)}, ${(c.mesh.position.y - k.y0).toFixed(1)}`).join('; ')}`); }
  if (has('fruit') && !run.failed) { const hung = run.fruit(); console.log(`${Object.values(hung).flat().length} fruit on his way, in ${hangFruit(scenes, hung, text('verses'))}`); }
  if (text('record')) writeFileSync(text('record'), JSON.stringify(recorder.export()));
}, { bonus: bonusRoom() });
console.log(`${failed ? 'FAILED' : 'Done'} in ${((performance.now() - began) / 1000).toFixed(1)} s`); process.exit(failed ? 1 : 0);
