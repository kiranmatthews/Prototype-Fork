// Pier Pressure: the REAL Player and Level ride the course, and what it is about is measured: whether it can be ridden in one
// go, and whether it keeps time.
//
//   node tools/test-pier-pressure.mjs        (npm run check:pier-pressure)
//
// What is asserted:
//   · THE DATA: it survives the same normaliser an imported level does, its set and its paints with it; one gate, one
//     stopwatch behind the spawn, two side views with the pier between them; the climb is a climb; what hangs, throws and is
//     ground is all there, and everything that swings goes from side to side in a whole number of beats;
//   · THE RIDE: from the spawn to the gate in one run, every phrase in its order, without a fall, taking every fruit on its
//     way and going through every box; on the line wherever the view is from the side;
//   · THE TIME: the hops are two beats, the nets of the zig-zag two and a half, the tower's two, a kick in the shaft one, a
//     rail of the slalom one and the leap to the next one; each fruit is taken on a half beat, counted from a take-off; and
//     nobody waits: from the spawn to the gate he is never still for a whole beat;
//   · LATE HANDS: the whole course again, at another time by the level's clock, with every button an eighth of a second late:
//     jumps, drops, hops from rail to rail, kicks and all he lets go of;
//   · WHATEVER THE CLOCK SAYS: every phrase with something in it that swings is ridden again with the level's clock run on;
//     and wide of the ropes on the pier there are nets;
//   · THE CRYSTAL is on the way for whoever leaves it at the third ladder, and off it for everybody else;
//   · THE HAZARDS ARE HAZARDS: whoever only runs drowns on the pier and gets nowhere on the front, and the wave's balls hit
//     whoever comes at the wrong time.
//
// It takes a minute and a half, in three parts that run side by side (`ride`, `late` or `clock` runs the one alone).
// `node tools/pier-pressure-bot.mjs --rounds` rides the phrases from eight points of the swings' round instead of these two,
// and `--late=8` with late hands.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { withSkateRuntime, makeInput } from './jungle-cup-harness.mjs';
import { BEAT, evenness, makePierBot } from './pier-pressure-bot.mjs';

