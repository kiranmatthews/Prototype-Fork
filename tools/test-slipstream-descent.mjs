import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { withBlockworksRuntime } from './blockworks-runner.mjs';
import { createContinuousPilot } from './slipstream-continuous-pilot.mjs';

const highRoute = process.argv.includes('--high-route');
const ID = 'slipstream-descent';
await withBlockworksRuntime(async r => {
  const { p, l } = r;
  const registry = await r.server.ssrLoadModule('/src/level.ts');
  const campaign = await r.server.ssrLoadModule('/src/campaign.ts');
  assert.ok(registry.normalizeCustomLevelData(r.source), 'the source must survive the import rules');
  assert.equal(registry.findLevel(ID)?.data, r.source, 'the registry serves the source itself');

  // One slot, an ordinary course: crystal, clear gem and time trial, no bonus room, no boss pad.
  const slot = campaign.campaignLevelByKey('slipstream');
  assert.equal(slot.levelId, ID);
  assert.equal(campaign.campaignLevelById(ID), slot);
  for (const flag of ['inactive', 'placeholder', 'boss', 'competition', 'largeHub']) assert.ok(!slot[flag], flag);
  assert.equal(campaign.isCampaignLevel(ID), true);
  assert.equal(campaign.campaignHasCourseRewards(slot), true);
  assert.equal(campaign.campaignHasTimeTrial(slot), true);
  assert.equal(campaign.levelAllowsCrystal(ID), true);
  assert.equal(campaign.levelAllowsBonus(ID), false);
  assert.deepEqual(slot.unlockAfter, ['hollowwake-descent']);
  assert.deepEqual(campaign.campaignLevelByKey('waterpark-cup').unlockAfter, ['slipstream']);
  assert.deepEqual(campaign.validateCampaignMapGraph(), []);
  assert.deepEqual(campaign.resolveMedalTimes(ID, r.source), { gold: 160, silver: 210, bronze: 285 });
  assert.equal(l.isBossLevel, false); assert.equal(l.allowsCrystal, true);
  assert.equal(l.allowsBonus, false); assert.equal(l.bonusCrateTotal, 0); assert.equal(l.bonusPlatformDiagnostics, null);
  // Every id a retired Slipstream used stays retired, so a saved copy of one cannot open in this slot.
  for (const id of ['slip', 'slipstream', 'slipstream-2', 'astra-chimeworks', 'slipstream-continuous', 'slipstream-race'])
    assert.equal(campaign.campaignLevelById(id), null, id);

  for (const type of ['gate', 'clock', 'crystal']) assert.equal(r.source.components.filter(c => c.t === type).length, 1, type);

  const road = l.downhillRoad, data = r.source.downhill;
  assert.equal(road.data.surface, 'dirt');
  assert.ok(r.source.alwaysSkate && data.manuals && data.fatalEdges);
  assert.ok(r.source.components.every(c => c.t !== 'crate' || !['mask', 'mystery'].includes(c.kind)), 'retired crate kinds');
  assert.ok(road.finish > 4000 && road.finish < road.length - 50);
  assert.ok(r.source.killY < road.height(road.length) - 8);
  const { validDownhill } = await r.server.ssrLoadModule('/src/downhill/road.ts');
  for (const wrong of [{ surface: 'mud' }, { manuals: 1 }, { fatalEdges: 'yes' }]) assert.ok(!validDownhill({ ...data, ...wrong }));

  const at = (s, u = 0) => road.place(s, u, new r.THREE.Vector3());
  const spawn = q => new r.THREE.Vector3(...q);
  const { SLIPSTREAM_TUNNELS } = await r.server.ssrLoadModule('/src/levels/slipstream-route.ts');
  assert.equal(SLIPSTREAM_TUNNELS.length, 2);
  const ray = new r.THREE.Raycaster(), down = new r.THREE.Vector3(0, -1, 0);
  const probes = [spawn(r.source.spawn), ...r.source.components.filter(c => ['checkpoint', 'gate'].includes(c.t)).map(c => spawn(c.p))];
  l.root.updateMatrixWorld(true);
  // Four fresh placements with no progress history, two at each XZ crossing.
  // Trace both shoulders and the middle through the full bores and portals.
  for (const [over, from, to] of SLIPSTREAM_TUNNELS) {
    const upper = at(over);
    const under = road.locate(upper.x, upper.z, (from + to) / 2, {}, (to - from) / 2);
    assert.ok(Math.abs(under.u) < 1 && upper.y - road.height(under.s) > 18);
    for (const s of [over, under.s]) {
      const pos = at(s), fresh = road.locate(pos.x, pos.z, -1, {}, 45, pos.y);
      assert.ok(Math.abs(s - fresh.s) < .3, 'wrong leg at ' + s);
      probes.push(pos);
    }
    for (let s = from - 10; s <= to + 10; s += 2) for (const u of [-4.9, 0, 4.9]) probes.push(at(s, u));
  }
  for (const q of probes) {
    ray.set(q.clone().addScaledVector(down, -6), down);
    ray.far = 7;
    const hit = l.raycastGround(ray)[0];
    assert.ok(hit && Math.abs(hit.point.y - q.y) < .4 && hit.object.name.startsWith('Road'),
      'Missing or obstructed road at ' + q.toArray() + ' found ' + hit?.object.name + ' at ' + hit?.point.y);
  }

  // Run from the actual spawn to the actual finish callback, including the
  // automatic braking on the far side. No warps or state edits in either run.
  const pilot = createContinuousPilot(r, highRoute), tuning = JSON.stringify(r.TUNING);
  const stats = { highRoute, top: 0, framesTucked: 0, framesSliding: 0, framesGrinding: 0, close: 0, hits: 0 };
  let trial = 0, clear = 0;
  p.onTTFinish = t => trial = t;
  p.onFinish = t => clear = t;
  const rules = l.roadTraffic.rules, spills = new Set();
  while (!trial && !clear) {
    const tick = r.tick(pilot()), run = p.downhill;
    assert.ok(!tick.deaths && !tick.bailing && !run.fall.active, 'wipeout at ' + JSON.stringify(run.spot));
    if (r.frame === 12) assert.ok(p.grounded && p.freeSkate, 'mounted on a supported start');
    if (run.ride.tuck > .6) stats.framesTucked++;
    if (run.ride.sliding && !run.over) stats.framesSliding++;
    if (p.state === 'grind' && run.spot.s > 2230 && run.spot.s < 2350) stats.framesGrinding++;
    stats.top = Math.max(stats.top, p.speed);
    for (const f of rules.stones) if (f.stones.some(q => q.rolled > 0 && q.rolled < 1 && q.hop > 0)) spills.add(f.at);
    for (const e of rules.events) {
      if (e.kind === 'close') stats.close++;
      if (e.kind === 'hit' || e.kind === 'stone' && e.stone.r >= .3) stats.hits++;
    }
  }
  const report = { ...stats, trial, clear, state: p.state, deaths: p.totalDeaths, supportProbes: probes.length,
    checkpoints: l.checkpoints.filter(c => c.active).length, crates: p.cratesBroken, crystal: p.hasCrystal,
    gem: p.gemEarned, spills: [...spills] };
  const file = process.env.SLIPSTREAM_REPORT ?? join(tmpdir(), 'slipstream-descent-native.json');
  await writeFile(file, JSON.stringify({ ...report, traceTail: r.trace.slice(-60) }, null, 2));
  console.log(report);
  assert.equal(JSON.stringify(r.TUNING), tuning, 'the pilot is input only');
  assert.equal(p.state, 'finished');
  assert.ok(p.grounded && p.speed === 0 && p.downhill.over && !p.ttActive);
  assert.ok(stats.close && !stats.hits && stats.framesSliding > 0);
  assert.equal(spills.size, rules.stones.length);
  assert.ok(spills.size >= 6 && rules.carts.length >= 8 && rules.cones.length > 20);
  if (highRoute) {
    assert.ok(clear > 0 && stats.framesGrinding > 100 && p.hasCrystal);
    assert.equal(report.checkpoints, l.checkpoints.length);
    assert.equal(p.cratesBroken, l.totalCrates);
    assert.ok(p.gemEarned, 'the entire box line and its gem can accompany the high grind');
  } else {
    assert.ok(stats.framesTucked > 100 && trial > 0 && trial <= r.source.medalTimes.gold);
    assert.ok(!p.hasCrystal, 'the direct line cannot pick up the high crystal');
    testControls(r, at);
  }
  console.log('PASS Slipstream, ' + (highRoute ? 'all crates and the crystal' : 'gold trial, manuals, traffic and fatal edges'));
}, { modulePath: '/src/levels/slipstream.ts', source: m => m.SLIPSTREAM_LEVEL, levelId: ID, endlessDeaths: true, maxFrames: 17000 });

