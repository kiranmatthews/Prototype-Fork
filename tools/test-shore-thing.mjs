// Shore Thing, the first level anybody plays: the REAL Level and Player with the friend's real head beside them (src/coach). What
// is measured is whether somebody who has never held a pad is told the right thing at the right time, and gets to the end.
//
//   node tools/test-shore-thing.mjs            (npm run check:shore-thing)
//
// What is asserted:
//   · THE DATA: it survives the same normaliser an imported level does; one gate, one board to fetch, one crab, checkpoints all along, no
//     gem and no crystal; it is seen from the side between the two corners; what a lesson is about stands where the lesson thinks it does;
//   · THE WORDS: every line that is used is written and every line that is written is used; captions fit; all are translated;
//     every line is recorded for every kind of controls, and the files are there;
//   · THE RUN: somebody who has played before runs, jumps and rides from the spawn to the gate in one go and without a fall. Every
//     request is over before the place it is about, he is not told again what he has just done, and by the end he has done all of it:
//     two taps, a slam, a ride, a jump off the board, a grind, a transfer, a flip and a grab. The ground that is drawn is never above
//     his feet (what he walks on is another one). Coming back another day he gets the story and the cheers, and no explanations;
//   · MISTAKES: each of the usual ones is played, one at a time, and the first thing said to it is the one that helps;
//   · THE STUBBORN: whoever only ever pushes the stick, and whoever only ever hammers Jump, gets to the gate all the same: the
//     friend offers, presses the button for them, and shows it if that is not enough;
//   · NEWCOMERS: whoever has never played and does what he says, clumsily and to the letter, gets there by themselves;
//   · THE EDGES: from every corner of the beach and of the garden, whatever way the stick is held, nobody is squeezed out through the side.
// And in all of it: nobody loses a life, and he never says one thing into another.
//
// The parts run side by side; the name of one runs it alone, and `mistakes grab` only those with that word in them, with all that is said.
// (`stubborn hammers` and `newcomers 3` do the same.)
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { withSkateRuntime } from './jungle-cup-harness.mjs';
import { newcomer } from './shore-thing-newcomer.mjs';
import { coachModules, every, runner, visit } from './shore-thing-visit.mjs';

const PARTS = ['run', 'mistakes', 'stubborn', 'newcomers', 'edges'], part = process.argv[2], only = process.argv[3], started = Date.now();
if (!part) {
  const run = name => new Promise(done => spawn(process.execPath, [fileURLToPath(import.meta.url), name], { stdio: 'inherit' }).on('exit', code => done(code ?? 1)));
  process.exit(Math.max(...await Promise.all(PARTS.map(run))));
}
const took = () => `${((Date.now() - started) / 1000).toFixed(0)} s`;

