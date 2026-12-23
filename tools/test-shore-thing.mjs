// Shore Thing, the first level anybody plays: the REAL Level and Player with the friend's real head beside them (src/coach). What
// is measured is whether somebody who has never held a pad is told the right thing at the right time, and gets to the end.
//
//   node tools/test-shore-thing.mjs            (npm run check:shore-thing)
//
// What is asserted:
//   · THE DATA: it survives the same normaliser an imported level does; one gate, one board to fetch, five checkpoints and more, a side
//     view from the corner on; nothing on it can kill; what a lesson is about stands where the lesson thinks it does;
//   · THE WORDS: every line that is used is written and every line that is written is used; captions fit; all are translated;
//     every line is recorded for every kind of controls, and the files are there;
//   · THE RUN: somebody who has played before runs, jumps and rides from the spawn to the gate in one go and without a fall.
//     Every request is over before the place it is about, he is not told again what he has just done, and a pair of taps, a
//     slam, a ride, a grind and a spine transfer have all been done by the end;
//   · MISTAKES: each of the usual ones is played, one at a time, and the first thing said to it is the one that helps;
//   · THE STUBBORN: whoever only ever pushes the stick, and whoever only ever hammers Jump, gets to the gate all the same: the
//     friend offers, presses the button for them, and shows it if that is not enough. Nobody loses a life on the way;
//   · THE EDGES: from every corner of the beach, whatever way the stick is held, nobody is squeezed out through the side.
//
// Four parts run side by side; `run`, `mistakes`, `stubborn` or `edges` runs the one alone.
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { withSkateRuntime } from './jungle-cup-harness.mjs';
import { coachModules, every, runner, visit } from './shore-thing-visit.mjs';

const PARTS = ['run', 'mistakes', 'stubborn', 'edges'], part = process.argv[2], started = Date.now();
if (!part) {
  const run = name => new Promise(done => spawn(process.execPath, [fileURLToPath(import.meta.url), name], { stdio: 'inherit' }).on('exit', code => done(code ?? 1)));
  process.exit(Math.max(...await Promise.all(PARTS.map(run))));
}
const took = () => `${((Date.now() - started) / 1000).toFixed(0)} s`;

