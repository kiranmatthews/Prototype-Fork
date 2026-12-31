import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { PerspectiveCamera } from 'three';
import { fileURLToPath } from 'node:url';
import { withBlockworksRuntime } from './blockworks-runner.mjs';
import { AVERAGE, GOOD, HANGS, makePilot, ROCK, ROUND } from './king-tide/pilot.mjs';

// King Tide: on foot, from stool to stool, on a sandbar the tide comes in over. The whole fight runs on the production Level and
// Player, with the jumps the game gives him on foot.
//
//   stage   the level and its rules; its opening; nobody at the controls, who is spared by the first slam and killed by the second, and stood back up; what
//           drowns and what does not; the sand, its fence, and the way back up on to the stools, with him on one as well; a coconut that gets whoever stands on a
//           log, wherever on it; and whoever runs in where the log has gone from under him
//   stops   K and L through the four rounds and back, and from the middle of each to every other; and a death in every turn of the fight, after which it
//           begins again where that round began, as if it had just been gone to; but a log that is out from under his throne stays out
//   win     the whole fight by device input alone, played exactly, without a death, and three quarters of it from stool to stool; what he does in it, how often,
//           and what comes of him after each of the five belly hits; that nothing kills the rider any more once it is won; and the new king, on a stool of his own
//   people  the same by riders who are exact but not quick, have eight ways and no more, hold Spin in every air, or tap Jump at the very kick
//   verbs   by riders who leave one thing out: none of them gets through the round that is about it
//   cuts    after a dozen false starts, of which nothing may be left over; and the same try twice over, which has to be the same to a hair
//   throw   normal steering with or without an opening, the yellow X and bounce shot, moving fishing nets, and the final body slam
//   fair    how long there is for every jump and every spin, two in a row as well, and how late he may be to leave a stool that is about to be come down on; and
//           coconuts in pairs, with a third stool to go to
//   crowd   two simulated people, a dozen fights each: how often they die (named only: it takes some minutes)
const ID = 'king-tide', PARTS = ['stage', 'stops', 'win', 'people', 'verbs', 'cuts', 'throw', 'fair'], ALL = [...PARTS, 'crowd'];
const only = process.argv[2]?.split(','), part = name => only.includes(name);
assert.ok(process.argv.length < 4 && (only ?? []).every(name => ALL.includes(name)), `parts, with commas between them: ${ALL.join(', ')}`);
// (each part in a process of its own: every one of them builds the level afresh, and node gives little of it back)
if (!only) {
  for (const name of PARTS) { const { status } = spawnSync(process.execPath, [fileURLToPath(import.meta.url), name], { stdio: 'inherit' }); if (status !== 0) process.exit(status ?? 1); }
  console.log('PASS King Tide: the stage and its rules, four stops, an exact win by input alone, different kinds of rider who win and four who cannot, nothing left over after a dozen false starts, free steering, net launches, a slam finish, and a fair window for every jump and every spin');
  process.exit(0);
}

const DT = 1 / 60, HEALTH = [14, 11, 8, 5];
const down = p => p.state === 'dead' || p.state === 'gameover';
/** The level with the rider on it, as the game has them, and the few things every part does with them. */
const runtime = (run, seconds = 600) => withBlockworksRuntime(async r => {
  const { p, l } = r, boss = l.boss, { JAK_DIRECT_PHYSICS } = await r.server.ssrLoadModule('/src/animation/jakDirectMotion.ts');
  p.onFootJumpStudy = { ...JAK_DIRECT_PHYSICS, flip: true };
  // (nobody looks at him here: he is not drawn, which is four times as quick, unless he has been knocked down, for then his body is the one that gets up)
  const looks = p.finishVisualStep; p.finishVisualStep = function (...a) { if (this.isBailing || this.bailRecoverT >= 0) looks.apply(this, a); else this.group.position.copy(this.pos); };
  const tick = input => { r.tick(input); if (r.trace.length > 600) r.trace.length = 0; };
  const forever = function* () { for (;;) yield; };
  /** Everything stands still but for one thing he does. */
  const does = thing => { boss.tasks = []; boss.script = (function* () { if (thing) yield* thing(); yield* forever(); })(); };
  /** Round `n`, and the rider on his feet at a place in it, not shaken by anything. */
  const place = (n, [x, y, z], thing) => { if (down(p)) { boss.debugRound(n); p.respawn(l, false); } boss.debugRound(n); l.meshSideCollisions.resetMotion(); p.pos.set(x, y, z); p.settle(l); does(); for (let i = 0; i < 6; i++) tick({}); p.invulnTimer = 0; if (thing) does(thing); };
  /** On and on with this input until something is so; how many steps it took. */
  const until = (so, input = {}, most = 900) => { let n = 0; for (; n < most && !so(); n++) tick(typeof input === 'function' ? input(n) : input); return n; };
  /** The rows of the race have run so far (in gaps between two stools), and run so fast. */
  const rows = (flow, run) => { const { stools, water } = boss; stools.run = run * r.sourceModule.KING.race.gap; water.flow = water.state.race = flow; stools.stream(0, 0); stools.step(0, water.state.level); for (const s of stools.all) s.put(true, boss.round); };
  const toward = (x, z) => { const dx = x - p.pos.x, dz = z - p.pos.z, d = Math.hypot(dx, dz) || 1; return { moveX: dx / d, moveY: -dz / d }; };
  /** The fight from its first step, for the pilot. */
  const afresh = (seed = 1) => { p.respawn(l, true); boss.reset(true); p.respawn(l, true); boss.seed = seed * 7919; };
  await run({ ...r, boss, tick, does, place, rows, until, toward, afresh, hurt: () => down(p) || p.isBailing });
}, { modulePath: '/src/levels/king-tide.ts', source: m => m.KING_TIDE_LEVEL, levelId: ID, endlessDeaths: true, maxFrames: Math.round(seconds * 60) });

