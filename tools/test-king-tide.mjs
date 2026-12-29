import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { withBlockworksRuntime } from './blockworks-runner.mjs';
import { AVERAGE, GOOD, makePilot } from './king-tide/pilot.mjs';

// King Tide: on foot, from stool to stool, on a sandbar the tide comes in over. The whole fight runs on the production Level and
// Player, with the jumps the game gives him on foot.
//
//   stage   the level and its rules; nobody at the controls, who is spared by the first slam and killed by the second, and stood back up;
//           what drowns and what does not; the sand, its fence, and the way back up on to the stools
//   stops   K and L through the four rounds and back, and from the middle of each to every other
//   win     the whole fight by device input alone, played exactly, without a death, and three quarters of it from stool to stool; and that nothing
//           kills him any more once it is won
//   people  the same by riders who are exact but not quick, have eight ways and no more, hold Spin in every air, or tap Jump at the very kick
//   verbs   by riders who leave one thing out: none of them gets through the round that is about it
//   cuts    after a dozen false starts, of which nothing may be left over; and the same try twice over, which has to be the same to a hair
//   throw   whatever his thumb does in the moment he is thrown, he gets the whole of it; and with no thumb on it at all he comes down where he stood
//   fair    how long there is for every jump and every spin, and how late he may be to leave a stool that is about to be come down on
//   crowd   two simulated people, a dozen fights each: how often they die (named only: it takes some minutes)
const ID = 'king-tide', PARTS = ['stage', 'stops', 'win', 'people', 'verbs', 'cuts', 'throw', 'fair'], ALL = [...PARTS, 'crowd'];
const only = process.argv[2]?.split(','), part = name => only.includes(name);
assert.ok(process.argv.length < 4 && (only ?? []).every(name => ALL.includes(name)), `parts, with commas between them: ${ALL.join(', ')}`);
// (each part in a process of its own: every one of them builds the level afresh, and node gives little of it back)
if (!only) {
  for (const name of PARTS) { const { status } = spawnSync(process.execPath, [fileURLToPath(import.meta.url), name], { stdio: 'inherit' }); if (status !== 0) process.exit(status ?? 1); }
  console.log('PASS King Tide: the stage and its rules, four stops, an exact win by input alone, four more kinds of rider who win and three who cannot, nothing left over after a dozen false starts, a throw that nothing spoils, and a fair window for every jump and every spin');
  process.exit(0);
}

const DT = 1 / 60, HEALTH = [10, 7, 4, 1];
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
  const toward = (x, z) => { const dx = x - p.pos.x, dz = z - p.pos.z, d = Math.hypot(dx, dz) || 1; return { moveX: dx / d, moveY: -dz / d }; };
  /** The fight from its first step, for the pilot. */
  const afresh = (seed = 1) => { p.respawn(l, true); boss.reset(true); p.respawn(l, true); boss.seed = seed * 7919; };
  await run({ ...r, boss, tick, does, place, until, toward, afresh, hurt: () => down(p) || p.isBailing });
}, { modulePath: '/src/levels/king-tide.ts', source: m => m.KING_TIDE_LEVEL, levelId: ID, endlessDeaths: true, maxFrames: Math.round(seconds * 60) });

