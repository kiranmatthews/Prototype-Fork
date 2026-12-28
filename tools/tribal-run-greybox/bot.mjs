// Input-only route check with the game's Player and Level. Run with no flags
// for the main line, --all for boxes and crystal, or --trial for the clock.
//   --all --vault --keys          reach the vault from spawn with both shoulders cleared
//   --from=316 --vault --keys      take the right fork onto the bonus stone
//   --from-vault --all --to=540    return for the life crate and bank it
//   --from=732 --enter=873 --to=910 change from Up to Right during flight
//   --from=732 --follow-pan --to=912 roll a stick toward Right as the shot turns
//   --from=898 --early-grind       stall on the lip, then use Transfer
//   --from=898 --pop-to-rail       pop out twice and catch the gold rail near the apex
//   --from=898 --to=1061 --low     start on the actual checkpoint and pop out twice
//   --from=1129 --to=1195 --hammer=hit  take the hit and use the lower deck
//   --from=1051 --to=1195 --hammer=spin bat the first carriage at loop speed
//   --from=1663 --to=1758 --keys   grind under the three boxes, add --all to pop through them
//   --from=2041 --to=2312 --hammer=hit  miss the rail transfer
//   --from=2041 --pit              roll off the long gap and watch the restart
//   --from=2444 --miss-finish      miss the final catch
//   --from=2444 --all --skip-pop   ride the high rail without taking its reward
//   --from=2444 --all --retry=2550 inject one death after collection, take the low way home
//   --events --trace=30            log changes and sample every 30 frames
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { readFileSync } from 'node:fs';
import { withSkateRuntime, makeInput } from '../jungle-cup-harness.mjs';
import { plan, SIDE } from './course.mjs';
import { ride } from './ride.mjs';
import { build } from './layout.mjs';

const id = 'tribal-run-greybox';
export function load(args) {
  return args.includes('--source')
    ? JSON.parse(readFileSync(new URL('../../src/levels/tribal-run-greybox.json', import.meta.url)))
    : build();
}

