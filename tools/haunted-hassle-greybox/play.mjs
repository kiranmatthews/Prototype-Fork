// Run the public level data through the production controller using inputs alone.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import { withSkateRuntime, makeInput } from '../jungle-cup-harness.mjs';
import { normalizeGameInput } from '../blockworks-runner.mjs';
import { runHauntedBonus } from '../haunted-bonus-pilot.mjs';
import { locate, plan } from './route.mjs';
import { pilot } from './pilot.mjs';
const id = 'haunted-hassle-greybox';

const nativeFetch = globalThis.fetch;
// The shared headless DOM has no asset server. Give the crate loader its
// local models, including the pieces used when a hit knocks out a stack.
function prepareRuntime() {
  window.location.search = '';
  window.location.href = 'http://headless.invalid/';
  globalThis.self = globalThis;
  navigator.userAgent = 'Headless board test';
  globalThis.ProgressEvent ??= class {
    constructor(type, data) {
      this.type = type;
      Object.assign(this, data);
    }
  };
  globalThis.createImageBitmap = async () => ({ width: 1024, height: 1024, close() {} });
  const fallback = globalThis.fetch;
  globalThis.fetch = async (request) => {
    const url = new URL(typeof request === 'string' ? request : request.url, window.location.href);
    if (url.protocol === 'blob:') return nativeFetch(request);
    const model = url.pathname.match(/props\/crate-family\/[\w-]+\.glb$/);
    if (!model) return fallback(request);
    return new Response(readFileSync(new URL('../../public/' + model[0], import.meta.url)));
  };
}

// The longitudinal skirts of the swept roads must end below their
// tread. An inverted one is a wall when carving back off a bank.
function checkSkirts(data) {
  for (const { t, solidSides, smoothCollision, vertices: v, normals: n, nm } of data.components) {
    if (t !== 'mesh' || !smoothCollision || !solidSides) continue;
    const top = new Map();
    const key = (i) => v[i] + ',' + v[i + 2];
    for (let i = 0; i < v.length; i += 3) if (n[i + 1] > 0) top.set(key(i), v[i + 1]);
    for (let i = 0; i < v.length; i += 3) {
      if (n[i + 1] !== 0 || !top.has(key(i))) continue;
      assert(v[i + 1] <= top.get(key(i)), nm + ' rises through the riding surface at ' + key(i));
    }
  }
}

// On each turn the view is fixed in world space. Test the real lane
// and presentation volumes independently so a camera swing cannot take
// the place of a physical bend, even if the pilot still gets through.
async function checkCorners({ level, server, THREE }) {
  const { cameraViewAt, CameraViewFraming } = await server.ssrLoadModule('/src/cameraViews.ts');
  const camera = new THREE.PerspectiveCamera(59, 16 / 9);
  const frame = new CameraViewFraming();
  const ray = new THREE.Raycaster();
  const scenery = [];
  // The centre line of fruit is collected before the rider reaches it.
  const pickups = new Set();
  for (const { mesh } of level.pickups) mesh.traverse((part) => pickups.add(part));
  level.root.traverseVisible((part) => {
    if (part.isMesh && !pickups.has(part)) scenery.push(part);
  });
  for (const [a, b, y] of [
    [510, 554, 3.4],
    [1446, 1490, 3.4],
    [2120, 2164, 7],
  ]) {
    let view, last;
    for (let s = a; s <= b; s++) {
      const { x, z, h } = plan.at(s);
      const match = cameraViewAt(level.cameraPresentationViews, x, y, z);
      assert.equal(match?.weight, 1, 'feather inside turn at ' + s);
      view ??= match.view;
      assert.equal(match.view, view, 'changed view inside turn at ' + s);
      assert.equal(view.cameraPosition[0], view.cameraTarget[0]);
      assert(view.cameraPosition[2] > view.cameraTarget[2]);
      // The inside of the return bend used to put the pavilion's posts
      // between the lens and the rider. Check the composed shot, including
      // its look-ahead, against the actual visible meshes.
      const dir = level.laneDirAt(x, y, z);
      const travel = level.zoneAt(x, z)?.dir === 'E' ? { x: 1, z: 0 } : dir;
      const subject = new THREE.Vector3(x, y, z);
      frame.apply(camera, match, subject, true, undefined, { travel, distance: 12 });
      const look = camera.getWorldDirection(new THREE.Vector3());
      assert(Math.abs(look.x) < 1e-6 && look.z < -0.98, 'camera turned at ' + s);
      const aim = new THREE.Vector3(x, y + 1.25, z).sub(camera.position);
      ray.far = aim.length() - 0.35;
      ray.set(camera.position, aim.normalize());
      const obstruction = ray.intersectObjects(scenery, false)[0];
      assert(!obstruction, 'view blocked at ' + s + ' by ' + obstruction?.object.name);
      frame.restore(camera);
      if (s === a || s === b) continue;
      assert(dir, 'a cardinal zone cut the bend at ' + s);
      const theta = (h * Math.PI) / 180;
      assert(dir.x * Math.sin(theta) - dir.z * Math.cos(theta) > 0.94, 'lane left the road at ' + s);
      if (last) assert(dir.x * last.x + dir.z * last.z > 0.98, 'abrupt change of lane at ' + s);
      last = dir;
    }
    assert.equal(Math.abs(plan.at(a).h - plan.at(b).h), 90);
  }
}