// ---- the stage -----------------------------------------------------------------------------------------------------------------
if (part('stage')) await runtime(async r => {
  const { p, l, boss, tick, does, place, until, toward } = r, d = () => boss.diagnostics, { KING } = r.sourceModule;
  const registry = await r.server.ssrLoadModule('/src/level.ts');
  assert.ok(registry.normalizeCustomLevelData(r.source), 'the source must survive the import rules');
  const camera = r.source.trampolineCamera;
  assert.deepEqual(registry.parseCustomLevelJson(JSON.stringify(r.source))?.trampolineCamera, camera, 'the arena shot survives export');
  assert.equal(registry.findLevel(ID)?.data, r.source, 'the registry serves the source itself');
  assert.equal(l.isBossLevel, true); assert.equal(r.source.encounter, ID); assert.ok(boss, 'the level owns its encounter');
  const kinds = r.source.components.map(c => c.t), logs = r.source.components.filter(c => /^(Stool|Throne) /.test(c.nm ?? ''));
  assert.equal(kinds.filter(k => k === 'gate').length, 1, 'one gate'); assert.equal(kinds.filter(k => k === 'checkpoint').length, 3, 'a stop for every round after the first');
  assert.equal(logs.length, 12); for (const c of logs) { assert.equal(c.t, 'mover', c.nm); assert.equal(c.amp, 0, `${c.nm} goes nowhere by itself`); assert.equal(c.edgeGrinding, false, c.nm); }
  const times = await r.server.ssrLoadModule('/src/boss/tideTimes.ts'); assert.deepEqual([ROCK, ROUND, HANGS], [{ z: KING.rock.z, r: KING.rock.r, top: KING.rock.top }, times.ROUND, times.HANGS], 'the pilot knows the place as it is');
  assert.equal(boss.straight, true); assert.ok(r.source.killY < -20); assert.ok(p.grounded && !p.freeSkate, 'he starts on his feet');
  for (const [i, a] of KING.ring.entries()) for (const b of KING.ring.slice(i + 1)) assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) > KING.stool.r * 2 + 2, 'there is a gap between any two stools');

  // Nobody at the controls. He is asleep, and is woken; the first slam is for the stool next door, and throws whoever stands where he does; the second is for his.
  const spawn = p.pos.clone(), slams = [], acts = []; let was = '', opens = null, thrown = 0; assert.ok(d().arriving && d().beat === 'opening', 'it begins with him asleep');
  const seen = until(() => { const { act, arriving, beat } = d(); if (act !== was) acts.push(act); if (act === 'slam' && was !== act) slams.push(d().king); was = act; if (!arriving && opens === null) opens = beat; thrown = Math.max(thrown, d().flung); return down(p); }, {}, 60 * 30) * DT;
  assert.deepEqual(acts.slice(0, 5), ['heap', 'wake', 'sitUp', 'sitBoom', 'rise'], 'he sleeps, wakes, drums and gets up'); assert.equal(opens, 'opening'); assert.ok(!d().arriving); assert.equal(thrown, 17, 'the stool next door to a slam throws him');
  assert.equal(p.state, 'dead', 'a rider who never moves is killed'); assert.equal(slams.length, 2, `by the second slam (${slams.length})`); assert.ok(seen > 9 && seen < 20, `after ${seen.toFixed(0)} s`); assert.equal(d().health, 14, 'and has not scratched him'); assert.ok(p.pos.y > -.5);
  const away = until(() => !down(p)); assert.ok(away < 180 && p.pos.distanceTo(spawn) < 1, `stood back up where he began, after ${(away * DT).toFixed(1)} s`); assert.equal(d().health, 14);
  // (what he has seen he has seen: this time the first is for him)
  const again = until(() => down(p), {}, 60 * 12); assert.ok(down(p) && again * DT < 4, 'and the second try is not a look at it any more');

  // The board stays where it lies.
  place(1, [0, 1.62, 0]); for (let i = 0; i < 70; i++) tick({ moveX: i < 50 ? .2 : 0, jumpHeld: i < 60 }); assert.equal(p.freeSkate, false, 'holding Jump on the run puts him on no board');

  // Over the sand: down among the stools, and up again with a tap from anywhere but right under the rim.
  for (const gap of [.6, 1.2, 2]) { place(1, [8.4 - 2.4 - gap, .02, 0]); assert.ok(d().sand, 'he stands on the sand'); tick({ jumpHeld: true }); tick({ moveX: 1, jumpHeld: true }); tick({ moveX: 1 }); until(() => p.grounded, { moveX: 1 }); assert.equal(d().on, 2, `up on the stool from ${gap} m in front of it`); }
  place(1, [0, .02, 9.6]); until(() => false, { moveX: 1 }, 220); until(() => false, { moveY: -1 }, 120); assert.ok(!down(p) && Math.abs(p.pos.x) < KING.bar.x - 1 && Math.abs(p.pos.z) < KING.bar.z - 1, 'the shore is fenced off');

  // Over the sea: a step off a stool drowns him; a jump that is short by a little is caught; one who hangs from a stool goes down with it.
  place(2, [0, 3.42, 0]); assert.equal(d().sand, false); until(() => down(p), { moveX: 1 }, 200); assert.ok(down(p) && p.waterDeathSurface === KING.sea.flood, 'it is deep now'); until(() => !down(p)); until(() => false, {}, 90); assert.ok(!down(p) && p.grounded && d().round === 2, 'and he is not drowned again as he comes back');
  const way = [4.2 / 7.16, -5.8 / 7.16], short = () => { place(2, [-way[0] * 1.1, 3.42, -way[1] * 1.1]); for (let i = 0; i < 3; i++) tick({ ...toward(4.2, -5.8), jumpHeld: i < 2 }); until(() => p.state !== 'air', () => toward(4.2, -5.8), 90); assert.equal(p.state, 'hang', 'he has the rim'); assert.equal(d().on, 4, 'and the stool knows it'); };
  short(); until(() => p.grounded, n => ({ jumpHeld: n > 5 && n < 9 }), 120); assert.ok(p.grounded && !down(p), 'he climbs out');
  short(); boss.stools.logs[4].drive(3, 0); until(() => p.state !== 'hang'); assert.ok(down(p), 'hanging from it saves nobody from the water');
  until(() => !down(p)); short(); boss.stools.tires = true; const hung = until(() => p.state !== 'hang'); assert.ok(down(p) && hung * DT > 1.4, `it tires under him all the same (${(hung * DT).toFixed(1)} s)`);
  // Whoever stands on one for too long goes down with it; and it comes up again.
  until(() => !down(p)); place(2, [0, 3.42, 0]); boss.stools.tires = true; const stood = until(() => down(p)) * DT; assert.ok(stood > 3 && stood < 4, `a stool bears him for ${stood.toFixed(1)} s`);
  until(() => !down(p)); place(2, [0, 3.42, 0]); boss.stools.tires = true; until(() => false, {}, 120); const sunk = d().stools[0]; assert.ok(sunk.rest - sunk.at[1] > .5); tick({ ...toward(4.2, -5.8), jumpHeld: true }); tick(toward(4.2, -5.8)); until(() => p.grounded, () => toward(4.2, -5.8)); until(() => false, {}, 60); assert.ok(d().stools[0].rest - d().stools[0].at[1] < .05, 'left alone, it comes up again');
  // Nobody gets up on the rock as long as he does not sit there: the foam that lies on it in the flood is orange by the time he is near, and gives him a bounce to get back.
  const foam = () => d().marks.find(m => m.kind === 'foam')?.heat; place(2, [0, 3.42, 5.8]); assert.equal(foam(), 0, 'it is surf to whoever is a long way off');
  for (const x of [-4.2, 4.2]) {
    place(2, [x, 3.42, -7.4]); assert.ok(foam() > .7, `and orange to whoever stands before it (${foam()})`); tick({ jumpHeld: true }); let near = 9; until(() => d().flung > 0 || down(p) || p.state === 'hang', n => { near = Math.min(near, p.pos.z); return { ...toward(x / 3, -16), jumpHeld: n > 16 && n < 20 }; }, 160);
    assert.ok(d().flung > 0 && !down(p) && near < KING.rock.z + KING.rock.r + .5, `the rock is no way out (${near.toFixed(1)})`); until(() => p.grounded || down(p), () => Math.hypot(x - p.pos.x, p.pos.z + 7.9) > .1 ? toward(x, -7.9) : {}); assert.ok(!down(p) && d().on >= 0, `he can steer back to a stool from the foam (${x}, ${p.state}, ${p.pos.toArray()})`);
  }
  // Up by its rim on to the stool he stands on, all the way round.
  let ups = 0; for (let a = 0; a < 360; a += 9) {
    const dir = [Math.sin(a * Math.PI / 180), Math.cos(a * Math.PI / 180)], seat = boss.stools.logs[0]; place(2, [-8.4, 3.42, 0]); boss.king.stand(seat.at, 0, seat); boss.king.play('idle'); for (let i = 0; i < 2; i++) tick({});
    p.pos.set(dir[0] * 3.4, 3.2, dir[1] * 3.4); p.prevPos.copy(p.pos); p.vVel = -2; p.grounded = false; p.state = 'air'; until(() => p.state === 'hang' || down(p), toward(0, 0), 60); if (p.state !== 'hang') continue;
    until(() => p.grounded || down(p), n => ({ ...toward(0, 0), jumpHeld: n % 30 > 8 && n % 30 < 13 }), 90); assert.ok(p.grounded && !down(p), `he climbs up beside him, ${a} degrees round`); ups++;
  } assert.ok(ups > 30, `from nearly everywhere (${ups} of 40)`);
  // A coconut is for the whole of a log, and not only for the middle of it; and there is no wait in the sun at the back of the moored one.
  for (const [x, z] of [[0, 0], [0, 2.1], [2.1, 0], [-1.5, -1.5]]) { until(() => !down(p)); place(3, [x, 4.62, KING.race.moored[1] + z], function* () { yield* boss.wait(.05); yield* boss.lobs(false); }); let i = 0; for (; i < 200 && !down(p); i++) tick({}); assert.ok(down(p) && p.pos.y > 4, `it gets whoever stands on the log, ${Math.hypot(x, z).toFixed(1)} m off its middle`); }
  // Whoever runs on, in where the log has gone from under him, is not swallowed by the next: the thud gives him room to steer back to the far row.
  for (const hold of [0, 9, 18, 30, 60]) {
    until(() => !down(p)); place(3, [0, KING.rock.top + .02, KING.rock.z + KING.rock.r - 1.2]); boss.loose = true; boss.foam = 0; does(function* () { while (!boss.struck) yield; boss.struck = boss.loose = false; yield* boss.drops(1); });
    let n = 0; for (; n < 60 && d().act !== 'dropped'; n++) tick({ ...toward(0, KING.rock.z), spinHeld: n > 2 && n < 6 }); assert.equal(d().act, 'dropped', 'the log is out'); let throws = 0, air = 0, was = 0;
    for (let i = 0; i < 180; i++) { const log = boss.stools.logs[7]; tick(throws ? toward(log.at.x, log.at.z) : i < hold ? { moveY: 1 } : {}); const { flung } = d(); if (flung > was + 1) throws++; was = flung; air = Math.max(air, p.pos.y); if (p.grounded && d().on >= 0) break; }
    assert.ok(!down(p) && throws === 1 && air > 12 && d().on === 7, `forward for ${hold} steps before the thud: steered back to the log (${throws} times, ${air.toFixed(1)} m high, on ${d().on})`);
  }
  // Sliding goes through a grom as a spin does.
  until(() => !down(p)); place(2, [-1.9, 3.42, 0]); boss.groms.pace(0); boss.groms.send('grom', 0, 0); until(() => boss.groms.alive > 0 && d().groms.some(g => g.act === 'idle'), {}, 200); boss.gromWorld.hold = true;
  { const g = d().groms.find(o => o.act === 'idle'), a = Math.atan2(g.at[2] - p.pos.z, g.at[0] - p.pos.x); p.pos.set(g.at[0] - Math.cos(a) * 2.6, 3.42, g.at[2] - Math.sin(a) * 2.6); p.settle(l); for (let i = 0; i < 40 && d().groms.some(o => o.id === g.id && !['spun', 'off'].includes(o.act)); i++) tick({ ...toward(g.at[0], g.at[2]), grabHeld: i > 5 && i < 12 }); assert.ok(!down(p) && d().groms.every(o => o.id !== g.id || o.act === 'spun'), 'a slide sends a grom off'); }
  // A closed crown, and his shoulders, only give.
  until(() => !down(p)); const [hx, hz] = boss.stools.hollow('N'); for (const x of [0, 1.5]) { place(1, [hx + x, 9, hz]); until(() => p.vVel > 5, {}, 90); assert.ok(p.vVel > 5 && p.pos.y > 4 && d().health === 14, 'whoever comes down on him is bounced off, and that is all'); }
  // And nobody sits in his lap.
  for (const x of [0, 1.4]) { place(3, [x, 9.7, KING.rock.z + 1.4]); until(() => p.grounded && d().rock, {}, 200); assert.ok(d().rock && !down(p) && d().health === 8, 'whoever comes down on his throne is shoved off it, on to the ledge'); }
  does(); console.log('stage: the rules, the opening, an idle death by the second slam, sand, sea, rims, tired stools, whole logs under coconuts, and a rock that is his');
}, 700);

