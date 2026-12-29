// Exercise the greybox with the real Player and Level, through controls alone.
//   node tools/merchant-wreck-greybox/play.mjs [trial.json] [--collect|--rails] [--retries] [--trace]
//   node tools/merchant-wreck-greybox/play.mjs --rigging [--keys | --collect]
//   node tools/merchant-wreck-greybox/play.mjs --crossover [--keys]
//   node tools/merchant-wreck-greybox/play.mjs --keys
//   node tools/merchant-wreck-greybox/play.mjs --ride-out
//   node tools/merchant-wreck-greybox/play.mjs --timing
//   node tools/merchant-wreck-greybox/play.mjs --sweep
//   node tools/merchant-wreck-greybox/play.mjs --recover
//   node tools/merchant-wreck-greybox/play.mjs --collect --measure
//   node tools/merchant-wreck-greybox/play.mjs --trial
//   node tools/merchant-wreck-greybox/play.mjs --collect --record=/tmp/freight.json
// A changed level can outgrow these lines. Nothing here writes back to the level.
import { readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { withSkateRuntime, makeInput } from '../jungle-cup-harness.mjs';
import { normalizeGameInput } from '../blockworks-runner.mjs';
import { grotto, port, stern, survey } from './chart.mjs';
import { keyboardPilot, pilot } from './pilot.mjs';

const args = process.argv.slice(2);
const destination = args.find(a => a.startsWith('--record='))?.slice('--record='.length);
const file = args.find(a => !a.startsWith('--')) ?? new URL('../../src/levels/merchant-wreck-greybox.json', import.meta.url);
const data = JSON.parse(readFileSync(file, 'utf8'));
// Collision can be correct even when the opening pose is wrong. The
// bindings and the road must fall about the same hinge at the near edge.
const spar = data.components.find(c => c.nm === 'Falling bowsprit · load bearing');
const bands = data.components.find(c => c.nm === 'Bowsprit · banded length');
assert.deepEqual(spar?.cue?.from, bands?.cue?.from, 'the stays must follow the spar');
const [hingeX,hingeY,hingeZ] = spar.cue.from.pivot;
const extent = axis => spar.vertices.filter((_,i) => i%3===axis).map(v => v + spar.p[axis]);
assert(Math.abs((Math.max(...extent(0))+Math.min(...extent(0)))/2-hingeX)<.05 &&
  Math.abs(Math.max(...extent(1))-hingeY)<.05 && Math.abs(Math.max(...extent(2))-hingeZ)<.05,
  'bowsprit should tip from the centre of the near lip');

const id = 'merchant-wreck-greybox', trace = args.includes('--trace');
const recover = args.includes('--recover');
const rideOut = args.includes('--ride-out');
const crossover = args.includes('--crossover');
const rigging = crossover || args.includes('--rigging');
assert(!crossover || !args.includes('--collect'),
  'The crossover takes the stay into the powder barge and skips the freight.');
assert(!rigging || !args.some(a => ['--timing', '--trial', '--sweep', '--recover', '--retries', '--ride-out'].includes(a)),
  'Use --rigging for the high wires, --rigging --keys for keyboard or --rigging --collect for all five transfers.');
assert(!rideOut || !args.some(a => ['--timing', '--trial', '--keys', '--sweep', '--collect', '--recover', '--retries'].includes(a)),
  'The mounted finish takes the cable route. Use --ride-out on its own.');
assert(!recover || !args.some(a => ['--timing', '--trial', '--keys', '--sweep', '--rails', '--retries'].includes(a)),
  'The hoist recovery test takes the collection route. Use --recover on its own.');
assert(!(args.includes('--rails') && (args.includes('--collect') || args.includes('--retries'))),
  'The rail route skips the freight and the loose boards. Test it separately.');
assert(!args.includes('--keys') || !args.some(a => ['--timing', '--trial', '--collect', '--retries', '--rails'].includes(a)),
  'Use --keys for the direct route or --rigging --keys to go high.');
const collect = { boxes: true, crystal: true };
// Nine release positions on each of three routes. Rotate the holds independently
// of the start phase so the same early jump can meet a different part of a stroke.
function sweep() {
  const releases = [.33, 1.65, 1.13, .76, 1.38, .52, 1.51, .90, 1.24];
  return releases.flatMap((early, row) => [{}, collect, { rails: true }].map((route, lane) => {
    const i = 3 * row + lane;
    return {
      early, hold: 3 + (5 * row + lane) % 6, double: 18 + (7 * i) % 9,
      offset: (157 + 79 * i) % 370, ollie: ((154 * i) % 378 - 180) / 100,
      ...route,
    };
  }));
}
if (args.includes('--sweep')) {
  assert(!args.some(a => ['--timing', '--trial', '--keys', '--collect', '--rails', '--retries'].includes(a)),
    'The sweep runs all three routes. Use --sweep on its own.');
}
const cases = args.includes('--sweep') ? sweep() : args.includes('--trial') ? [
  { trial: true }, { trial: true, rails: true }, { trial: true, boxes: true },
] : args.includes('--timing') ? [
  {}, { rails: true }, collect,
  { early: .38, hold: 4, offset: 51, ollie: -.9 },
  { early: 1.4, hold: 7, offset: 93, rails: true, ollie: .7 },
  { early: .73, hold: 6, offset: 147, ...collect, ollie: .4 },
  { early: 1.53, hold: 5, offset: 208, ...collect, ollie: -.4 },
] : [{
  ...(recover || args.includes('--collect') ? collect : { crystal: rigging }),
  rails: (rigging && !args.includes('--collect')) || rideOut || args.includes('--rails'), rigging, crossover, rideOut,
  retries: args.includes('--retries'), keys: args.includes('--keys'),
}];

assert(!destination || cases.length === 1, 'record one route at a time');

// Count from the last supported position through the tick of the next contact.
function measureFlights(dt) {
  let flight, lastLand = 0;
  const seconds = n => (n * dt).toFixed(2);
  return (n, was, p) => {
    if (!flight && p.state === 'air') {
      flight = { depart: n - 1, y: was.y, distance: 0 };
    }
    if (!flight) return;
    flight.distance += Math.hypot(p.pos.x - was.x, p.pos.z - was.z);
    if (p.state === 'air') return;
    const rise = Math.round(100 * (p.pos.y - flight.y)) / 100;
    console.log('Takeoff', seconds(flight.depart), 's, after', seconds(flight.depart - lastLand),
      's supported. Air', seconds(n - flight.depart), 's, travel', flight.distance.toFixed(2),
      'm, height change', rise.toFixed(2), 'm, contact', p.state);
    lastLand = n;
    flight = null;
  };
}

// Miss once before the first save and once late in every subsequent section.
// Exit a deck sideways, stop under the third weight or deliberately omit a jump.
// A charge held across an edge prevents an accidental ollie into the next section.
function miss(p, cp) {
  const {x, y, z} = p.pos;
  const across = {x: 1}, forward = {y: 1}, ride = {y: 1, jump: true};
  switch (cp) {
    case 0: if (survey(port,p.pos).s > 81) return across; break;
    case 1: if (survey(port,p.pos).s > 185) return forward; break;
    case 2: if (survey(port,p.pos).s > 298 && p.state !== 'grind') return forward; break;
    case 3: if (survey(grotto,p.pos).s > 144) return {grab:true, jump:true}; break;
    case 4: if (survey(grotto,p.pos).s > 417) return across; break;
    case 5: if (-z > 448) return {x:1, jump:true}; break;
    case 6: if (x > 40) return across; break;
    case 7: if (x > 149.25) return {}; break;
    case 8: if (x > 243) return across; break;
    case 9: if (x > 311.15 && y < 12) return {}; break;
    case 10: if (x > 403) return across; break;
    case 11: if (survey(stern,p.pos).s > 64) return forward; break;
    case 12: if (survey(stern,p.pos).s > 110) return {x:-1}; break;
    case 13: if (survey(stern,p.pos).s > 542) return ride; break;
    case 14: if (survey(stern,p.pos).s > 648) return forward; break;
  }
}

// Try missing one step farther up on each visit. Steer through the opening without
// jumping, land below, then make the next attempt from the actual point of impact.
function missYards(options) {
  const drops = [
    ['hoist', (x, y) => x > 315 && y > 18.2, 310.18],
    ['lower yard', (x, y) => x < 311 && y > 21, 304],
    ['upper yard', (x, y) => x < 302 && y > 23, 295.5],
    ['nest', (x, y) => x > 301.8 && x < 305 && y > 28.6, 295.6],
  ];
  let falling = false, next = 0, move = pilot(options), brakeTail = 0;
  return {
    press(p, l) {
      const { x, y } = p.pos;
      if (next === drops.length) {
        // On the way to the vault the last case can break one tick earlier on film.
        // Leave a tenth of a second to step off before starting the last run on foot.
        if (!p.freeSkate && brakeTail > 0) {
          brakeTail--;
          return { grab: true };
        }
        const q = move(p, l);
        if (q.grab) brakeTail = 6;
        return q;
      }
      if (l.activeCheckpoint !== l.checkpoints[8]) return move(p, l);
      const [from, ready, target] = drops[next];
      if (p.grounded && ready(x, y)) falling = true;
      if (!falling) return move(p, l);
      if (!p.grounded || y > 9) return { x: Math.max(-1, Math.min(1, (target - x) * .9)) };
      assert(Math.abs(y - 6.45) < .05 && Math.abs(x - target) < .5, 'missed the mast foot from ' + from);
      assert.equal(l.crystalPickup.collected, from === 'nest', 'crystal on the deck below ' + from);
      console.log('Recovered from', from, 'at', x.toFixed(2), y.toFixed(2));
      falling = false;
      next++;
      move = pilot({ ...options, crystal: !l.crystalPickup.collected });
      return {};
    },
    verify() { assert.equal(next, drops.length, 'missed a recovery'); },
  };
}

// No renderer here. Loading the fallback art can generate a fetch warning in Node.
for (const key of ['warn', 'error']) {
  const log = console[key];
  console[key] = (...items) => {
    if (!/Failed to parse URL|GLB|fetch|procedural|sculpt could not load/i.test(String(items[0]))) log(...items);
  };
}

await withSkateRuntime(async ({ level: l, player: p, scene, server, CONST }) => {
  const { normalizeCustomLevelData } = await server.ssrLoadModule('/src/level.ts');
  assert(normalizeCustomLevelData(structuredClone(data)), 'level rejected by the editor');
  const { Recorder, isReplayFile } = await server.ssrLoadModule('/src/replay.ts');
  const recorder = new Recorder();
  const count = l.totalCrates - l.bonusCrateTotal;
  const dt = CONST.fixedStep;
  p.enterLevel(id);
  p.competitionMode = false;
  p.endlessDeaths = true;
  p.rawInput = makeInput();
  const pos = () => p.pos.toArray().map(v => v.toFixed(2)).join(' ');
  const checkpoint = () => l.checkpoints.indexOf(l.activeCheckpoint) + 1;
  // The shrouds and moving ladder share a station. Use their anchors,
  // since the clock disables checkpoint progression in a time trial.
  const gaff = l.ladders.filter(ladder => Math.abs(survey(stern, ladder.anchor).s - 118.54) < 1);
  for (const options of cases) {
    console.log('Run', JSON.stringify(options));
    // A hard restart banks the last run's crystal. Each timing case is a fresh visitor.
    p.setCampaignRelics({ crystal: false, gem: false, combo: false });
    // The level clock keeps advancing across hard restarts. Start each
    // run on the same stroke, then use the requested input offset so a
    // timing case can also be replayed on its own.
    l.time = 0;
    l.update(0);
    p.respawn(l, true);
    l.setRunModesEnabled(true);
    recorder.start(id, p.endlessDeaths);
    let elapsed;
    p.onTTFinish = seconds => { elapsed = seconds; };
    l.update(0);
    scene.updateMatrixWorld(true);
    assert(!p.hasCrystal && !l.crystalPickup.collected && !p.cratesBroken && !l.activeCheckpoint, 'fresh start');
    const yards = recover ? missYards(options) : null;
    let press = yards?.press ?? (options.keys ? keyboardPilot(options) : pilot(options)), prev = {}, dead = false, failing = null;
    let n = 0, idle = 0, cp = 0, grinds = 0, grabs = 0, speed = 0;
    const retried = new Set(), splits = [];
    const sails = new Set(), purchases = new Set();
    let transfers = 0;
    // Measure from collision becoming live, including the timber's last rebound.
    // A retry rewinds any crossing ahead of the checkpoint. Count its next landing too.
    const crossings = l.setPieces.bodies
      .filter(body => body.physical && body.cue.from)
      .map(body => ({ body, solidAt: null, ridden: false, leads: [] }));
    const time = () => (n * dt).toFixed(2);
    const status = () => [time(), 's', pos(), p.state, p.cratesBroken + '/' + count, 'CP', cp].join(' ');
    const was = p.pos.clone();
    const measure = args.includes('--measure') ? measureFlights(dt) : null;
    while (p.state !== 'finished' && n * dt < (options.retries ? 660 : 340)) {
      if (options.retries && !dead && !retried.has(cp) && !failing) {
        failing = miss(p, cp);
        if (failing) console.log('Miss', status());
      }
      const q = n < (options.offset ?? 5) || dead ? {} : failing ?? press(p, l);
      // Apply the same unit-circle clamp and two-decimal precision as Input.poll.
      const input = normalizeGameInput({
        moveX: q.x ?? 0, moveY: q.y ?? 0, jumpHeld: q.jump, spinHeld: q.spin,
        grindHeld: q.grind, grabHeld: q.grab, transferHeld: q.transfer,
      }, prev);
      const state = p.state, ground = p.grounded;
      was.copy(p.pos);
      p.beginFixedStep();
      recorder.record(input, p.camDir);
      const transfer = p.spineTransferDiagnostics.number;
      p.step(dt, input, l);
      if (p.spineTransferDiagnostics.number > transfer) transfers++;
      if (p.ladderGrip) sails.add(p.ladderGrip.ladder);
      if (p.ropeObj) purchases.add(p.ropeObj);
      if (p.bailFeedback) recorder.recordBail(p.bailFeedback);
      l.update(dt);
      p.flushLevelCrateRewards(l);
      p.commitRenderStep(l);
      prev = input;
      n++;
      measure?.(n, was, p);
      for (const item of crossings) {
        if (!item.body.solid) {
          item.solidAt = null;
          item.ridden = false;
          continue;
        }
        item.solidAt ??= n;
        if (!item.ridden && p.grounded && p.groundHit?.mesh === item.body.mesh) {
          item.leads.push(n - item.solidAt);
          item.ridden = true;
        }
      }
      speed = Math.max(speed, p.speed);
      if (trace && (n%30 === 0 || p.state !== state || p.grounded !== ground || input.jumpReleased))
        console.log(status(), p.speed.toFixed(1), p.surfaceName, input.jumpReleased ? 'release' : '');
      input.consumeEdges();

      if (p.state === 'dead') {
        assert(failing, 'unexpected death ' + status());
        dead = true;
        continue;
      }
      if (dead) {
        assert.equal(checkpoint(), cp, 'changed checkpoint on retry');
        assert.equal(p.cratesBroken, l.activeCheckpoint?.savedCratesBroken ?? 0, 'restore the banked tally');
        if (options.crystal && cp >= 10) assert(l.crystalPickup.collected, 'lost the crystal on a retry');
        if (options.boxes && cp === 11) assert(l.crates.filter(c => c.wasOutline).every(c => c.pending), 'reset the dispatches');
        console.log('Return', status());
        retried.add(cp);
        dead = false;
        failing = null;
        press = pilot(options);
        prev = {};
      }
      assert(!p.isBailing && p.state !== 'gameover', 'bail ' + status());
      idle = was.distanceToSquared(p.pos) < .000001 ? idle+1 : 0;
      assert(idle < 420, 'stalled ' + status());
      if (p.state === 'hang' && state !== 'hang') {
        console.log('Ledge grab', status());
        grabs++;
      }
      if (p.state === 'grind' && state !== 'grind') grinds++;
      if (checkpoint() !== cp) {
        assert(!failing && checkpoint() === cp+1, 'checkpoint sequence ' + status());
        splits.push(Number(time()));
        cp++;
      }
    }
    console.log(status(), 'grinds', grinds, 'pull-ups', grabs, 'peak', speed.toFixed(2), 'm/s');
    console.log('Transfers', transfers, 'swing ropes', purchases.size, 'nets and ladders', sails.size);
    console.log('Checkpoint splits in seconds', splits.join(' '));
    assert.equal(p.state, 'finished', status());
    assert.equal(crossings.length, 5, 'the cargo, flying deck, both halves of the mast and the spar');
    const expected = options.rails && !options.crossover ? 3 : 5;
    assert(options.retries ? transfers >= expected : transfers === expected,'missed transfer '+status());
    if (options.rails) {
      assert.equal(gaff.length, 3, 'both shrouds and the moving ladder at High water');
      assert(gaff.every(net => sails.has(net)), 'missed the climb across the gaff');
    }
    if (options.crossover) {
      assert.equal(grinds, 6, 'hawser, jib stay, backstay, jib, stay and tow');
      // The sounding line may sail over the first net. At the bow
      // we can climb the long net or transfer up either short pair.
      assert(sails.size>=5 && sails.size<=7, 'crossover climbs');
      assert(sails.has(l.ladders[1]) && l.ladders.slice(2,4).some(net=>sails.has(net)), 'the pool and bow');
    } else if (options.rails) {
      assert(grinds >= (options.rideOut ? 6 : 7), 'missed a cable or the second catch');
    }
    if (!options.offset && !options.retries) {
      // Recovering from the nest collects the crystal, then drops to the deck
      // before the last swing. On the return, the lift goes straight to the exit.
      const swings = options.rigging ? 5 : recover ? 3 : options.crystal ? 4 : 2;
      assert.equal(purchases.size, swings, 'swing sequence');
    }
    const leads = crossings.map(({ body, leads }) => {
      assert(leads.length && Math.min(...leads) > 0, 'missing crossing ' + body.mesh.name);
      return leads.join('/');
    });
    console.log('Ticks solid before first contact (cargo, flying deck, mast, far half, spar)', ...leads);
    if (options.trial) {
      assert(elapsed > 0 && cp === 0 && !l.crystalPickup.collected, 'missed the watch or left trial mode');
      console.log('Trial clock', elapsed.toFixed(2), 's');
      continue;
    }
    assert.equal(cp, l.checkpoints.length, 'skipped a checkpoint');
    yards?.verify();
    if (options.retries) assert.equal(retried.size, cp+1, 'missed a restart');
    if (options.rideOut) assert(p.freeSkate && !grabs, 'lost the board on the approach to the bank');
    if (options.crystal) assert(l.crystalPickup.collected, 'missed the crystal');
    if (options.boxes) {
      if (p.cratesBroken !== count) for (const k of l.crates) {
        if ((k.alive || k.pending) && !k.bang && !k.nitroBang) console.log('Remaining', k.mesh.position.toArray());
      }
      assert.equal(p.cratesBroken, count, 'all main-course boxes');
    }
    if (destination) {
      const take = recorder.export();
      assert(isReplayFile(take) && !take.truncated, 'incomplete replay');
      writeFileSync(destination, JSON.stringify(take), { flag: 'wx' });
    }
  }
}, {
  // Use the game's rider. The jump profile governs small mid-air corrections
  // and the posed body affects when the runner touches a stack after a bounce.
  animationScheme: 'D',
  levelEntry: { id, name: data.name, data },
});
