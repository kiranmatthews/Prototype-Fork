// Pier Pressure: the REAL Player and Level ride the course, and what it is about is measured: whether it can be ridden in one
// go, and whether it keeps time.
//
//   node tools/test-pier-pressure.mjs        (npm run check:pier-pressure)
//
// What is asserted:
//   · THE DATA: it survives the same normaliser an imported level does, its set and its paints with it; one gate, one
//     stopwatch behind the spawn, two side views with the pier between them; the climb is a climb; what hangs, throws and is
//     ground is all there, and everything that swings goes from side to side in a whole number of beats;
//   · WHAT STANDS AND WALKS ON IT: no box stands in another; every '!' has outlines of its own to fill, and one switch at the
//     end sets off all the Nitro; every enemy waits for him, and none of them ever comes near a checkpoint;
//   · THE RIDE: from the spawn to the gate in one run, every phrase in its order, without a fall, taking every fruit on its
//     way; on the line wherever the view is from the side. What it leaves standing is what is off its way;
//   · THE TIME: the hops are two beats, from rail to rail too, the nets of the zig-zag three, the tower's two and a half, a
//     kick in the shaft one; each fruit is taken on a half beat, counted from a take-off; and nobody waits: from the spawn to
//     the gate he is never still for a whole beat, and lets go of whatever swings before the fifth;
//   · EVERY BOX can be had in that same run, without a fall and without turning back to a phrase that is over, and whichever foot
//     is in front: past a rail he reaches further to one side than to the other;
//   · LATE HANDS: the whole course again, at another time by the level's clock, with every button an eighth of a second late:
//     jumps, drops, hops from rail to rail, kicks and all he lets go of;
//   · WHATEVER THE CLOCK SAYS: every phrase with something in it that swings is ridden again with the level's clock run on;
//     and wide of the ropes on the pier there are nets;
//   · THE CRYSTAL is on the way for whoever leaves it at the third ladder, and off it for everybody else;
//   · THE HAZARDS ARE HAZARDS: whoever only runs drowns in the wave and gets nowhere on the front or in the alley, and the
//     wave's balls hit whoever comes at the wrong time.
//
// It takes about two minutes, in four parts that run side by side (`ride`, `boxes`, `late` or `clock` runs the one alone).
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
  process.exit(Math.max(...await Promise.all(['ride', 'boxes', 'late', 'clock'].map(run))));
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
  if (part === 'boxes') return everyBox();
  const { data } = entry, parts = data.components, back = normalizeCustomLevelData(JSON.parse(JSON.stringify(data)));
  assert.ok(back, 'the level data passes the import normaliser');
  assert.deepEqual(back.shopifySet, data.shopifySet, '...with the set it stands in');
  assert.deepEqual(back.components.map(c => c.paint), parts.map(c => c.paint), '...and the paint of every part');
  assert.ok(validShopifySet(data.shopifySet) && parts.filter(c => c.paint).length > 80, 'it is dressed as a Shopify park');
  const all = (t, test = () => true) => parts.filter(c => c.t === t && test(c));
  assert.equal(all('gate').length, 1, 'one finish gate');
  assert.equal(all('clock').length, 1, 'one stopwatch');
  assert.ok(all('clock')[0].p[0] < data.spawn[0], '...and it waits behind the spawn');
  const beforeIt = at => at[0] > all('clock')[0].p[0] - 1 && at[0] < data.spawn[0] + 1;
  assert.deepEqual([...all('crate').map(c => c.p), ...level.pickups.map(q => q.mesh.position.toArray())].filter(beforeIt), [], '...with nothing on the way to it: a box or a fruit taken first puts it out for the run');
  assert.equal(all('crystal').length, 1, 'one crystal');
  assert.ok(data.killY < SEA - 20 && data.killY < Math.min(...all('platform').map(c => c.p[1] - c.s[1] / 2)), 'killY is under everything');
  const views = all('zone');
  assert.ok(views.length === 2 && views.every(z => z.sideOn && z.dir === 'E'), 'two side views, both ridden to the right');
  assert.deepEqual(views.map(z => z.p[2]), [0, CLIMB.z], '...on a line each');
  assert.ok(views[0].p[0] + views[0].s[0] / 2 < views[1].p[0] - views[1].s[0] / 2 && CLIMB.z < -200, '...with a pier into the screen between them');
  assert.equal(new Set(PHRASES.map(q => q.id)).size, PHRASES.length, 'each phrase has its own name');
  const up = all('gate')[0].p[1] - CLIMB.y;
  assert.ok(up > 90 && up / (all('gate')[0].p[0] - CLIMB.x) > .26, `the climb goes up ${up.toFixed(0)} m, steeper than one in four`);
  assert.ok(data.medalTimes.gold > 85, 'medals for a course of this length, not for one of a minute');
  for (const [t, least] of [['vertramp', 16], ['trampoline', 14], ['rail', 7], ['ropeladder', 8], ['ladder', 4], ['rigging', 3], ['ropeswing', 5], ['pendulum', 8], ['speedpad', 1], ['checkpoint', 14]])
    assert.ok(all(t).length >= least, `at least ${least} of the kind "${t}" (${all(t).length})`);
  for (const c of parts.filter(c => ['ropeladder', 'rigging', 'ropeswing', 'pendulum'].includes(c.t))) {
    const beats = Math.PI / c.speed / BEAT;
    assert.ok(Math.abs(beats - Math.round(beats)) < .01, `${c.nm}: from side to side in whole beats (${beats.toFixed(3)})`);
  }

  // ---- what stands and walks on it -------------------------------------------
  const boxes = all('crate'), foes = all('enemy'), stops = all('checkpoint'), kind = k => boxes.filter(c => c.kind === k);
  assert.equal(kind('nitrobang').length, 1, 'one switch for all the Nitro');
  assert.ok(kind('nitro').length > 0 && kind('tnt').length > 0 && kind('metal').length > 0 && kind('bang').length > 0, 'steel, TNT, Nitro and switches are all in it');
  for (const q of kind('bang')) assert.ok(boxes.some(c => c.outline && c.grp === q.grp) && back.groups.some(g => g.id === q.grp && !g.editorOnly), `${q.nm}: it has outlines of its own to fill`);
  for (const c of boxes.filter(c => c.outline)) assert.ok(kind('bang').some(q => q.grp === c.grp), `${c.nm}: something fills it`);
  // (as they are built: the level's boxes are written 96 cm apart, and spread to the size of the bigger boxes when it is loaded)
  const mid = c => [0, 1, 2].map(k => (c.box.min.getComponent(k) + c.box.max.getComponent(k)) / 2), size = level.crates[0].box.max.y - level.crates[0].box.min.y;
  const inside = level.crates.flatMap((a, i) => level.crates.slice(i + 1).filter(b => mid(a).every((v, k) => Math.abs(v - mid(b)[k]) < size - .01)).map(b => `${mid(a)} | ${mid(b)}`));
  assert.deepEqual(inside, [], 'no box stands in another');
  assert.ok(new Set(foes.map(c => c.foe)).size >= 6, 'enemies of six kinds at least');
  for (const c of foes) {
    // (a watcher that has its round behind it swoops as soon as he is within its twelve metres, and needs no waking)
    assert.ok(c.wake > 0 || (c.foe === 'floater' && c.phase >= 2.6), `${c.nm}: its round begins when he comes near`);
    const turn = (c.yaw ?? 0) * Math.PI / 180, way = [Math.cos(turn), -Math.sin(turn)], range = c.range ?? 0;
    for (const q of stops) {
      const off = [q.p[0] - c.p[0], q.p[2] - c.p[2]], on = Math.max(-range, Math.min(range, off[0] * way[0] + off[1] * way[1]));
      assert.ok(Math.abs(q.p[1] - c.p[1]) > 4 || Math.hypot(off[0] - on * way[0], off[1] - on * way[1]) > 3, `${c.nm}: it stays away from the checkpoint at ${q.p}`);
    }
  }

  assert.ok(all('vertramp', c => c.yaw === 90).length === 3 && all('vertramp', c => c.yaw === 90).every(c => c.len > 10), 'the pipes across the pier are wider than its decks: from the end of one there is no way out');

  // ---- the ride -------------------------------------------------------------
  const ride = bot.play();
  assert.equal(ride.fail, null, `the whole course is ridden in one go (${ride.fail})`);
  assert.ok(ride.finished, '...to the gate');
  assert.deepEqual(ride.log.filter(e => e.what === 'phrase').map(e => e.name), PHRASES.map(q => q.id), '...phrase by phrase');
  assert.ok(ride.seconds > 130 && ride.seconds < 156, `...in ${ride.seconds.toFixed(1)} s`);
  assert.equal(ride.ticks.length, level.pickups.length, 'every fruit is on the way');
  assert.ok(ride.left.length > 0 && ride.boxes > level.totalCrates * .5, `most boxes are on the way, and some are not (${ride.boxes} of ${level.totalCrates})`);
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
  keeps('count', 2, .12, 'the hops of the count-in are', 'air'); // (the last of them is the one off the arrows)
  keeps('wave', 2, .08, 'the hops of the wave are', 'air');
  keeps('slalom', 2, .12, 'the hops from rail to rail of the slalom are', 'offrail');
  keeps('zigzag', 3, .08, 'the nets of the zig-zag throw him', 'bounce');
  keeps('tower', 2.5, .08, 'the nets of the tower throw him', 'bounce');
  keeps('shaft', 1, .08, 'the kicks of the shaft are', 'kick');
  const taken = evenness(ride).flatMap(({ phrase, off }) => off.map(n => ({ phrase, n: Math.abs(n) })));
  const worst = taken.reduce((a, b) => b.n > a.n ? b : a), mean = taken.reduce((sum, q) => sum + q.n, 0) / taken.length;
  assert.ok(taken.length > ride.ticks.length * .8, `most of the fruit is counted from a take-off (${taken.length} of ${ride.ticks.length})`);
  assert.ok(worst.n <= 4 && mean < .8, `each is taken on its half beat: ${mean.toFixed(2)} steps off it on the average, ${worst.n} at the most (${worst.phrase})`);
  let still = 0, longest = 0, where = 0; // (on a rope he is where it is, and that turns slowly)
  for (let i = steps[PHRASES[0].id] + 60; i < ride.path.length; i++) {
    still = ride.path[i].how !== 'rope' && Math.hypot(...ride.path[i].feet.map((v, k) => v - ride.path[i - 1].feet[k])) < .02 ? still + 1 : 0;
    if (still > longest) [longest, where] = [still, i];
  }
  assert.ok(longest * CONST.fixedStep < BEAT, `nobody waits: still for ${(longest * CONST.fixedStep / BEAT).toFixed(1)} beats at most (${Object.entries(steps).filter(([, at]) => at <= where).at(-1)[0]})`);
  const holds = ride.log.filter(e => e.what === 'catch').map(e => (ride.log.find(q => q.what === 'letgo' && q.step > e.step).step - e.step) * CONST.fixedStep / BEAT);
  assert.ok(holds.length > 15 && Math.max(...holds) < 5, `nothing that swings is held for five beats (${Math.max(...holds).toFixed(2)} at the most)`);
  console.log(`Pier Pressure: ${ride.seconds.toFixed(1)} s from the spawn to the gate, ${PHRASES.length} phrases, ${ride.ticks.length} fruit (${mean.toFixed(2)} steps off the half beat, ${worst.n} at the most), ${ride.boxes} boxes, ${up.toFixed(0)} m up. ${took()}.`);
  level.dispose();

  function everyBox() {
    // (the unseen walls that hold a side view to its line are solid, and nothing to ride along)
    const unseen = level.walls.filter(w => level.isInvisibleWall(w));
    assert.ok(unseen.length === 6 && unseen.every(w => !level.wallRideSurface(w)), 'no wallride takes hold of the walls beside the line');
    const seconds = [-1, 1].map(foot => {
      let along = 0;
      const ride = bot.play({ all: true, foot, watch: () => { along += p.wallriding && unseen.includes(p.wallBox); } }), who = `with the ${foot > 0 ? 'right' : 'left'} foot in front`;
      assert.equal(ride.fail, null, `every box, from the spawn to the gate in one go, ${who} (${ride.fail})`);
      assert.deepEqual(ride.left, [], `nothing is left standing ${who}`);
      assert.equal(ride.boxes, level.totalCrates, `all ${level.totalCrates} boxes ${who}`);
      assert.equal(along, 0, `...and he never rides along thin air ${who}`);
      return ride.seconds;
    });
    console.log(`Pier Pressure: all ${level.totalCrates} boxes in one run, of ${seconds[0].toFixed(1)} s with the left foot in front and ${seconds[1].toFixed(1)} s with the right. ${took()}.`);
    level.dispose();
  }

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
    const marks = id => PHRASES.find(q => q.id === id).marks, alley = bot.play({ ids: ['zigzag'], hold: { y: 1 }, seconds: 12 });
    assert.ok(alley.fail || marks('bend').end - alley.path.at(-1).feet[2] < marks('zigzag').pins, `whoever only runs is stopped in the alley, by the crab or by the boxes behind it (${alley.fail})`);
    const wave = bot.play({ ids: ['wave'], hold: { y: 1 }, seconds: 12 });
    assert.match(String(wave.fail), / dead/, `whoever only runs drowns in the wave (${wave.fail})`);
    // (their round is six beats, and three of them are a way through: one before the cue to two after it)
    for (const [beats, hits] of [[1, false], [3, true], [5.25, false]]) {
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