// ---- K and L ---------------------------------------------------------------------------------------------------------------------
if (part('stops')) await runtime(async r => {
  const { p, l, boss, tick } = r, seen = [], stand = () => { for (let i = 0; i < 30; i++) tick({}); assert.ok(p.grounded && !down(p), `each stop stands him somewhere (${boss.diagnostics.beat})`); };
  for (const dir of [1, 1, 1, 1, -1, -1, -1, -1]) { const moved = p.warpCheckpoint(l, dir); tick({}); const b = boss.diagnostics; assert.ok(p.grounded, 'on his feet in the very next step'); seen.push([moved, b.round, b.health, b.sea]); stand(); }
  assert.deepEqual(seen, [[true, 2, 11, 1.8], [true, 3, 8, 3], [true, 4, 5, 3], [false, 4, 5, 3], [true, 3, 8, 3], [true, 2, 11, 1.8], [true, 1, 14, -.8], [false, 1, 14, -.8]], JSON.stringify(seen));
  // From wherever a round has got to, to every other: and a death in it goes back to its own start.
  const pilot = makePilot(); const go = to => { while (boss.round < to) p.warpCheckpoint(l, 1); while (boss.round > to) p.warpCheckpoint(l, -1); tick({}); };
  for (const from of [1, 2, 3, 4]) for (const to of [1, 2, 3, 4]) {
    if (from === to) continue; go(from); for (let i = 0; i < 60 * (3 + from + to); i++) tick(pilot(p, boss.diagnostics)); go(to); const b = boss.diagnostics; assert.equal(b.round, to); assert.equal(b.health, HEALTH[to - 1]); assert.equal(b.waves.length + b.nuts.length + b.groms.length + (to !== 2 && b.foam > 0) + !!b.threat + !!b.sweep, 0, 'nothing is left over'); stand();
  }
  /** All there is of the fight a tenth of a second into it: the king, the stools, the sea, and whatever else is about. */
  const first = () => { while (boss.diagnostics.t < .1) tick({}); const { t, serial, on, last, ...b } = boss.diagnostics; void [t, serial, on, last]; return JSON.stringify(b); };
  const fresh = [1, 2, 3, 4].map(n => { go(n); return first(); });
  // (a log that is out from under his throne stays out: from then on the race begins with that many less)
  const kept = [1, 2].map(n => { go(3); for (let i = 1; i <= n; i++) boss.past.add(`log ${i}`); boss.reset(false); p.respawn(l, false); const b = boss.diagnostics; assert.equal(b.health, 8 - n); assert.equal(b.crown, 3 - n); assert.equal(b.stools.filter(s => s.id > 8 && s.state === 'whole').length, 3 - n); assert.ok(Math.abs(b.king[1] - (4.8 + 1.6 * (3 - n))) < .01, 'he sits on what is left'); return first(); });
  // (where the round it is reached from begins, where a death there goes back to, and what the moment is)
  const two = b => b.waves.filter(w => w.hurts).length > 1, MOMENTS = [
    [1, 1, 'as his staff comes back', b => b.beat === 'sweep back' && b.act === 'sweep' && b.t > .5], [1, 1, 'as his staff sticks', b => b.beat === 'slam 2' && b.open === 'belly'], [1, 1, 'under his first leap', b => b.beat === 'leap 3' && b.act === 'leap'], [1, 2, 'as the sea comes in', b => b.beat === 'turn 2' && b.sea > .3],
    [2, 2, 'thrown, between two leaps', b => b.beat === 'leap 4' && b.flung === 20 && b.act === 'crouch'], [2, 2, 'thrown off his crown', b => b.act === 'crowned' && b.t > .3], [2, 2, 'while he flounders', b => b.act === 'flounder' && b.t > .6], [2, 2, 'among his groms', b => b.beat === 'groms 5' && b.alive > 1], [2, 2, 'between two swells', b => b.beat === 'swell 6' && two(b)], [2, 3, 'as it begins to run', b => b.beat === 'turn 3' && b.sea > 2.4],
    [3, 3, 'under his first coconut', b => b.beat === 'throne 1' && b.act === 'lobUp'], [3, 3, 'as the first log goes', b => b.act === 'dropped', 1], [3, 3, 'thrown back over the rows', b => b.act === 'thud' && b.flung === 26 && b.t > .5, 1], [3, 3, 'under a pair of coconuts', b => b.nuts.filter(n => n.state === 'air').length > 1, 2], [3, 4, 'as he topples', b => b.act === 'topple' && b.t > .5],
    [4, 4, 'while he is under', b => b.bounces === 4 && b.king[1] < b.sea - 2], [4, 4, 'as he comes up', b => b.bounces === 4 && b.act === 'afloat' && b.t < .2], [4, 4, 'while he is under the other way', b => b.bounces === 2 && b.king[1] < b.sea - 2], [4, 4, 'thrown for the last time but one', b => b.bounces === 1 && b.flung === 26 && b.t > .4],
  ];
  for (const [from, to, what, when, out = 0] of MOMENTS) {
    go(from % 4 + 1); go(from); const him = makePilot(); let i = 0; for (; i < 60 * 60 && !when(boss.diagnostics); i++) { tick(him(p, boss.diagnostics)); assert.ok(!down(p), `${what}: not before it`); } assert.ok(i < 60 * 60, `${what}: it comes to that`);
    p.encounterRider.kill('contact'); assert.ok(down(p)); for (i = 0; i < 300 && down(p); i++) tick({}); assert.ok(i < 200, `${what}: up again after ${(i * DT).toFixed(1)} s`); assert.equal(first(), out ? kept[out - 1] : fresh[to - 1], `a death ${what}: round ${to} begins as it always does`); stand();
  }
  console.log(`stops: four of them, from every one to every other; and a death in ${MOMENTS.length} moments of the fight, with nothing left over from any of them`);
}, 1500);

