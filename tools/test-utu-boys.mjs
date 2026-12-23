import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { withBlockworksRuntime } from './blockworks-runner.mjs';
import { makePilot } from './utu-boys/pilot.mjs';

// The Utu Boys: the campaign's last boss, side on. Three biker koalas tow a broken slab of skatepark down a desert road
// and play a chain along it. The whole fight runs on the production Level and Player.
//
// Part one: the slot and the stage. Part two: nobody at the controls, who must be killed by the chain and stood back up.
// Part three: the debug stops (K and L), one a round and one for the finale. Part four: the whole fight by device input
// alone, played exactly, without a death: so everything they throw can be met. Then again by riders who like to stand
// elsewhere: at either end of the slab, where no place may be a trap, and by one whose fight has been cut short and
// restarted at a dozen odd moments, of which nothing may be left over. Then by one who is exact but slow: he answers what
// is new to him a third of a second late, and later still where he has to make out what it is. If he lives, there is
// time to see everything. Part five: four more riders, each of whom leaves one thing out (he never jumps, never crouches,
// never crawls, never spins): none of them can get through the round that is about it, so the fight needs all four.
// Part six: how long the window for each jump and each spin is, one threat at a time, against a rider who stands still, and how
// late a rider may be who has to get down, or away: nothing in the fight may ask for more than a person has. For the big one
// alone, also how long each thing he does is to be seen before it gets there, and how long it is from one to the next.
const ID = 'utu-boys', SLOT = 'quagmire-boss';
const PARTS = ['stage', 'win', 'homes', 'cuts', 'slow', 'verbs', 'fair'];
const only = process.argv[2]?.split(','), part = name => only.includes(name);
assert.ok(process.argv.length < 4 && (only ?? []).every(name => PARTS.includes(name)), `parts, with commas between them: ${PARTS.join(', ')}`);
// (each part in a process of its own: every one of them builds the level afresh, and node gives little of it back)
if (!only) {
  for (const name of PARTS) {
    const { status } = spawnSync(process.execPath, [fileURLToPath(import.meta.url), name], { stdio: 'inherit' });
    if (status !== 0) process.exit(status ?? 1);
  }
  console.log('PASS The Utu Boys: the slot and the slab, an idle death, four stops, an exact win by input alone, more from either end of the slab, after a dozen false starts and by a slow rider, four riders who each leave a move out and get nowhere, and a fair window for every jump and every spin');
  process.exit(0);
}
const runtime = (run, seconds = 440) => withBlockworksRuntime(run, { modulePath: '/src/levels/utu-boys.ts', source: m => m.UTU_BOYS_LEVEL, levelId: ID, endlessDeaths: true, maxFrames: Math.round(seconds * 60) });
const gone = p => p.state === 'dead' || p.state === 'gameover';