export async function run({ player: p, level, CONST, TUNING, server, scene }, data, args) {
  const opt = (name, def = 0) => Number(args.find(a => a.startsWith('--' + name + '='))?.split('=')[1] ?? def);
  const has = name => args.includes('--' + name);
  p.enterLevel(id);
  // Each route starts with an empty shelf, even when several tests
  // share one Player. A retry inside a route keeps its own pickups.
  p.setCampaignRelics({ crystal: false, gem: false, combo: false });
  p.competitionMode = false;
  p.endlessDeaths = true;
  const { normalizeCustomLevelData } = await server.ssrLoadModule('/src/level.ts');
  const { cameraViewAt, cameraSideWeight } = await server.ssrLoadModule('/src/cameraViews.ts');
  if (!normalizeCustomLevelData(structuredClone(data))) throw Error('Invalid level data');
  const point = has('from-vault') ? level.bonusReturnPoint() : null;
  const from = point ? plan.station(point.x, point.z, 500) : opt('from'),
    end = opt('to', plan.length),
    trace = opt('trace'),
    deathAt = opt('retry');
  const fall = has('pit');
  const followPan = has('follow-pan');
  // Across the well several stations share a bearing. Pick the actual box
  // at this station, even when a different restart lies on the same radial.
  const at = plan.at(from);
  const lead = data.components.find(q => q.t === 'checkpoint' && Math.hypot(q.p[0] - at.x, q.p[2] - at.z) < 0.1);
  if (from && !lead && !point) throw Error('Start at a checkpoint');
  const index = data.components.filter(q => q.t === 'checkpoint').indexOf(lead);
  level.time = opt('clock');
  level.update(0);
  scene.updateMatrixWorld(true);
  p.respawn(level, true);
  if (point) {
    p.resumeSuspendedLevel(level, point, p.captureRunState());
    if (!has('vault')) level.activateBonusCheckpoint(point, 0, 0, 0);
  } else if (from) {
    const cp = level.checkpoints[index];
    level.activateCheckpoint(cp, 0, 0, 0, 'silent');
    p.respawn(level, false);
  }
  const hammer = args.find(a => a.startsWith('--hammer='))?.slice('--hammer='.length);
  if (hammer !== undefined) assert.ok(['spin', 'hit'].includes(hammer), 'use --hammer=spin or --hammer=hit');
  const carriages = level.enemies.filter(e => e.kind === 'railRider');
  const warned = new Set();
  const makeBot = (start, all) =>
    ride(plan, p, level, {
      all,
      hammer,
      delay: opt('late'),
      from: start,
      straight: has('straight') || has('pit'),
      missFinish: has('miss-finish'),
      windup: opt('windup', 12),
      lead: opt('lead', 2),
      vault: has('vault'),
      dropIn: has('drop-in'),
      enter: opt('enter'),
      exit: opt('exit'),
      crosswind: opt('crosswind'),
      recover: has('recover'),
      trial: has('trial'),
      low: has('low'),
      skipPop: has('skip-pop'),
      earlyGrind: has('early-grind'),
      popToRail: has('pop-to-rail'),
      keys: has('keys'),
    });
  let bot = makeBot(from, has('all'));
  const firstLaunch = p.trampolineLaunchId,
    firstLoop = p.loopStatus.completed;
  const visits = new Set();
  let vineCatch = false;
  let rimCatch;
  let entered = false;
  let trial = false,
    retry = false,
    time = 0,
    injected = false,
    collected = false;
  p.onTTStart = () => {
    trial = true;
  };
  p.onTTFinish = value => {
    time = value;
  };
  const hips = p.animationRig?.jointsById.get('hips')?.node,
    rest = hips?.position.clone();
  let far = from,
    stopped = 0;
  let side;
  let held = {},
    frame = -20,
    idle = 0,
    old = '',
    boxes = 0,
    deaths = 0,
    wasDead = false,
    launches = 0,
    foes = 0,
    feet = 0,
    grinds = 0;
  const log = (...a) =>
    console.log(
      (frame / 60).toFixed(2),
      bot.s,
      p.pos
        .toArray()
        .map(x => x.toFixed(2))
        .join(', '),
      p.state,
      p.freeSkate ? 'board' : 'foot',
      p.speed.toFixed(1),
      p.vVel.toFixed(1),
      p.surfaceName,
      ...a,
    );
  while (frame < 18000) {
    const want = frame < 0 || (fall && deaths) || (injected && !retry) ? {} : bot.next();
    if (followPan && frame >= 0 && bot.s >= 732 && bot.s < 898) {
      // A rider following the picture holds Up over the keys, then turns
      // the stick with the lens. Approximate the pan from the live view
      // weight and lane tangent, without giving the rider any reaction lag.
      const { x, y, z } = p.pos;
      const shot = cameraViewAt(level.cameraPresentationViews, x, y, z);
      const angle = bot.s < 820 ? 0 : ((plan.at(bot.s).h % 360) * Math.PI / 180) * (shot?.weight ?? 0);
      want.x = Math.round(Math.sin(angle) * 100) / 100;
      want.y = Math.round(Math.cos(angle) * 100) / 100;
    }
    const input = makeInput({ moveX: want.x ?? 0, moveY: want.y ?? 0 });
    for (const k of ['jump', 'spin', 'grind', 'grab', 'transfer']) {
      input[k + 'Held'] = !!want[k];
      input[k + 'Pressed'] = !!want[k] && !held[k];
      input[k + 'Released'] = !want[k] && !!held[k];
    }
    held = want;
    p.beginFixedStep();
    p.rawInput = input;
    if (hips) hips.position.copy(rest);
    const verticalSpeed = p.vVel;
    p.step(CONST.fixedStep, input, level);
    level.update(CONST.fixedStep);
    p.flushLevelCrateRewards(level);
    if (has('vault'))
      entered = level.consumeBonusLanding(p.pos, {
        enabled: !p.ttActive && !level.timeTrial && !p.comboRun && !p.skateCameraBailing,
        grounded: p.grounded,
        jump: input.jumpPressed || input.jumpReleased,
        rising: p.vVel > 0.2,
      });
    p.commitRenderStep(level);
    input.consumeEdges();
    frame++;
    const s = bot.update();
    // In Modern mode a life crate reduces totalDeaths. Count each death
    // when it happens so a later pickup cannot hide a failed crossing.
    if (p.state === 'dead' && !wasDead) deaths++;
    wasDead = p.state === 'dead';
    if (entered) break;
    if (frame < 0) continue;
    if (!frame) assert.ok(p.grounded && p.freeSkate, 'start supported on the board');
    if (p.state === 'dead') {
      side = undefined;
      continue;
    }
    if (s >= 810 && s < 1140) {
      if (followPan && s >= 820 && s < SIDE[0])
        assert.ok(p.sketchyT <= 0 && !p.isBailing, `camera invited an early spin at ${s} m`);
      // A boost can hide a bad turn. Check the coast on the runway
      // before the pad has a chance to repair a wide rider's speed.
      if (followPan && p.grounded && p.surfaceName === 'Release' && !visits.has('Into the cup'))
        assert.ok(p.speed >= TUNING.cruiseSpeed, `guide braked the board to ${p.speed.toFixed(1)} m/s at ${s} m`);
      // Up becomes a spin input in profile. Even a rider still holding
      // it should be able to roll off the white lip onto the drum.
      if (visits.has('Into the cup') && p.surfaceName === 'Pedal drum')
        assert.ok(p.sketchyT <= 0, `off-balance landing on the pedal at ${s} m`);
      const { x, y, z } = p.pos;
      const across = level.zoneAt(x, z)?.line === true;
      // At half weight the old shot let a sudden change of chase heading
      // through on the first side frame. Keep at least 90% of the profile
      // composition at each handoff, including the return over the drum.
      const change = side !== undefined && side !== across;
      if (followPan && change && across) {
        assert.ok(visits.has('Last lever'), 'land on the wet key');
        assert.ok(p.grounded && p.surfaceName === 'Release', 'change controls on the dry runway');
      }
      const inPipes = s >= 898 && s <= 1095;
      if (inPipes) assert.ok(across, `side controls lost at ${s} m`);
      if (change || inPipes) {
        const shot = cameraViewAt(level.cameraPresentationViews, x, y, z);
        const profile = shot && shot.weight * cameraSideWeight(shot.view, { x: 1, z: 0 });
        assert.ok(profile >= 0.9, `profile lost at ${s} m (weight ${profile})`);
      }
      side = across;
    }
    if (!p.freeSkate && p.state !== 'finished') feet++;
    if (p.grounded) visits.add(p.surfaceName);
    for (const e of carriages) if (e.state === 'lock') warned.add(e);
    if (deathAt && !injected && s >= deathAt) {
      collected = p.hasCrystal;
      p.die('contact');
      assert.equal(p.state, 'dead', 'trigger the requested retry');
      injected = true;
      continue;
    }
    if ((fall || (injected && !retry)) && deaths && p.state === 'ride' && p.grounded && Math.abs(s - from) <= 2) {
      retry = true;
      if (fall) break;
      assert.equal(p.hasCrystal, collected, 'retain the crystal on a checkpoint retry');
      bot = makeBot(from, has('all') && !collected);
      far = from;
      stopped = 0;
      held = {};
    }
    if (p.state === 'grind') grinds++;
    if (s > 971 && s < 1005 && p.state === 'grind') rimCatch ??= { s, verticalSpeed };
    const count =
      level.crates.filter(c => !c.alive && !c.metal && !c.metalBounce && !c.bang && !c.nitroBang).length +
      level.checkpoints.filter(c => c.active).length;
    if (from === 1663 && s > 1700 && s < 1740) {
      if (count > boxes) assert.equal(p.state, 'air', 'only a pop should reach the three above the vine');
      if (s >= 1724 && p.state === 'grind') vineCatch = true;
    }
    const kills = level.enemies.filter(e => !e.alive).length;
    const state = p.state + p.grounded + p.vertAir + p.loopStatus.active;
    if (
      (has('events') && (old !== state || boxes !== count || kills !== foes || p.trampolineLaunchId !== launches)) ||
      (trace && frame % trace === 0)
    )
      log(
        boxes !== count ? 'boxes ' + count : '',
        kills !== foes ? 'kills ' + kills : '',
        p.trampolineLaunchId !== launches ? 'BOUNCE' : '',
        p.vertAir ? 'vert' : '',
        p.loopStatus.active ? 'loop' : '',
      );
    old = state;
    boxes = count;
    launches = p.trampolineLaunchId;
    foes = kills;
    idle = Math.abs(p.speed) < 0.1 && !p.vertAir ? idle + 1 : 0;
    if (s > far) {
      far = s;
      stopped = 0;
    } else stopped++;
    if (
      stopped > 540 ||
      (!fall && (p.isBailing || idle > 150 || deaths > Number(injected))) ||
      s >= end ||
      p.state === 'finished'
    )
      break;
  }
  const main = level.totalCrates - (level.runMode ? 0 : level.bonusCrateTotal);
  const drums = launches - firstLaunch,
    loops = p.loopStatus.completed - firstLoop;
  const checkpoints = level.checkpoints.filter(c => c.active).length;
  log(
    p.isBailing ? 'BAIL' : '',
    boxes + '/' + main + ' boxes',
    drums + ' drums',
    foes + ' enemies',
    loops + ' loops',
    checkpoints + ' checkpoints',
    retry ? 'RESPAWN' : '',
    trial ? time.toFixed(2) + ' trial' : '',
    (grinds / 60).toFixed(2) + 's grinding',
    feet + ' steps on foot',
    p.hasCrystal ? 'CRYSTAL' : '',
  );
  if (has('left')) {
    for (const cp of level.checkpoints) if (!cp.active) console.log('unbanked', plan.station(cp.spawnPos.x, cp.spawnPos.z));
    console.log(
      'switches',
      level.crates.filter(q => q.bang || q.nitroBang).map(q => q.bangUsed),
    );
    for (const q of level.crates.filter(c => c.alive && !c.metal && !c.metalBounce && !c.bang && !c.nitroBang)) {
      const v = q.mesh.position;
      console.log(q.pending ? 'pending' : 'left', plan.station(v.x, v.z), ...v.toArray());
    }
  }
  if (fall) {
    assert.ok(retry && p.freeSkate && deaths === 1, 'expected a mounted checkpoint respawn');
    return;
  }
  if (has('vault')) {
    assert.ok(entered && !feet && !deaths, 'land on the bonus stone');
    if (has('all') && !from) {
      assert.equal(boxes, 39, 'break every box before the fork on the way to the vault');
      assert.equal(p.cratesBroken, boxes, 'bank both shoulders on the approach');
    }
    if (has('all') && !point && from === 316) assert.equal(boxes, 10, 'two bank stacks, four on the grind and a checkpoint');
    log('VAULT');
    return;
  }
  if (end === plan.length) assert.equal(p.state, 'finished', 'must actually take the gate, stopped at ' + bot.s);
  else assert.ok(p.state === 'finished' || bot.s >= end, 'route stopped at ' + bot.s);
  assert.equal(feet, 0, 'every playable step on the board');
  assert.equal(deaths, deathAt ? 1 : 0, 'no unexpected deaths');
  if (deathAt) assert.ok(retry, 'went back to the starting checkpoint');
  if (retry && has('all') && from === 165 && end === 318)
    assert.equal(boxes, 13, 'restore the collar switch, both rows, and the life after a death');
  if (retry && has('all') && from === 1414 && end === 1522)
    assert.equal(boxes, 7, 'restore the five outlines between the quay and the branch landing');
  if (hammer || (!from && end === plan.length && has('all') && !trial)) {
    const first = from <= 1129 && end >= 1192;
    const last = from <= 2041 && end >= 2290;
    assert.ok(first || last, 'ride at least one complete hammer approach');
    assert.equal(warned.size, Number(first) + Number(last), 'carriage reads the grind and winds up');
    for (const e of warned) {
      assert.equal(e.mind.spent, hammer === 'hit', 'only a missed pop should cost speed');
      assert.equal(!e.alive, hammer === 'spin', 'spinning should knock the carriage off its rail');
    }
    if (hammer === 'hit') {
      if (first) assert.ok(visits.has('Catch under the anvil'), 'land on the first deck');
      if (last) assert.ok(visits.has('Catch lane under the switch'), 'land under the transfer');
      if (from === 1129 && end <= 1210) assert.equal(boxes, 1, 'no rail boxes through the deck');
    }
  }
  if (has('trial')) assert.ok(trial && (p.state !== 'finished' || time > 0), 'take the clock and run');
  if (point && has('all') && end >= 540 && end < 556) assert.equal(boxes, 7, 'six at the pocket, then the checkpoint');
  if (from === 732 && end >= 896 && end <= 979) {
    if (followPan) assert.ok(visits.has('Into the cup'), 'reach the pad on the outside of the bend');
    assert.equal(drums, 1, 'take the first pedal once while changing to profile');
    if (end >= 901) assert.equal(checkpoints, 2, 'reach the restart beyond the pedal');
  }
  // Both high lines collect the same boxes. Check where the rail
  // received the board so a snap straight up the wall cannot pass.
  if (from <= 898 && end >= 1006 && !has('early-grind')) {
    if (has('low')) assert.ok(!rimCatch && visits.has('Sounding board'), 'land on the deck below the rail');
    else if (has('pop-to-rail')) assert.ok(rimCatch?.s >= 975, 'clear the lip before catching the rail');
    else assert.ok(rimCatch && rimCatch.verticalSpeed <= 0, 'land on the rail on the way down');
  }
  if (from === 1663 && end >= 1757 && end < 1784) {
    assert.equal(boxes - checkpoints, has('all') ? 3 : 0, 'pop through the row or pass beneath it');
    assert.ok(vineCatch && visits.has('Stepping off'), 'ride the vine out to the landing');
    assert.equal(checkpoints, 2, 'reach the water stair');
  }
  if (!from && end === plan.length) {
    assert.equal(drums, 11, 'each drum exactly once');
    assert.equal(loops, 1, 'around the hoop');
    if (!trial) assert.equal(checkpoints, level.checkpoints.length, 'bank every checkpoint');
    if (has('all')) {
      assert.equal(boxes, main, 'clear every available main-course box');
      if (!trial) assert.equal(p.cratesBroken, main, 'all boxes credited');
    }
    assert.ok(visits.has('Key 4'), 'ride the unfolding bridge');
  }
  if (p.state === 'finished')
    assert.equal(!!p.hasCrystal, has('all') && !has('skip-pop') && !has('miss-finish') && !trial, 'optional high pop');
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
    if (response?.status === 404 && response.url === '' && /^(Crate|Metal|Explosive) sculpt could not load/.test(values[0]))
      standIns++;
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