// ---- the stage -----------------------------------------------------------------------------------------------------------------
if (part('stage')) await runtime(async r => {
  const { p, l, boss, tick, does, place, until, toward } = r, d = () => boss.diagnostics, { KING } = r.sourceModule;
  const registry = await r.server.ssrLoadModule('/src/level.ts');
  assert.ok(registry.normalizeCustomLevelData(r.source), 'the source must survive the import rules');
  assert.equal(registry.findLevel(ID)?.data, r.source, 'the registry serves the source itself');
  assert.equal(l.isBossLevel, true); assert.equal(r.source.encounter, ID); assert.ok(boss, 'the level owns its encounter');
  const kinds = r.source.components.map(c => c.t), logs = r.source.components.filter(c => /^(Stool|Throne) /.test(c.nm ?? ''));
  assert.equal(kinds.filter(k => k === 'gate').length, 1, 'one gate'); assert.equal(kinds.filter(k => k === 'checkpoint').length, 3, 'a stop for every round after the first');
  assert.equal(logs.length, 12); for (const c of logs) { assert.equal(c.t, 'mover', c.nm); assert.equal(c.amp, 0, `${c.nm} goes nowhere by itself`); assert.equal(c.edgeGrinding, false, c.nm); }
  assert.equal(boss.straight, true); assert.ok(r.source.killY < -20); assert.ok(p.grounded && !p.freeSkate, 'he starts on his feet');
  for (const [i, a] of KING.ring.entries()) for (const b of KING.ring.slice(i + 1)) assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) > KING.stool.r * 2 + 2, 'there is a gap between any two stools');

  // Nobody at the controls. The first slam is for the stool next door; the second is for his.
  const spawn = p.pos.clone(), slams = []; let was = '';
  until(() => { const { act } = d(); if (act === 'slam' && was !== act) slams.push(d().threat ?? d().king); was = act; return down(p); }, {}, 60 * 30);
  assert.equal(p.state, 'dead', 'a rider who never moves is killed'); assert.equal(slams.length, 2, `by the second slam (${slams.length})`); assert.equal(d().health, 10, 'and has not scratched him'); assert.ok(p.pos.y > -.5);
  const away = until(() => !down(p)); assert.ok(away < 180 && p.pos.distanceTo(spawn) < 1, `stood back up where he began, after ${(away * DT).toFixed(1)} s`); assert.equal(d().health, 10);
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
  // Nobody gets up on the rock as long as he does not sit there.
  place(2, [4.2, 3.42, -5.8]); tick({ jumpHeld: true }); let top = 0; until(() => down(p) || p.state === 'hang', n => { top = Math.max(top, p.pos.y); return { ...toward(0, -13), jumpHeld: n > 20 && n < 24 }; }, 160); assert.ok(down(p), 'the rock is no way out');
  // A closed crown, and his shoulders, only give.
  until(() => !down(p)); for (const x of [0, 1.5]) { place(1, [x, 9, -4.42]); until(() => p.vVel > 5, {}, 90); assert.ok(p.vVel > 5 && p.pos.y > 4 && d().health === 10, 'whoever comes down on him is bounced off, and that is all'); }
  // And nobody sits in his lap.
  for (const x of [0, 1.4]) { place(3, [x, 9.7, -13.6]); until(() => p.grounded && d().rock, {}, 200); assert.ok(d().rock && !down(p) && d().health === 4, 'whoever comes down on his throne is shoved off it, on to the ledge'); }
  does(); console.log('stage: the rules, an idle death by the second slam, sand, sea, rims, tired stools and a rock that is his');
}, 400);

// ---- K and L ---------------------------------------------------------------------------------------------------------------------
if (part('stops')) await runtime(async r => {
  const { p, l, boss, tick } = r, seen = [], stand = () => { for (let i = 0; i < 30; i++) tick({}); assert.ok(p.grounded && !down(p), `each stop stands him somewhere (${boss.diagnostics.beat})`); };
  for (const dir of [1, 1, 1, 1, -1, -1, -1, -1]) { const moved = p.warpCheckpoint(l, dir); tick({}); const b = boss.diagnostics; assert.ok(p.grounded, 'on his feet in the very next step'); seen.push([moved, b.round, b.health, b.sea]); stand(); }
  assert.deepEqual(seen, [[true, 2, 7, 1.8], [true, 3, 4, 3], [true, 4, 1, 3], [false, 4, 1, 3], [true, 3, 4, 3], [true, 2, 7, 1.8], [true, 1, 10, -.8], [false, 1, 10, -.8]], JSON.stringify(seen));
  // From wherever a round has got to, to every other: and a death in it goes back to its own start.
  const pilot = makePilot(); const go = to => { while (boss.round < to) p.warpCheckpoint(l, 1); while (boss.round > to) p.warpCheckpoint(l, -1); tick({}); };
  for (const from of [1, 2, 3, 4]) for (const to of [1, 2, 3, 4]) {
    if (from === to) continue; go(from); for (let i = 0; i < 60 * (3 + from + to); i++) tick(pilot(p, boss.diagnostics)); go(to); const b = boss.diagnostics; assert.equal(b.round, to); assert.equal(b.health, HEALTH[to - 1]); assert.equal(b.waves.length + b.nuts.length + b.groms.length + (b.foam > 0) + !!b.threat + !!b.sweep, 0, 'nothing is left over'); stand();
  }
  for (const n of [1, 2, 3, 4]) { go(n); for (let i = 0; i < 90; i++) tick({}); p.encounterRider.kill('contact'); let i = 0; for (; i < 300 && down(p); i++) tick({}); const b = boss.diagnostics; assert.ok(i < 200 && b.round === n && b.health === HEALTH[n - 1], `a death in round ${n} goes back to the start of it`); stand(); }
  console.log('stops: four of them, from every one to every other, and a death in each');
}, 700);