// The till has to keep out a standing spin and a board. Underneath it,
// letting go of Crouch or tapping Jump must not stand him up in the roof.
function underpass(p, l, step) {
  assert.equal(l.crawlRoofs.length, 3);
  for (const mode of ['run', 'board', 'spin', 'crawl', 'slide', 'tap']) {
    p.respawn(l, true);
    l.update(0);
    const slide = mode === 'slide' || mode === 'tap',
      low = slide || mode === 'crawl';
    let fired = false,
      slipped = false,
      chained = false,
      prev = {},
      near = 0,
      mounted = false,
      inTill = false,
      escaped = false;
    for (let i = 0; i < 560; i++) {
      const enter = low && p.pos.x < -4.9;
      const turn = low && p.cratesBroken >= 3 && (!slide || chained);
      const q =
        i < 10
          ? {}
          : {
              moveX: turn ? 1 : -1,
              spinHeld: (mode === 'spin' || (enter && !turn && p.crawling)) && i % 30 < 5,
              jumpHeld: mode === 'board' || (slide && slipped && !chained) || (turn && p.pos.x < -5.5),
              grabHeld: slide ? p.pos.x < -1 && !inTill && (mode === 'slide' || !fired) : mode === 'crawl' && !inTill,
            };
      if (q.grabHeld) fired = true;
      const input = normalizeGameInput(q, prev);
      step(input);
      prev = input;
      input.consumeEdges();
      near = Math.min(near, p.pos.x);
      mounted ||= p.freeSkate;
      if (!low) {
        assert(p.pos.x >= -3.5 && p.cratesBroken === 0, mode + ' reached a prize');
        if (i >= 145) break;
      } else {
        if (p.pos.x < -6.55 || turn) inTill = true;
        if (p.pos.x < -4.1) {
          slipped ||= p.sliding;
          chained ||= slipped && p.crawling;
          assert((p.crawling || p.sliding) && p.grounded && !p.freeSkate, 'stay down inside');
        }
        if (turn && p.pos.x > -2.8 && !p.crawling) {
          escaped = true;
          break;
        }
      }
    }
    assert(near < -3.3, 'reach the opening');
    if (mode === 'board') assert(mounted);
    if (slide) assert(chained, 'the slide must cross the threshold and finish as a crawl');
    if (low) assert(escaped && inTill && p.cratesBroken === 3, 'clear the till and stand outside');
    console.log(mode, near.toFixed(2), p.cratesBroken + ' collected');
  }
}
// Register the linked room BEFORE the level counts its crates, just as
// downloadGreyboxLevel does. A bare main JSON gets Willowmill's 27 instead.
async function withMidway(data, run) {
  const room = JSON.parse(readFileSync(new URL('../../src/levels/' + id + '-bonus.json', import.meta.url), 'utf8'));
  await withSkateRuntime(
    async (env) => {
      const { registerBonusLevel } = await env.server.ssrLoadModule('/src/levels/themed-bonuses.ts');
      registerBonusLevel(id, room);
      const bonus = env.level;
      bonus.setActive(false);
      const level = new env.Level(env.scene, { id, name: data.name, data });
      try {
        assert.equal(level.bonusCrateTotal, bonus.totalCrates);
        assert.equal(level.totalCrates, 171, '142 on the midway and 29 behind the booth');
        await run({ ...env, level, bonus, room });
      } finally {
        level.dispose(bonus);
      }
    },
    { levelEntry: { id: 'bonus:' + id, name: room.name, data: room }, prepareRuntime },
  );
}