// ---- the whole of it ---------------------------------------------------------------------------------------------------------------
const ORDER = ['slam 1', 'temper', 'groms 1', 'sweep', 'sweep back', 'slam 2', 'groms 2', 'toe', 'leap 3', 'turn 2', 'leap 4', 'groms 5', 'swell 5', 'leap 5', 'groms 6', 'swell 6', 'leap 6', 'turn 3', 'throne 1', 'throne 2', 'throne 3', 'topple', 'belly 1', 'belly 2', 'belly 3', 'belly 4', 'belly 5', 'ebb'];
/** What he does in them, and how often, when nothing he does has to be done again. */
const DOES = { 'slam 1/slam': 1, 'slam 2/slam': 2, 'sweep/sweep': 1, 'sweep back/sweep': 2, 'leap 3/pat': 1, 'leap 3/land': 1, 'leap 4/pat': 2, 'leap 4/land': 2, 'leap 5/pat': 3, 'leap 5/land': 3, 'leap 6/pat': 4, 'leap 6/land': 4, 'swell 5/boom': 1, 'swell 6/boom': 2 };
/** Parts of the fight in which nothing is asked of him. */
const REST = /turn|topple|ebb|opening|ready/;
/** The fight from its start to its end by a rider like this, who is not to die; how long it took, what share of it he was on his way from one stool to another, and how often
 * the king did what in it. */