// ---- the whole of it ---------------------------------------------------------------------------------------------------------------
const ORDER = ['slam 1', 'temper', 'groms 1', 'sweep', 'slam 2', 'groms 2', 'toe', 'leap 3', 'turn 2', 'leap 4', 'groms 5', 'swell 5', 'leap 5', 'groms 6', 'swell 6', 'leap 6', 'turn 3', 'throne 1', 'throne 2', 'throne 3', 'topple', 'belly 1', 'belly 2', 'belly 3', 'ebb'];
/** Parts of the fight in which nothing is asked of him. */
const REST = /turn|topple|ebb|opening|ready/;
/** The fight from its start to its end by a rider like this, who is not to die; how long it took, and what share of it he was on his way from one stool to another. */
function win(r, person, name, seed = 1) {
  const { p, boss, tick, afresh } = r; afresh(seed); const pilot = makePilot({ seed, ...person }), beats = []; let health = boss.health, thirds = 3, live = 0, hops = 0, last = -1, since = 9;
  for (let i = 0; i < 260 * 60; i++) {
    tick(pilot(p, boss.diagnostics)); const b = boss.diagnostics;
    assert.ok(!down(p), `${name}: killed (${b.beat} at ${(i * DT).toFixed(1)} s)`);
    if (b.beat !== beats.at(-1)) beats.push(b.beat);
    if (b.health !== health) { assert.equal(b.health, health - 1, 'one hit, one point'); assert.equal(b.crown, Math.max(0, b.health - 1), 'and one piece of his crown'); health = b.health; }
    if (b.thirds !== thirds) { assert.equal(b.thirds, thirds - 1); thirds = b.thirds; }
    const at = b.on >= 0 ? b.on : b.rock ? 90 : b.sand ? 99 : -1; since += DT; if (at >= 0 && at !== last) { if (last >= 0) since = 0; last = at; }
    if (!REST.test(b.beat)) { live++; if (since < 3) hops++; }
    if (!b.canFinish) continue;
    assert.ok(boss.defeated && health === 0 && thirds === 0 && p.grounded, 'he is beaten, and the rider stands'); return { time: i * DT, share: hops / live, beats };
  }
  assert.fail(`${name}: the fight can be won by input alone (stuck at ${beats.at(-1)}, ${health} left)`);
}
if (part('win')) await runtime(async r => {
  const { time, share, beats } = win(r, {}, 'exact play'); assert.deepEqual(beats.filter(b => ORDER.includes(b)), ORDER, 'every part of it, in order, first time');
  assert.ok(share >= .75, `most of it from stool to stool (${(share * 100).toFixed(0)} %)`); const { gateSpec } = r.l; assert.ok(Math.hypot(gateSpec.x - r.p.pos.x, gateSpec.z - r.p.pos.z) < .5, 'the results find him where he stands');
  r.p.respawn(r.l, true); assert.deepEqual([r.l.gateSpec.x, r.l.gateSpec.z], [0, 3.2], 'and a new run has its end where it was');
  // From the last bounce on nothing can take it from him: not the shortest way down, into what is left of the sea, nor a run for the water on any side.
  const { p, l, boss, tick } = r;
  for (const [moveX, moveY] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    p.respawn(l, true); while (boss.round < 4) p.warpCheckpoint(l, 1); const pilot = makePilot(); let k = 0;
    for (let i = 0; i < 25 * 60 && !boss.canFinish; i++) { const input = !boss.defeated ? pilot(p, boss.diagnostics) : k < 60 ? { grabHeld: k === 6 } : { moveX, moveY, jumpHeld: k % 50 < 3 }; if (boss.defeated) k++; tick(input); assert.ok(!down(p), `he does not die in the end of it (${(k * DT).toFixed(1)} s after the last bounce, ${p.pos.toArray().map(v => v.toFixed(1))})`); }
    assert.ok(boss.canFinish && Math.abs(p.pos.x) < 17 && Math.abs(p.pos.z) < 12, 'and the end comes all the same');
  }
  console.log(`win: ${time.toFixed(0)} s without a death, ${(share * 100).toFixed(0)} % of it from stool to stool; and nothing kills him once it is won`);
}, 700);
/** Exact, but slow: he needs a third of a second for what is new to him, and more to make out what it is. */
const SLOW = { react: .33, read: .1 };
if (part('people')) await runtime(async r => { for (const [name, who] of [['a third of a second late', SLOW], ['on eight-way keys', { keys: true }], ['on eight-way keys, and late', { ...SLOW, keys: true }], ['with Spin held in every air', { glide: true }], ['with a tap of Jump at every kick', { taps: 1, react: .1 }]]) for (const seed of [2, 3]) console.log(`people: ${name}: ${win(r, who, name, seed).time.toFixed(0)} s without a death`); }, 1600);