// Keep the same rider and suspend the parent. Use the puzzle pilot for
// the actual room, including the return arrow, switch and finite stack.
async function clearBonus({ p, l, scene, server, bonus, room }, step) {
  const { mergeCompletedBonusInventory } = await server.ssrLoadModule('/src/campaign.ts');
  p.bankFlyingFruit();
  const parent = p.captureRunState(),
    fruit = p.captureIdleFruit(),
    home = l.bonusReturnPoint();
  l.setActive(false);
  bonus.setActive(true);
  p.respawn(bonus, true, true);
  p.bonusMode = true;
  p.uberTimer = parent.uberTimer ?? 0;
  p.endlessDeaths = false;
  p.bonusCrates = p.fruit = p.lives = 0;
  bonus.setRunModesEnabled(true);
  await bonus.prepareJungleAssets();
  bonus.update(0);
  scene.updateMatrixWorld(true);
  const r = {
    p,
    l: bonus,
    source: room,
    frame: 0,
    report: { evidence: [], actions: [] },
    course: { rooms: [{ launchX: 7, switchX: 23, shelf: { a: 10, y: 8.4 } }] },
  };
  let prior = {};
  for (const sample of runHauntedBonus(r)) {
    const input = normalizeGameInput(sample, prior);
    step(input, bonus);
    prior = input;
    input.consumeEdges();
    r.frame++;
  }
  assert.equal(p.state, 'finished');
  assert.equal(p.cratesBroken, bonus.totalCrates);
  assert.equal(p.totalDeaths, 0);
  p.bankFlyingFruit();
  if (bonus.clockLocked) l.lockTrialClock();
  const inventory = mergeCompletedBonusInventory(parent, p);
  const state = {
    ...parent,
    fruit: inventory.fruit,
    totalDeaths: Math.max(0, parent.totalDeaths - (inventory.lives - parent.lives)),
    bonusCrates: p.cratesBroken,
  };
  bonus.setActive(false);
  l.setActive(true);
  p.resumeSuspendedLevel(l, home, state);
  p.bonusMode = false;
  p.endlessDeaths = true;
  p.restoreIdleFruit(fruit);
  l.activateBonusCheckpoint(home, state.cratesBroken, state.fruit, state.points);
  l.setRunModesEnabled(true);
  l.update(0);
  scene.updateMatrixWorld(true);
  return r.frame;
}