if (part('stage')) await runtime(async r => {
  const { p, l } = r, boss = l.boss, dt = r.dt;
  // ---- part one -----------------------------------------------------------------------------------------------------
  const registry = await r.server.ssrLoadModule('/src/level.ts');
  const campaign = await r.server.ssrLoadModule('/src/campaign.ts');
  assert.ok(registry.normalizeCustomLevelData(r.source), 'the source must survive the import rules');
  assert.equal(registry.findLevel(ID)?.data, r.source, 'the registry serves the source itself');
  assert.equal(registry.findLevel(SLOT), null, 'no level answers to the slot key');
  const slot = campaign.campaignLevelByKey(SLOT);
  assert.equal(slot.levelId, ID); assert.equal(slot.boss, true); assert.equal(!!slot.placeholder, false);
  assert.equal(campaign.campaignLevelById(ID), slot);
  for (const reward of ['campaignHasCourseRewards', 'campaignHasTimeTrial']) assert.equal(campaign[reward](slot), false, reward);
  assert.equal(campaign.levelAllowsCrystal(ID), false); assert.equal(campaign.levelAllowsBonus(ID), false);
  assert.deepEqual(campaign.validateCampaignMapGraph(), []);
  assert.equal(l.isBossLevel, true);
  assert.equal(r.source.encounter, 'utu-boys'); assert.ok(boss, 'the level owns its encounter');
  const kinds = r.source.components.map(c => c.t);
  assert.equal(kinds.filter(k => k === 'gate').length, 1, 'one gate');
  assert.equal(kinds.filter(k => k === 'checkpoint').length, 3, 'a stop for rounds two and three, and the finale');
  assert.ok(r.source.killY < -20, 'killY sits far under the slab');
  assert.ok(p.grounded, 'he starts on his feet');

  // ---- part two -----------------------------------------------------------------------------------------------------
  const spawn = p.pos.clone();
  for (let i = 0; i < 60 * 40 && !gone(p); i++) r.tick({});
  assert.equal(p.state, 'dead', 'a rider who never moves is killed');
  assert.equal(boss.diagnostics.health, boss.maxHealth, 'and has not scratched them');
  assert.ok(p.pos.y > -2, 'on the slab, not by a fall');
  for (let i = 0; i < 60 * 12 && gone(p); i++) r.tick({});
  assert.ok(!gone(p) && p.pos.distanceTo(spawn) < 1.5, 'and is stood back up where he began');
  assert.equal(boss.diagnostics.health, boss.maxHealth);

  // ---- part three ---------------------------------------------------------------------------------------------------
  const stops = [];
  for (const dir of [1, 1, 1, 1, -1, -1, -1, -1]) {
    const moved = p.warpCheckpoint(l, dir); r.tick({});
    const d = boss.diagnostics;
    stops.push([moved, d.round, d.finale, d.health]);
    for (let i = 0; i < 20; i++) r.tick({});
    assert.ok(p.grounded && !gone(p), 'each stop stands him on the slab');
  }
  assert.deepEqual(stops, [[true, 2, false, 7], [true, 3, false, 4], [true, 3, true, 1], [false, 3, true, 1], [true, 3, false, 4], [true, 2, false, 7], [true, 1, false, 10], [false, 1, false, 10]], JSON.stringify(stops));

  // (thrown back off the big one's face, he comes down, stops, and his next jump goes straight up)
  boss.tasks.length = 0; boss.script = (function* () { for (;;) yield; })(); for (let i = 0; i < 30; i++) r.tick({});
  const thrown = p.pos.x; p.encounterRider.rebound(-9, 6);
  for (let i = 0; i < 90; i++) r.tick({});
  assert.ok(p.pos.x < thrown - 1.5 && p.grounded, `thrown back: ${thrown.toFixed(1)} to ${p.pos.x.toFixed(1)}`);
  const stood = p.pos.x; r.tick({ jumpHeld: true }); r.tick({ jumpHeld: true }); let rose = 0;
  for (let i = 0; i < 70; i++) { r.tick({}); rose = Math.max(rose, p.pos.y); }
  assert.ok(rose > 1 && Math.abs(p.pos.x - stood) < .3, `and jumps on the spot: ${rose.toFixed(1)} up, ${(p.pos.x - stood).toFixed(2)} along`);
  // (what he has beaten stays beaten: killed by the flail, he is back at the flail, and they have not got their health back)
  p.warpCheckpoint(l, 1); p.warpCheckpoint(l, 1);
  const pilot = makePilot();
  for (let i = 0; i < 60 * 40 && boss.diagnostics.beat !== 'flail 1'; i++) r.tick(pilot(p, boss.diagnostics));
  assert.equal(boss.diagnostics.health, 2, 'both bottles have gone');
  for (let i = 0; i < 60 * 12 && !gone(p); i++) r.tick({});
  assert.ok(gone(p), 'the flail kills him if he lets it');
  for (let i = 0; i < 60 * 12 && gone(p); i++) r.tick({});
  assert.equal(boss.diagnostics.health, 2);
  for (let i = 0; i < 60 * 6 && !/^flail 1/.test(boss.diagnostics.beat); i++) { assert.doesNotMatch(boss.diagnostics.beat, /hog/); r.tick({}); }
  assert.equal(boss.diagnostics.beat, 'flail 1');

  // (the hammer throw: the end of the chain is in both his fists, and they get there without a jump)
  p.warpCheckpoint(l, 1);
  const thrower = makePilot();
  for (let i = 0; i < 60 * 60 && boss.diagnostics.beat !== 'hammer'; i++) r.tick(thrower(p, boss.diagnostics));
  assert.equal(boss.diagnostics.beat, 'hammer');
  const fists = ['left', 'right'].map(side => p.animationRig.root.getObjectByName(`socket-grip-${side}`));
  let off = 0;
  for (let i = 0; i < 150; i++) {
    if (i > 60) boss.whirl.rate = Math.min(10, 2 + (i - 60) * .1); // (up to the hardest it ever pulls)
    r.tick({});
    const at = fists.map(fist => fist.getWorldPosition(p.pos.clone()));
    if (i > 20) off = Math.max(off, ...at.map(a => a.distanceTo(boss.handle)));
  }
  assert.ok(off < .2, `his fists are on the chain: ${off.toFixed(2)} m off it`);
  console.log(`stage: the slot, an idle death, four stops, a death in round three that does not cost him the first half of it, and the chain in his fists (${off.toFixed(2)} m off)`);
}, 120);