await withSkateRuntime(async ({ THREE, server, scene, player: p, level: stock, CONST }) => {
  const { Level, findLevel, normalizeCustomLevelData } = await server.ssrLoadModule('/src/level.ts');
  const C = await coachModules(server), { course, LINES, SCRIPT } = C, { SHORE: S, BEACH: B, GARDEN: A, LINE, HIGH } = course;
  stock.dispose(); p.competitionMode = false;
  const entry = findLevel('shore-thing'); assert.ok(entry?.data, 'Shore Thing is a registered, data-built level');
  const level = new Level(scene, entry); level.update(0); scene.updateMatrixWorld(true); p.enterLevel?.('shore-thing');
  const runtime = { coach: C, level, player: p, THREE, dt: CONST.fixedStep }, v = visit(runtime);
  /** How far along the way something is: up the beach, along the shore (the way in from the cave on is twenty metres longer), down the garden. */
  const along = (x, y = HIGH, z = LINE) => C.place(new THREE.Vector3(x, y, z)).at, down = d => along(A.x, 0, LINE - d);
  const floor = d => A.y[d > A.last ? 5 : d > A.steps ? 4 : A.ramps.filter(end => d > end).length];
  const clean = (who, w = v) => { assert.deepEqual(w.cut(), [], `${who}: he never says one thing into another`); assert.equal(p.totalDeaths, 0, `${who}: nobody loses a life`); };
  await ({ run, mistakes, stubborn, newcomers, edges })[part]();

  async function run() {
    // ---- the data --------------------------------------------------------------------------------------------------
    const { data } = entry, parts = data.components, all = (t, test = () => true) => parts.filter(c => c.t === t && test(c));
    const back = normalizeCustomLevelData(JSON.parse(JSON.stringify(data)));
    assert.ok(back, 'the level data passes the import normaliser'); assert.equal(back.components.length, parts.length, '...with every part of it');
    assert.equal(all('gate').length, 1, 'one finish gate'); assert.ok(all('checkpoint').length + level.checkpoints.length > 4, 'checkpoints all along');
    assert.equal(all('crystal').length, 0, 'no crystal: there is enough to learn'); assert.equal(data.gentle, true, 'it is a gentle level');
    assert.ok(level.lostBoard?.waiting, 'the board waits to be found');
    assert.ok(all('zone', c => c.sideOn).length > 0, 'between the two corners it is seen from the side');
    for (const kind of ['nitro', 'tnt', 'hazard', 'spikes']) assert.equal(parts.filter(c => c.t === kind || c.kind === kind).length, 0, `nothing on it hurts: no ${kind}`);
    const foes = all('enemy'); assert.equal(foes.length, 1, 'one crab'); assert.ok(Math.abs(foes[0].p[2] + B.crab) < 1, '...where he says it is');
    const crates = [...level.crates, ...level.checkpoints].map(c => c.pos ?? c.mesh?.position).filter(Boolean), near = (x, z, what) => assert.ok(crates.some(q => Math.hypot(q.x - x, q.z - z) < 2.4), `${what}: there is a box there`);
    near(0, -B.boxes, 'the first boxes'); near(0, -B.stop, 'the checkpoint'); near(S.lid, LINE, 'the lid'); near(S.piles[0], LINE, 'the stacks to ride through'); near((S.rock[0] + S.rock[1]) / 2, LINE, 'the bet');
    for (const [i, d] of A.piles.entries()) near(A.x + (i ? 2.6 : -2.6), LINE - d, 'the boxes in the garden');

    // ---- the words -------------------------------------------------------------------------------------------------
    const LANGUAGES = ['ja', 'fr', 'de', 'es', 'pt-BR', 'ko', 'zh-Hans'], FAMILIES = ['keys', 'xbox', 'ps', 'switch', 'touch'];
    const script = ['shore-thing', 'shore-thing-moves', 'shore-thing-garden'].map(name => readFileSync(new URL(`../src/coach/${name}.ts`, import.meta.url), 'utf8')).join('\n');
    const used = new Set([...script.matchAll(/'([a-z]+\d?(?:\.[a-z0-9]+)?)'/g)].map(m => m[1]));
    for (const [id, line] of Object.entries(LINES)) {
      assert.ok(used.has(id), `"${id}" is said somewhere`);
      for (const family of FAMILIES) {
        const words = C.spoken(line, family); assert.ok(words.length <= 60, `"${id}" fits the caption (${words.length}: ${words})`); assert.ok(!/[{}]/.test(words), `"${id}": every button in it has a name`);
        const clip = C.clipName(id, line, family), seconds = C.RECORDINGS[clip], file = new URL(`../public/voice/shore-thing/${clip}.m4a`, import.meta.url);
        assert.ok(seconds > .2 && seconds < 5, `"${clip}" is recorded, and no longer than a breath (${seconds})`); assert.ok(existsSync(file) && statSync(file).size > 1500, `...and ${clip}.m4a is there`);
      }
      for (const language of LANGUAGES) for (const family of FAMILIES) {
        const words = C.wording(line, family, language); assert.ok(line.translations?.[language], `"${id}" is translated: ${language}`);
        assert.deepEqual([...words.matchAll(/\{\w+\}/g)].map(m => m[0]).sort(), [...C.wording(line, family).matchAll(/\{\w+\}/g)].map(m => m[0]).sort(), `"${id}" (${language}, ${family}): the same buttons`);
      }
    }
    for (const id of used) assert.ok(!id.includes('.') || id in LINES, `"${id}" is asked for and written`);
    // ---- a page that may not sound before it is touched ------------------------------------------------------------
    const { sfx } = await server.ssrLoadModule('/src/audio.ts'), ctx = { state: 'suspended', currentTime: 0 };
    Object.defineProperty(sfx, 'voice', { configurable: true, get: () => ({ ctx, bus: null, volume: 1 }) });
    const opened = () => { const heard = [], voice = new C.CoachVoice(id => ({ file: null, seconds: 2 }), '', id => { if (id) heard.push(id); }), go = (seconds, looking) => { for (let t = 0; t < seconds; t += .05) voice.update(.05, false, looking); return heard.join(' '); };
      voice.say('hello', { priority: 0, ttl: .5 }); voice.say('run.ask', { priority: 3, ttl: 5 }); return go; };
    ctx.state = 'suspended'; let go = opened(); assert.equal(go(12, true), '', 'his first words wait for the first touch'); ctx.state = 'running'; assert.equal(go(5, false), 'hello run.ask', '...and then he says hello before he says what to do');
    ctx.state = 'suspended'; go = opened(); assert.equal(go(5, false), 'hello run.ask', 'a page that stays silent gets the captions as soon as it is played'); go = opened(); assert.equal(go(26, true), 'hello run.ask', '...and in the end also when nobody touches it');
    delete sfx.voice;
    for (const loading of [0, 12]) { v.fromStart(); for (let t = 0; t < loading; t += .1) v.brain.mouth.update(.1, false); v.play(() => ({}), 9); assert.deepEqual(v.lines.slice(0, 2).map(l => l.id), ['hello', 'run.ask'], `whoever waits at the start is greeted, and then told how to walk (${loading} s of loading)`); clean('waiting at the start'); }
    console.log(`  the data and ${Object.keys(LINES).length} lines are in order (${took()})`);

    // ---- the run ---------------------------------------------------------------------------------------------------
    /** Where what he asks for is wanted, and by how many seconds the words are over before that (from the side, before a wall, they may still be going). */
    const SPOTS = { 'spin.ask': [B.boxes - 2, .4], 'crab.ask': [B.crab - 3, .6], 'hop.ask': [B.log - 2.2, .5], 'double.ask': [along(S.fence - .5), -.8], 'grind.ask': [along(S.log[0], S.topY), .4], 'grind.more': [along(S.log2[0], S.midY), .4],
      'eject.ask': [along(S.high - 9, S.lowY), .8], 'flip.ask': [down(A.ramps[1] - 12), .3], 'grab.ask': [down(A.ramps[2] - 12), .5], 'steps.ask': [down(A.rails[0]), .5], 'pools.ask': [down(A.pools[0]), .1], 'last.ask': [down(A.last - 12), .3] };
    const passed = {}, hands = runner(C); v.fromStart();
    const { beach, garden, land } = await server.ssrLoadModule('/src/levels/shore-thing-land.ts'), sunk = { by: 0 }; let slams = 0, slamming = false;
    const look = () => { const { x, y, z } = p.pos, d = LINE - z; if (x > S.lip - .5 && x < S.out + .5 || x > 846 && d > A.pools[0] - 1.5 && d < A.pools[2] + .7) return; // (nothing is drawn over the pools)
      const by = (x > 846 ? garden(x - A.x, d) : x > 14 ? land(x, -d) : beach(x, z)) - y; if (by > sunk.by) Object.assign(sunk, { by, x, y, z }); };
    v.play(w => { look(); if (p.slamActive && !slamming) slams++; slamming = p.slamActive; for (const [id, [spot]] of Object.entries(SPOTS)) if (passed[id] === undefined && v.at >= spot) passed[id] = v.real; return hands(w); }, 260);
    assert.equal(p.state, 'finished', `one go from the spawn to the gate (${v.at.toFixed(0)} m, ${p.state})`); clean('the run'); assert.ok(sunk.by < .2, `he never walks inside the ground that is drawn: ${JSON.stringify(sunk)}`);
    p.gemEarned = true; assert.equal(p.gemEarned, false, 'there is no gem to be had, whatever is broken on the way');
    const seconds = v.t - v.start; assert.ok(seconds > 140 && seconds < 215, `...in ${seconds.toFixed(0)} s`); assert.equal(v.driven, 0, '...all by themselves');
    const spare = id => { const line = v.lines.find(l => l.id === id); assert.ok(line, `"${id}" is said`); return passed[id] - line.real - line.long; };
    assert.deepEqual(Object.entries(SPOTS).filter(([id, [, wanted]]) => !(spare(id) > wanted)).map(([id]) => `${id} ${spare(id).toFixed(2)}`), [], 'every request is over in time before its place');
    assert.deepEqual(v.faults, [], 'whoever does it right is not corrected');
    const h = v.brain.hands; for (const [what, n] of Object.entries({ jumps: 8, doubles: 1, spins: 3, mounts: 3, grinds: 3, transfers: 2, leaps: 3, flips: 1, grabs: 1 })) assert.ok(h[what] >= n, `${what}: ${h[what]}`); assert.ok(slams >= 2, `slams: ${slams}`);
    for (const id of v.lines.map(l => l.id)) assert.ok(!/nudge|bump/.test(id), `nobody has to be told twice: ${id}`);
    const story = ['hello', 'story.pool', 'view', 'spine.yes', 'top.ocean', 'pools.yes', 'cove.waves', 'cove.end'], told = v.lines.length; for (const id of [...story, 'crab.yes', 'eject.yes', 'trick.ways', 'last.yes']) assert.ok(v.said(id), `it is told: ${id}`);
    console.log(`  the run: ${seconds.toFixed(0)} s, ${v.lines.length} lines, ${Object.keys(SPOTS).map(id => `${id} ${spare(id).toFixed(1)}`).join(' · ')} s to spare (${took()})`);

    const w = visit(runtime, { done: true }); w.fromStart(); w.play(runner(C), 260);
    assert.equal(p.state, 'finished', 'the same for somebody who comes back'); clean('the same for somebody who comes back', w);
    const asks = SCRIPT.lessons.flatMap(l => Array.isArray(l.ask) ? l.ask : []), heard = w.lines.map(l => l.id);
    assert.deepEqual(heard.filter(id => asks.includes(id) || /nudge|\.ask$/.test(id)), [], 'whoever has been here before is explained nothing'); for (const id of ['again', 'view', 'spine.yes', 'top.ocean', 'cove.waves', 'cove.end']) assert.ok(w.said(id), `...but the story is still told: ${id}`);
    assert.ok(heard.length < told, `...and he talks less (${heard.length} lines, not ${told})`);
    console.log(`  the same for somebody who comes back: ${heard.join(', ')} (${took()})`);
  }

  async function mistakes() {
    const UP = { moveY: 1 }, RIGHT = { moveX: 1 }, up = z => [0, (z > B.steps[2] ? 3 : z > B.steps[1] ? 2 : z > B.steps[0] ? 1 : 0) * course.STEP + (z > B.ledge ? B.ledgeY : 0), -z], shore = (x, y = HIGH) => [x, y, LINE], garden = d => [A.x, floor(d), LINE - d];
    /** On the board first, and then what they do on it. */
    const on = (then, way = RIGHT) => { let rode = false; return w => rode || (rode = p.freeSkate) ? then(w) : { ...way, jumpHeld: true }; };
    /** At a place, once: true for `long` seconds from the moment they get there. */
    const once = (there, long = .1) => { let since; return () => { if (there()) since ??= v.t; return since !== undefined && v.t - since < long; }; };
    const depth = () => LINE - p.pos.z, sail = (S.sail[0] + S.sail[1]) / 2, skater = { knows: ['mounts', 'jumps', 'leaps'] };
    /** Off the second ramp with Jump held up to the top of it, and then something in the air. */
    const flight = then => on(w => ({ ...UP, jumpHeld: depth() > A.ramps[1] - 22 && depth() < A.ramps[1] - .6, ...(p.state === 'air' && depth() > A.ramps[1] ? then(w) : {}) }), UP);
    /** Onto the trampoline, and down on it with Grab. */
    const slammed = then => { const hop = once(() => p.pos.x > S.sail[0] - 1.2), hit = once(() => p.state === 'air' && p.pos.x > S.sail[0] + .3 && p.vVel < 3, .15); return w => p.pos.y > S.sailY + 4.5 || v.said('sail.steer') ? then(w) : { moveX: p.pos.x < sail ? 1 : 0, jumpHeld: hop(), grabHeld: hit() }; };
    /** [what they do, where from, what is known or in hand, the hands, how long, what has to be said to it, and what may be said before that: the request itself, put another way] */
    const CASES = [
      ['nobody moves', up(0), { board: false }, () => ({}), 12, ['run.ask', 'run.nudge']],
      ['spins too far away', up(B.boxes - 16), { board: false }, w => ({ moveY: p.pos.z > -B.boxes + 5 ? 1 : 0, spinHeld: p.pos.z < -B.boxes + 7 && every(w, 1.5) }), 8, ['spin.close']],
      ['walks into the boxes', up(B.boxes - 18), { board: false }, () => UP, 9, ['spin.bump']],
      ['tries another button', up(B.boxes - 16), { board: false }, w => ({ moveY: p.pos.z > -B.boxes + 3 ? 1 : 0, grindHeld: every(w, 1.5) }), 8, ['spin.button']],
      ['walks into the crab', up(B.crab - 14), { board: false }, () => UP, 6, ['crab.bump']],
      ['walks into the log', up(B.log - 14), { board: false }, () => UP, 6, ['hop.bump']],
      ['jumps on the spot', up(B.log - 3), { board: false }, w => ({ jumpHeld: every(w, 1.4) }), 6, ['jump.move']],
      ['holds Jump and waits', up(B.log - 12), { board: false }, () => ({ ...UP, jumpHeld: true }), 5, ['jump.letgo']],
      ['keeps going up at the corner', up(B.court + 2), { board: false }, () => UP, 8, ['turn.right']],
      ['one jump at the wall', shore(S.fence - 26), { board: false }, w => ({ ...RIGHT, jumpHeld: p.pos.x > S.fence - 1.8 && every(w, 2.4) }), 9, ['double.one', 'double.tall', 'double.nudge']],
      ['holds the second jump', shore(S.fence - 26), { board: false }, () => ({ ...RIGHT, jumpHeld: p.pos.x > S.fence - 1.9 && p.pos.x < S.fence - 1 || p.state === 'air' && p.pos.y > HIGH + 1.4 }), 7, ['double.quick']],
      ['Grab on the ground', shore(S.lid - 3), { board: false }, w => ({ moveX: p.pos.x < S.lid ? 1 : 0, grabHeld: p.pos.x > S.lid - .3 && every(w, 1.6, .15) }), 7, ['slam.air']],
      ['jumps on the lid, no Grab', shore(S.lid - 3), { board: false }, w => ({ moveX: p.pos.x < S.lid ? 1 : 0, jumpHeld: p.pos.x > S.lid - .5 && every(w, 2.2) }), 10, ['slam.now']],
      ['slams beside it', shore(S.lid - 5), { board: false }, w => ({ jumpHeld: every(w, 3), grabHeld: every(w, 3, .12, .4) }), 12, ['slam.on']],
      ['taps Jump for the board', shore(S.board + 1, S.caveY), {}, w => ({ ...RIGHT, jumpHeld: every(w, 1.5) }), 9, ['mount.hold'], ['mount.nudge']],
      ['lets go of it too soon', shore(S.board + 1, S.caveY), {}, w => ({ ...RIGHT, jumpHeld: every(w, 1.6, .4) }), 9, ['mount.short'], ['mount.nudge']],
      ['holds Jump, does not run', shore(S.board + 1, S.caveY), {}, () => ({ jumpHeld: true }), 5, ['mount.push']],
      ['never lets go of Jump on the board', shore(S.board + 1, S.caveY), {}, () => ({ ...RIGHT, jumpHeld: true }), 10, ['cruise.off'], ['cruise.ask']],
      ['taps Grab to get off', shore(S.sand[0] - 22, S.rideY), {}, on(w => ({ ...RIGHT, grabHeld: every(w, 1.4) })), 12, ['off.hold'], ['off.nudge']],
      ['only bounces', shore(S.step + 1, S.stepY), {}, w => ({ moveX: p.pos.x < S.sail[0] + 1.6 ? 1 : 0, jumpHeld: every(w, 1.1) && p.grounded }), 11, ['sail.low'], ['slam.air']],
      ['flies up from the trampoline and does not steer', shore(S.step + 1, S.stepY), {}, slammed(() => ({})), 7, ['sail.steer']],
      ['no Grind at the beam', shore(S.topStop + 3, S.topY), {}, on(() => RIGHT), 10, ['grind.hold', 'grind.landed']],
      ['lets go of Grind', shore(S.topStop + 3, S.topY), {}, on(() => ({ ...RIGHT, grindHeld: p.pos.x > S.log[0] - 10 && p.pos.x < S.log[0] - 1 })), 10, ['grind.keep']],
      ['waits on the edge of the pool', shore(S.bankStop + 1, S.poolY), {}, on(() => p.pos.x > S.moss[1] ? {} : RIGHT), 10, ['drop.nudge']],
      ['rides up to the high wall and stops', shore(S.high - 40, S.lowY), skater, on(() => RIGHT), 14, ['eject.nudge', 'eject.count', 'eject.here']],
      ['one jump at the high wall', shore(S.high - 40, S.lowY), skater, on(w => ({ ...RIGHT, jumpHeld: p.pos.x > S.high - 5 && every(w, 2.4) })), 14, ['eject.nudge', 'eject.count', 'eject.here']],
      ['keeps going right at the second corner', shore(S.climb[1] - 8, A.y[0]), skater, () => RIGHT, 8, ['turn2.up'], ['turn2.ask']],
      ['rolls over the ramp', garden(A.ramps[0] - 60), { knows: ['mounts'] }, on(() => UP, UP), 9, ['ramp.flat'], ['ramp.ask']],
      ['does not let go at the top of it', garden(A.ramps[0] - 100), { knows: ['mounts'] }, on(() => ({ ...UP, jumpHeld: depth() > A.ramps[0] - 22 }), UP), 13, ['ramp.held', 'fly.now'], ['ramp.ask']],
      ['flips too late', garden(A.ramps[1] - 60), skater, flight(() => ({ spinHeld: p.vVel < -14 })), 9, ['flip.late'], ['flip.ask']],
      ['holds the grab down to the ground', garden(A.ramps[1] - 90), { knows: ['mounts', 'jumps', 'leaps', 'flips'] }, flight(() => ({ grabHeld: true })), 13, ['grab.late', 'fell', 'fell2', 'fell3'], ['grab.ask']],
      ['only pushes at the pools', garden(A.pools[0] - 40), skater, on(() => UP, UP), 14, ['pools.tap'], ['pools.ask']],
    ];
    const FIRST = new Set(Object.entries(SCRIPT.lessons).flatMap(([, l]) => Object.values(l.fixes ?? {}).flat()).concat('run.ask', 'run.nudge', 'jump.letgo', 'mount.push', 'drop.nudge', 'sail.low', 'sail.steer', 'fly.now', 'eject.nudge', 'eject.count', 'eject.here', 'turn2.up', 'ramp.flat', 'ramp.held', 'flip.late', 'grab.late', 'pools.tap', 'fell', 'fell2', 'fell3'));
    const wrong = [], cases = CASES.filter(([what]) => !only || what.includes(only));
    for (const [what, from, o, hands, long, wanted, before = []] of cases) {
      v.from(...from, o); v.play(hands, long, () => false); if (only) console.log(`  ${what}: ${v.lines.map(l => `${l.real.toFixed(1)} s ${l.id}`).join(', ')}`);
      const heard = v.lines.map(l => l.id), first = heard.find(id => FIRST.has(id) && !before.includes(id));
      if (!wanted.includes(first)) wrong.push(`${what}: ${wanted.join(' or ')} was wanted, heard ${heard.join(', ') || 'nothing'}`);
      if (p.totalDeaths) wrong.push(`${what}: that cost a life`);
      wrong.push(...v.cut().map(q => `${what}: ${q}`));
    }
    assert.deepEqual(wrong, [], 'each mistake is told what helps');
    console.log(`  ${cases.length} mistakes, each told what helps (${took()})`);
  }

  /** Plays it through, and says how long anybody was stuck anywhere. */
  function through(who, hands, limit) {
    if (only && !who.includes(only)) return 0;
    v.fromStart(); let furthest = -99, since = v.t, worst = 0, where = 0;
    v.play(w => { if (v.at > furthest + 1) { furthest = v.at; since = v.t; } else if (v.t - since > worst) { worst = v.t - since; where = v.at; } return hands(w); }, limit); if (only) for (const l of v.lines) console.log(`  ${l.real.toFixed(1).padStart(6)} s ${l.where.toFixed(0).padStart(5)} m  ${l.id}`);
    assert.equal(p.state, 'finished', `whoever ${who} gets there (${v.at.toFixed(0)} m after ${(v.t - v.start).toFixed(0)} s, last heard ${v.lines.slice(-3).map(l => l.id)})`); clean(who);
    console.log(`  whoever ${who}: there in ${(v.t - v.start).toFixed(0)} s, ${v.driven.toFixed(0)} s of it shown, longest wait ${worst.toFixed(0)} s at ${where.toFixed(0)} m, ${v.lines.length} lines, put right ${v.faults.length} times (${took()})`);
    return worst;
  }

  async function stubborn() {
    // (into the screen or along the line, whichever way the path goes, and not a thought for anything else)
    const forth = () => p.pos.x > S.end - 1 ? { moveY: 1 } : p.pos.z < LINE + 4 ? { moveX: 1 } : { moveY: 1 };
    for (const [who, hands] of [['only ever pushes the stick', forth], ['pushes on and hammers Jump', w => ({ ...forth(), jumpHeld: every(w, .7, .12) })]]) assert.ok(through(who, hands, 620) < 40, '...without being stuck anywhere for long');
  }

  async function newcomers() {
    for (const [seed, literal] of [[1, false], [2, true], [3, false], [6, true]]) through(`has never played (${seed}${literal ? ', to the letter' : ''})`, newcomer(C, seed, { literal }), 420);
  }

  async function edges() {
    // Where a slanting rock leans on the edge there is a corner that whoever is pressed into it could be squeezed out of: up and to the right at the second rock once was a way into the sea.
    const [a, b] = B.rocks, WAYS = 12, gone = []; let tries = 0;
    const BEACH = [[-7.6, a - 9], [7.6, a + 2], [7.6, b - 9], [-7.6, b + 2], [-7.6, B.boxes - 10], [7.6, B.boxes - 10], [-5, B.crab - 6], [5, B.crab - 6], [-5, B.crab + 6], [5, B.crab + 6], [-3.6, B.stop - 5], [3.6, B.stop - 5], [-3.6, B.ledge - 3], [3.6, B.ledge - 3], [-3.6, B.steps[0] - 3], [3.6, B.steps[2] - 3], [0, -LINE - 9], [-1, -LINE - 4]];
    const GARDEN = [[-4, 0], [0, 4], [4, 12], [-4, 24], [4, 24], ...A.ramps.flatMap(end => [[-4, end - 6], [4, end + 4]]), [-4, A.steps - 2], [4, A.rails[1] + 3], [-4, A.pools[0] + 4], [4, A.pools[1] + 4], [-4, A.last - 8], [4, A.sand[0] + 4], [-4, A.gate - 24], [4, A.gate - 24], [-2.4, A.gate - 12], [2.4, A.gate - 12]]; // (it narrows towards the gate)
    const step = z => (z > B.steps[2] ? 3 : z > B.steps[1] ? 2 : z > B.steps[0] ? 1 : 0) * course.STEP + (z > B.ledge ? B.ledgeY : 0), low = Math.min(-1, A.y[4] - A.wall - 1);
    const PLACES = [...BEACH.map(([x, z]) => ({ at: [x, step(z), -z], board: [false] })), ...GARDEN.map(([u, d]) => ({ at: [A.x + u, floor(d) + (A.ramps.some(end => d > end - A.ramp && d < end) || d > A.last - A.ramp && d < A.last ? A.up : 0), LINE - d], board: [false, true] }))];
    // (at the top of the garden the fence on the left comes in aslant from the shore, and going back that way is allowed)
    const out = () => { const u = p.pos.x - A.x, d = LINE - p.pos.z; return p.pos.y < low || p.pos.x > S.end && (u > A.half + 1.5 || u < -A.half - 1.5 - Math.max(0, 15 - d)); };
    for (const { at, board } of PLACES) for (const rides of board) for (let i = 0; i < WAYS; i++) {
      const way = i / WAYS * Math.PI * 2, stick = { moveX: Math.cos(way), moveY: Math.sin(way) };
      v.from(...at, { board: rides, knows: ['mounts'] }); v.play(() => ({ ...stick, jumpHeld: rides && !p.freeSkate }), 4, out); tries++;
      if (out() || p.totalDeaths) gone.push(`from ${at.map(n => n.toFixed(1))}${rides ? ' on the board' : ''} with the stick at ${Math.round(way * 180 / Math.PI)} degrees: ${p.pos.toArray().map(n => n.toFixed(1))}`);
    }
    assert.deepEqual(gone, [], 'nobody gets out through the side');
    console.log(`  ${tries} tries at getting out of the beach and the garden, and nobody did (${took()})`);
  }
});