if (part('verbs')) await runtime(async r => {
  // (who, and the health of his that he cannot get past)
  for (const [without, wall, why] of [['spin', 10, 'spins'], ['jump', 8, 'jumps'], ['hop', 9, 'leaves the stool he is on']]) {
    const { p, boss, tick, afresh } = r; afresh(); const pilot = makePilot({ without }); let low = 10, deaths = 0, dead = false;
    for (let i = 0; i < 100 * 60; i++) { tick(pilot(p, boss.diagnostics)); low = Math.min(low, boss.health); if (down(p) && !dead) deaths++; dead = down(p); }
    assert.ok(low >= wall, `he who never ${why} must not get past ${wall} (${low})`); console.log(`verbs: he who never ${why} is stuck at ${low} of 10 after 100 s, ${deaths} deaths`);
  }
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
  const { p, boss, tick, place, does, toward } = r, { KING } = r.sourceModule, d = () => boss.diagnostics;
  /** He comes down on the stool in the middle, with the rider on another, `off` metres from its middle toward him. `input` counts from the kick. */
  const thrown = (from, off, input, last = true) => {
    const [x, z] = KING.ring[from], q = Math.hypot(x, z); place(2, [x * (1 - off / q), 3.42, z * (1 - off / q)]); const k = boss.king, middle = boss.stools.logs[0]; k.seat = null; k.at.set(0, 12, 0);
    does(function* () { yield* boss.wait(.05); k.seat = middle; k.play('land', .26); boss.fallsOn(middle); middle.drive(2.5, 15); boss.lands(middle, last ? 26 : 20); if (last) yield* boss.winded(3); });
    let kick = null, start = null, mark = null; for (let i = 0; i < 300; i++) { const b = d(); if (b.flung > 15 && kick === null) { kick = i; start = p.pos.clone(); mark = b.plumb; } tick(input(kick === null ? -1 : i - kick)); if (d().act === 'crowned') return { hit: true, mark }; if (down(p)) return { drowned: true }; if (kick !== null && i > kick + 5 && p.grounded) return { back: p.pos.distanceTo(start), mark }; } return {};
  };
  const to = k => k >= 12 ? toward(0, 0) : {};
  for (const from of [3, 1]) for (let j = -4; j <= 24; j++) assert.ok(thrown(from, 0, k => ({ ...to(k), jumpHeld: k >= j && k < j + 3 })).hit, `a tap of Jump ${j} steps after the kick does not cost him the throw (from ${from})`);
  for (const off of [-1.8, 0, 1.8]) { const still = thrown(3, off, () => ({})); assert.ok(still.back < .2, `with the stick at rest he comes down where he stood (${still.back} m off)`); assert.ok(Math.abs(still.mark.y - 5.4) < .01, 'and there is a mark under him, as high as the crown, from the step of the kick'); }
  const late = (from, off) => { let last = -1; for (let j = 0; j < 60; j++) if (thrown(from, off, k => k >= j ? toward(0, 0) : {}).hit) last = j; return last * DT; };
  for (const [from, off, least] of [[3, -1.8, .35], [3, 0, .5], [1, 0, .4], [1, -1.8, .25]]) { const s = late(from, off); console.log(`throw: from stool ${from}, ${off} m off its middle: first push of the stick ${s.toFixed(2)} s after the kick at the latest`); assert.ok(s >= least, `${s.toFixed(2)} s, and a person wants ${least}`); }
  console.log('throw: a tap at any of thirty steps, no thumb at all, and a late one');
}, 1600);