export async function play(env, data, args, driver = pilot) {
  const { p, l, scene, CONST } = env;
  const opt = (name, d = 0) => Number(args.find((a) => a.startsWith('--' + name + '='))?.split('=')[1] ?? d);
  const flag = (name) => args.includes('--' + name);
  const trial = flag('trial');
  const from = opt('from'),
    end = opt('to', 3000),
    trace = opt('trace'),
    after = opt('after', -100);
  const options = {
    charged: flag('charged'),
    slide: flag('slide'),
    turn: opt('turn'),
    diagonal: flag('diagonal'),
    lead: opt('lead', 1.65),
    plant: opt('plant', 0.085),
    delta: opt('delta'),
    offset: opt('offset'),
    bonus: flag('bonus'),
    hop: opt('hop', 1414),
    clock: flag('clock') || trial,
    late: opt('late'),
    popFrame: opt('pop', 4),
    windup: opt('windup', 17),
    miss: opt('miss'),
    keys: flag('keys'),
    all: flag('all'),
    prizes: flag('all') || flag('prizes'),
    crawl: flag('all') || flag('crawl'),
    skip: opt('skip', -1),
  };
  // Fresh level loads start at zero. Keep each sample independent of
  // the length of the preceding one, including in --verify. Oscillators
  // run freely from here, including on death and checkpoint restart.
  l.time = opt('phase');
  p.enterLevel(id);
  p.competitionMode = false;
  p.endlessDeaths = true;
  p.setCampaignRelics({ crystal: false, gem: false, combo: false });
  p.rawInput = makeInput();
  p.respawn(l, true);
  l.setRunModesEnabled(true);
  if (from) {
    const i = l.checkpoints.findIndex((cp) => plan.station(cp.spawnPos.x, cp.spawnPos.z) === from);
    assert(i >= 0, 'Start from an actual checkpoint');
    l.activateCheckpoint(l.checkpoints[i], 0, 0, 0, 'silent');
    p.respawn(l, false);
  }
  l.update(0);
  scene.updateMatrixWorld(true);
  let press = driver(options);
  let prev = {},
    mark = locate(p.pos, from),
    old = '',
    n = 0,
    bonusFrames = 0,
    far = from,
    still = 0,
    plants = 0,
    maxChain = 0,
    feet = 0,
    loops = 0,
    grinds = 0,
    transfers = 0,
    pulls = 0,
    board = false;
  const dt = CONST.fixedStep;
  function step(input, stage = l) {
    p.beginFixedStep();
    p.rawInput = input;
    p.step(dt, input, stage);
    stage.update(dt);
    p.flushLevelCrateRewards(stage);
    p.commitRenderStep(stage);
  }
  if (flag('counter')) return underpass(p, l, step);
  const count = l.totalCrates - l.bonusCrateTotal;
  const log = (...a) =>
    console.log(
      (dt * (n + bonusFrames)).toFixed(2),
      mark.s.toFixed(2),
      'u',
      mark.u.toFixed(2),
      'y',
      p.pos.y.toFixed(2),
      p.state,
      p.freeSkate ? 'B' : 'F',
      p.speed.toFixed(1),
      p.vVel.toFixed(1),
      p.wallPlantChain || '',
      p.isBailing ? 'BAIL' : '',
      p.cratesBroken + '/' + count,
      ...a,
    );
  assert.equal(l.checkpoints.length, data.components.filter((c) => c.t === 'checkpoint').length);
  const crawled = new Set(),
    slid = new Set();
  const checks = l.checkpoints.map((c) => ({ c, s: plan.station(c.spawnPos.x, c.spawnPos.z) }));
  let falling = false,
    recovered = false;
  const skip = options.skip;
  for (; n < 22000; n++) {
    const q = n < 10 || falling ? {} : press(p, l, mark);
    const input = normalizeGameInput(
      {
        moveX: q.x ?? 0,
        moveY: q.y ?? 0,
        jumpHeld: q.jump,
        spinHeld: q.spin,
        grindHeld: q.grind,
        grabHeld: q.grab,
        transferHeld: q.transfer,
      },
      prev,
    );
    const chain = p.wallPlantChain,
      loop = p.loopStatus.active,
      pipe = p.hangPipe,
      grind = p.state === 'grind',
      pull = p.boardLedge;
    step(input);
    prev = input;
    mark = locate(p.pos, mark.s);
    for (const k of checks)
      if (k.s > from && k.s < mark.s && k.u == null) {
        k.u = mark.u;
        k.y = p.pos.y - k.c.spawnPos.y + 0.1;
        if (flag('checks')) log('checkpoint', k.s, k.c.active ? 'banked' : 'passed');
      }
    const status = [
      p.state,
      p.grounded,
      p.freeSkate,
      p.wallPlantChain,
      p.cratesBroken,
      p.vertAir,
      p.hangPipe?.cross,
      p.isBailing,
      p.crawling,
      p.sliding,
    ].join();
    if (
      mark.s >= after &&
      ((trace && n % trace === 0) || (flag('events') && (status !== old || input.jumpPressed || input.jumpReleased)))
    )
      log(
        input.jumpPressed ? 'press' : input.jumpReleased ? 'pop' : '',
        p.vertAir ? 'hang' : p.surfaceName,
        q.x?.toFixed(2) ?? '-',
      );
    if (flag('timing') && input.jumpReleased && p.state === 'air' && !p.wallPlantChain) log('takeoff');
    if (!pull && p.boardLedge) {
      pulls++;
      if (flag('events')) log('caught the lip');
    }
    if (p.wallPlantChain > chain) plants++;
    if (!loop && p.loopStatus.active) loops++;
    if (p.hangPipe && pipe && pipe !== p.hangPipe && p.vertAir) transfers++;
    if (!grind && p.state === 'grind') grinds++;
    maxChain = Math.max(maxChain, p.wallPlantChain);
    if (skip > 0 && !recovered && p.state === 'dead') falling = true;
    if (falling) {
      if (p.state === 'dead') continue;
      assert(Math.abs(mark.s - from) < 0.4, 'unexpected return ' + mark.s);
      log('back at checkpoint');
      falling = false;
      recovered = true;
      far = from;
      still = 0;
      board = false;
      prev = {};
      press = driver({ ...options, skip: -1 });
      continue;
    }
    if (p.crawling || p.sliding)
      for (const lip of [-4, 46, 1564]) {
        if (mark.s < lip - 1 && mark.s > lip - 9) (p.sliding ? slid : crawled).add(lip);
      }
    if (!p.freeSkate && board && p.state !== 'finished') feet++;
    board ||= p.freeSkate;
    if (
      options.bonus && !bonusFrames &&
      l.consumeBonusLanding(p.pos, {
        enabled: true,
        grounded: p.grounded,
        jump: input.jumpPressed || input.jumpReleased,
        rising: p.vVel > 0.2,
      })
    ) {
      log('bonus entry');
      if (!options.all) return;
      bonusFrames = await clearBonus(env, step);
      for (let i = 0; i < 10; i++) step(makeInput());
      bonusFrames += 10;
      assert(p.grounded && !p.freeSkate, 'supported return to the queue');
      mark = locate(p.pos, mark.s);
      prev = {};
      log('back from the booth', p.bonusCrates);
      continue;
    }
    if (options.clock && !trial && p.ttActive) {
      log('trial started');
      return;
    }
    old = status;
    input.consumeEdges();
    if (mark.s > far + 0.2) {
      far = mark.s;
      still = 0;
    } else still++;
    if (
      p.isBailing ||
      p.state === 'dead' ||
      p.state === 'finished' ||
      still > (mark.s > 1975 && mark.s < 1991 ? 1150 : options.miss || (options.crawl && mark.s < 1573) ? 940 : 390) ||
      mark.s >= end
    )
      break;
  }
  log(
    'CP',
    l.checkpoints.filter((c) => c.active).length,
    'plants',
    plants,
    'chain',
    maxChain,
    'loops',
    loops,
    'transfers',
    transfers,
    'grinds',
    grinds,
    'pull-ups',
    pulls,
    'foot steps',
    feet,
    'crystal',
    p.hasCrystal,
    'foes',
    l.enemies.filter((e) => !e.alive).length,
  );
  if (!trial)
    for (const k of checks)
      if (k.s > from && k.s < mark.s - 2 && !k.c.active)
        console.log('skipped checkpoint', k.s, 'u', k.u?.toFixed(2), 'y', k.y?.toFixed(2));
  if (flag('missing'))
    for (const k of l.crates)
      if ((k.alive || k.pending) && !k.bang && !k.nitroBang && !k.metal && !k.metalBounce) {
        const { s, u } = locate(k.mesh.position);
        if (s < from) continue;
        if (s >= after && s <= mark.s + 1)
          console.log('miss', s.toFixed(1), u.toFixed(1), k.mesh.position.y.toFixed(1));
      }
  assert((!options.bonus || bonusFrames > 0) && (!options.clock || trial), 'side target missed');
  assert(
    !p.isBailing && p.state !== 'dead' && (p.state === 'finished' || mark.s >= end),
    'stopped at ' + mark.s.toFixed(1),
  );
  if (!options.crawl) assert.equal(feet, 0, 'stay on the board');
  if (skip > 0) assert(recovered, 'expected a drop and a retry');
  if (flag('restart'))
    assert(
      checks.filter((k) => k.s >= from && k.s < end).every((k) => k.c.active),
      'missed a checkpoint',
    );
  if (!from && end >= 2987) {
    assert.equal(p.state, 'finished');
    if (trial) {
      assert(l.timeTrial && p.ttTime > 0 && !p.ttActive, 'clock did not stop at the finish');
      console.log('trial', p.ttTime.toFixed(2), 'seconds');
      if (options.charged) assert(p.ttTime <= data.medalTimes.gold, 'gold time');
    }
    assert.equal(l.checkpoints.filter((k) => k.active).length, trial ? 0 : 14);
    assert.equal(pulls, 0, 'a handhold interrupted the ride');
    assert.equal(plants, 14 + Math.max(0, options.miss - 1));
    assert.equal(maxChain, 6);
    assert.equal(loops, 0);
    assert.equal(transfers, 3);
    assert(grinds >= 2, 'ride both moving rails');
    assert.equal(p.hasCrystal, !trial && (options.prizes || options.charged));
    if (options.prizes) assert(grinds >= 8, 'both moving rails, all five lines and a recatch');
    if (options.crawl) assert.equal(crawled.size, 3, 'three tills');
    if (options.slide) assert.equal(slid.size, 3, 'slide through each opening');
    if (options.all || options.prizes) assert.equal(p.cratesBroken, count - (options.crawl ? 0 : 9), 'crate route');
    if (flag('bonus')) {
      assert.equal(p.cratesBroken + p.bonusCrates, l.totalCrates, 'whole park');
      assert.equal(p.totalDeaths, 0);
      assert(p.gemEarned, 'pick up the gem beside the train');
      console.log('Whole park', p.cratesBroken, '+', p.bonusCrates, '=', l.totalCrates, 'and the gem');
    }
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const data = JSON.parse(readFileSync(new URL('../../src/levels/' + id + '.json', import.meta.url), 'utf8'));
  await withMidway(
    data,
    async (env) => {
      await env.level.prepareJungleAssets();
      const { normalizeCustomLevelData } = await env.server.ssrLoadModule('/src/level.ts');
      assert(normalizeCustomLevelData(structuredClone(data)), 'rejected by editor');
      const args = process.argv.slice(2);
      const run = async (sample) => {
        console.log('Haunted Hassle', sample.join(' '));
        await play({ ...env, p: env.player, l: env.level }, data, sample);
      };
      if (args.includes('--verify') || args.includes('--counter')) {
        checkSkirts(data);
        await checkCorners(env);
        const copy = env.level.captureData();
        assert.equal(copy.components.filter((c) => c.crawlUnder).length, 3, 'export keeps each crawl roof');
        const roof = copy.components.find((c) => c.crawlUnder);
        const corners = copy.components.filter((c) => c.laneTurn);
        const lifts = copy.components.filter((c) => c.sideOn && c.t === 'vertramp' && c.amp);
        assert.equal(corners.length, 3, 'three physical corners');
        assert.equal(env.level.laneTurns.length, corners.length);
        assert.equal(lifts.length, 3, 'the three Waltzer bowls travel');
        assert.equal(env.level.pipeLifts.length, lifts.length);
        assert.equal(env.level.movingRails.length, 2);
        assert(!copy.components.some((c) => c.t === 'loop' || c.loopKind), 'no loops');
        for (const c of env.level.crates) {
          if (!c.multiHit) continue;
          assert(
            !env.level.crawlRoofs.some((b) => b.containsPoint(c.mesh.position.clone().setY(b.min.y))),
            'no jump-only prizes under a till',
          );
        }
        const base = { v: 1, name: 'Counter', spawn: [0, 0.1, 0], killY: -15 };
        const accepts = (c) => normalizeCustomLevelData({ ...base, components: [c] });
        assert(accepts({ ...roof, grp: undefined, yaw: 90 }));
        const corner = { ...corners[0], grp: undefined },
          pipe = { ...lifts[0], grp: undefined };
        assert(accepts(corner));
        assert(accepts(pipe));
        for (const change of [{ dir: 'N' }, { sideOn: true }, { t: 'platform' }, { laneTurn: 'yes' }])
          assert.equal(accepts({ ...corner, ...change }), null, 'check laneTurn shape');
        for (const change of [{ speed: 0 }, { amp: -1 }, { rails: true }, { sideOn: false }])
          assert.equal(accepts({ ...pipe, ...change }), null, 'check pipe lift shape');
        for (const change of [{ yaw: 45 }, { t: 'wall' }, { s: [8, 0.1, 6] }, { crawlUnder: 'yes' }])
          assert.equal(accepts({ ...roof, grp: undefined, ...change }), null, 'check crawlUnder shape');
      }
      if (args.includes('--verify')) {
        for (const sample of [
          ['--counter'],
          ['--clock'],
          ['--from=1302', '--bonus', '--prizes'],
          ['--from=404', '--to=661', '--keys', '--turn=30'],
          ['--from=1302', '--to=1520', '--keys', '--turn=27', '--offset=-4.8'],
          ['--from=1519', '--to=1651', '--keys', '--miss=2'],
          ['--from=1649', '--skip=1673', '--to=1805'],
          // A blind pop misses with Grind held. Timing it from the
          // same start clears both ridges and catches the moving bar.
          ['--from=1910', '--phase=6', '--skip=1988', '--keys', '--to=2040'],
          ['--from=1910', '--phase=6', '--pop=28', '--keys', '--turn=40', '--diagonal', '--to=2180'],
          ['--from=1802', '--miss=6', '--to=1911'],
          ['--from=1802', '--late=11', '--to=1911'],
          ['--keys'],
          ['--charged'],
          ['--keys', '--prizes'],
          ['--all', '--slide'],
          ['--all', '--slide', '--bonus'],
          ['--trial', '--charged'],
        ])
          await run(sample);
      } else if (args.includes('--restarts')) {
        const stations = env.level.checkpoints.map((cp) => plan.station(cp.spawnPos.x, cp.spawnPos.z));
        for (const [i, s] of stations.entries())
          await run([...args, '--restart', '--from=' + s, '--to=' + ((stations[i + 1] ?? 2996) + 4)]);
      } else await run(args);
    },
  );
}
