import assert from 'node:assert/strict';
import { withBlockworksRuntime } from './blockworks-runner.mjs';
import { makePilot } from './utu-boys/pilot.mjs';

// The Utu Boys: the campaign's last boss, side on. Three biker koalas tow a broken slab of skatepark down a desert road
// and play a chain along it. The whole fight runs on the production Level and Player.
//
// Part one: the slot and the stage. Part two: nobody at the controls, who must be killed by the chain and stood back up.
// Part three: the debug stops (K and L), one a round and one for the finale. Part four: the whole fight by device input
// alone, played exactly, without a death: so everything they throw can be met. Part five: four more riders, each of whom
// leaves one thing out (he never jumps, never crouches, never crawls, never spins): none of them can get through the
// round that is about it, so the fight needs all four. Part six: how long the window for each jump is, one threat at a
// time, against a rider who stands still: nothing in the fight may ask for more than a person has.
const ID = 'utu-boys', SLOT = 'quagmire-boss';
const only = process.argv[2]?.split(','), part = name => !only || only.includes(name);
const runtime = (run, seconds = 400) => withBlockworksRuntime(run, { modulePath: '/src/levels/utu-boys.ts', source: m => m.UTU_BOYS_LEVEL, levelId: ID, endlessDeaths: true, maxFrames: Math.round(seconds * 60) });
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
  console.log('stage: the slot, an idle death, four stops');
}, 120);

