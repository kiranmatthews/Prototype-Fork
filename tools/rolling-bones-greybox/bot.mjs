// A scripted rider that runs Rolling Bones (Grey Box) with the real Player and Level, by input alone.
//   node tools/rolling-bones-greybox/bot.mjs [level.json] [--pipes] [--from=2236] [--to=2800] [--stop=1600,1700] [--kill=300,900] [--trace]
// Stations are metres along the road; he starts at 60. He follows the line, the jumps and the walk noted in sections/, so
// he stops matching once the JSON is edited by hand.
//   --pipes  ride up the walls of the two pipes for their boxes              --stop  bring him to a dead stop there
//   --kill   end his life there, to see where he starts again              --trace print where he is twice a second
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { withSkateRuntime, makeInput } from '../jungle-cup-harness.mjs';
import { buildCourse, SECTIONS } from './course.mjs';

const args = process.argv.slice(2), flag = name => args.includes(`--${name}`), list = name => (args.find(a => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? '').split(',').filter(Boolean).map(Number);
const file = args.find(a => !a.startsWith('--')) ?? fileURLToPath(new URL('../../src/levels/rolling-bones-greybox.json', import.meta.url)), data = JSON.parse(readFileSync(file, 'utf8'));
const [from] = list('from'), [to] = list('to'), stops = list('stop'), kills = list('kill'), pipes = flag('pipes');
const { plan, lineAt, c, ctx } = buildCourse(SECTIONS), radians = h => h * Math.PI / 180, clamp = (v, m) => Math.max(-m, Math.min(m, v));
const headless = /load|GLB|fetch|failed|procedural/i; for (const k of ['warn', 'error']) { const say = console[k]; console[k] = (...a) => { if (!headless.test(String(a[0]))) say(...a); }; }

await withSkateRuntime(async ({ server, scene, player: p, level: stock, CONST }) => {
  const { Level } = await server.ssrLoadModule('/src/level.ts'), Vector = p.pos.constructor, id = 'rolling-bones-greybox'; stock.dispose();
  const level = new Level(scene, { id, name: data.name, data }); level.update(0); scene.updateMatrixWorld(true); p.enterLevel?.(id); p.competitionMode = false; p.endlessDeaths = true;
  const h0 = from === undefined ? 0 : radians(plan.at(from).h); p.respawn(level, true, false, from === undefined ? undefined : { position: new Vector(...c.p(from, lineAt(from), .3)), heading: new Vector(Math.sin(h0), 0, -Math.cos(h0)) });
  const chase = level.boulder.course; if (from !== undefined) chase.reset(p.pos);
  const boxes = level.crates.filter(k => k.alive), acts = ctx.acts, walks = ctx.walks, dt = CONST.fixedStep, deaths = [], notes = [], gaps = {};
  const across = s => { const q = plan.at(s), h = radians(q.h); return (p.pos.x - q.x) * Math.cos(h) + (p.pos.z - q.z) * Math.sin(h); };
  const nearest = () => { let best = 1e9, at = 0; for (let s = 0; s <= plan.length; s += 3) { const q = plan.at(s), d = Math.hypot(q.x - p.pos.x, q.z - p.pos.z); if (d < best) { best = d; at = s; } } return at; };
  let s = from ?? 60, frame = 0, held = {}, act = acts.findIndex(k => k.s >= s), run = {}, still = 0, stopped = 0, killed = 0, down = false, finished = false; const time = () => `${(frame * dt).toFixed(1)} s`;

  /** On the board: steer for the line a short way ahead, hold Jump for speed, and let go of it where the section says so. */
  const ride = u => {
    const ahead = Math.max(5, Math.max(8, p.speed) * .55), stick = clamp((lineAt(s + ahead) - u) / ahead * 1.725, .9), go = { x: -stick, y: -Math.sqrt(Math.max(.05, 1 - stick * stick)), jump: true };
    if (!p.grounded && p.state === 'air') Object.assign(go, { x: 0, y: -1 });
    const pipe = pipes && (ctx.pipes ?? []).find(k => s > k.s0 && s < k.s0 + (k.stay ?? 88)); // up the painted line, off the coping, and back down the wall
    if (pipe && s < pipe.s0 + 30) { if (pipe.pop && !run[pipe.s0] && s >= pipe.s0 + pipe.pop) { run[pipe.s0] = true; run.letGo = frame + 7; } if (!p.vertAir) Object.assign(go, { x: -pipe.side * Math.sin(radians(38)), y: -Math.cos(radians(38)) }); } else if (pipe && Math.abs(u) > 6) Object.assign(go, { x: 0, y: -1 });
    while (act >= 0 && act < acts.length && s >= acts[act].s) { const k = acts[act++]; if (k.kind === 'ollie') run.letGo = frame + 7; if (k.kind === 'double') { run.letGo = frame + 7; run.second = frame + (k.after ?? 22); } if (k.kind === 'spin') run.spin = frame + 80; if (k.kind === 'grind') run.grind = frame + (k.frames ?? 40); if (k.kind === 'coast') run.coast = frame + (k.frames ?? 30); }
    if (frame < (run.letGo ?? 0) || frame < (run.coast ?? 0)) go.jump = false; if (frame >= run.second && frame < run.second + 5) go.jump = true;
    if (frame < (run.spin ?? 0)) Object.assign(go, { jump: false, spin: frame % 12 < 5 }); go.grind = frame < (run.grind ?? 0);
    if (still > 30 && s > 90) Object.assign(go, { jump: false, spin: frame % 14 < 5 }); // boxes in the way
    return go;
  };
  /** On foot in the house: walk right, and do what its list says. A jump on foot leaves the ground when Jump is let go. */
  const walk = () => {
    const go = { x: 1, y: 0 }; run.w ??= Math.max(0, walks.findIndex(k => k.s >= s - 1)); while (run.w < walks.length && ['jump', 'spin'].includes(walks[run.w].kind) && s > walks[run.w].s + 2.5) run.w++;
    const k = walks[run.w], done = what => { run.w++; if (what) notes.push(`${time()} waited ${((run.waited ?? 0) * dt).toFixed(1)} s for ${what}`); run.waited = 0; };
    if (k && s >= k.s - .1) {
      if (k.kind === 'jump' && p.grounded && (run.jump ?? -1) < frame) { run.jump = frame + (k.hold ?? 2); run.standing = p.speed < 1.5; if (k.double) run.twice = run.jump + k.double; done(); }
      else if (k.kind === 'spin') { run.whirl = frame + (k.frames ?? 26); done(); }
      else if (k.kind === 'wait') { run.waited = (run.waited ?? 0) + 1; if (k.until(level, p)) done(k.what); else go.x = s > k.s + .5 ? -.45 : 0; }
      else if (k.kind === 'board') { run.waited = (run.waited ?? 0) + 1; const deck = k.deck(level, p); if (deck) { run.deck = deck; run.jump = frame + 2; done(k.what); } else go.x = s > k.s + .35 ? -.45 : s < k.s - .2 ? .6 : 0; }
      else if (k.kind === 'do') { const own = k.run(level, p, run.doing = (run.doing ?? -1) + 1, s - (k.s - k.x)); if (own) { run.blocked = 0; return { x: own.moveX ?? 0, y: own.moveY ?? 0, jump: own.jumpHeld }; } run.doing = -1; done(); }
      else if (k.kind === 'ride') { if (k.until(level, p)) { run.jump = frame + 4; done(); } else if (run.deck) { const d = run.deck.mesh.position.x - p.pos.x; go.x = Math.abs(d) < .3 ? 0 : clamp(d * .8, 1); } }
    }
    run.blocked = p.speed < 1 && go.x === 1 && p.grounded ? (run.blocked ?? 0) + 1 : 0; if (run.blocked > 12 && !(run.whirl >= frame)) run.whirl = frame + 20; // a box in the way
    if (run.jump >= frame) { go.jump = true; if (run.standing) go.x = 0; } else go.jump = frame >= run.twice && frame < run.twice + 3; if (run.whirl >= frame) go.spin = frame % 14 < 5; return go;
  };
  const press = go => { const key = (k, v) => ({ [`${k}Held`]: !!v, [`${k}Pressed`]: !!v && !held[k], [`${k}Released`]: !v && !!held[k] }); const input = makeInput({ moveX: Math.round(go.x * 100) / 100, moveY: Math.round(go.y * 100) / 100, ...key('jump', go.jump), ...key('spin', go.spin), ...key('grind', go.grind) }); held = go;
    p.rawInput = input; p.step(dt, input, level); level.update(dt); p.flushLevelCrateRewards?.(level); p.commitRenderStep?.(level); input.consumeEdges(); frame++; };

  while (frame < 30000) {
    if (p.state === 'dead') { if (!down) { down = true; deaths.push(`${time()} at ${s.toFixed(0)}`); } press({ x: 0, y: 0 }); continue; }
    if (down) { down = false; s = nearest(); run = {}; still = 0; act = acts.findIndex(k => k.s >= s); notes.push(`${time()} starts again at ${s.toFixed(0)}`); }
    s = plan.station(p.pos.x, p.pos.z, s); if (level.finished || p.state === 'finished') { finished = true; break; } if (to !== undefined && s > to) { finished = true; break; }
    if (s >= stops[stopped]) { stopped++; p.speed = 0; run.halt = frame + 8; } if (s >= kills[killed]) { killed++; p.die('contact'); continue; }
    const side = level.zoneAt(p.pos.x, p.pos.z)?.dir === 'E', onFoot = side && ctx.onFoot.some(([a, b]) => s >= a && s < b);
    press(frame < (run.halt ?? 0) ? { x: 0, y: 0 } : onFoot ? walk() : side ? { ...ride(0), x: 1, y: 0 } : ride(across(s)));
    const gap = chase.playerProgress - chase.progress; if (chase.actors[chase.stage].phase === 'chasing' && gap > 0 && gap < (gaps[chase.stage]?.[0] ?? 1e9)) gaps[chase.stage] = [gap, s];
    if (flag('trace') && frame % 30 === 0) console.log(`${time().padStart(8)}  ${s.toFixed(0).padStart(5)}  ${across(s).toFixed(1).padStart(5)} across  ${p.speed.toFixed(0).padStart(3)} m/s  ${p.state}${p.grounded ? '' : ', in the air'}${p.isBailing ? ', thrown' : ''}`);
    still = Math.abs(p.speed) < 1.5 ? still + 1 : 0; if (still > (side || s < 70 || s > 2800 ? 900 : 240)) { notes.push(`${time()} stuck at ${s.toFixed(1)}`); break; }
  }
  console.log(`${finished ? 'came through' : 'did NOT come through'} in ${time()}, last at ${s.toFixed(0)} m; ${boxes.filter(k => !k.alive).length} of ${boxes.length} boxes; deaths: ${deaths.join(', ') || 'none'}`);
  console.log(`closest the boulder came: ${Object.entries(gaps).map(([k, [g, at]]) => `chase ${k} ${g.toFixed(0)} m at ${at.toFixed(0)}`).join(', ') || 'no chase'}`); if (notes.length) console.log(notes.join('\n'));
  if (!finished || deaths.length > kills.length) process.exitCode = 1;
});
