// Input-only route check with the game's Player and Level. Run with no flags
// for the main line, --all for boxes and crystal, or --trial for the clock.
//   --all --vault --keys          reach the vault from spawn with both shoulders cleared
//   --from=316 --vault --keys      take the right fork onto the bonus stone
//   --from-vault --all --to=540    return for the life crate and bank it
//   --from=732 --enter=913 --to=950 change from Up to Right during flight
//   --from=732 --follow-road --to=952 follow the road on screen from Up to Right
//   --from=1091 --follow-road --to=1236 do the same on the way back into depth
//   --from=732 --coast --to=952     release the stick over the wet lever
//   --from=732 --keys --backtrack=879  brake into the drum and ride it back to the wet lever
//   --from=938 --early-grind       stall on the lip, then use Transfer
//   --from=938 --pop-to-rail       pop out twice and catch the gold rail near the apex
//   --from=938 --to=1101 --low     start on the actual checkpoint and pop out twice
//   --from=1229 --to=1295 --hammer=hit  take the hit and use the lower deck
//   --from=1091 --to=1295 --hammer=spin bat the first carriage at loop speed
//   --from=1763 --to=1858 --keys   grind under the three boxes, add --all to pop through them
//   --from=2141 --to=2412 --hammer=hit  miss the rail transfer
//   --from=2141 --pit              roll off the long gap and watch the restart
//   --from=2544 --miss-finish      miss the final catch
//   --from=2544 --all --skip-pop   ride the high rail without taking its reward
//   --from=2544 --all --retry=2650 inject one death after collection, take the low way home
//   --events --trace=30            log changes and sample every 30 frames
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { readFileSync } from 'node:fs';
import { withSkateRuntime, makeInput } from '../jungle-cup-harness.mjs';
import { INLET, OUTLET, plan, SIDE } from './path.mjs';
import { BOX } from './course.mjs';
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
  const { cameraViewAt } = await server.ssrLoadModule('/src/cameraViews.ts');
  if (!normalizeCustomLevelData(structuredClone(data))) throw Error('Invalid level data');
  // Crates stay axis-aligned on a diagonal. A step of one box along
  // the rail can put the next box inside it. Allow for cm rounding.
  const crates = data.components.filter(q => q.t === 'crate' || q.t === 'checkpoint');
  for (let i = 0; i < crates.length; ++i) {
    const a = crates[i];
    for (let j = 0; j < i; ++j) {
      const b = crates[j];
      if (a.p.every((v, k) => Math.abs(v - b.p[k]) < BOX - 0.01))
        assert.fail(`overlapping boxes: ${a.nm} at ${a.p} and ${b.nm} at ${b.p}`);
    }
  }
  const point = has('from-vault') ? level.bonusReturnPoint() : null;
  const from = point ? plan.station(point.x, point.z, 500) : opt('from'),
    end = opt('to', plan.length),
    trace = opt('trace'),
    deathAt = opt('retry');
  const fall = has('pit');
  const followRoad = has('follow-road') || has('follow-pan');
  const coast = has('coast');
  const backtrack = opt('backtrack');
  const bends = [INLET, OUTLET];
  // Use the live game's lane, control zones and presentation volumes.
  // A lens swinging across a straight road can reach 100% profile and
  // still fail every part of this test except the very last sample.
  function roadOnScreen(x, y, z) {
    const shot = cameraViewAt(level.cameraPresentationViews, x, y, z);
    assert.equal(shot?.weight, 1, 'keep the shot throughout both bends');
    const { cameraPosition: eye, cameraTarget: aim, cameraFollowCourse } = shot.view;
    assert.ok(!cameraFollowCourse && eye[0] === aim[0] && eye[2] > aim[2], 'fixed north bearing');
    const dir = level.laneDirAt(x, y, z);
    if (!dir) {
      const zone = level.zoneAt(x, z);
      assert.ok(zone?.line && zone.dir === 'E', 'side controls on the eastbound deck');
      return { x: 1, y: 0 };
    }
    return { x: dir.x, y: -dir.z };
  }
  // Inspect the actual steering lane from rim to rim. Both keys must
  // work before changing axes, including two metres off centre.
  for (const [a, b] of bends) {
    const y = a === INLET[0] ? -19 : -13;
    for (let s = a; s <= b; ++s) {
      const { x, z, h } = plan.at(s);
      const v = roadOnScreen(x, y, z);
      const theta = Math.atan2(v.x, v.y) * 180 / Math.PI;
      assert.ok(Math.abs(theta - (h - 360)) < 2, `lane points ${theta}° at ${s} m`);
      for (const u of [-2, 0, 2]) {
        const [x, z] = plan.world(s, u);
        assert.ok(!level.zoneAt(x, z), `premature axis change at ${s} m`);
        assert.ok(level.laneTurns.some(q => q.dir === 'E' && x >= q.xMin && x <= q.xMax && z >= q.zMin && z <= q.zMax),
          `turn does not accept both directions at ${s} m`);
      }
    }
    const p = plan.at(a), q = plan.at(b);
    assert.ok(q.x - p.x > 22 && p.z - q.z > 22, 'ride at least 22 m both right and into depth');
  }
  // Cross each control boundary on both edges of the riding line.
  // Screen right has to stay world east on both sides of the seam.
  for (const [index, seam] of SIDE.entries()) {
    for (const u of [-2, 0, 2]) {
      for (const offset of [-1, 1]) {
        const s = seam + offset;
        const [x, z] = plan.world(s, u);
        const across = (index === 0) === (offset > 0);
        assert.equal(level.zoneAt(x, z)?.line === true, across, `side controls at ${s} m, offset ${u}`);
        const dir = roadOnScreen(x, index === 0 ? -19 : -13, z);
        assert.ok(dir.x > 0.999 && Math.abs(dir.y) < 0.035, `keep rolling east across ${seam} m`);
      }
    }
  }
  // Also measure the ride. A shortcut straight across a bank could
  // satisfy the camera and lane checks but leave the wheels sideways.
  const measured = new Map();
  function checkWheels(s) {
    for (const [a, b] of bends) {
      if (from > a || end < b || s < a || s > b + 1) continue;
      let mark = measured.get(a);
      if (!mark) {
        assert.ok(s <= a + 1, `missed the start of the bank at ${a} m`);
        mark = { x: p.pos.x, z: p.pos.z, done: false };
        measured.set(a, mark);
      }
      if (mark.done) continue;
      const heading = (plan.at(s).h * Math.PI) / 180;
      const along = p.axisF.x * Math.sin(heading) - p.axisF.z * Math.cos(heading);
      assert.ok(p.freeSkate && along > Math.cos(Math.PI / 9), `board off course at ${s} m`);
      if (s < b) continue;
      assert.ok(p.pos.x - mark.x > 19 && mark.z - p.pos.z > 19, `board cut across the turn at ${a} m`);
      mark.done = true;
    }
  }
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
      vineShift: opt('vine-shift'),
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
  let side, braking = 0;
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
    if (followRoad && frame >= 0 && bot.s >= 732 && bot.s < 938) {
      if (bot.s < INLET[0]) Object.assign(want, { x: 0, y: 1 });
      else Object.assign(want, roadOnScreen(p.pos.x, p.pos.y, p.pos.z));
    }
    if (followRoad && bot.s >= 1159 && bot.s <= OUTLET[1])
      Object.assign(want, roadOnScreen(p.pos.x, p.pos.y, p.pos.z));
    if (coast && ((bot.s >= 820 && bot.s < 885) || (bot.s >= 1159 && bot.s < 1210)))
      Object.assign(want, { x: 0, y: 0 });
    // Brake as the board enters profile. On the slope the board rolls
    // back on its own. On the flat, release before pushing off again.
    if (backtrack && far >= backtrack) {
      if (braking || (p.grounded && Math.abs(p.speed) < 0.22)) braking++;
      const push = !braking || braking > 16;
      Object.assign(want, { x: push && bot.s >= 855 ? -1 : 0, y: push && bot.s < 855 ? -1 : 0 });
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
    if (s >= 810 && s < 1240) {
      if (followRoad || coast) checkWheels(s);
      if (followRoad && s >= 820 && s < SIDE[0])
        assert.ok(p.sketchyT <= 0 && !p.isBailing, `camera invited an early spin at ${s} m`);
      // A boost can hide a bad turn. Check the coast on the runway
      // before the pad has a chance to repair a wide rider's speed.
      if (followRoad && p.grounded && p.surfaceName === 'Release' && !visits.has('Into the cup'))
        assert.ok(p.speed >= TUNING.cruiseSpeed, `guide braked the board to ${p.speed.toFixed(1)} m/s at ${s} m`);
      // Up becomes a spin input in profile. Even a rider still holding
      // it should be able to roll off the white lip onto the drum.
      if (visits.has('Into the cup') && p.surfaceName === 'Pedal drum')
        assert.ok(p.sketchyT <= 0, `off-balance landing on the pedal at ${s} m`);
      const { x, y, z } = p.pos;
      const across = level.zoneAt(x, z)?.line === true;
      // The entire ride from the wet key through the exit is one
      // continuous composition, including both changes of axis.
      const change = side !== undefined && side !== across;
      if (followRoad && change && across) {
        assert.ok(visits.has('Last lever'), 'land on the wet key');
        assert.ok(p.grounded && p.surfaceName === 'Release', 'change controls on the dry runway');
      }
      const inPipes = s >= 938 && s <= 1135;
      if (inPipes) assert.ok(across, `side controls lost at ${s} m`);
      if (s >= INLET[0] && s <= OUTLET[1]) roadOnScreen(x, y, z);
      if (change) {
        assert.ok(SIDE.some(seam => Math.abs(s - seam) <= 1), `axis changed away from the tangent at ${s} m`);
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
    if (s > 1011 && s < 1045 && p.state === 'grind') rimCatch ??= { s, verticalSpeed };
    const count =
      level.crates.filter(c => !c.alive && !c.metal && !c.metalBounce && !c.bang && !c.nitroBang).length +
      level.checkpoints.filter(c => c.active).length;
    if (from === 1763 && s > 1800 && s < 1840) {
      if (count > boxes) assert.equal(p.state, 'air', 'only a pop should reach the three above the vine');
      if (s >= 1824 && p.state === 'grind') vineCatch = true;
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
      (backtrack && far >= backtrack && s <= 835) ||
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
  if (backtrack) {
    assert.ok(visits.has('Scoop the landing') && drums === 2, 'rebound from both sides of the pedal');
    assert.ok(!feet && !deaths && p.grounded && p.surfaceName === 'Last lever' && bot.s <= 835,
      'stay on the board all the way back around the bank');
    return;
  }
  if (end === plan.length) assert.equal(p.state, 'finished', 'must actually take the gate, stopped at ' + bot.s);
  else assert.ok(p.state === 'finished' || bot.s >= end, 'route stopped at ' + bot.s);
  assert.equal(feet, 0, 'every playable step on the board');
  assert.equal(deaths, deathAt ? 1 : 0, 'no unexpected deaths');
  if (deathAt) assert.ok(retry, 'went back to the starting checkpoint');
  if (retry && has('all') && from === 165 && end === 318)
    assert.equal(boxes, 13, 'restore the collar switch, both rows, and the life after a death');
  if (retry && has('all') && from === 1514 && end === 1622)
    assert.equal(boxes, 7, 'restore the five outlines between the quay and the branch landing');
  if (hammer || (!from && end === plan.length && has('all') && !trial)) {
    const first = from <= 1229 && end >= 1292;
    const last = from <= 2141 && end >= 2390;
    assert.ok(first || last, 'ride at least one complete hammer approach');
    assert.equal(warned.size, Number(first) + Number(last), 'carriage reads the grind and winds up');
    for (const e of warned) {
      assert.equal(e.mind.spent, hammer === 'hit', 'only a missed pop should cost speed');
      assert.equal(!e.alive, hammer === 'spin', 'spinning should knock the carriage off its rail');
    }
    if (hammer === 'hit') {
      if (first) assert.ok(visits.has('Catch under the anvil'), 'land on the first deck');
      if (last) assert.ok(visits.has('Catch lane under the switch'), 'land under the transfer');
      if (from === 1229 && end <= 1310) assert.equal(boxes, 1, 'no rail boxes through the deck');
    }
  }
  if (has('trial')) assert.ok(trial && (p.state !== 'finished' || time > 0), 'take the clock and run');
  if (point && has('all') && end >= 540 && end < 556) assert.equal(boxes, 7, 'six at the pocket, then the checkpoint');
  if (followRoad || coast) {
    for (const [a, b] of bends)
      if (from <= a && end >= b) assert.ok(measured.get(a)?.done, `complete the bank at ${a} m`);
  }
  if (from === 732 && end >= 936 && end <= 1019) {
    if (followRoad) assert.ok(visits.has('Into the cup'), 'reach the pad after the bend');
    assert.equal(drums, 1, 'take the first pedal once while changing to profile');
    if (end >= 941) assert.equal(checkpoints, 2, 'reach the restart beyond the pedal');
  }
  // Both high lines collect the same boxes. Check where the rail
  // received the board so a snap straight up the wall cannot pass.
  if (from <= 938 && end >= 1046 && !has('early-grind')) {
    if (has('low')) assert.ok(!rimCatch && visits.has('Sounding board'), 'land on the deck below the rail');
    else if (has('pop-to-rail')) assert.ok(rimCatch?.s >= 1015, 'clear the lip before catching the rail');
    else assert.ok(rimCatch && rimCatch.verticalSpeed <= 0, 'land on the rail on the way down');
  }
  if (from === 1763 && end >= 1857 && end < 1884) {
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