// ---- fair ------------------------------------------------------------------------------------------------------------------------------
if (part('fair')) await runtime(async r => {
  const { p, boss, tick, place, does, hurt, toward } = r, d = () => boss.diagnostics, S = 1.62, F = 3.42;
  /** How many of from..to are fine, those that lie side by side: every fourth, and then the two edges. */
  const span = (from, to, fine) => { const seen = new Map(), ok = at => { if (at < from || at > to) return false; if (!seen.has(at)) seen.set(at, fine(at)); return seen.get(at); }; let first = null, last = null; for (let at = from; at <= to; at += 4) if (ok(at)) { first ??= at; last = at; } if (first === null) return 0; while (ok(first - 1)) first--; while (ok(last + 1)) last++; return last - first + 1; };
  /** One thing and nothing else, the rider standing at a place (or on the move): for how many steps in a row he may begin to do something about it. */
  const windowOf = (round, at, thing, act, move = () => ({})) => {
    let due = null;
    const go = when => { place(round, at, thing); for (let i = 0; i < (due ?? 260) + 12; i++) { tick({ ...move(i), ...(i >= when ? act(i - when) : {}) }); if (hurt()) return i; } return null; };
    due = go(999); assert.ok(due !== null, 'left alone, it gets him'); return span(due - 80, due + 6, i => go(i) === null) * DT * 1000;
  };
  const tap = k => ({ jumpHeld: k < 3 }), held = k => ({ jumpHeld: k < 24 }), spun = k => ({ spinHeld: k < 3 });
  const boom = kind => function* () { yield* boss.wait(.1); yield* boss.boom(kind); }, staff = roll => function* () { boss.roll = () => roll; yield* boss.wait(.05); yield* boss.swings(); delete boss.roll; };
  /** A grom that comes up on the far side of the stool he stands on, as far off as it will lunge from. */
  const lunge = kind => function* () { boss.groms.send(kind, 0, 0); };
  const enough = (what, ms, least) => { console.log(`fair: ${what}: ${ms.toFixed(0)} ms`); assert.ok(ms >= least, `${what}: ${ms.toFixed(0)} ms, and a person wants ${least}`); };
  for (const [what, ...o] of [
    ['a ring over the sand, a tap', 1, [6, .05, -8], boom('sand'), tap], ['the same, right in front of him', 1, [0, .05, -8], boom('sand'), tap], ['a swell, a tap', 2, [0, F, 0], boom('swell'), tap], ['a swell, a long jump', 2, [0, F, 0], boom('swell'), held],
    ['the staff, a tap', 1, [0, S, 0], staff(.3), tap], ['the staff, the other way round, near him', 1, [0, S, -1.8], staff(.7), tap], ['the staff, a long jump', 1, [4.2, S, -5.8], staff(.3), held],
  ]) enough(what, windowOf(...o), 370);
  for (const kind of ['grom', 'urchin']) enough(`${kind === 'grom' ? 'a grom' : 'an urchin'}, spun`, windowOf(2, [0, F, 1.2], lunge(kind), spun), 430);
  /** From the first of a mark on the stool he stands on: how long it is to the blow, and how late he may be to leave it, for the next one, with a tap. */
  const leaves = (round, at, to, thing) => {
    const go = wait => { place(round, at, thing); let seen = null; for (let i = 0; i < 300; i++) { const b = d(), marked = b.marks.some(m => m.kind === 'danger' || m.kind === 'aim'); if (marked && seen === null) seen = i; if (!marked && seen !== null) { for (let k = 0; k < 4; k++) tick({}); return { blow: i - seen, dead: down(p) }; } const k = seen === null ? -1 : i - seen - wait; tick(k >= 0 ? { ...toward(...to), jumpHeld: k < 3 } : {}); if (down(p)) return { blow: i - seen, dead: true, drowned: p.waterDeathSurface !== null }; } return {}; };
    const { blow, dead } = go(999); assert.ok(dead, 'left alone, it kills him'); let late = 0; for (let k = blow; k > 0; k--) if (!go(k).dead) { late = k; break; } return { warned: blow * DT, late: late * DT };
  };
  const { logs } = boss.stools, NW = [-4.2, -5.8];
  for (const [what, warns, least, ...o] of [
    ['his staff', 1.3, .9, 1, [0, S, 0], NW, function* () { yield* boss.wait(.05); yield* boss.slam(logs[0], 1, 0); }], ['a leap, the first in the flood', 1.75, 1.3, 2, [0, F, 0], NW, function* () { yield* boss.wait(.05); yield* boss.leaps(1, 1, 0); }],
    ['a leap, the last', 1.75, 1.2, 2, [0, F, 0], NW, function* () { yield* boss.wait(.05); yield* boss.leaps(1, 3, 0); }], ['a coconut', 1.3, .9, 3, [0, 4.62, 6.2], [0, 0], function* () { yield* boss.wait(.05); yield* boss.lobs(); }],
  ]) { const { warned, late } = leaves(...o); console.log(`fair: ${what}: marked ${warned.toFixed(2)} s before it comes down; he is off in time if he leaves ${late.toFixed(2)} s after that`); assert.ok(warned >= warns - .02, `${what} is marked for ${warns} s (${warned.toFixed(2)})`); assert.ok(late >= least, `${what}: a person wants ${least} s to make up his mind (${late.toFixed(2)})`); }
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