if (part('win')) await runtime(async r => {
  // ---- part four ----------------------------------------------------------------------------------------------------
  const { p, l } = r, boss = l.boss, dt = r.dt, pilot = makePilot();
  const beats = [], used = { jump: 0, crouch: 0, crawl: 0, slide: 0, spin: 0 };
  let was = {}, health = boss.health, beat = '', end = null;
  for (let i = 0; i < 260 / dt; i++) {
    const b = boss.diagnostics;
    r.tick(pilot(p, b));
    const now = { jump: !p.grounded, crouch: p.crawling && Math.abs(p.speed) < .2, crawl: p.crawling && Math.abs(p.speed) > .5, slide: p.sliding, spin: p.spinning };
    for (const k in now) if (now[k] && !was[k]) used[k]++;
    was = now;
    assert.ok(!gone(p), `exact play is never killed (${b.beat} at ${(i * dt).toFixed(1)} s)`);
    if (b.beat !== beat) beats.push(beat = b.beat);
    if (b.health !== health) { assert.ok(b.health < health && health - b.health <= 1.001, `one blow, one point (${health} -> ${b.health})`); health = b.health; }
    if (b.canFinish) { end = i * dt; break; }
  }
  assert.ok(end, 'the fight can be won by input alone');
  assert.equal(boss.defeated, true); assert.equal(health, 0);
  assert.deepEqual(beats.filter(b => /1|2|3|bared|hammer|aftermath/.test(b)), ['rope 1', 'rope 2', 'rope 3', 'crossing 2', 'string 1', 'string 2', 'string 3', 'crossing 3', 'hog 1', 'hog 2', 'flail 1', 'bared', 'haul 1', 'haul 2', 'haul 3', 'hammer', 'aftermath'], 'every part of it, in order, first time');
  assert.ok(used.jump > 45 && used.slide > 18 && used.crouch > 8 && used.crawl > 10 && used.spin > 14, `all of his moves, and many times: ${JSON.stringify(used)}`);
  console.log(`win: ${end.toFixed(0)} s without a death; ${Object.entries(used).map(([k, v]) => `${v} ${k}`).join(', ')}`);
}, 280);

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
  const forever = function* () { for (;;) yield; };
  const tap = [[-3, 0]], twice = [[-3, 0], [12, 15]];
  /** One threat and nothing else, against a rider who stands still in the middle; `press` says when he holds Jump, from
   * the frame he leaves the floor. How many frames there are to leave it in. */
  const windowOf = (round, threat, press) => {
    const go = at => {
      boss.debugRound(round); p.warpCheckpoint(l, 0); boss.debugRound(round);
      p.respawn(l, true, false, { position: p.pos.clone().set(0, .6, 0) }); boss.debugRound(round);
      boss.tasks = []; boss.script = (function* () { yield* boss.wait(.4); yield* threat(); yield* forever(); })();
      let after = 0;
      for (let i = 0; i < 260; i++) {
        r.tick({ jumpHeld: press.some(([a, b]) => i - at >= a && i - at < b) });
        if (gone(p)) return i;
        if (at < 900 && i > at + 75) return null;
        after = i;
      }
      return at > 900 ? after : null;
    };
    const due = go(999); // (nobody jumps: when it gets him)
    assert.ok(due < 255, 'left alone, it kills him');
    let frames = 0;
    for (let at = due - 48; at <= due + 6; at++) if (go(at) === null) frames++;
    return frames * dt * 1000;
  };
  const wave = o => function* () { yield* boss.send({ at: 0, end: 'r', kind: 'hump', ...o }); };
  /** The same for one time round of the skipping rope, all those before it jumped exactly: how long before it is under him
   * he may leave the floor. */
  const ropeWindow = (k, press, passes = 1) => {
    let frames = 0;
    for (let early = 2; early <= 42; early++) {
      boss.debugRound(2); p.respawn(l, true, false, { position: p.pos.clone().set(0, .6, 0) }); boss.debugRound(2);
      boss.tasks = []; boss.script = (function* () { boss.chain.level = 3; boss.chain.slack = 0; yield* boss.wait(.4); yield* boss.skipping(0); yield* forever(); })();
      const pilot = makePilot();
      let left = null, fine = false;
      for (let i = 0; i < 3000 && !gone(p); i++) {
        const b = boss.diagnostics;
        if (b.rope.passes > k + passes - 1 && p.grounded) { fine = true; break; }
        if (left === null && b.rope.passes === k && b.rope.rate > 0 && b.rope.phi > 2 && b.rope.due <= early * dt) left = i;
        const mine = b.rope.passes >= k;
        r.tick(mine ? { jumpHeld: left !== null && press.some(([a, z]) => i - left >= a + 3 && i - left < z + 3) } : pilot(p, b));
      }
      if (fine) frames++;
    }
    return frames * dt * 1000;
  };
  for (const [what, round, threat, press, least] of [
    ['a wave, slow', 1, wave({ speed: 9.5 }), tap, 250], ['a wave, fast', 1, wave({ speed: 12.5 }), tap, 260],
    ['a tall wave, jumped twice', 1, wave({ tall: true, speed: 10 }), twice, 200], ['two waves, jumped twice', 1, wave({ twice: true, speed: 10.5 }), twice, 250],
    ['fire on the slab', 1, function* () { boss.ignite(7, [-1], 11, 12); }, tap, 300],
  ]) {
    const ms = windowOf(round, threat, press);
    console.log(`fair: ${what}: ${ms.toFixed(0)} ms`);
    assert.ok(ms >= least, `${what}: ${ms.toFixed(0)} ms, and a person wants ${least}`);
  }
  for (const [what, k, press, passes, least] of [
    ['the rope, first time round', 0, tap, 1, 250], ['the rope at its quickest', 14, tap, 1, 200],
    ['the rope twice round, jumped twice', 9, twice, 2, 200], ['the rope twice round, in one long jump', 9, [[-3, 22]], 2, 60],
  ]) {
    const ms = ropeWindow(k, press, passes);
    console.log(`fair: ${what}: ${ms.toFixed(0)} ms`);
    assert.ok(ms >= least, `${what}: ${ms.toFixed(0)} ms, and a person wants ${least}`);
  }
}, 20000);

console.log('PASS The Utu Boys: the slot and the slab, an idle death, four stops, an exact win by input alone, four riders who each leave a move out and get nowhere, and a fair window for every jump');
process.exit(0);
