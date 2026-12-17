import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { withBlockworksRuntime } from './blockworks-runner.mjs';

// Caldera Vert: the Uga Isles boss. A halfpipe hull adrift on a crater lake, and the colossus who
// slams, rakes, seizes and tips it. The whole fight runs on the production Level and Player.
//
// Part one leaves the controls alone: nothing may be won that way, the fight must kill a rider who
// stands still, and the blow that killed him must be the one he meets again.
// Part two rides the rest of the fight by device input alone, from the respawn to the fall.
const ID = 'caldera-vert', SLOT = 'crab-chief';
const BLOWS = new Set(['near', 'far', 'sweep', 'pour in', 'pour out', 'breath', 'peer']);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

await withBlockworksRuntime(async r => {
  const { p, l } = r, boss = l.boss;
  const registry = await r.server.ssrLoadModule('/src/level.ts');
  const campaign = await r.server.ssrLoadModule('/src/campaign.ts');
  const pipe = r.sourceModule.CALDERA_PIPE;

  // The slot keeps its durable progress key; the level in it has an id of its own.
  assert.ok(registry.normalizeCustomLevelData(r.source), 'the source must survive the import rules');
  assert.equal(registry.findLevel(ID)?.data, r.source, 'the registry serves the source itself');
  assert.equal(registry.findLevel(SLOT), null, 'no level answers to the slot key');
  const slot = campaign.campaignLevelByKey(SLOT);
  assert.equal(slot.levelId, ID); assert.equal(slot.boss, true);
  assert.equal(campaign.campaignLevelById(ID), slot);
  assert.equal(campaign.campaignLevelById(SLOT), null, 'a saved copy of the retired fight cannot open here');
  assert.equal(campaign.isCampaignLevel(ID), true);
  for (const reward of ['campaignHasCourseRewards', 'campaignHasTimeTrial']) assert.equal(campaign[reward](slot), false, reward);
  assert.equal(campaign.levelAllowsCrystal(ID), false); assert.equal(campaign.levelAllowsBonus(ID), false);
  assert.deepEqual(campaign.validateCampaignMapGraph(), []);
  assert.equal(l.isBossLevel, true); assert.equal(l.allowsCrystal, false); assert.equal(l.allowsBonus, false);
  assert.equal(l.alwaysSkate, true, 'there is nowhere to walk on a hull adrift');

  // One pipe, one gate, and nothing else: the encounter draws and moves everything.
  assert.equal(r.source.encounter, 'caldera-colossus'); assert.ok(boss, 'the level owns its encounter');
  assert.deepEqual(r.source.components.map(c => c.t).sort(), ['gate', 'vertramp']);
  assert.ok(r.source.killY < -pipe.radius - 20, 'killY sits far under the hull');
  assert.equal(l.halfpipes.length, 1);
  assert.equal(l.rails.length, 2, 'two copings');
  for (const rail of l.rails) {
    assert.equal(rail.coping, true); assert.equal(rail.totalLength, pipe.length);
    assert.equal(rail.object.children.length, 0, 'a collider-only pipe draws no rail of its own');
  }
  assert.equal(p.state, 'ride'); assert.equal(p.grounded, true, 'the rider starts on the hull, on his board');
  assert.ok(Math.abs(p.pos.x) < 1 && Math.abs(p.pos.z) < pipe.flatHalf && Math.abs(p.pos.y) < .3);

  const tuning = JSON.stringify(r.TUNING), events = [], seen = { 1: new Set(), 2: new Set(), 3: new Set() };
  const round = v => +v.toFixed(2), time = () => round(r.frame * r.dt);
  let last = { attack: '', health: 9, phase: 1, state: p.state, vulnerable: false }, worst = { pitch: 0, roll: 0 };
  /** One fixed step, with everything the fight did in it written down and its standing rules checked. */
  const step = sample => {
    // The lens of the fight stands off the hull's near end and looks down its length at the chief;
    // the stick is read against it.
    p.camDir.set(1, 0, 0);
    const before = boss.diagnostics;
    r.tick(sample(before));
    const d = boss.diagnostics, pos = p.pos.toArray().map(round);
    assert.ok(pos.every(Number.isFinite), 'the rider is somewhere');
    assert.ok([d.raft.pitch, d.raft.roll, d.raft.y].every(Number.isFinite), 'the hull is somewhere');
    worst = { pitch: Math.max(worst.pitch, Math.abs(d.raft.pitch)), roll: Math.max(worst.roll, Math.abs(d.raft.roll)) };
    if (d.attack !== last.attack) {
      events.push({ t: time(), attack: d.attack, phase: d.phase, beat: d.beat, rider: pos });
      if (BLOWS.has(d.attack)) seen[d.phase].add(d.attack);
    }
    if (d.health !== last.health) {
      events.push({ t: time(), hit: d.health, rider: pos });
      assert.equal(d.health, last.health - 1, 'one blow, one point');
      assert.ok(last.vulnerable, 'only an open eye can be struck');
      assert.notEqual(p.state, 'ride', 'the blow is an air');
    }
    if (d.phase !== last.phase) assert.deepEqual([last.phase, d.phase, d.health], [last.phase, last.phase + 1, 9 - last.phase * 3], 'three blows end a round');
    if (p.state !== last.state && (p.state === 'dead' || last.state === 'dead')) events.push({ t: time(), state: p.state, during: d.attack, rider: pos });
    last = { attack: d.attack, health: d.health, phase: d.phase, state: p.state, vulnerable: d.vulnerable };
    return d;
  };

  // Part one. Nobody at the controls.
  const idle = () => ({});
  let d = boss.diagnostics;
  for (let i = 0; i < 60 * 90 && p.state !== 'dead'; i++) d = step(idle);
  assert.equal(p.state, 'dead', 'a rider who never moves is killed');
  assert.equal(d.health, 9, 'and has not scratched him');
  const killer = d.attack, deathBeat = d.beat;
  assert.ok(BLOWS.has(killer), `killed by a blow (${killer})`);
  // While the rider is down the blow in hand is finished and nothing new is thrown.
  const meanwhile = new Set();
  for (let i = 0; i < 60 * 20 && p.state === 'dead'; i++) { d = step(idle); if (p.state === 'dead') meanwhile.add(d.attack); }
  assert.equal(p.state, 'ride', 'the rider is put back on the hull');
  for (const attack of meanwhile) assert.ok([killer, 'rest', 'gloat'].includes(attack), `no new blow at a fallen rider (${attack})`);
  assert.ok(Math.abs(p.pos.x) < 1 && p.grounded, 'back at the middle of the hull');
  assert.equal(p.totalDeaths, 1);

  // Part two. A rider who knows where to stand and does nothing but hold the pump: no timing at all.
  const pilot = diagnostics => {
    const x = p.pos.x;
    let target = diagnostics.phase === 2 ? 8 : 3;
    if (diagnostics.attack === 'far') target = -11;
    else if (diagnostics.attack === 'near') target = 12;
    else if (diagnostics.attack === 'pour in') target = -15;
    else if (diagnostics.attack === 'pour out') target = 15;
    else if (diagnostics.attack === 'breath') target = -6;
    else if (diagnostics.attack === 'peer') target = clamp(diagnostics.eyes[0][0], 6, 20);
    else if (diagnostics.attack === 'sweep') target = x;
    const sample = { jumpHeld: true, moveX: 0, moveY: 0 };
    if (p.state === 'ride' && p.grounded) {
      // Lean the way the board is already crossing the pipe, and carve along it toward the mark.
      sample.moveX = p.axisF.z * Math.sign(p.speed || 1) > 0 ? 1 : -1;
      sample.moveY = clamp((target - x) / 7 - p.axisF.x * p.speed / 13, -1, 1) * .85;
    }
    return sample;
  };
  let repeated = '';
  const partTwo = r.frame, errors = [];
  try {
    for (let i = 0; i < 60 * 240 && p.state !== 'finished'; i++) {
      d = step(pilot);
      if (!repeated && BLOWS.has(d.attack)) repeated = d.attack;
    }
  } catch (e) { errors.push(String(e)); }
  d = boss.diagnostics;
  const report = { frames: r.frame, seconds: time(), fightSeconds: round((r.frame - partTwo) * r.dt), state: p.state, deaths: p.totalDeaths,
    health: d.health, phase: d.phase, defeated: d.defeated, killer, deathBeat, repeated, worst: { pitch: round(worst.pitch), roll: round(worst.roll) },
    blows: Object.fromEntries(Object.entries(seen).map(([phase, set]) => [phase, [...set]])), errors, events };
  await writeFile(process.env.CALDERA_REPORT ?? join(tmpdir(), 'caldera-colossus.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify({ ...report, events: events.length }, null, 2));

  assert.deepEqual(errors, []);
  assert.equal(repeated, killer, 'the blow that killed him is the one he meets again');
  assert.equal(p.state, 'finished', 'the fall of the colossus finishes the level');
  assert.equal(d.defeated, true); assert.equal(d.health, 0); assert.equal(d.phase, 3);
  assert.equal(p.totalDeaths, 1, 'a rider in the right place survives the whole fight');
  assert.ok(report.fightSeconds < 180, `the fight is over in three minutes (${report.fightSeconds} s)`);
  // Every round threw the blows that belong to it, and none that do not.
  assert.deepEqual([...seen[1]].sort(), ['far', 'near', 'sweep']);
  assert.deepEqual([...seen[2]].sort(), ['breath', 'peer', 'pour in', 'pour out']);
  for (const attack of ['near', 'sweep']) assert.ok(seen[3].has(attack), `round three: ${attack}`);
  for (const attack of seen[3]) assert.ok(['far', 'near', 'sweep'].includes(attack), `round three: ${attack}`);
  // The hull is thrown about, but it stays a pipe that can be ridden: it never goes over.
  assert.ok(worst.pitch > .25 && worst.pitch < .8, `pitch ${worst.pitch}`);
  assert.ok(worst.roll < .6, `roll ${worst.roll}`);
  assert.equal(JSON.stringify(r.TUNING), tuning, 'the pilot is input only');
  console.log('PASS Caldera Vert: the boss slot and its one pipe, no blow for an idle rider, the killing blow repeated, and a clean input-only win over all three rounds.');
}, { modulePath: '/src/levels/caldera-vert.ts', source: m => m.CALDERA_VERT_LEVEL, levelId: ID, endlessDeaths: true, maxFrames: 30000 });