await withSkateRuntime(async ({ THREE, server, scene, player: p, level: stock, CONST }) => {
  const { Level, findLevel, normalizeCustomLevelData } = await server.ssrLoadModule('/src/level.ts');
  const C = await coachModules(server), { course, LINES, SCRIPT } = C, { SHORE: S, BEACH: B, LINE, HIGH } = course;
  stock.dispose(); p.competitionMode = false;
  const entry = findLevel('shore-thing'); assert.ok(entry?.data, 'Shore Thing is a registered, data-built level');
  const level = new Level(scene, entry); level.update(0); scene.updateMatrixWorld(true); p.enterLevel?.('shore-thing');
  const runtime = { coach: C, level, player: p, THREE, dt: CONST.fixedStep }, v = visit(runtime);
  await ({ run, mistakes, stubborn, edges })[part]();

  async function run() {
    // ---- the data --------------------------------------------------------------------------------------------------
    const { data } = entry, parts = data.components, all = (t, test = () => true) => parts.filter(c => c.t === t && test(c));
    const back = normalizeCustomLevelData(JSON.parse(JSON.stringify(data)));
    assert.ok(back, 'the level data passes the import normaliser'); assert.equal(back.components.length, parts.length, '...with every part of it');
    assert.equal(all('gate').length, 1, 'one finish gate'); assert.ok(all('checkpoint').length + level.checkpoints.length > 4, 'checkpoints all along');
    assert.equal(all('crystal').length, 0, 'no crystal: there is enough to learn'); assert.equal(data.gentle, true, 'it is a gentle level');
    assert.ok(level.lostBoard?.waiting, 'the board waits to be found');
    assert.ok(all('zone', c => c.sideOn).length > 0, 'from the corner on it is seen from the side');
    for (const kind of ['nitro', 'tnt', 'hazard', 'enemy', 'spikes']) assert.equal(parts.filter(c => c.t === kind || c.kind === kind).length, 0, `nothing on it hurts: no ${kind}`);
    const crates = [...level.crates, ...level.checkpoints].map(c => c.pos ?? c.mesh?.position).filter(Boolean), near = (x, z, what) => assert.ok(crates.some(q => Math.hypot(q.x - x, q.z - z) < 2.4), `${what}: there is a box there`);
    near(0, -B.boxes, 'the first boxes'); near(0, -B.stop, 'the checkpoint'); near(S.lid, LINE, 'the first lid'); near(S.lid2, LINE, 'the last lid'); near(S.piles[0], LINE, 'the stacks to ride through'); near((S.rock[0] + S.rock[1]) / 2, LINE, 'the bet');

    // ---- the words -------------------------------------------------------------------------------------------------
    const LANGUAGES = ['ja', 'fr', 'de', 'es', 'pt-BR', 'ko', 'zh-Hans'], FAMILIES = ['keys', 'xbox', 'ps', 'switch', 'touch'], used = new Set([...readFileSync(new URL('../src/coach/shore-thing.ts', import.meta.url), 'utf8').matchAll(/'([a-z]+\d?(?:\.[a-z]+\d?)?)'/g)].map(m => m[1]));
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
    console.log(`  the data and ${Object.keys(LINES).length} lines are in order (${took()})`);

    // ---- the run ---------------------------------------------------------------------------------------------------
    /** Where what he asks for is wanted, and by how much the words are over before that (from the side, before a wall, they may still be going). */
    const SPOTS = { 'spin.ask': [B.boxes - 2, .2], 'hop.ask': [B.log - 2.2, .4], 'double.ask': [-LINE + S.fence - .5, -1.2], 'bet.ask': [-LINE + S.pond[0], -.8], 'grind.ask': [-LINE + 20 + S.log[0], .5], 'grind.more': [-LINE + 20 + S.log2[0], .5], 'home.fast': [-LINE + 20 + S.kick, .2] };
    // (somebody this quick is soon taken for one who knows it all, and told no more: that is the second run)
    const { expert } = SCRIPT, passed = {}, hands = runner(C); SCRIPT.expert = () => false; v.fromStart();
    v.play(w => { for (const [id, [at]] of Object.entries(SPOTS)) if (passed[id] === undefined && v.at >= at) passed[id] = v.t; return hands(w); }, 150);
    const at = `${v.at.toFixed(0)} m, ${p.state}`;
    assert.equal(p.state, 'finished', `one go from the spawn to the gate (${at})`); assert.equal(p.totalDeaths, 0, '...without a fall');
    const seconds = v.t - v.start; assert.ok(seconds > 80 && seconds < 125, `...in ${seconds.toFixed(0)} s`); assert.equal(v.driven, 0, '...all by themselves');
    for (const [id, [, spare]] of Object.entries(SPOTS)) { const line = v.lines.find(l => l.id === id); assert.ok(line, `"${id}" is said`); const left = passed[id] - line.at - line.long; assert.ok(left > spare, `"${id}" is over ${left.toFixed(1)} s before its place`); }
    assert.deepEqual(v.faults, [], 'whoever does it right is not corrected');
    for (const [a, b] of v.lines.slice(1).map((l, k) => [v.lines[k], l])) assert.ok(b.at - a.at > a.long - .4 || /\.(yes|whoa|won|now)$/.test(b.id), `"${a.id}" is not cut off by "${b.id}", unless it has just been done`);
    const h = v.brain.hands; for (const [what, n] of Object.entries({ jumps: 8, doubles: 1, spins: 3, slams: 3, mounts: 2, grinds: 2, transfers: 1 })) assert.ok(h[what] >= n, `${what}: ${h[what]}`);
    for (const id of ['spin.nudge', 'hop.nudge', 'mount.nudge', 'grind.nudge', 'slam.nudge']) assert.ok(!v.said(id), `nobody has to be told twice: ${id}`);
    const story = ['hello', 'spine.yes', 'cove.waves', 'cove.end'], told = v.lines.length; for (const id of story) assert.ok(v.said(id), `the story is told: ${id}`);
    console.log(`  the run: ${seconds.toFixed(0)} s, ${v.lines.length} lines, ${Object.keys(SPOTS).map(id => `${id} ${(passed[id] - v.lines.find(l => l.id === id).at - v.lines.find(l => l.id === id).long).toFixed(1)}`).join(' · ')} s to spare (${took()})`);

    SCRIPT.expert = expert; v.fromStart(); v.play(runner(C), 150);
    assert.equal(p.state, 'finished', 'the same again'); assert.ok(v.said('expert'), 'he notices that somebody knows all this');
    const after = v.lines.slice(v.lines.findIndex(l => l.id === 'expert') + 1).map(l => l.id), asks = SCRIPT.lessons.flatMap(l => Array.isArray(l.ask) ? l.ask : []);
    assert.deepEqual(after.filter(id => asks.includes(id) || /nudge|\.ask$/.test(id)), [], '...and explains nothing more'); for (const id of story) assert.ok(v.said(id), `...but the story is still told: ${id}`);
    assert.ok(v.lines.length < told, `...and he talks less (${v.lines.length} lines, not ${told})`);
    console.log(`  the same for one who knows it all: ${v.lines.length} lines, after "expert" ${after.join(', ')} (${took()})`);
  }

  async function mistakes() {
    const UP = { moveY: 1 }, RIGHT = { moveX: 1 }, up = z => [0, (z > B.steps[2] ? 3 : z > B.steps[1] ? 2 : z > B.steps[0] ? 1 : 0) * course.STEP + (z > B.ledge ? B.ledgeY : 0), -z], shore = (x, y = HIGH) => [x, y, LINE];
    const on = first => { let rode = false; return w => rode || (rode = p.freeSkate) ? first(w) : { ...RIGHT, jumpHeld: true }; };
    /** [what they do, where from, what is known or in hand, the hands, how long, what has to be said to it, and what may be said before that: the request itself, put another way] */
    const CASES = [
      ['nobody moves', up(0), { board: false }, () => ({}), 12, ['run.ask', 'run.nudge']],
      ['spins too far away', up(B.boxes - 16), { board: false }, w => ({ moveY: p.pos.z > -B.boxes + 5 ? 1 : 0, spinHeld: p.pos.z < -B.boxes + 7 && every(w, 1.5) }), 8, ['spin.close']],
      ['walks into the boxes', up(B.boxes - 18), { board: false }, () => UP, 9, ['spin.bump']],
      ['tries another button', up(B.boxes - 16), { board: false }, w => ({ moveY: p.pos.z > -B.boxes + 3 ? 1 : 0, grindHeld: every(w, 1.5) }), 8, ['spin.button']],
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
      ['taps Grab to get off', shore(S.sand[0] - 22, S.rideY), {}, on(w => ({ ...RIGHT, grabHeld: every(w, 1.4) })), 12, ['off.hold'], ['off.nudge']],
      ['only bounces', shore(S.step + 1, S.stepY), {}, w => ({ moveX: p.pos.x < S.sail[0] + 1.6 ? 1 : 0, jumpHeld: every(w, 1.1) && p.grounded }), 11, ['sail.low'], ['slam.air']],
      ['no Grind at the beam', shore(S.topStop + 3, S.topY), {}, on(() => RIGHT), 10, ['grind.hold', 'grind.landed']],
      ['lets go of Grind', shore(S.topStop + 3, S.topY), {}, on(() => ({ ...RIGHT, grindHeld: p.pos.x > S.log[0] - 10 && p.pos.x < S.log[0] - 1 })), 10, ['grind.keep']],
      ['waits on the edge of the pool', shore(S.bankStop + 1, S.poolY), {}, on(() => p.pos.x > S.moss[1] ? {} : RIGHT), 10, ['drop.nudge']],
    ];
    const FIRST = new Set(Object.entries(SCRIPT.lessons).flatMap(([, l]) => Object.values(l.fixes ?? {}).flat()).concat('run.ask', 'run.nudge', 'jump.letgo', 'mount.push', 'drop.nudge', 'sail.low'));
    const wrong = [];
    for (const [what, from, o, hands, long, wanted, before = []] of CASES) {
      v.from(...from, o); v.play(hands, long, () => false);
      const heard = v.lines.map(l => l.id), first = heard.find(id => FIRST.has(id) && !before.includes(id));
      if (!wanted.includes(first)) wrong.push(`${what}: ${wanted.join(' or ')} was wanted, heard ${heard.join(', ') || 'nothing'}`);
      if (p.totalDeaths) wrong.push(`${what}: that cost a life`);
    }
    assert.deepEqual(wrong, [], 'each mistake is told what helps');
    console.log(`  ${CASES.length} mistakes, each told what helps (${took()})`);
  }

  async function stubborn() {
    const forth = () => p.pos.z < LINE + 4 && p.pos.x < 20 ? { moveX: 1 } : C.place(p.pos).sideways ? { moveX: 1 } : { moveY: 1 };
    for (const [who, hands] of [['only ever pushes the stick', forth], ['pushes on and hammers Jump', w => ({ ...forth(), jumpHeld: every(w, .7, .12) })]]) {
      v.fromStart(); let furthest = -99, since = v.t, worst = 0, where = 0;
      v.play(w => { if (v.at > furthest + 1) { furthest = v.at; since = v.t; } else if (v.t - since > worst) { worst = v.t - since; where = v.at; } return hands(w); }, 420);
      assert.equal(p.state, 'finished', `whoever ${who} gets there (${v.at.toFixed(0)} m after ${(v.t - v.start).toFixed(0)} s, last heard ${v.lines.slice(-3).map(l => l.id)})`);
      assert.equal(p.totalDeaths, 0, '...and loses nothing'); assert.ok(worst < 32, `...without being stuck anywhere for long (${worst.toFixed(0)} s at ${where.toFixed(0)} m)`);
      console.log(`  whoever ${who}: there in ${(v.t - v.start).toFixed(0)} s, ${v.driven.toFixed(0)} s of it shown, longest wait ${worst.toFixed(0)} s at ${where.toFixed(0)} m, ${v.lines.length} lines (${took()})`);
    }
  }

  async function edges() {
    // Where a slanting rock leans on the edge there is a corner that whoever is pressed into it could be squeezed out of: up and to the right at the second rock once was a way into the sea.
    const [a, b] = B.rocks, CORNERS = [[-7.6, a - 9], [7.6, a + 2], [7.6, b - 9], [-7.6, b + 2], [-7.6, B.boxes - 10], [7.6, B.boxes - 10], [-3.6, B.stop - 5], [3.6, B.stop - 5], [-3.6, B.ledge - 3], [3.6, B.ledge - 3], [-3.6, B.steps[0] - 3], [3.6, B.steps[2] - 3], [0, B.court + 8], [-1, B.court + 13]];
    const floor = z => (z > B.steps[2] ? 3 : z > B.steps[1] ? 2 : z > B.steps[0] ? 1 : 0) * course.STEP + (z > B.ledge ? B.ledgeY : 0), WAYS = 12, gone = []; let tries = 0;
    for (const [x, z] of CORNERS) for (let i = 0; i < WAYS; i++) {
      const way = i / WAYS * Math.PI * 2, stick = { moveX: Math.cos(way), moveY: Math.sin(way) };
      v.from(x, floor(z), -z, { board: false }); v.play(() => stick, 4, () => p.pos.y < -1); tries++;
      if (p.pos.y < -1 || p.totalDeaths) gone.push(`from ${x}, ${-z} with the stick at ${Math.round(way * 180 / Math.PI)} degrees: ${p.pos.toArray().map(n => n.toFixed(1))}`);
    }
    assert.deepEqual(gone, [], 'nobody gets out through the side');
    console.log(`  ${tries} tries at getting out of the beach, and nobody did (${took()})`);
  }
});
