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
  assert.ok(road.finish > 3040 && road.finish < 3080 && road.finish < road.length - 50);
  assert.ok(data.traffic.every(m => m.kind === 'cart' || m.kind === 'stones'));
  assert.deepEqual(r.source.components.filter(c => c.t === 'rail').map(c => c.nm), ['Fallen cedar', 'Fallen cedar']);
  for (const c of [...r.source.groups, ...r.source.components])
    assert.doesNotMatch(c.nm ?? '', /guardrail|barrier|chevron|signage|marker|road furniture|road paint|tunnel light|traffic cone/i);
  assert.ok(r.source.killY < road.height(road.length) - 8);
  const { validDownhill } = await r.server.ssrLoadModule('/src/downhill/road.ts');
  for (const wrong of [{ surface: 'mud' }, { manuals: 1 }, { fatalEdges: 'yes' }]) assert.ok(!validDownhill({ ...data, ...wrong }));

  const at = (s, u = 0) => road.place(s, u, new r.THREE.Vector3());
  const spawn = q => new r.THREE.Vector3(...q);
  await checkOriginalLine(r, at);
  const { SLIPSTREAM_TUNNELS } = await r.server.ssrLoadModule('/src/levels/slipstream-route.ts');
  assert.equal(SLIPSTREAM_TUNNELS.length, 2);
  assert.equal(SLIPSTREAM_TUNNELS.filter(t => t.over !== undefined).length, 1);
  const ray = new r.THREE.Raycaster(), down = new r.THREE.Vector3(0, -1, 0);
  const probes = [spawn(r.source.spawn), ...r.source.components.filter(c => ['checkpoint', 'gate'].includes(c.t)).map(c => spawn(c.p))];
  l.root.updateMatrixWorld(true);
  // A fresh placement on either level of the loop must find the right deck.
  for (const { over, from, to } of SLIPSTREAM_TUNNELS) {
    if (over !== undefined) {
      const upper = at(over);
      const under = road.locate(upper.x, upper.z, (from + to) / 2, {}, (to - from) / 2);
      assert.ok(Math.abs(under.u) < 1 && upper.y - road.height(under.s) > 24);
      for (const s of [over, under.s]) {
        const pos = at(s), fresh = road.locate(pos.x, pos.z, -1, {}, 45, pos.y);
        assert.ok(Math.abs(s - fresh.s) < .3, 'wrong leg at ' + s);
        probes.push(pos);
      }
    }
    for (let s = from - 10; s <= to + 10; s += 2) for (const u of [-4.9, 0, 4.9]) probes.push(at(s, u));
    // The upper bank can hang over an edge for only a few metres as
    // the board leaves the tunnel. Probe both grind lines on the way out.
    for (let s = to - 4; s <= to + 12; s += .5) for (const u of [-5.45, 5.45]) probes.push(at(s, u));
  }
  // The coarse hillside can cut the inside shoulder of a tight slalom.
  for (let s = 1870; s <= 2120; s++) for (const u of [-5.1, 5.1]) probes.push(at(s, u));
  for (const q of probes) {
    ray.set(q.clone().addScaledVector(down, -6), down);
    ray.far = 7;
    const hit = l.raycastGround(ray)[0];
    assert.ok(hit && Math.abs(hit.point.y - q.y) < .4 && hit.object.name.startsWith('Road'),
      'Missing or obstructed road at ' + q.toArray() + ' found ' + hit?.object.name + ' at ' + hit?.point.y);
  }
  // At the two tightest turns the mountain must meet the dirt just
  // outside the grind. A seam here used to expose the sky under the bank.
  for (const [from, to, side] of [[1580, 1634, 1], [1998, 2057, -1]]) {
    for (let s = from; s <= to; s++) {
      const q = at(s, side * (road.halfWidth + .6));
      ray.set(q.clone().addScaledVector(down, -1), down);
      ray.far = 2;
      const hit = l.raycastGround(ray)[0];
      assert.ok(hit && Math.abs(hit.point.y - q.y) < .4, 'Detached bank at ' + s);
    }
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
    if (p.state === 'grind' && run.spot.s > 1600 && run.spot.s < 1720 && run.spot.u < -road.halfWidth) stats.framesGrinding++;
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
  assert.ok(spills.size >= 7 && rules.carts.length >= 8);
  assert.equal(rules.cones.length, 0);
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

// Independent of the downhill builder, compare the live riding line to
// the three original act sources in the continuous level's world coordinates.
async function checkOriginalLine({ server, l, source }, at) {
  const road = l.downhillRoad;
  const { SLIPSTREAM_1_LEVEL } = await server.ssrLoadModule('/src/levels/slipstream-1.ts');
  const { SLIPSTREAM_2_LEVEL } = await server.ssrLoadModule('/src/levels/slipstream-2.ts');
  const { ASTRA_CHIMEWORKS_LEVEL } = await server.ssrLoadModule('/src/levels/astra-chimeworks.ts');
  const points = level => level.components.filter(c => c.t === 'camnode').map(c => c.p);
  const ribbon = points(SLIPSTREAM_1_LEVEL).map(([x, y, z]) => [x, y + 126, z]);
  const reservoir = points(SLIPSTREAM_2_LEVEL).filter(p => p[2] <= -32).map(([x, y, z]) => [x + 16, y + 60, z - 898]);
  const end = points(ASTRA_CHIMEWORKS_LEVEL).map(([x, y, z]) => [x - 2, y + 12, z - 1914]);
  const join = (a, b) => Array.from({ length: 11 }, (_, i) => a.map((v, k) => v + (b[k] - v) * (i + 1) / 12));
  const anchors = [...ribbon, ...join(ribbon.at(-1), reservoir[0]), ...reservoir, ...join(reservoir.at(-1), end[0]), ...end];
  assert.equal(anchors.length, 450);
  let previous = 0;
  for (const [x, y, z] of anchors) {
    const { s } = road.locate(x, z, -1, {}, 45, y), p = at(s);
    assert.ok(s > previous && s - previous < 60, 'out of sequence at ' + [x, z]);
    assert.ok(Math.hypot(p.x - x, p.z - z) < 1.5, 'off the original plan at ' + [x, z]);
    assert.ok(Math.abs(p.y - y) < 2.5, 'off the original grade at ' + [x, z]);
    previous = s;
  }
  assert.ok(Math.abs(previous - road.finish) < .1);
  const [x, y, z] = SLIPSTREAM_2_LEVEL.components.find(c => c.t === 'crystal').p;
  assert.deepEqual(source.components.find(c => c.t === 'crystal').p, [x + 16, y + 60, z - 898]);
}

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
    place(2228, -1, 25);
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
  place(424, 0, 18);
  r.stepFor(32, { grabHeld: true, moveX: -.65 });
  assert.ok(p.downhill.ride.sliding && p.downhill.scored && p.speed < 18, 'a held brake still scores a powerslide');

  // Take the obstructed lane on purpose. Hit the same cart twice, with
  // and without a spin.
  const { rules } = l.roadTraffic;
  for (const [kind, s, u] of [['stone', 75, 1.9], ['hit', 205, -2.65], ['swung', 205, -2.65]]) {
    place(s, u, 21);
    let met = false;
    for (let i = 0; i < 330 && !met; i++) {
      const gap = rules.carts[0].s - p.downhill.spot.s;
      r.tick({ spinHeld: kind === 'swung' && gap >= 0 && gap < 7 });
      met = rules.events.some(e => e.kind === kind && (kind !== 'stone' || e.stone.r >= .3));
      if (p.isBailing) break;
    }
    assert.ok(met, 'expected contact with ' + kind);
    assert.equal(p.isBailing, kind === 'stone' || kind === 'hit');
  }

  // The grind line is just outside the wheels' limit. Both sides can
  // carry the board across the finish and back in for the automatic stop.
  for (const side of [-1, 1]) {
    place(road.finish - 25, side * (road.halfWidth - .18), 18);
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
  // The reservoir approach is straight. Test both banks from the same
  // starting line, then repeat on the opening turn and across the finish.
  for (const [s, side, speed, jump] of [[1255, 1, 22, false], [1255, -1, 22, false], [1255, 1, 6, false],
    [1255, -1, 19, true], [1255, 1, 20, true], [47, -1, 22, false], [road.finish - 16, 1, 18, false]]) {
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
    if (s > road.finish - 20) assert.ok(pastLine, 'the fall must actually carry him across the finish');
    assert.ok(p.pos.distanceTo(l.currentSpawn) < 1, 'back on the last checkpoint');
  }
}
