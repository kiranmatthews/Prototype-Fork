// Exercise the published JSON with regular, normalised controls at 60 Hz.
// No placements, checkpoint skips, movement overrides or scripted catches.
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { withSkateRuntime } from '../jungle-cup-harness.mjs';
import { normalizeGameInput } from '../blockworks-runner.mjs';
import { pilot } from './pilot.mjs';
import { BEND, CUT, WELL, BRINK, LAND, ESCAPE, bends } from './route.mjs';

const flag = name => process.argv.includes('--' + name);
const id = 'tunnelbore-tracks-greybox';
const data = JSON.parse(readFileSync(new URL('../../src/levels/' + id + '.json', import.meta.url)));
const options = { cruise: flag('cruise'), keys: flag('keys'), boxes: flag('boxes'), ride: flag('ride'), hops: flag('hops'),
  crystal: flag('crystal'), recover: flag('recover'), trial: flag('trial'), rails: flag('rails') };
assert(!options.rails || !(options.keys || options.cruise), 'The rail run uses analogue balance at full speed');
assert(!options.ride || !options.cruise, 'The mounted run holds Jump to remount before each exit');
assert(!options.trial || !(options.boxes || options.crystal || options.recover),
  'The trial clock disables checkpoints and collectibles');
for (const key of ['swing', 'hold', 'early', 'approach', 'offset', 'bypass']) {
  const arg = process.argv.find(k => k.startsWith('--' + key + '='));
  if (arg) options[key] = Number(arg.split('=')[1]);
}
const cases = flag('sweep') ? [
  { boxes: true, crystal: true },
  { cruise: true, keys: true, approach: -3.8, bypass: -1 },
  { cruise: true, keys: true, offset: 97, hold: 4, early: 1.65, swing: .35, approach: 3.8, bypass: 1 },
  { keys: true, hold: 5, early: .55, swing: .85, offset: 61 },
  { ride: true, hops: true, boxes: true, crystal: true },
  { cruise: true, boxes: true, crystal: true, hold: 7, offset: 222, early: .9, swing: .53 },
  { crystal: true, recover: true, offset: 39 },
] : [options];

// The Node runtime cannot load the optional crate artwork.
const warn = console.warn;
console.warn = (...args) => {
  if (!String(args[0]).includes('Crate sculpt could not load')) warn(...args);
};

// Fail a chase, a ladder, a sleeper and the ore sink. The last attempt
// charges an ollie and jumps from the edge without ever holding grind.
function miss(cp, s, ladder) {
  if (cp === 3 && s > CUT + 65) return { y: 1 };
  if (cp === 4 && ladder === 4) return { y: -1 };
  if (cp === 6 && s > WELL + 165) return {};
  if (cp === 7 && s > BRINK - 74) return { y: -1, jump: true };
}