function win(r, person, name, seed = 1) {
  const { p, boss, tick, afresh } = r; afresh(seed); const pilot = makePilot({ seed, ...person }), beats = [], did = {}; let health = boss.health, live = 0, hops = 0, last = -1, since = 9, serial = -1, launch = p.trampolineLaunchId;
  for (let i = 0; i < 260 * 60; i++) {
    tick(pilot(p, boss.diagnostics)); const b = boss.diagnostics;
    assert.ok(!down(p), `${name}: killed (${b.beat} at ${(i * DT).toFixed(1)} s)`);
    if (b.beat !== beats.at(-1)) beats.push(b.beat); if (b.serial !== serial) { serial = b.serial; did[`${b.beat}/${b.act}`] = (did[`${b.beat}/${b.act}`] ?? 0) + 1; }
    if (b.nuts.filter(n => n.stool >= 0 && n.state !== 'burst').length > 1) did[`${b.beat}/pair`] = 1;
    if (b.health !== health) { assert.equal(b.health, health - 1, 'one hit, one point'); assert.equal(b.crown, Math.max(0, b.health - 5), 'and one piece of his crown, as long as there are any'); health = b.health; }
    assert.ok(b.alive <= 3, `never more than three groms at a time (${b.alive}, ${b.beat})`);
    // A net counts as a platform visit even though the launch has no grounded step.
    const spring = p.trampolineLaunchId !== launch; launch = p.trampolineLaunchId;
    const at = spring ? boss.stools.logs.find(s => s.bounce && s.mesh.name === p.surfaceName)?.id ?? -1 : b.on >= 0 ? b.on : b.rock ? 90 : b.sand ? 99 : -1;
    if (spring) assert.ok(at >= 0, 'a launch came from a fishing net');
    since += DT; if (at >= 0 && at !== last) { if (last >= 0) since = 0; last = at; }
    if (!REST.test(b.beat)) { live++; if (since < 3) hops++; }
    if (!b.canFinish) continue;
    assert.ok(boss.defeated && health === 0 && p.grounded, 'he is beaten, and the rider stands'); return { time: i * DT, share: hops / live, beats, did };
  }
  assert.fail(`${name}: the fight can be won by input alone (stuck at ${beats.at(-1)}, ${health} left)`);
}
if (part('win')) await runtime(async r => {
  const { time, share, beats, did } = win(r, {}, 'exact play'); assert.deepEqual(beats.filter(b => ORDER.includes(b)), ORDER, 'every part of it, in order, first time');
  for (const [what, times] of Object.entries(DOES)) assert.equal(did[what], times, `${what}, ${times} times`); assert.deepEqual([1, 2, 3].map(n => !!did[`throne ${n}/pair`]), [false, false, true], 'coconuts come in pairs the last time over, and not before');
  assert.ok(time > 120 && time < 150, `it is as long as it is meant to be (${time.toFixed(0)} s)`);
  // (about three quarters: which of them he is on when the king picks the next one makes a few in a hundred of it)
  assert.ok(share >= .7, `most of it from stool to stool (${(share * 100).toFixed(0)} %)`); const { gateSpec } = r.l; assert.ok(Math.hypot(gateSpec.x - r.p.pos.x, gateSpec.z - r.p.pos.z) < .5, 'the results find him where he stands');
  r.p.respawn(r.l, true); assert.deepEqual([r.l.gateSpec.x, r.l.gateSpec.z], [0, 3.2], 'and a new run has its end where it was');
  const { p, l, boss, tick } = r, d = () => boss.diagnostics;
  // The first bounce drives him under: he comes up further along the lane, and is open again there. The second sends him back along it, open all the while. And the third and the fourth do the
  // same, the other way; and at every one of them the sea is lower.
  p.respawn(l, true); while (boss.round < 4) p.warpCheckpoint(l, 1); {
    const pilot = makePilot(), step = so => { let n = 0; for (; !so(d()) && n < 900; n++) { tick(pilot(p, d())); assert.ok(!down(p)); } assert.ok(n < 900); return n * DT; }, ways = []; let sea = d().sea;
    for (const left of [4, 2]) {
      step(b => b.bounces === left); const from = d().king[0]; let deep = 0; const up = step(b => { deep = Math.max(deep, b.sea - b.king[1]); return b.open === 'navel'; }), to = d().king[0]; ways.push(Math.sign(to - from));
      assert.ok(deep > 3 && up > 1.4 && up < 2.2 && Math.abs(to - from) >= 7 && Math.abs(to - from) <= 9 && Math.abs(to) < 9, `under by ${deep.toFixed(1)} m, and up again ${Math.abs(to - from).toFixed(1)} m along the lane after ${up.toFixed(1)} s, at ${to.toFixed(1)}`);
      assert.ok(d().sea < sea - .3 && d().sea > .4, `the sea is on its way out (${d().sea})`); sea = d().sea;
      step(b => b.bounces === left - 1); const [at] = d().king; step(b => b.bounces === left - 2); const back = (at - d().king[0]) * Math.sign(to - from); assert.ok(back > 5 && back <= 7.6, `and back (${back.toFixed(1)} m)`);
    } assert.equal(ways[0], -ways[1], 'once the one way and once the other');
  }
  // The race is crossed, and not flown over: of every run-up, second jump and glide from the first log to the rock next to none gets there, and none on his feet.
  { const { KING } = r.sourceModule, ends = []; for (const hold of [3, 12, 24]) for (const second of [20, 26, 32]) for (const glide of [8, 14, 20]) {
    r.place(3, [0, 4.62, KING.race.moored[1] + 2.2]); boss.water.flow = boss.water.state.race = 0; for (const s of boss.stools.logs) if (s.row !== 'moored') s.state = 'away'; tick({}); const rim = KING.race.moored[1] - 2.4; let held = 0;
    for (let i = 0; i < 90 && p.grounded; i++) { const press = (p.pos.z - rim - .1) / .15 <= hold; if (press) held++; tick({ moveY: 1, jumpHeld: press && held <= hold }); }
    for (let k = 0; k < 200 && !down(p) && p.state !== 'hang' && !(k > 6 && p.grounded); k++) tick({ moveY: 1, jumpHeld: k >= second && k < second + 3, spinHeld: k >= second + glide }); ends.push(down(p) ? 'water' : p.state === 'hang' ? 'hangs' : 'stands');
  } const n = what => ends.filter(e => e === what).length; assert.ok(n('stands') === 0 && n('hangs') <= 6, `flown over: ${n('water')} times into the water, ${n('hangs')} times as far as its rim, ${n('stands')} times on to it`); }
  // From the last bounce on nothing can take it from him: not the shortest way down, into what is left of the sea, nor a run for the water on any side.
  for (const [moveX, moveY] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    p.respawn(l, true); while (boss.round < 4) p.warpCheckpoint(l, 1); const pilot = makePilot(); let k = 0;
    for (let i = 0; i < 25 * 60 && !boss.canFinish; i++) { const input = !boss.defeated ? pilot(p, boss.diagnostics) : k < 60 ? { grabHeld: k === 6 } : { moveX, moveY, jumpHeld: k % 50 < 3 }; if (boss.defeated) k++; tick(input); assert.ok(!down(p), `he does not die in the end of it (${(k * DT).toFixed(1)} s after the last bounce, ${p.pos.toArray().map(v => v.toFixed(1))})`); }
    assert.ok(boss.canFinish && Math.abs(p.pos.x) < 17 && Math.abs(p.pos.z) < 12, 'and the end comes all the same');
    // (what is left of his crown has come down over a grom, out in the middle of a stool)
    const { band, groms, stools } = d(), heir = groms.find(g => g.act === 'heir'); assert.equal(band, 'worn'); assert.ok(heir && stools.some(s => s.state === 'whole' && s.kind !== 'throne' && Math.hypot(s.at[0] - heir.at[0], s.at[1] - heir.at[1], s.at[2] - heir.at[2]) < .1), 'the new king stands on a stool');
  }
  // And if he does nothing at all, it is not the stool he stands on, but one to one side of him, near by.
  p.respawn(l, true); while (boss.round < 4) p.warpCheckpoint(l, 1); { const pilot = makePilot(); for (let i = 0; i < 25 * 60 && !boss.canFinish; i++) tick(boss.defeated ? {} : pilot(p, d())); const { groms, on, stools } = d(), heir = groms.find(g => g.act === 'heir'), x = Math.abs(heir.at[0] - p.pos.x); assert.ok(on < 0 || Math.hypot(stools[on].at[0] - heir.at[0], stools[on].at[2] - heir.at[2]) > 3); assert.ok(x > 2.5 && x < 8, `the last picture has them side by side (${x.toFixed(1)} m)`); }
  console.log(`win: ${time.toFixed(0)} s without a death, ${(share * 100).toFixed(0)} % of it from stool to stool; and nothing kills him once it is won`);
}, 700);
/** Exact, but slow: he needs a third of a second for what is new to him, and more to make out what it is. */
const SLOW = { react: .33, read: .1 };
if (part('people')) await runtime(async r => { for (const [name, who] of [['a third of a second late', SLOW], ['on eight-way keys', { keys: true }], ['on eight-way keys, and late', { ...SLOW, keys: true }], ['with Spin held in every air', { glide: true }], ['with a tap of Jump at every kick', { taps: 1, react: .1 }]]) for (const seed of [2, 3]) console.log(`people: ${name}: ${win(r, who, name, seed).time.toFixed(0)} s without a death`); }, 1600);

if (part('verbs')) await runtime(async r => {
  // (who, and the health of his that he cannot get past)
  for (const [without, wall, why] of [['spin', 14, 'spins'], ['jump', 12, 'jumps'], ['hop', 13, 'leaves the stool he is on']]) {
    const { p, boss, tick, afresh } = r; afresh(); const pilot = makePilot({ without }); let low = 14, deaths = 0, dead = false;
    for (let i = 0; i < 100 * 60; i++) { tick(pilot(p, boss.diagnostics)); low = Math.min(low, boss.health); if (down(p) && !dead) deaths++; dead = down(p); }
    assert.ok(low >= wall, `he who never ${why} must not get past ${wall} (${low})`); console.log(`verbs: he who never ${why} is stuck at ${low} of 14 after 100 s, ${deaths} deaths`);
  }
  // Play the whole finale without Grab. Even repeated landings on the navel must leave the slam to do.
  const { p, l, boss, tick } = r, pilot = makePilot({ without: 'slam' });
  r.afresh(); while (boss.round < 4) p.warpCheckpoint(l, 1);
  let retries = 0;
  for (let i = 0; i < 30 * 60 && retries < 2; i++) {
    const b = boss.diagnostics, launch = boss.launchCamera?.id, input = pilot(p, b);
    assert.ok(!input.grabHeld); tick(input);
    assert.ok(!down(p) && !boss.defeated && boss.health >= 1);
    if (b.health === 1 && b.open === 'navel' && boss.launchCamera && boss.launchCamera.id !== launch &&
        boss.landingAt(p.pos.x, p.pos.z) !== null) {
      assert.equal(boss.cue?.word, 'BODY SLAM');
      retries++;
    }
  }
  assert.equal(retries, 2, 'the last hit still needs a body slam after two soft landings');
  console.log('verbs: two more belly bounces without a slam leave King at one health');
}, 400);