// Short isolated approaches, after the uninterrupted run.
function testControls(r, at) {
  const { l, p } = r, road = l.downhillRoad;
  function place(s, u, speed) {
    const h = road.heading(s), position = at(s, u);
    position.y += .1;
    p.respawn(l, true, false, { position, heading: new r.THREE.Vector3(Math.sin(h), 0, -Math.cos(h)) });
    l.roadTraffic.reset(s);
    r.stepFor(8);
    p.speed = speed;
  }
  for (const side of [1, -1]) {
    place(1350, -1, 25);
    r.stepFor(14);
    assert.equal(p.downhill.weight, 1);
    r.stepFor(4, { moveY: side });
    r.stepFor(3, { moveY: -side });
    for (let i = 0; i < 120; i++) {
      r.tick({ moveY: Math.max(-1, Math.min(1, p.balance * 3 + p.balanceVel * .8)) });
      assert.equal(p.manualing, side);
      assert.ok(!p.downhill.ride.sliding && p.downhill.ride.tuck === 0 && !p.isBailing);
    }
  }
  place(624, 0, 24);
  r.stepFor(32, { grabHeld: true, moveX: -.65 });
  assert.ok(p.downhill.ride.sliding && p.downhill.scored && p.speed < 24, 'a held brake still scores a powerslide');

  // Take the obstructed lane on purpose. Hit the same cart twice, with
  // and without a spin, and check that the cone only takes speed away.
  const { rules } = l.roadTraffic;
  for (const [kind, s, u] of [['stone', 89, 1.8], ['hit', 305, -2.65], ['swung', 305, -2.65], ['cone', 459, -2.65]]) {
    place(s, u, kind === 'cone' ? 22 : 21);
    let met = false;
    for (let i = 0; i < 330 && !met; i++) {
      const before = p.speed, gap = rules.carts[0].s - p.downhill.spot.s;
      r.tick({ spinHeld: kind === 'swung' && gap >= 0 && gap < 7 });
      met = rules.events.some(e => e.kind === kind && (kind !== 'stone' || e.stone.r >= .3));
      if (met && kind === 'cone') assert.ok(p.speed < before - 1);
      if (p.isBailing) break;
    }
    assert.ok(met, 'expected contact with ' + kind);
    assert.equal(p.isBailing, kind === 'stone' || kind === 'hit');
  }

  // The grind line is just outside the wheels' limit. Both sides can
  // carry the board across the finish and back in for the automatic stop.
  for (const side of [-1, 1]) {
    place(4057, side * (road.halfWidth - .18), 18);
    let grinding = 0;
    for (let i = 0; i < 280 && !(p.state === 'finished' && p.speed === 0); i++) {
      const steer = p.state === 'grind' ? Math.max(-1, Math.min(1, -p.balance * 3 - p.balanceVel * .8)) : 0;
      r.tick({ jumpHeld: i < 6, grindHeld: i > 6, moveX: steer });
      if (p.state === 'grind') grinding++;
      assert.ok(!p.isBailing && !p.downhill.fall.active);
    }
    assert.ok(grinding > 25 && p.downhill.over && p.speed === 0 && Math.abs(p.downhill.spot.u) < road.halfWidth);
  }

  p.endlessDeaths = false;
  for (const [s, side, speed, jump] of [[50, 1, 22, false], [47, -1, 22, false], [45, 1, 6, false],
    [50, -1, 19, true], [48, 1, 20, true], [4066, 1, 18, false]]) {
    place(s, side * (jump ? 1.5 : 3.35), speed);
    const lives = p.lives;
    let bail = false, fade = false, respawn = false, pastLine = false;
    for (let i = 0; i < 300; i++) {
      r.tick({ moveX: bail ? 0 : side, jumpHeld: jump && i < 7 });
      bail ||= p.isBailing && p.downhill.fall.active;
      fade ||= p.downhill.fall.lost;
      pastLine ||= p.downhill.fall.active && p.downhill.spot.s >= road.finish;
      assert.ok(!p.downhill.over, 'a bail is never a finish');
      if (p.lives < lives && p.state === 'ride' && p.grounded) { respawn = true; break; }
    }
    assert.ok(bail && fade && respawn && p.freeSkate && p.lives === lives - 1, 'one pit death at ' + s + ', side ' + side);
    if (s === 4066) assert.ok(pastLine, 'the fall must actually carry him across the finish');
    assert.ok(p.pos.distanceTo(l.currentSpawn) < 1, 'back on the last checkpoint');
  }
}