await withSkateRuntime(async ({ player: p, level: l, scene, CONST, server }) => {
  const { normalizeCustomLevelData } = await server.ssrLoadModule('/src/level.ts');
  assert(normalizeCustomLevelData(data), 'The editor must accept the course');
  assert(!data.components.some(k => k.feetOnly || k.checkpointTrip), 'No forced step-offs in the galleries');
  p.enterLevel(id);
  p.competitionMode = false;
  p.endlessDeaths = true;
  const dt = CONST.fixedStep, course = l.boulder.course;
  const checkpoint = () => l.checkpoints.indexOf(l.activeCheckpoint) + 1;
  const fixtures = data.components.filter(k => k.t === 'mesh' && k.cue);
  assert.equal(l.setPieces.bodies.length, fixtures.length);
  for (const [i, original] of [259, 298, 297].entries()) {
    const actor = course.actors[i], end = course.shelters[i]?.entry ?? course.finish;
    assert(Math.abs(end - actor.cue - original * 1.5) < .1, 'Chase length ' + (i + 1));
    assert(!actor.rolling, 'Show the waiting stone before its release');
    if (i) assert(actor.start - actor.stone.r > course.shelters[i-1].exit, 'Chute outside the shelter');
  }
  for (const test of cases) {
    console.log('Run', JSON.stringify(test));
    p.setCampaignRelics({ crystal: false, gem: false, combo: false });
    p.respawn(l, true);
    let elapsed;
    if (test.trial) {
      l.setRunModesEnabled(true);
      p.onTTFinish = seconds => { elapsed = seconds; };
    }
    l.update(0);
    scene.updateMatrixWorld(true);
    assert(!p.hasCrystal && !l.crystalPickup.collected && !checkpoint());
    let n = 0, previous = {}, drive = pilot(test), last, dead = false, failure;
    let highest = 0, still = 0, cp = 0, ridden = 0, lastOnRail = 0, missedSink = false;
    let takeoff, higherHolds = 0;
    const carved = new Set();
    const retries = new Set(), touched = new Set(), grinds = new Set();
    const margin = course.actors.map(() => Infinity);
    const time = () => (n * dt).toFixed(2);
    const describe = () => {
      const s = course.project(p.pos), f = course.tangent(s), m = course.sample(s);
      const u = (p.pos.z - m.z) * f.x - (p.pos.x - m.x) * f.z;
      return [time(), s, u, p.pos.y, p.speed].map(k => Number(k).toFixed(2).padStart(7)).join(' ');
    };
    const step = (go = {}) => {
      const input = normalizeGameInput({ moveX: go.x ?? 0, moveY: go.y ?? 0,
        jumpHeld: go.jump, spinHeld: go.spin, grindHeld: go.grind, grabHeld: go.grab }, previous);
      p.beginFixedStep();
      p.step(dt, input, l);
      l.update(dt);
      p.flushLevelCrateRewards(l);
      p.commitRenderStep(l);
      input.consumeEdges();
      previous = input;
      n++;
    };
    for (let k = 0; k < 30 + (test.offset || 0); k++) step();
    assert(p.grounded && p.pos.distanceTo(l.spawnPos) < .5, 'Supported spawn');
    while (n * dt < 360 && p.state !== 'finished') {
      const s = course.project(p.pos), actor = course.actors[course.stage];
      const ladder = l.ladders.indexOf(p.heldLadder), rope = l.ropeSwings.indexOf(p.ropeObj);
      if (test.recover && !retries.has(cp) && !failure) failure = miss(cp, s, ladder);
      if (s >= actor.cue - 12 && s < ESCAPE && ['waiting','dropping','chasing'].includes(actor.phase))
        assert(actor.stone.mesh.visible, 'Hidden pursuit at ' + describe());
      for (const [i, room] of course.shelters.entries()) {
        if (s < room.entry || s > room.exit) continue;
        const stone = course.actors[i].stone;
        assert(course.project(stone.mesh.position) + stone.r < room.entry - .6, 'Stone inside refuge');
      }
      if (actor.phase === 'chasing' && !failure) {
        margin[course.stage] = Math.min(margin[course.stage], s - actor.progress);
      }
      const rail = p.state === 'grind' && !l.isSurfaceEdgeRail(p.grindRail);
      const state = ladder >= 0 ? 'L' + ladder : rope >= 0 ? 'R' + rope : rail ? 'raised rail'
        : p.isBailing ? 'dismount' : p.state + (p.freeSkate ? ' board' : '');
      if (ladder >= 0 || rope >= 0) touched.add(state);
      if (test.rails || test.ride) assert(!p.isBailing, 'Unplanned dismount at ' + describe());
      if (test.ride) for (const bend of bends) {
        if (s < bend.at || s > bend.at + BEND) continue;
        assert(p.freeSkate, 'Board lost on the turn at ' + describe());
        carved.add(bend);
      }
      if (test.hops) {
        if (ladder >= 0) {
          if (last === 'air' && takeoff?.ladder === ladder && p.pos.y > takeoff.y + p.heldLadder.pitch) higherHolds++;
          takeoff = { ladder, y: p.pos.y };
        } else if (p.state !== 'air') takeoff = null;
      }
      if (rail && p.grindTime > .5) grinds.add(p.grindRail);
      if (rail && s >= BRINK - 30 && s <= LAND) {
        if (!lastOnRail) assert(actor.phase === 'chasing' && actor.stone.mesh.visible, 'Grind under pursuit');
        if (lastOnRail) ridden += s - lastOnRail;
        lastOnRail = s;
      } else lastOnRail = 0;
      if (failure && cp === 7) {
        assert(!rail && s < LAND, 'No jump-only escape');
        if (s >= BRINK - 31) failure.jump = false;
        if (s > BRINK - 30 && p.pos.y < course.sample(s).y - 8) missedSink = true;
      }
      if (flag('trace') && (n % 24 === 0 || last !== state))
        console.log(describe(), state, actor.phase, cp);
      last = state;
      if (s > highest + .4) { highest = s; still = 0; }
      assert(++still < 1200, 'Stalled at ' + describe() + ' ' + state);
      step(dead ? {} : failure ?? drive(p, l));
      if (p.state === 'dead') {
        assert(failure, 'Unexpected death at ' + describe());
        dead = true;
        continue;
      }
      if (dead) {
        assert.equal(checkpoint(), cp, 'Checkpoint changed on retry');
        assert.equal(p.cratesBroken, l.activeCheckpoint.savedCratesBroken, 'Restored crates');
        assert(p.pos.distanceTo(l.activeCheckpoint.spawnPos) < 1, 'Returned to the marker');
        if (test.crystal && cp === 6) assert(l.crystalPickup.collected, 'Lost the crystal');
        console.log('Retry', cp, describe());
        retries.add(cp);
        dead = false;
        failure = undefined;
        drive = pilot(test);
        previous = {};
        highest = still = 0;
      }
      if (checkpoint() !== cp) {
        assert.equal(checkpoint(), cp + 1, 'Checkpoint order at ' + describe());
        cp++;
      }
    }
    const remaining = l.crates.filter(k => k.alive).length;
    console.log('Finish', describe(), [...touched].join(' '), 'closest leads (m)',
      margin.map(d => d.toFixed(1)).join(' '), 'boxes left', remaining, 'crystal', p.hasCrystal);
    assert.equal(p.state, 'finished');
    if (test.ride) assert.equal(carved.size, 5, 'Ride through all five curves');
    if (test.hops) {
      console.log('Higher catches', higherHolds);
      assert(higherHolds >= 10, 'Time a series of catches on the long ladders');
    }
    assert.equal(cp, test.trial ? 0 : 8);
    if (test.trial) {
      assert(elapsed > 0 && !p.ttActive, 'The station clock must stop at the gate');
      console.log('Trial', elapsed.toFixed(2), 'seconds');
    }
    assert.equal(p.hasCrystal, !!test.crystal);
    assert(ridden > 96, 'Grind across the full ore sink');
    if (test.rails) assert.equal(grinds.size, 4, 'Ride the optional rails and one bypass');
    if (test.boxes) {
      assert.equal(remaining, 0);
      assert.equal(p.cratesBroken, l.totalCrates - l.bonusCrateTotal, 'Crates banked on the main line');
    }
    if (test.recover) {
      assert(missedSink, 'An ollie without grinding must fall into the ore sink');
      assert.deepEqual([...retries], [3, 4, 6, 7]);
    }
    for (let i = 0; i < l.ropeSwings.length; i++) assert(touched.has('R' + i), 'Missed rope ' + i);
    for (let i = 0; i < l.ladders.length; i++) {
      if (i !== 8 || test.crystal) assert(touched.has('L' + i), 'Missed ladder ' + i);
    }
    assert(course.finished && course.actors.slice(0, 2).every(a => a.phase === 'jammed'), 'Three chases');
    const unplayed = [];
    l.setPieces.bodies.forEach((body, i) => {
      const name = fixtures[i].nm;
      if (body.phase === 'ready') unplayed.push(name);
      if (/^(Shearing span|Folding walk)/.test(name)) assert(!body.solid, 'The last truss must fall');
      if (name.includes('drawbridge')) assert(body.solid, 'The bridge must land');
      if (name === 'Stone iris') assert(body.solid, 'Shelter doors must close');
      if (name === 'Ore chute') assert(!body.solid, 'The boulder breaks the kicker');
    });
    assert.deepEqual(unplayed, [], 'Every set piece should fire');
  }
}, { animationScheme: 'D', levelEntry: { id, name: data.name, data } });