const started = Date.now(), part = process.argv[2];
if (!part) {
  const run = name => new Promise(done => spawn(process.execPath, [fileURLToPath(import.meta.url), name], { stdio: 'inherit' }).on('exit', code => done(code ?? 1)));
  process.exit(Math.max(...await Promise.all(['ride', 'late', 'clock'].map(run))));
}
await withSkateRuntime(async ({ server, scene, player: p, level: stock, CONST }) => {
  const course = await server.ssrLoadModule('/src/levels/pier-pressure.ts');
  const { Level, findLevel, normalizeCustomLevelData } = await server.ssrLoadModule('/src/level.ts');
  const { validShopifySet } = await server.ssrLoadModule('/src/shopifySet.ts');
  stock.dispose(); p.competitionMode = false;
  const { PHRASES, CLIMB, SEA } = course;

  // ---- the data -------------------------------------------------------------
  const entry = findLevel('pier-pressure');
  assert.ok(entry?.data, 'Pier Pressure is a registered, data-built level');
  assert.equal(entry.name, 'Pier Pressure');
  const level = new Level(scene, entry);
  scene.updateMatrixWorld(true);
  const bot = makePierBot({ p, level, course, CONST, makeInput });
  const took = () => `${((Date.now() - started) / 1000).toFixed(0)} s`;
  if (part === 'clock') return clock();
  if (part === 'late') return lateHands();
  const { data } = entry, parts = data.components, back = normalizeCustomLevelData(JSON.parse(JSON.stringify(data)));
  assert.ok(back, 'the level data passes the import normaliser');
  assert.deepEqual(back.shopifySet, data.shopifySet, '...with the set it stands in');
  assert.deepEqual(back.components.map(c => c.paint), parts.map(c => c.paint), '...and the paint of every part');
  assert.ok(validShopifySet(data.shopifySet) && parts.filter(c => c.paint).length > 80, 'it is dressed as a Shopify park');
  const all = (t, test = () => true) => parts.filter(c => c.t === t && test(c));
  assert.equal(all('gate').length, 1, 'one finish gate');
  assert.equal(all('clock').length, 1, 'one stopwatch');
  assert.ok(all('clock')[0].p[0] < data.spawn[0], '...and it waits behind the spawn');
  assert.equal(all('crystal').length, 1, 'one crystal');
  assert.ok(data.killY < SEA - 20 && data.killY < Math.min(...all('platform').map(c => c.p[1] - c.s[1] / 2)), 'killY is under everything');
  const views = all('zone');
  assert.ok(views.length === 2 && views.every(z => z.sideOn && z.dir === 'E'), 'two side views, both ridden to the right');
  assert.deepEqual(views.map(z => z.p[2]), [0, CLIMB.z], '...on a line each');
  assert.ok(views[0].p[0] + views[0].s[0] / 2 < views[1].p[0] - views[1].s[0] / 2 && CLIMB.z < -200, '...with a pier into the screen between them');
  assert.equal(new Set(PHRASES.map(q => q.id)).size, PHRASES.length, 'each phrase has its own name');
  const up = all('gate')[0].p[1] - CLIMB.y;
  assert.ok(up > 90 && up / (all('gate')[0].p[0] - CLIMB.x) > .28, `the climb goes up ${up.toFixed(0)} m, steeper than one in four`);
  for (const [t, least] of [['vertramp', 16], ['trampoline', 14], ['rail', 8], ['ropeladder', 8], ['ladder', 4], ['rigging', 3], ['ropeswing', 5], ['pendulum', 8], ['speedpad', 1], ['checkpoint', 14]])
    assert.ok(all(t).length >= least, `at least ${least} of the kind "${t}" (${all(t).length})`);
  for (const c of parts.filter(c => ['ropeladder', 'rigging', 'ropeswing', 'pendulum'].includes(c.t))) {
    const beats = Math.PI / c.speed / BEAT;
    assert.ok(Math.abs(beats - Math.round(beats)) < .01, `${c.nm}: from side to side in whole beats (${beats.toFixed(3)})`);
  }

  assert.ok(all('vertramp', c => c.yaw === 90).length === 3 && all('vertramp', c => c.yaw === 90).every(c => c.len > 10), 'the pipes across the pier are wider than its decks: from the end of one there is no way out');

  // ---- the ride -------------------------------------------------------------
  const ride = bot.play();
  assert.equal(ride.fail, null, `the whole course is ridden in one go (${ride.fail})`);
  assert.ok(ride.finished, '...to the gate');
  assert.deepEqual(ride.log.filter(e => e.what === 'phrase').map(e => e.name), PHRASES.map(q => q.id), '...phrase by phrase');
  assert.ok(ride.seconds > 130 && ride.seconds < 156, `...in ${ride.seconds.toFixed(1)} s`);
  assert.equal(ride.ticks.length, level.pickups.length, 'every fruit is on the way');
  assert.equal(ride.boxes, level.crates.length, 'every box is on the way');
  assert.equal(ride.crystal, false, 'the crystal is not');
  const steps = Object.fromEntries(ride.log.filter(e => e.what === 'phrase').map(e => [e.name, e.step]));
  const onLine = (from, to, z, what) => {
    const off = Math.max(...ride.path.slice(from, to).filter(q => !q.ring).map(q => Math.abs(q.feet[2] - z)));
    assert.ok(off < .9, `${what} is ridden on its line (${off.toFixed(2)} m off it)`);
  };
  onLine(0, steps.bend, 0, 'the front');
  onLine(steps.ropes, ride.path.length, CLIMB.z, 'the climb');

  // ---- the time -------------------------------------------------------------
  /** The beats between the events of a kind in a phrase. */
  const gaps = (id, ...what) => {
    const at = ride.log.filter(e => e.step >= steps[id] && what.includes(e.what)), next = PHRASES[PHRASES.findIndex(q => q.id === id) + 1]?.id;
    return at.filter(e => !next || e.step < steps[next]).map((e, i, list) => i && (e.step - list[i - 1].step) * CONST.fixedStep / BEAT).slice(1);
  };
  const keeps = (id, beats, within, what, ...events) => {
    const got = gaps(id, ...events), mean = got.reduce((a, b) => a + b, 0) / got.length;
    assert.ok(got.length > 1 && Math.abs(mean - beats) <= .08 && got.every(b => Math.abs(b - beats) <= within), `${what} ${beats} beats apart (${got.map(b => b.toFixed(2)).join(', ')})`);
  };
  keeps('count', 2, .08, 'the hops of the count-in are', 'air');
  keeps('wave', 2, .08, 'the hops of the wave are', 'air');
  keeps('slalom', 1, .16, 'getting on and off the rails of the slalom is', 'grind', 'offrail');
  keeps('zigzag', 3, .08, 'the nets of the zig-zag throw him', 'bounce');
  keeps('tower', 2.5, .08, 'the nets of the tower throw him', 'bounce');
  keeps('shaft', 1, .08, 'the kicks of the shaft are', 'kick');
  const taken = evenness(ride).flatMap(({ phrase, off }) => off.map(n => ({ phrase, n: Math.abs(n) })));
  const worst = taken.reduce((a, b) => b.n > a.n ? b : a), mean = taken.reduce((sum, q) => sum + q.n, 0) / taken.length;
  assert.ok(taken.length > ride.ticks.length * .8, `most of the fruit is counted from a take-off (${taken.length} of ${ride.ticks.length})`);
  assert.ok(worst.n <= 4 && mean < .8, `each is taken on its half beat: ${mean.toFixed(2)} steps off it on the average, ${worst.n} at the most (${worst.phrase})`);
  let still = 0, longest = 0, where = 0;
  for (let i = steps[PHRASES[0].id] + 60; i < ride.path.length; i++) {
    still = Math.hypot(...ride.path[i].feet.map((v, k) => v - ride.path[i - 1].feet[k])) < .02 ? still + 1 : 0;
    if (still > longest) [longest, where] = [still, i];
  }
  assert.ok(longest * CONST.fixedStep < BEAT, `nobody waits: still for ${(longest * CONST.fixedStep / BEAT).toFixed(1)} beats at most (${Object.entries(steps).filter(([, at]) => at <= where).at(-1)[0]})`);
  console.log(`Pier Pressure: ${ride.seconds.toFixed(1)} s from the spawn to the gate, ${PHRASES.length} phrases, ${ride.ticks.length} fruit (${mean.toFixed(2)} steps off the half beat, ${worst.n} at the most), ${ride.boxes} boxes, ${up.toFixed(0)} m up. ${took()}.`);
  level.dispose();

  function lateHands() {
    const ride = bot.play({ late: 8, warm: 5 * BEAT });
    assert.ok(!ride.fail && ride.finished, `the whole course is ridden with every button 8 steps late (${ride.fail})`);
    assert.ok(ride.ticks.length > level.pickups.length * .95, `...with next to all of its fruit (${ride.ticks.length} of ${level.pickups.length})`);

    // ---- the crystal ----------------------------------------------------------
    const out = bot.play({ ids: ['crystal'] });
    assert.ok(!out.fail && out.crystal, `the crystal is reached from the third ladder (${out.fail})`);

    // ---- the hazards ----------------------------------------------------------
    const front = bot.play({ hold: { x: 1 }, seconds: 12 });
    assert.ok(front.x < PHRASES[1].from[0], `whoever only runs never gets past the count-in (x ${front.x.toFixed(1)})`);
    for (const id of ['zigzag', 'wave']) {
      const run = bot.play({ ids: [id], hold: { y: 1 }, seconds: 12 });
      assert.match(String(run.fail), / dead/, `whoever only runs drowns in ${id} (${run.fail})`);
    }
    // (their round is eight beats, and four and a half of them are a way through: two before the cue to two and a half after it)
    for (const [beats, hits] of [[1.5, false], [4, true], [6.5, false]]) {
      const run = bot.play({ ids: ['wave'], tune: { waveLate: Math.round(beats * 28) } });
      assert.equal(run.fail !== null, hits, `whoever comes to the wave ${beats} beats after its cue is ${hits ? 'hit by it' : 'let through'} (${run.fail})`);
    }
    console.log(`Pier Pressure: with every button 8 steps late, ${ride.seconds.toFixed(1)} s and ${ride.ticks.length} fruit; the crystal; the hazards. ${took()}.`);
    level.dispose();
  }

  function clock() {
    // ---- whatever the clock says ----------------------------------------------
    // (the slowest of them is back where it was after ten beats, 4.7 s)
    for (const ids of [['ladder'], ['chain'], ['swings'], ['wall'], ['ropes'], ['uphill', 'balls'], ['encore', 'last']]) for (const warm of [1.2, 2.9]) {
      const again = bot.play({ ids, warm });
      assert.equal(again.fail, null, `${ids.join(' and ')}, ${warm} s later by the clock: ${again.fail}`);
    }
    for (const aside of [-2.4, 2.4]) {
      const wide = bot.play({ ids: ['swings'], tune: { aside } });
      assert.equal(wide.fail, null, `whoever rides ${aside} m wide of the ropes is thrown on by the nets (${wide.fail})`);
    }
    console.log(`Pier Pressure: what swings, met at other points of its round, and the nets under the ropes. ${took()}.`);
    level.dispose();
  }
});