// ---- part four -----------------------------------------------------------------------------------------------------------
/** Exact, but slow: he needs a third of a second for what is new to him, and more to make out what it is. */
const SLOW = { react: .33, read: .1 };
const ORDER = ['rope 1', 'rope 2', 'rope 3', 'crossing 2', 'string 1', 'string 2', 'string 3', 'crossing 3', 'hog 1', 'hog 2', 'flail 1', 'bared', 'haul 1', 'haul 2', 'haul 3', 'hammer', 'aftermath'];
/** The fight from where it is to its end, played exactly by a rider who likes to stand at `home`, or by one who is slow
 * (`person`, see the pilot). */
function win(r, home, person = {}) {
  const { p, l } = r, boss = l.boss, dt = r.dt, pilot = makePilot({ home, ...person });
  const beats = [], used = { jump: 0, crouch: 0, crawl: 0, slide: 0, spin: 0 };
  let was = {}, health = boss.health, beat = boss.diagnostics.beat;
  for (let i = 0; i < 420 / dt; i++) {
    const b = boss.diagnostics;
    r.tick(pilot(p, b)); if (i % 300 === 0) r.trace.length = 0;
    const now = { jump: !p.grounded, crouch: p.crawling && Math.abs(p.speed) < .2, crawl: p.crawling && Math.abs(p.speed) > .5, slide: p.sliding, spin: p.spinning };
    for (const k in now) if (now[k] && !was[k]) used[k]++;
    was = now;
    assert.ok(!gone(p), `exact play is never killed (${b.beat} at ${(i * dt).toFixed(1)} s, at home at ${home})`);
    if (b.beat !== beat) beats.push(beat = b.beat);
    if (b.health !== health) { assert.ok(b.health < health && health - b.health <= 1.001, `one blow, one point (${health} -> ${b.health})`); health = b.health; }
    if (!b.canFinish) continue;
    assert.equal(boss.defeated, true); assert.equal(health, 0);
    assert.deepEqual(beats.filter(name => ORDER.includes(name)), ORDER, 'every part of it, in order, first time');
    return { end: i * dt, used };
  }
  assert.fail(`the fight can be won by input alone (stuck at ${beat}, ${health} left, at home at ${home})`);
}
if (part('win')) await runtime(async r => {
  const { end, used } = win(r, 0);
  assert.ok(used.jump > 45 && used.slide > 18 && used.crouch > 8 && used.crawl > 10 && used.spin > 14, `all of his moves, and many times: ${JSON.stringify(used)}`);
  console.log(`win: ${end.toFixed(0)} s without a death; ${Object.entries(used).map(([k, v]) => `${v} ${k}`).join(', ')}`);
}, 440);
if (part('homes')) for (const home of [-9, 9]) await runtime(async r => {
  console.log(`homes: standing at ${home}: ${win(r, home).end.toFixed(0)} s without a death`);
}, 440);
if (part('cuts')) await runtime(async r => {
  // (cut short in the middle of a dozen beats, back and forth between the rounds)
  const { p, l } = r, pilot = makePilot({ home: 5, seed: 7 });
  let cuts = 0;
  for (const [dir, seconds] of [[1, 3.1], [1, 9.7], [-1, 14.3], [1, 11.9], [1, 2.2], [1, 6.4], [-1, 19.6], [-1, 23.8], [-1, 5.3], [1, 27.1], [1, 1.3], [-1, 7.7]]) {
    p.warpCheckpoint(l, dir); cuts++;
    for (let i = 0; i < seconds * 60; i++) r.tick(pilot(p, l.boss.diagnostics));
    r.trace.length = 0;
  }
  for (let i = 0; i < 4; i++) p.warpCheckpoint(l, 1);
  for (let i = 0; i < 3; i++) p.warpCheckpoint(l, -1);
  assert.equal(l.boss.diagnostics.health, 10);
  console.log(`cuts: after ${cuts} of them: ${win(r, 5).end.toFixed(0)} s without a death`);
}, 640);
if (part('slow')) await runtime(async r => {
  console.log(`slow: a third of a second late: ${win(r, 0, SLOW).end.toFixed(0)} s without a death`);
}, 440);

