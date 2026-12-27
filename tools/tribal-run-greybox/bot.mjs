// Input-only route check with the game's Player and Level. Run with no flags
// for the main line, --all for boxes and crystal, or --trial for the clock.
//   --from=898 --to=1061 --low     start on the actual checkpoint and pop out twice
//   --from=2041 --pit              roll off the long gap and watch the restart
//   --from=2444 --miss-finish      miss the final catch
//   --from=2444 --all --skip-pop   ride the high rail without taking its reward
//   --from=2444 --all --retry=2550 inject one death after collection, take the low way home
//   --events --trace=30            log changes and sample every 30 frames
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { readFileSync } from 'node:fs';
import { withSkateRuntime, makeInput } from '../jungle-cup-harness.mjs';
import { plan } from './course.mjs';
import { ride } from './ride.mjs';
import { build } from './layout.mjs';

const id = 'tribal-run-greybox';
export function load(args) {
  return args.includes('--source') ? JSON.parse(readFileSync(new URL('../../src/levels/tribal-run-greybox.json', import.meta.url))) : build();
}

export async function run({ player: p, level, CONST, server, scene }, data, args) {
  const opt = (name, def = 0) => Number(args.find(a => a.startsWith('--' + name + '='))?.split('=')[1] ?? def);
  const has = name => args.includes('--' + name);
  p.enterLevel(id); p.competitionMode = false; p.endlessDeaths = true;
  const { normalizeCustomLevelData } = await server.ssrLoadModule('/src/level.ts');
  if (!normalizeCustomLevelData(structuredClone(data))) throw Error('Invalid level data');
  const from = opt('from'), end = opt('to', plan.length), trace = opt('trace'), deathAt = opt('retry');
  const fall = has('pit') || has('miss-finish');
  const lead = data.components.find(q => q.t === 'checkpoint' && plan.station(q.p[0], q.p[2], from) === from);
  if (from && !lead) throw Error('Start at a checkpoint');
  const index = data.components.filter(q => q.t === 'checkpoint').indexOf(lead);
  level.time = opt('clock'); level.update(0); scene.updateMatrixWorld(true);
  p.respawn(level, true);
  if (from) {
    const cp = level.checkpoints[index];
    level.activateCheckpoint(cp, 0, 0, 0, 'silent');
    p.respawn(level, false);
  }
  const makeBot = (start, all) => ride(plan, p, level, {
    all, delay: opt('late'), from: start, straight: has('straight') || has('pit'), missFinish: has('miss-finish'),
    trial: has('trial'), low: has('low'), skipPop: has('skip-pop'), earlyGrind: has('early-grind'), keys: has('keys'),
  });
  let bot = makeBot(from, has('all'));
  const firstLaunch = p.trampolineLaunchId, firstLoop = p.loopStatus.completed;
  const visits = new Set();
  let trial = false, retry = false, time = 0, injected = false, collected = false;
  p.onTTStart = () => { trial = true; };
  p.onTTFinish = value => { time = value; };
  const hips = p.animationRig?.jointsById.get('hips')?.node, rest = hips?.position.clone();
  let far = from, stopped = 0;
  let held = {}, frame = -20, idle = 0, old = '', boxes = 0, launches = 0, foes = 0, feet = 0, grinds = 0;
  const log = (...a) => console.log((frame / 60).toFixed(2), bot.s, p.pos.toArray().map(x => x.toFixed(2)).join(', '), p.state,
    p.freeSkate ? 'board' : 'foot', p.speed.toFixed(1), p.vVel.toFixed(1), p.surfaceName, ...a);
  while (frame < 18000) {
    const want = frame < 0 || (fall || injected && !retry) && p.totalDeaths ? {} : bot.next();
    const input = makeInput({ moveX: want.x ?? 0, moveY: want.y ?? 0 });
    for (const k of ['jump', 'spin', 'grind', 'grab']) {
      input[k + 'Held'] = !!want[k]; input[k + 'Pressed'] = !!want[k] && !held[k]; input[k + 'Released'] = !want[k] && !!held[k];
    }
    held = want;
    p.beginFixedStep();
    p.rawInput = input;
    if (hips) hips.position.copy(rest);
    p.step(CONST.fixedStep, input, level); level.update(CONST.fixedStep); p.flushLevelCrateRewards(level);
    p.commitRenderStep(level); input.consumeEdges(); frame++;
    const s = bot.update();
    if (frame < 0) continue;
    if (!frame) assert.ok(p.grounded && p.freeSkate, 'start supported on the board');
    if (p.state === 'dead') continue;
    if (!p.freeSkate && p.state !== 'finished') feet++;
    if (p.grounded) visits.add(p.surfaceName);
    if (deathAt && !injected && s >= deathAt) {
      collected = p.hasCrystal;
      p.die('contact');
      injected = true;
      continue;
    }
    if ((fall || injected && !retry) && p.totalDeaths && p.state === 'ride' && p.grounded && Math.abs(s - from) <= 2) {
      retry = true;
      if (fall) break;
      assert.equal(p.hasCrystal, collected, 'retain the crystal on a checkpoint retry');
      bot = makeBot(from, has('all') && !collected);
      far = from; stopped = 0; held = {};
    }
    if (p.state === 'grind') grinds++;
    const count = level.crates.filter(c => !c.alive && !c.metal && !c.metalBounce && !c.bang && !c.nitroBang).length + level.checkpoints.filter(c => c.active).length;
    const kills = level.enemies.filter(e => !e.alive).length;
    const state = p.state + p.grounded + p.vertAir + p.loopStatus.active;
    if ((has('events') && (old !== state || boxes !== count || kills !== foes || p.trampolineLaunchId !== launches))
        || trace && frame % trace === 0) log(boxes !== count ? 'boxes ' + count : '', kills !== foes ? 'kills ' + kills : '',
          p.trampolineLaunchId !== launches ? 'BOUNCE' : '', p.vertAir ? 'vert' : '', p.loopStatus.active ? 'loop' : '');
    old = state; boxes = count; launches = p.trampolineLaunchId; foes = kills;
    idle = Math.abs(p.speed) < .1 && !p.vertAir ? idle + 1 : 0;
    if (s > far) { far = s; stopped = 0; } else stopped++;
    if (stopped > 540 || !fall && (p.isBailing || idle > 150 || p.totalDeaths > Number(injected)) || s >= end || p.state === 'finished') break;
  }
  const main = level.totalCrates - (level.runMode ? 0 : level.bonusCrateTotal);
  const drums = launches - firstLaunch, loops = p.loopStatus.completed - firstLoop;
  const checkpoints = level.checkpoints.filter(c => c.active).length;
  log(p.isBailing ? 'BAIL' : '', boxes + '/' + main + ' boxes', drums + ' drums', foes + ' enemies', loops + ' loops',
    checkpoints + ' checkpoints', retry ? 'RESPAWN' : '', trial ? time.toFixed(2) + ' trial' : '',
    (grinds / 60).toFixed(2) + 's grinding', feet + ' steps on foot', p.hasCrystal ? 'CRYSTAL' : '');
  if (has('left')) for (const q of level.crates.filter(c => c.alive && !c.metal && !c.metalBounce && !c.bang && !c.nitroBang)) {
    const v = q.mesh.position; console.log(q.pending ? 'pending' : 'left', plan.station(v.x, v.z), ...v.toArray());
  }
  if (fall) {
    assert.ok(retry && p.freeSkate && p.totalDeaths === 1, 'expected a mounted checkpoint respawn');
    return;
  }
  if (end === plan.length) assert.equal(p.state, 'finished', 'must actually take the gate, stopped at ' + bot.s);
  else assert.ok(p.state === 'finished' || bot.s >= end, 'route stopped at ' + bot.s);
  assert.equal(feet, 0, 'every playable step on the board');
  assert.equal(p.totalDeaths, deathAt ? 1 : 0);
  if (deathAt) assert.ok(retry, 'went back to the starting checkpoint');
  if (has('trial')) assert.ok(trial && (p.state !== 'finished' || time > 0), 'take the clock and run');
  if (!from && end === plan.length) {
    assert.equal(drums, 8, 'each drum exactly once');
    assert.equal(loops, 1, 'around the hoop');
    if (!trial) assert.equal(checkpoints, level.checkpoints.length, 'bank every checkpoint');
    if (has('all') && !trial) {
      assert.equal(boxes, main, 'clear every main-course box');
      assert.equal(p.cratesBroken, main, 'all boxes credited');
    }
    assert.ok(visits.has('Key 4'), 'ride the unfolding bridge');
  }
  if (p.state === 'finished') assert.equal(!!p.hasCrystal, has('all') && !has('skip-pop') && !trial, 'optional high pop');
  return { boxes, main, feet, loops, drums, checkpoints, time, elapsed: frame / 60 };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  if (!args.includes('--draft')) args.push('--source');
  const data = load(args);
  // The headless DOM answers asset requests with an empty URL and 404.
  // Summarise just those repeated notices, keeping real loader errors visible.
  const warn = console.warn;
  let standIns = 0;
  console.warn = (...values) => {
    const response = values[1]?.response;
    if (response?.status === 404 && response.url === '' &&
        /^(Crate|Metal|Explosive) sculpt could not load/.test(values[0])) standIns++;
    else warn(...values);
  };
  try {
    await withSkateRuntime(env => run(env, data, args), { levelEntry: { id, name: data.name, data } });
    await new Promise(resolve => setImmediate(resolve));
  } finally {
    console.warn = warn;
    if (standIns) console.log('Headless mock assets:', standIns, 'crate visuals used their built-in fallback.');
  }
}
