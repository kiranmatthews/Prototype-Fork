import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { withBlockworksRuntime } from './blockworks-runner.mjs';
import { createContinuousPilot } from './slipstream-continuous-pilot.mjs';

// The Slipstream is an ordinary campaign course: the three-act descent in its
// own slot, ridden from the start pad to the gate by device input alone.
// --high-route takes the reservoir's rail to the crystal; --reservoir and --keys
// start at the second and third acts.
const ID = 'slipstream-descent';
await withBlockworksRuntime(async r => {
  const { p, l } = r;
  const reservoir = await r.server.ssrLoadModule('/src/levels/slipstream-2.ts');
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
  assert.equal(r.source.components.filter(c => c.t === 'mover').length, 3, 'only the Chimeworks sliding keys move');
  assert.ok(r.source.components.every(c => c.t !== 'crate' || !['mask', 'mystery'].includes(c.kind)), 'retired crate kinds');
  const lowest = Math.min(...r.source.components.filter(c => ['platform', 'mesh', 'vertramp', 'ramp', 'gate', 'checkpoint'].includes(c.t)).map(c => c.p[1]));
  assert.ok(r.source.killY < lowest - 5, 'killY sits under the playable geometry');

  // The start, every checkpoint, the gate and both joins between the acts stand on real floor.
  const support = [];
  const ray = new r.THREE.Raycaster(); l.root.updateMatrixWorld(true);
  const probes = [r.source.spawn, ...r.source.components.filter(c => ['checkpoint', 'gate'].includes(c.t)).map(c => c.p)];
  for (const c of r.sourceModule.SLIPSTREAM_CONNECTIONS) for (let i = 0; i <= 40; i++) {
    const t = i / 40; probes.push(c.a.map((n, j) => n + (c.b[j] - n) * t));
  }
  for (const q of probes) {
    ray.set(p.pos.clone().fromArray(q).add(p.pos.clone().set(0, 2, 0)), p.pos.clone().set(0, -1, 0));
    ray.near = 0; ray.far = 4;
    const hit = ray.intersectObjects(l.groundMeshes.filter(m => !m.userData.finishPad && !m.userData.startWarpPad), false)[0];
    assert.ok(hit && Math.abs(hit.point.y - q[1]) < .4, 'Missing support at ' + q + ' actual ' + hit?.point.y + ' ' + hit?.object.name);
    support.push({ p: q, y: hit.point.y });
  }

  const pilot = createContinuousPilot(r.sourceModule, reservoir, { nodeCamera: true, highRoute: process.argv.includes('--high-route') });
  const tuning = JSON.stringify(r.TUNING), errors = [];
  try { while (p.state !== 'finished') { r.tick(pilot.sample(p, l)); pilot.observe(p, l); } } catch (e) { errors.push(String(e)); }
  const report = { frames: r.frame, seconds: r.frame * r.dt, position: p.pos.toArray(), state: p.state, deaths: p.totalDeaths,
    supportProbes: support.length, evidence: pilot.evidence, errors, traceTail: r.trace.slice(-90) };
  const file = process.env.SLIPSTREAM_REPORT ?? join(tmpdir(), 'slipstream-descent-native.json');
  await writeFile(file, JSON.stringify(report, null, 2));
  console.log(JSON.stringify({ ...report, traceTail: undefined, evidence: { ...report.evidence, footLandings: report.evidence.footLandings.length } }, null, 2));
  assert.deepEqual(errors, []); assert.equal(p.totalDeaths, 0); assert.equal(p.state, 'finished');
  assert.equal(JSON.stringify(r.TUNING), tuning, 'the pilot is input only');
  if (!process.argv.includes('--keys') && !process.argv.includes('--reservoir')) assert.equal(pilot.evidence.checkpoints.length, l.checkpoints.length);
  assert.equal(pilot.evidence.footLandings.length, 12);
  if (!process.argv.includes('--keys')) assert.equal(pilot.evidence.reservoir.jumps.length, process.argv.includes('--reservoir') ? 2 : 3);
  if (process.argv.includes('--high-route')) { assert.ok(pilot.evidence.reservoir.highRailFrames > 100); assert.equal(pilot.evidence.reservoir.crystal, true); }
  console.log('PASS The Slipstream: an ordinary campaign slot, supported start, checkpoints, joins and gate, and a clean input-only run of all three acts.');
}, { modulePath: '/src/levels/slipstream.ts', source: m => m.SLIPSTREAM_LEVEL, levelId: ID, endlessDeaths: true, maxFrames: 25000,
  start: process.argv.includes('--keys') ? [16, 38.1, -2148] : process.argv.includes('--reservoir') ? [58, 109.9, -1140] : undefined,
  controlFrame: r => r.p.courseInputDirection(r.l) ?? r.p.camDir });