// ---- part five -----------------------------------------------------------------------------------------------------------
// (who, where he starts, and the health of theirs he cannot get past)
if (part('verbs')) for (const [without, stop, wall] of [['spin', 1, 10], ['jump', 1, 10], ['crouch', 1, 9], ['crawl', 2, 7]]) await runtime(async r => {
  const { p, l } = r, boss = l.boss, dt = r.dt, pilot = makePilot({ without });
  for (let i = 1; i < stop; i++) p.warpCheckpoint(l, 1);
  let low = boss.health, deaths = 0, dead = false;
  for (let i = 0; i < 100 / dt; i++) {
    r.tick(pilot(p, boss.diagnostics));
    low = Math.min(low, boss.health);
    if (gone(p) && !dead) deaths++;
    dead = gone(p);
  }
  assert.ok(low >= wall, `he who never ${without}s must not get past ${wall} (${low})`);
  console.log(`verbs: never a ${without}: stuck at ${low} of ${boss.maxHealth} after 100 s, ${deaths} deaths`);
}, 110);

// ---- part six ------------------------------------------------------------------------------------------------------------
if (part('fair')) await runtime(async r => {
  const { p, l } = r, boss = l.boss, dt = r.dt;
  // (nobody looks at him here: he is not drawn, which is four times as quick, unless he has been knocked down, for then his body is the one that gets up)
  const looks = p.finishVisualStep; p.finishVisualStep = function (...a) { if (this.isBailing || this.bailRecoverT >= 0) looks.apply(this, a); else this.group.position.copy(this.pos); };
  const forever = function* () { for (;;) yield; };
  /** How many of from..to are fine, if those that are lie side by side: every fourth, and then the two edges. */
  const span = (from, to, fine) => {
    const seen = new Map(), ok = at => { if (at < from || at > to) return false; if (!seen.has(at)) seen.set(at, fine(at)); return seen.get(at); };
    let first = null, last = null;
    for (let at = from; at <= to; at += 4) if (ok(at)) { first ??= at; last = at; }
    if (first === null) return 0;
    while (ok(first - 1)) first--;
    while (ok(last + 1)) last++;
    return last - first + 1;
  };
  const tap = [[-3, 0]], twice = [[-3, 0], [12, 15]];
  /** One threat and nothing else, against a rider who stands still in the middle; `press` says when he holds Jump, from
   * the frame he leaves the floor (or another button, from the frame he goes down). How many frames there are to do it in. */
  const windowOf = (round, threat, press, button = 'jumpHeld') => {
    const go = at => {
      boss.debugRound(round); p.warpCheckpoint(l, 0); boss.debugRound(round);
      p.respawn(l, true, false, { position: p.pos.clone().set(0, .6, 0) }); boss.debugRound(round);
      boss.tasks = []; boss.script = (function* () { yield* boss.wait(.4); yield* threat(); yield* forever(); })();
      let after = 0;
      for (let i = 0; i < 260; i++) {
        r.tick({ [button]: press.some(([a, b]) => i - at >= a && i - at < b) });
        if (gone(p)) return i;
        if (at < 900 && i > at + 75) return null;
        after = i;
      }
      return at > 900 ? after : null;
    };
    const due = go(999); // (nobody jumps: when it gets him)
    assert.ok(due < 255, 'left alone, it kills him');
    return span(due - 48, due + 6, at => go(at) === null) * dt * 1000;
  };
  const wave = o => function* () { yield* boss.send({ at: 0, end: 'r', kind: 'hump', ...o }); };
  /** The big one's: one, one with both hands, or (`again`) another that long after it. */
  const big = (speed, tall = false, again = 0) => function* () { boss.cracks(speed, tall); if (again) { yield* boss.wait(again); boss.cracks(speed); } };
  /** The same for one time round of the skipping rope, all those before it jumped exactly: how long before it is under him
   * he may leave the floor. */
  const ropeWindow = (k, press, passes = 1) => {
    return dt * 1000 * span(2, 42, early => {
      r.trace.length = 0;
      boss.debugRound(2); p.respawn(l, true, false, { position: p.pos.clone().set(0, .6, 0) }); boss.debugRound(2);
      boss.tasks = []; boss.script = (function* () { boss.chain.level = 3; boss.chain.slack = 0; yield* boss.wait(.4); yield* boss.skipping(0); yield* forever(); })();
      const pilot = makePilot();
      let left = null, fine = false;
      for (let i = 0; i < 3000 && !gone(p); i++) {
        const b = boss.diagnostics;
        if (b.rope.passes > k + passes - 1 && p.grounded) { fine = true; break; }
        if (left === null && b.rope.passes === k && b.rope.rate > 0 && b.rope.phi > 2 && b.rope.due <= early * dt) { left = i; if (b.rope.due < (early - 1.5) * dt) break; } // (it was due before he could press: no other press than the one before)
        const mine = b.rope.passes >= k;
        r.tick(mine ? { jumpHeld: left !== null && press.some(([a, z]) => i - left >= a + 3 && i - left < z + 3) } : pilot(p, b));
      }
      return fine;
    });
  };
  /** One knot along a string that is otherwise at rest: how long before it is under him, and after, he may start to spin. */
  const knotWindow = (speed, size) => dt * 1000 * span(-24, 48, early => {
    r.trace.length = 0;
    boss.debugRound(1); p.respawn(l, true, false, { position: p.pos.clone().set(0, .6, 0) }); boss.debugRound(1);
    let knot = null, pressed = null;
    boss.tasks = []; boss.script = (function* () { const from = boss.actor('l'); yield* boss.wait(.4); const wave = yield* boss.knot('l', .3, size, () => from.koala.fist[from.near]); wave.speed = speed; knot = wave; yield* forever(); })();
    for (let i = 0; i < 400 && !gone(p); i++) {
      const ahead = knot ? (p.pos.x - knot.x) * knot.dir : 99;
      if (pressed === null && ahead / speed <= early * dt) pressed = i;
      r.tick({ spinHeld: pressed !== null && i - pressed < 3 });
      if (knot?.returns) return true;
      if (ahead < -5) return false;
    }
    return false;
  });
  for (const [what, round, threat, press, least, button] of [
    ['a wave, slow', 1, wave({}), tap, 285], ['a wave, fast', 1, wave({ speed: 9.4 }), tap, 300], ['one from either end', 1, function* () { yield* boss.both(boss.send({ at: 0, end: 'l', kind: 'hump', speed: 9.4 }), boss.send({ at: 0, end: 'r', kind: 'hump', speed: 9.4 })); }, tap, 300],
    ['a tall wave, jumped twice', 1, wave({ tall: true, speed: 9 }), twice, 285], ['two waves, jumped twice', 1, wave({ twice: true }), twice, 330],
    ['a wave overhead, crouched under for half a second', 1, function* () { yield* boss.swing(true); yield* boss.send({ at: 0, end: 'r', kind: 'dip' }); }, [[0, 30]], 420, 'grabHeld'],
    ["one of the big one's waves", 1, big(11.4), tap, 300], ['the slowest of them', 1, big(9.6), tap, 270], ['two of them, jumped twice', 1, big(11.4, false, .19), twice, 330], ['his tall one, jumped twice', 1, big(9.6, true), twice, 285],
    ['fire on the slab', 1, function* () { boss.ignite(7, [-1], 11, 12); }, tap, 435],
  ]) {
    const ms = windowOf(round, threat, press, button);
    console.log(`fair: ${what}: ${ms.toFixed(0)} ms`);
    assert.ok(ms >= least, `${what}: ${ms.toFixed(0)} ms, and a person wants ${least}`);
  }
  for (const [what, k, press, passes, least] of [
    ['the rope, first time it burns', 1, tap, 1, 550], ['the rope at its quickest', 21, tap, 1, 430],
    ['two ropes, a jump for each', 11, [[-3, 0], [26, 29]], 2, 510], ['and again, near the end', 23, [[-3, 0], [26, 29]], 2, 510],
  ]) {
    const ms = ropeWindow(k, press, passes);
    console.log(`fair: ${what}: ${ms.toFixed(0)} ms`);
    assert.ok(ms >= least, `${what}: ${ms.toFixed(0)} ms, and a person wants ${least}`);
  }
  for (const [what, speed, size, least] of [['a knot, at its first pace', 7.5, 1.75, 465], ['a knot sent back', 10.3, 1.75, 405], ["the quickest of the big one's", 12.9, 2.15, 375]]) {
    const ms = knotWindow(speed, size);
    console.log(`fair: ${what}, spun: ${ms.toFixed(0)} ms`);
    assert.ok(ms >= least, `${what}: ${ms.toFixed(0)} ms, and a person wants ${least}`);
  }
  /** The spare tyre: how many frames there are to begin a spin in. */
  const tyreWindow = () => {
    const go = at => {
      boss.debugRound(2); p.respawn(l, true, false, { position: p.pos.clone().set(0, .6, 0) }); boss.debugRound(2);
      boss.tasks = []; boss.script = (function* () { boss.lone = true; yield* boss.serve(1); yield* forever(); })();
      for (let i = 0; i < 400 && boss.diagnostics.tyre.state !== 'back'; i++) { r.tick({ spinHeld: i >= at && i < at + 3 }); if (p.isBailing) return i; }
      return null;
    };
    const due = go(999); return dt * 1000 * span(due - 48, due + 3, at => go(at) === null);
  };
  /** A part of round two, met by a rider like this who likes to stand at `home`: true once the string has gone cold for him, false if
   * they start on it again, null if it is the end of him. */
  const through = (part, who, home = 0) => {
    r.trace.length = 0;
    boss.debugRound(2); p.respawn(l, true, false, { position: p.pos.clone().set(home, .6, 0) }); boss.debugRound(2);
    let end = null; const pilot = makePilot({ home, ...who });
    boss.tasks = []; boss.script = (function* () { yield* boss.wait(.4); end = yield* part(); yield* forever(); })();
    for (let i = 0; i < 3600 && end === null && !gone(p); i++) r.tick(pilot(p, boss.diagnostics));
    return gone(p) ? null : end;
  };
  /** How much too late he may be, all through it, about every one thing of a kind, who is exact in all else (`who` makes him so). */
  const lateBy = (part, who, home) => {
    const go = late => through(part, who(late * dt || 1e-9), home);
    let fine = 0, late = 90; assert.ok(go(0), 'in time, it is survived');
    while (late - fine > 1) { const at = fine + late >> 1; if (go(at)) fine = at; else late = at; }
    return fine * dt * 1000;
  };
  const of = kind => shift => ({ shift, kind });
  for (const [what, measure, least] of [
    ['a tyre, spun', tyreWindow, 430], ['the string tipping: to be gone from under it', () => lateBy(() => boss.limbo(0, false), of('^turn')), 670],
    ['the same, from right out at the end of the slab', () => lateBy(() => boss.limbo(0, false), of('^turn'), 11), 450],
    ['a chord: to be off to a still place', () => lateBy(() => boss.chords(0, false), of('^chord')), 610], ['the string coming down: to be down before it', () => lateBy(() => boss.limbo(1, false), react => ({ react })), 510],
  ]) {
    const ms = measure();
    console.log(`fair: ${what}: ${ms.toFixed(0)} ms`);
    assert.ok(ms >= least, `${what}: ${ms.toFixed(0)} ms, and a person wants ${least}`);
  }
  // (a tyre bowls him over, and no more than that: the string lets him up again)
  for (const home of [0, 9]) assert.equal(through(() => boss.limbo(1, false), { without: 'spin' }, home), false, `bowled over under the string, he gets up again (at home at ${home})`);

  // The big one alone. What he does with the flail is asked of him, so that this is always the fight's own: `casts` and `slams`, each as it is told.
  const enough = (what, ms, least) => { console.log(`fair: ${what}: ${ms.toFixed(0)} ms`); assert.ok(ms >= least, `${what}: ${ms.toFixed(0)} ms, and a person wants ${least}`); };
  const begin = (home, script) => { r.trace.length = 0; boss.debugRound(3); p.respawn(l, true, false, { position: p.pos.clone().set(home, .6, 0) }); boss.debugRound(3); boss.tasks = []; boss.script = (function* () { yield* boss.wait(.3); yield* script(); yield* forever(); })(); };
  const casts = [], slams = [];
  boss.cast = function* (...told) { casts.push(told); }; boss.slam = function* (...told) { slams.push(told); if (told[0]) boss.flailing = 'back'; }; boss.faceful = function* () { return true; };
  begin(0, () => boss.flail()); for (let i = 0; i < 400 && !slams.at(-1)?.[0]; i++) r.tick({});
  delete boss.cast; delete boss.slam; delete boss.faceful;
  assert.ok(casts.length === 3 && slams.length === 6, `three casts and six slams: ${casts.length}, ${slams.length}`);
  /** On the Hog's tail, with the weight in his fist. */
  const armed = function* () { const b = boss.brute, f = b.koala.fist.l; b.jump(22, 0); b.mode = 'tail'; b.play('cruise'); yield* boss.wait(.3); boss.ball.put(f.x - .6, f.y - 2.4, .1); boss.hold = 'flail'; yield* boss.dangle(.5, 1); };
  /** A slam where a rider `off` metres to the side of it stands and waits. */
  const slam = (told, off) => function* () { yield* armed(); const s = boss.slam(...told); for (;;) { const at = boss.riderPos.x; boss.riderPos.x = at - off; const { done } = s.next(); boss.riderPos.x = at; if (done) return; yield; } };
  /** What he can do about it, tried at one step after another: how many of those get him through (`act`: what he presses, that many steps after). */
  const saves = (home, script, act, from = 48, on = 6) => {
    const go = at => { begin(home, script); for (let i = 0; i < 420; i++) { r.tick(act(i - at)); if (gone(p)) return i; if (at < 900 && i > at + 80) return null; } return null; }, due = go(999);
    assert.ok(due, 'left alone, it kills him');
    return span(due - from, due + on, at => go(at) === null) * dt * 1000;
  };
  const jump = k => ({ jumpHeld: k >= 0 && k < 3 }), slide = k => k >= 0 && k < 34 ? { moveX: -1, grabHeld: true } : {};
  const first = casts[0], hot = casts[2], quickest = hot[0] * (1 + hot[2] * 5); // (the sixth time along: the quickest that comes back low)
  enough('the flail along the slab, the first time', saves(0, function* () { yield* armed(); yield* boss.cast(first[0], [first[1][0]]); }, jump), 345);
  enough('the flail at its quickest, on its way back', saves(0, function* () { yield* armed(); boss.ball.put(-12.6, hot[1][5], 0); boss.flailing = 'mow'; yield* boss.poise(-1, .3, 24.9 * quickest / 1.02); yield* boss.trail(1.02 / quickest, 12.3, hot[1][5]); boss.flailing = 'held'; }, jump), 360);
  const last = slams.at(-2);
  boss.ignite = () => {}; enough('out from under it', saves(0, function* () { yield* armed(); yield* boss.slam(...last); }, slide), 540); delete boss.ignite;
  enough('its fire, on one side', saves(0, slam(last, -4.8), jump), 435);
  enough('its fire and the weight in it, on the other, one jump for both', saves(0, slam(last, 4.8), jump), 285);

  // How long each of them is to be seen before it gets to him, and how long he has between one and the next, wherever he stands. (Nothing kills him here: it is only written down when it would.)
  const port = p.encounterRider, kill = port.kill, blows = []; let clock = 0; port.kill = () => { blows.push(clock); };
  const signs = { out: [], back: [] }, gaps = [];
  for (const home of [-9, 0, 9]) {
    begin(home, function* () { yield* armed(); yield* boss.cast(...hot); }); blows.length = 0; let hangs = null, was = 0, gone_ = null;
    for (clock = 0; clock < 24; clock += dt) {
      r.tick({}); const { poised, x } = boss.diagnostics.ball;
      if (poised > 0 && !was) hangs = { at: clock, way: x > 0 ? 'out' : 'back' }; was = poised;
      if (blows.length) { if (hangs) { signs[hangs.way].push(clock - hangs.at); if (gone_ !== null) gaps.push(clock - gone_); hangs = null; } gone_ = clock; blows.length = 0; }
    }
  }
  assert.equal(signs.out.length + signs.back.length, 3 * hot[1].length, 'every one of them, from each of three places');
  const least = list => Math.min(...list) * 1000;
  enough('it hangs there before it comes, on its way out', least(signs.out), 585); enough('and on its way back', least(signs.back), 600);
  assert.ok(least(signs.back) > least(signs.out) - 20, 'the way back is told as long before as the way out');
  enough('between one time along the slab and the next', least(gaps), 1155);

  // The Hog: how long its nose is in the picture before its belly is over him, and how long he has to spin at the bottle as it goes by; and from the fire it spits to the belly behind it.
  const passes = home => {
    begin(home, () => boss.overTheTop()); const pilot = makePilot({ home }), seen = {}; let blaze = null;
    for (clock = 0; clock < 30 && seen.belly2 === undefined; clock += dt) {
      const b = boss.diagnostics; r.tick(pilot(p, b)); const { x } = boss.brute.hog.at, n = b.beat === 'hog 1' ? 1 : b.beat === 'hog 2' ? 2 : 0, off = Math.abs(p.pos.x - x);
      if (!n || !boss.brute.track.on) continue;
      if (Math.abs(x) - 5.3 < 18.9) seen[`nose${n}`] ??= clock;
      if (boss.over_ && off < 5.6) seen[`belly${n}`] ??= clock;
      if (n === 2) for (const f of boss.fires) if (f.wait <= 0 && Math.abs(f.x - p.pos.x) < .5) blaze ??= clock;
    }
    return { nose: Math.min(seen.belly1 - seen.nose1, seen.belly2 - seen.nose2), blaze: seen.belly2 - blaze };
  };
  const hogs = [-9, 0, 9].map(passes);
  enough('the Hog, from the first of its nose to its belly over him', least(hogs.map(h => h.nose)), 2565); enough('from the fire it spits to the belly behind it', least(hogs.map(h => h.blaze)), 900);
  port.kill = kill;
  // (counted from when it starts on him, for how long it takes to get that far is never twice the same)
  const bottle = at => { begin(0, () => boss.overTheTop()); let zero = null; for (let i = 0; i < 900 && !gone(p); i++) { if (boss.over_) zero ??= i; const k = zero === null ? -1 : i - zero; if (boss.burst) return true; if (k > at + 30) return false; r.tick(k < 0 ? {} : { grabHeld: true, moveX: k < 8 ? 0 : Math.floor(k / 30) % 2 ? -1 : 1, spinHeld: k >= at && k < at + 3 }); } return false; };
  enough('the bottle under the Hog, spun', span(90, 170, bottle) * dt * 1000, 735);

  // (A knot he bats back at a man who stands at the very end of the slab, an arm's length from him, can be spun there as anywhere
  // else. Nothing kills this one but being hauled aboard, and spinning is all he does.)
  port.kill = (cause, at) => { if (cause === 'crush') kill(cause, at); };
  r.trace.length = 0; boss.debugRound(4); p.respawn(l, true, false, { position: p.pos.clone().set(-11.5, .6, 0) }); boss.debugRound(4);
  let rest = 0, spin = 0, haul = null;
  for (let i = 0; i < 60 * 70 && haul === null; i++) {
    const knot = boss.chain.waves.find(w => w.kind === 'cold');
    if (--rest <= 0 && knot?.speed > 0 && (p.pos.x - knot.x) * knot.dir > -.3 && Math.abs(p.pos.x - knot.x) / knot.speed < .24) { spin = 3; rest = 28; }
    r.tick({ spinHeld: spin-- > 0 }); assert.ok(!gone(p), `from the end of the slab too, every knot can be sent back (${boss.diagnostics.beat})`);
    if (boss.diagnostics.beat === 'hammer') haul = i * dt;
  }
  assert.ok(haul !== null, 'the haul can be won from the very end of the slab'); console.log(`fair: the haul, won by spins alone from the very end of the slab in ${haul.toFixed(0)} s`);
  port.kill = kill;
}, 20000);

console.log(`PASS The Utu Boys, in part: ${only.join(', ')}.`);
process.exit(0);