if (part('cuts')) await runtime(async r => {
  const { p, l, boss, tick } = r, pilot = makePilot({ seed: 7, react: .1 }), movers = l.movers.length, ground = l.groundMeshes.length, walls = l.walls.length; let cuts = 0;
  for (const [dir, seconds] of [[1, 3.1], [1, 9.7], [-1, 14.3], [1, 11.9], [1, 2.2], [1, 6.4], [-1, 19.6], [-1, 23.8], [-1, 5.3], [1, 27.1], [1, 1.3], [-1, 7.7]]) { p.warpCheckpoint(l, dir); cuts++; for (let i = 0; i < seconds * 60; i++) tick(pilot(p, boss.diagnostics)); }
  assert.deepEqual([l.movers.length, l.groundMeshes.length, l.walls.length], [movers, ground, walls]);
  const { time } = win(r, {}, `after ${cuts} cuts`);
  // The same try twice over is the same try.
  const run = () => { r.afresh(5); const same = makePilot({ ...AVERAGE, seed: 5 }), places = []; for (let i = 0; i < 60 * 60; i++) { tick(same(p, boss.diagnostics)); if (i % 60 === 0) places.push(...p.pos.toArray(), ...boss.diagnostics.king); } return places; };
  assert.deepEqual(run(), run(), 'nothing in it is left to chance'); console.log(`cuts: after ${cuts} of them, ${time.toFixed(0)} s without a death; and one try twice over, the same to a hair`);
}, 900);

// ---- the throw -----------------------------------------------------------------------------------------------------------------------
if (part('throw')) await runtime(async r => {
  const { p, boss, tick, place, does, rows, toward } = r, { KING } = r.sourceModule, d = () => boss.diagnostics;
  /** He comes down on the stool in the middle, with the rider on another, `off` metres from its middle toward him. `input` counts from the kick. */
  const thrown = (from, off, input, last = true) => {
    const [x, z] = KING.ring[from], q = Math.hypot(x, z); place(2, [x * (1 - off / q), 3.42, z * (1 - off / q)]); const k = boss.king, middle = boss.stools.logs[0]; k.seat = null; k.at.set(0, 12, 0);
    does(function* () { yield* boss.wait(.05); k.seat = middle; k.play('land', .26); boss.fallsOn(middle); middle.drive(2.5, 15); boss.lands(middle, last ? 26 : 20); if (last) yield* boss.winded(3); });
    let kick = null, start = null, marked = false;
    for (let i = 0; i < 190; i++) {
      const b = d();
      if (b.flung > 15 && kick === null) {
        kick = i; start = p.pos.clone();
        assert.equal(!!boss.launchCamera, last, 'the launch camera comes in for a crown attempt');
      }
      if (b.open === 'crown' && boss.landingAt(p.pos.x, p.pos.z) !== null && p.pos.y > b.openAt[1] + .2) {
        p.refreshGroundPresentation(r.l);
        assert.ok(p.floorX.visible && Math.abs(p.floorX.position.y - b.openAt[1] - .05) < .002, 'the ordinary X is on the crown');
        marked = true;
      }
      tick(input(kick === null ? -1 : i - kick));
      if (d().act === 'crowned') return { hit: true, marked };
      if (down(p)) return { drowned: true };
      if (kick !== null && i > kick + 5 && p.grounded) return { back: Math.hypot(p.pos.x - start.x, p.pos.z - start.z), on: d().on };
    }
    return {};
  };
  for (const from of [1, 2, 3, 4, 5, 6]) {
    const hit = thrown(from, 0, k => k >= 12 ? toward(0, 0) : {});
    assert.ok(hit.hit && hit.marked, `steer onto the open crown from log ${from}`);
    for (const off of [-1.6, 0, 1.6]) for (const last of [true, false]) {
      const still = thrown(from, off, () => ({}), last);
      assert.ok(still.on === from && still.back < .01, `neutral stays over the exact takeoff point (${from}, ${off})`);
      assert.equal(boss.launchCamera, null);
    }
  }
  const path = last => {
    const out = [];
    thrown(3, 0, i => {
      if (i < 0) return {};
      if (i <= 36) out.push([p.pos.x, p.pos.z]);
      if (i < 8) return { moveX: .5 };
      if (i < 16) return { moveX: 1 };
      if (i < 24) return { moveY: -1 };
      if (i < 32) return { moveX: -1 };
      return {};
    }, last);
    return out;
  };
  const a = path(true), b = path(false), dx = (i, j) => a[j][0] - a[i][0];
  assert.equal(a.length, 37); assert.deepEqual(a, b, 'the target cannot change the horizontal path');
  assert.ok(dx(8, 16) > 1 && Math.abs(2 * dx(0, 8) - dx(8, 16)) < .01, 'partial stick travel stays partial');
  assert.ok(a[24][1] - a[16][1] > 1 && dx(24, 32) < -1 && Math.abs(dx(32, 36)) < .01, 'turn, reverse and let go');
  assert.ok(thrown(1, 0, i => i < 0 ? {} : { moveX: -1 }).drowned, 'the stick can take him out over open water');

  // An early second jump can shorten the launch. Stay over the log, land, and jump again while the crown is open.
  let doubled = false;
  const short = thrown(3, 0, i => {
    if (i >= 0 && p.doubleJumpAir) doubled = true;
    return { jumpHeld: i >= 0 && i < 3 };
  });
  assert.ok(doubled, 'an early Jump tap still uses the regular double jump');
  assert.equal(short.on, 3);
  const retry = makePilot();
  r.until(() => d().act === 'crowned' || down(p), () => retry(p, d()), 120);
  assert.equal(d().act, 'crowned', 'a fresh jump from the same log still reaches the crown');

  // The moving rows use real trampoline contacts, including their held-Jump and slam bonuses.
  const { rock, lane, sea } = KING;
  const { trampolineSurfacePresentations } = await r.server.ssrLoadModule('/src/trampolineSurface.ts');
  const checkRows = round => {
    for (const name of ['near', 'far']) {
      const row = boss.stools.logs.filter(s => s.row === name).sort((a, b) => a.slot - b.slot);
      assert.equal(row.length, 4);
      for (const [i, s] of row.entries()) {
        assert.notEqual(!!s.bounce, !!row[(i + 1) % 4].bounce, 'net then timber, including the wrap');
        assert.equal(s.mesh.userData.trampolineBounce ?? 0, s.bounce);
        assert.equal(trampolineSurfacePresentations.has(s.mesh), !!s.bounce);
        if (s.bounce) assert.equal(s.bounce, KING.nets[name] + (round === 4 ? KING.nets.finaleExtra : 0));
      }
    }
    assert.ok(boss.stools.all.filter(s => !s.row || s.row === 'moored').every(s => !s.bounce), 'the start and throne stay solid');
  };
  assert.ok(KING.nets.near > 0 && KING.nets.near < KING.nets.far && KING.nets.finaleExtra > 0);
  const platform = (round, id, boost) => {
    place(round, [0, 4.62, KING.race.moored[1]]); rows(1.6, 0); checkRows(round);
    const s = boss.stools.logs[id], net = trampolineSurfacePresentations.get(s.mesh);
    p.pos.copy(s.at); p.pos.y += 4; p.prevPos.copy(p.pos); p.vVel = -6; p.grounded = false; p.state = 'air';
    const count = net?.diagnostics.impacts;
    for (let i = 0; i < 90 && !p.grounded && !p.trampolineAir; i++) tick({ jumpHeld: boost === 'hold', grabHeld: boost === 'slam' && i < 3 });
    if (!s.bounce) { assert.ok(p.grounded && d().on === id, 'timber lets him stand still'); return; }
    assert.ok(p.trampolineAir && p.launchCameraPresentation && !boss.launchCamera);
    assert.equal(p.vVel, s.bounce * (boost ? 1.25 : 1), 'one native boost per impact');
    assert.equal(net.diagnostics.impacts, count + 1);
    assert.ok(net.diagnostics.depth > .5 && net.diagnostics.depth < net.floor);
  };
  for (const round of [3, 4]) for (const id of [2, 6, 7]) for (const boost of id === 7 ? [null] : [null, 'hold', 'slam']) platform(round, id, boost);
  // The low arena shot and the steep bounce shot have very different angles.
  // Keep the rider and his yellow X in view throughout the blend, even on a boosted net.
  const { ColossusCamera } = await r.server.ssrLoadModule('/src/boss/colossusCamera.ts');
  const { LaunchCamera } = await r.server.ssrLoadModule('/src/launchCamera.ts');
  for (const [round, id, boost] of [[3, 2, null], [4, 6, 'hold']]) {
    platform(round, id, boost);
    const camera = new PerspectiveCamera(45, 16 / 9, .1, 900), arena = new ColossusCamera(), lift = new LaunchCamera();
    const head = p.pos.clone(), spot = p.pos.clone();
    let n = 0;
    do {
      p.refreshGroundPresentation(r.l);
      lift.restore(camera); arena.restore(camera);
      arena.apply(camera, boss, p.pos, DT, n === 0);
      lift.apply(camera, p.pos, p.launchCameraPresentation, DT, n === 0, 0, false, r.l.trampolineCamera, boss.launchFraming);
      head.copy(p.pos); head.y += 3.1;
      assert.ok(head.project(camera).y < .98, `headroom on the ${boost ? 'boosted' : 'regular'} net at step ${n}`);
      assert.ok(p.floorX.visible && Math.abs(spot.copy(p.floorX.position).project(camera).y) < .98, `landing in view at step ${n}`);
      if (round === 3) {
        const coconut = spot.copy(boss.king.at); coconut.y += 5.8;
        assert.ok(coconut.project(camera).y < 1, `his wind-up stays visible at step ${n}`);
      }
      tick({}); n++;
    } while (p.vVel > 0 && n < 100);
    assert.ok(p.vVel <= 0 && lift.diagnostics.weight > 0, 'the launch camera follows him to the apex');
  }
  // Taking a second jump off a net changes the travel axes. The belly contact must restore ordinary air control.
  platform(4, 6); for (let i = 0; i < 15; i++) tick({ moveX: -1, jumpHeld: i >= 6 && i < 10 });
  assert.ok(p.boardAbandonActive, 'a trampoline jump is in progress');
  boss.king.open = 'navel'; p.pos.copy(boss.king.openAt); p.pos.y += .15; p.prevPos.copy(p.pos); p.vVel = -12;
  tick({}); tick({}); assert.equal(d().health, 4); const x = p.pos.x; tick({ moveX: 1 }); assert.ok(p.pos.x > x + .1, 'right after a transfer is still right');
  place(2, [0, 3.42, 0]);
  assert.ok(boss.stools.logs.every(s => !s.bounce && !s.mesh.userData.trampolineBounce && !trampolineSurfacePresentations.has(s.mesh)), 'the ring is solid after a warp');

  // A normal fifth landing earns another try. Only a slam on the navel can finish.
  place(4, [0, rock.top + .02, rock.z + rock.r - 1.2]); assert.equal(boss.cue, null);
  const k = boss.king; k.open = 'navel'; boss.health = 1; k.openAt.set(0, sea.race + 1.55, lane.z);
  assert.deepEqual(boss.cue.keys.map(o => o.action), ['jump', 'grab']);
  p.pos.copy(k.openAt); p.pos.y += 3; p.prevPos.copy(p.pos); p.vVel = -4; p.grounded = false; p.state = 'air';
  tick({}); p.refreshGroundPresentation(r.l);
  assert.ok(p.floorX.visible && Math.abs(p.floorX.position.y - k.openAt.y - .05) < .001);
  assert.deepEqual(boss.cue.keys, [{ action: 'grab', how: 'tap' }]); assert.equal(boss.cue.word, 'BODY SLAM');
  r.until(() => d().flung > 0, {}, 60);
  assert.ok(d().flung > 0 && boss.launchCamera && !boss.defeated && d().health === 1 && d().open === 'navel');
  r.until(() => p.vVel <= 2, {}, 90); tick({ grabHeld: true });
  assert.ok(p.slamActive && boss.cue === null);
  r.until(() => boss.defeated, {}, 90);
  assert.ok(boss.defeated && d().health === 0 && boss.cue === null && boss.stools.logs.every(s => !s.bounce));
  console.log('throw: a free stick, yellow X, all six routes onto the crown, fishing nets and the final slam');
}, 600);

// ---- fair ------------------------------------------------------------------------------------------------------------------------------
if (part('fair')) await runtime(async r => {
  const { p, l, boss, tick, place, does, rows, hurt, toward } = r, { KING } = r.sourceModule, d = () => boss.diagnostics, S = 1.62, F = 3.42;
  /** How many of from..to are fine, those that lie side by side: every fourth, and then the two edges. */
  const span = (from, to, fine) => { const seen = new Map(), ok = at => { if (at < from || at > to) return false; if (!seen.has(at)) seen.set(at, fine(at)); return seen.get(at); }; let first = null, last = null; for (let at = from; at <= to; at += 4) if (ok(at)) { first ??= at; last = at; } if (first === null) return 0; while (ok(first - 1)) first--; while (ok(last + 1)) last++; return last - first + 1; };
  /** One thing and nothing else, the rider standing at a place (or on the move): for how many steps in a row he may begin to do something about it. */
  const windowOf = (round, at, thing, act, move = () => ({})) => {
    let due = null;
    const go = when => { place(round, at, thing); for (let i = 0; i < (due ?? 260) + 12; i++) { tick({ ...move(i), ...(i >= when ? act(i - when) : {}) }); if (hurt()) return i; } return null; };
    due = go(999); assert.ok(due !== null, 'left alone, it gets him'); return span(due - 80, due + 6, i => go(i) === null) * DT * 1000;
  };
  const tap = k => ({ jumpHeld: k < 3 }), held = k => ({ jumpHeld: k < 24 }), spun = k => ({ spinHeld: k < 3 });
  const boom = (kind, times) => function* () { yield* boss.wait(.1); yield* boss.boom(kind, times); }, staff = back => function* () { yield* boss.wait(.05); yield* boss.swings(back); };
  /** A grom, as quick as they get, that comes up on the far side of the stool he stands on, as far off as it will lunge from. */
  const lunge = kind => function* () { boss.groms.pace(1); boss.groms.send(kind, 0, 0); };
  const enough = (what, ms, least) => { console.log(`fair: ${what}: ${ms.toFixed(0)} ms`); assert.ok(ms >= least, `${what}: ${ms.toFixed(0)} ms, and a person wants ${least}`); };
  for (const [what, ...o] of [
    ['a ring over the sand, a tap', 1, [9.6, .05, -6.2], boom('sand'), tap], ['the same, right in front of him', 1, [4.2, .05, 2.2], boom('sand'), tap], ['the same, on a stool', 1, [-8.4, S, 0], boom('sand'), tap], ['a swell, a tap', 2, [0, F, 0], boom('swell'), tap], ['a swell, a long jump', 2, [0, F, 0], boom('swell'), held],
    ['the staff, a tap', 1, [0, S, 0], staff(), tap], ['the staff, near him', 1, [1.9, S, -.6], staff(), tap], ['the staff, a long jump', 1, [4.2, S, -5.8], staff(), held],
  ]) enough(what, windowOf(...o), 370);
  /** Two of a kind, the second on the heels of the first: for how long he may begin each of his two taps; the second after a first in the middle of its time, and at either end of it. */
  const twice = (round, at, thing) => {
    const go = (...jumps) => { place(round, at, thing); for (let i = 0; i < 330; i++) { tick({ jumpHeld: jumps.some(j => i >= j && i < j + 3) }); if (hurt()) return i; } return Infinity; };
    const edges = (from, fine) => { assert.ok(fine(from)); let a = from, b = from; while (fine(a - 1)) a--; while (fine(b + 1)) b++; return [a, b]; };
    const one = go(), [a, b] = edges(one - 16, j => go(j) > one + 12), mid = (a + b) >> 1, two = go(mid); assert.ok(two < 330, 'and the second gets whoever has jumped but once');
    return [b - a + 1, ...[mid, a + 1, b - 1].map(j => { const [c, e] = edges(two - 16, k => go(j, k) === Infinity); return e - c + 1; })].map(n => n * DT * 1000);
  };
  for (const [what, ...o] of [['two swells', 2, [0, F, 0], boom('swell', 2)], ['the staff there and back', 1, [0, S, 0], staff(true)]]) { const [one, ...then] = twice(...o); enough(`${what}, the first`, one, 370); enough(`${what}, the second`, Math.min(...then), 370); }
  for (const kind of ['grom', 'urchin']) enough(`${kind === 'grom' ? 'a grom' : 'an urchin'}, spun`, windowOf(2, [0, F, 1.2], lunge(kind), spun), 430);
  /** From the first of a mark on the stool he stands on: how long it is to the blow, and how late he may be to leave it, for the next one, with a tap. */
  const leaves = (round, at, to, thing) => {
    const go = wait => { place(round, at, thing); let seen = null; for (let i = 0; i < 300; i++) { const b = d(), marked = b.marks.some(m => m.kind === 'danger' || m.kind === 'aim'); if (marked && seen === null) seen = i; if (!marked && seen !== null) { for (let k = 0; k < 4; k++) tick({}); return { blow: i - seen, dead: down(p) }; } const k = seen === null ? -1 : i - seen - wait; tick(k >= 0 ? { ...toward(...to), jumpHeld: k < 3 } : {}); if (down(p)) return { blow: i - seen, dead: true, drowned: p.waterDeathSurface !== null }; } return {}; };
    const { blow, dead } = go(999); assert.ok(dead, 'left alone, it kills him'); let late = 0; for (let k = blow; k > 0; k--) if (!go(k).dead) { late = k; break; } return { warned: blow * DT, late: late * DT };
  };
  const { logs } = boss.stools, NW = [-4.2, -5.8];
  for (const [what, warns, least, ...o] of [
    ['his staff', 1.3, .9, 1, [0, S, 0], NW, function* () { yield* boss.wait(.05); yield* boss.slam(logs[0], 1, 0); }], ['a leap, the first in the flood', 1.75, 1.3, 2, [0, F, 0], NW, function* () { yield* boss.wait(.05); yield* boss.leaps(1, 1, 0); }],
    ['a leap, the last', 1.75, 1.2, 2, [0, F, 0], NW, function* () { yield* boss.wait(.05); yield* boss.leaps(1, 3, 0); }], ['a coconut', 1.3, .9, 3, [0, 4.62, KING.race.moored[1]], [0, 0], function* () { yield* boss.wait(.05); yield* boss.lobs(false); }],
  ]) { const { warned, late } = leaves(...o); console.log(`fair: ${what}: marked ${warned.toFixed(2)} s before it comes down; he is off in time if he leaves ${late.toFixed(2)} s after that`); assert.ok(warned >= warns - .02, `${what} is marked for ${warns} s (${warned.toFixed(2)})`); assert.ok(late >= least, `${what}: a person wants ${least} s to make up his mind (${late.toFixed(2)})`); }
  // Coconuts in pairs, the rider on any stool there is, however the rows lie, as fast as they ever run: both are marked in the same step, as long as one by itself is, and the second comes a moment
  // after the first; and there is always a stool one jump away that neither is meant for. Whoever sees them a third of a second late gets away from both.
  const marked = [], apart = [], spare = []; let runs = 0;
  for (const run of [0, .2, .4, .6, .8]) for (const his of boss.stools.logs) {
    place(3, [0, 4.62, KING.race.moored[1]]); rows(2.6, run); if (Math.abs(his.at.x) > 9) continue; p.pos.set(his.at.x, his.at.y + .02, his.at.z); p.settle(l); for (let i = 0; i < 3; i++) tick({}); p.invulnTimer = 0; Object.assign(boss, { health: 6, foam: 99, beat: 'throne 3' });
    does(function* () { yield; yield* boss.lobs(true); }); const pilot = makePilot({ ...SLOW, seed: 3 }), seen = new Map(); runs++;
    for (let i = 0; i < 200; i++) {
      tick(pilot(p, d())); assert.ok(!down(p), `from ${his.name}, rows ${run}: he gets away from both`);
      for (const n of boss.nuts) if (n.stool && n.state !== 'burst') { if (!seen.has(n.id)) seen.set(n.id, { from: i, stool: n.stool, x: n.stool.at.x }); seen.get(n.id).to = i + 1; }
      // (in the time he has to make up his mind: the rows go by one another, and what is too far off now comes nearer)
      if (seen.size === 2 && i < [...seen.values()][0].from + 50) { const [a, b] = [...seen.values()]; spare[runs - 1] = Math.max(spare[runs - 1] ?? 0, boss.stools.logs.filter(s => s !== a.stool && s !== b.stool && boss.stools.ahead(s, 0, 2.6) !== null && Math.hypot(s.at.x - a.stool.at.x, s.at.z - a.stool.at.z) < 9.2).length); }
    }
    const [a, b] = [...seen.values()]; assert.ok(b, `from ${his.name}, rows ${run}: there are two`); assert.equal(a.from, b.from, 'he knows of both at once'); marked.push(a.to - a.from, b.to - b.from); apart.push(b.to - a.to);
  }
  console.log(`fair: a pair of coconuts, ${runs} times: each marked ${(Math.min(...marked) * DT).toFixed(2)} s at the least, the second down ${(Math.min(...apart) * DT).toFixed(2)} s after the first; and ${Math.min(...spare)} stool or more to go to besides`);
  assert.ok(runs > 25 && Math.min(...marked) * DT >= 1.3 - .02 && Math.min(...apart) * DT >= .4 && Math.min(...spare) >= 1, JSON.stringify({ marked, apart, spare }));
  does();
}, 4000);

// ---- a crowd -----------------------------------------------------------------------------------------------------------------------------
if (part('crowd')) await runtime(async r => {
  const { p, boss, tick, afresh } = r;
  for (const [name, who, least, most] of [['an average player', AVERAGE, 1.2, 3.5], ['a good one', GOOD, 0, 1]]) {
    const deaths = [], times = [], where = {};
    for (let seed = 1; seed <= 12; seed++) { afresh(seed); const pilot = makePilot({ ...who, seed }); let n = 0, dead = false, i = 0; for (; i < 600 * 60 && !boss.canFinish; i++) { tick(pilot(p, boss.diagnostics)); if (down(p) && !dead) { n++; const { beat } = boss.diagnostics; where[beat] = (where[beat] ?? 0) + 1; } dead = down(p); } assert.ok(boss.canFinish, `${name} gets there in the end (seed ${seed}, ${boss.diagnostics.beat})`); deaths.push(n); times.push(i * DT); }
    const mean = list => list.reduce((a, b) => a + b, 0) / list.length; console.log(`crowd: ${name} dies ${mean(deaths).toFixed(2)} times on the way through, in ${mean(times).toFixed(0)} s (${deaths.join(' ')}; ${Object.entries(where).map(([k, v]) => `${k} ${v}`).join(', ')})`);
    assert.ok(mean(deaths) >= least && mean(deaths) <= most, `${name}: ${mean(deaths).toFixed(2)} deaths, and it is to be between ${least} and ${most}`);
  }
}, 20000);

console.log(`PASS King Tide, in part: ${only.join(', ')}.`);
process.exit(0);
