// Run the public level data through the production controller using inputs alone.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import { withSkateRuntime, makeInput } from '../jungle-cup-harness.mjs';
import { normalizeGameInput } from '../blockworks-runner.mjs';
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

// The till has to keep out a standing spin and a board. Underneath it,
// letting go of Crouch or tapping Jump must not stand him up in the roof.
function underpass(p, l, step) {
  assert.equal(l.crawlRoofs.length, 3);
  for (const mode of ['run', 'board', 'spin', 'crawl']) {
    p.respawn(l, true);
    l.update(0);
    let prev = {},
      near = 0,
      mounted = false,
      inTill = false,
      escaped = false;
    for (let i = 0; i < 560; i++) {
      const enter = mode === 'crawl' && p.pos.x < -4.9;
      const turn = mode === 'crawl' && p.cratesBroken >= 3;
      const q =
        i < 10
          ? {}
          : {
              moveX: turn ? 1 : -1,
              spinHeld: (mode === 'spin' || (enter && !turn)) && i % 30 < 5,
              jumpHeld: mode === 'board' || (turn && p.pos.x < -5.5),
              grabHeld: mode === 'crawl' && !inTill,
            };
      const input = normalizeGameInput(q, prev);
      step(input);
      prev = input;
      input.consumeEdges();
      near = Math.min(near, p.pos.x);
      mounted ||= p.freeSkate;
      if (mode !== 'crawl') {
        assert(p.pos.x >= -3.5 && p.cratesBroken === 0, mode + ' reached a prize');
        if (i >= 145) break;
      } else {
        if (p.pos.x < -6.55 || turn) inTill = true;
        if (p.pos.x < -4.1) assert(p.crawling && p.grounded && !p.freeSkate, 'stay down inside');
        if (turn && p.pos.x > -2.8 && !p.crawling) {
          escaped = true;
          break;
        }
      }
    }
    assert(near < -3.3, 'reach the opening');
    if (mode === 'board') assert(mounted);
    if (mode === 'crawl') assert(escaped && inTill && p.cratesBroken === 3, 'clear the till and stand outside');
    console.log(mode, near.toFixed(2), p.cratesBroken + ' collected');
  }
}
export async function play({ p, l, scene, CONST }, data, args, driver = pilot) {
  const opt = (name, d = 0) => Number(args.find((a) => a.startsWith('--' + name + '='))?.split('=')[1] ?? d);
  const flag = (name) => args.includes('--' + name);
  const trial = flag('trial');
  const from = opt('from'),
    end = opt('to', 3000),
    trace = opt('trace'),
    after = opt('after', -100);
  const options = {
    charged: flag('charged'),
    lead: opt('lead', 1.65),
    plant: opt('plant', 0.085),
    delta: opt('delta'),
    offset: opt('offset'),
    bonus: flag('bonus'),
    hop: opt('hop', 1452),
    clock: flag('clock') || trial,
    late: opt('late'),
    windup: opt('windup', 17),
    miss: opt('miss'),
    keys: flag('keys'),
    all: flag('all'),
    prizes: flag('all') || flag('prizes'),
    crawl: flag('all') || flag('crawl'),
    skip: opt('skip', -1),
  };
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
    far = from,
    still = 0,
    plants = 0,
    maxChain = 0,
    feet = 0,
    loops = 0,
    grinds = 0,
    pulls = 0,
    board = false;
  const dt = CONST.fixedStep;
  function step(input) {
    p.beginFixedStep();
    p.rawInput = input;
    p.step(dt, input, l);
    l.update(dt);
    p.flushLevelCrateRewards(l);
    p.commitRenderStep(l);
  }
  if (flag('counter')) return underpass(p, l, step);
  const count = l.totalCrates - l.bonusCrateTotal;
  const log = (...a) =>
    console.log(
      (dt * n).toFixed(2),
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
  const crawled = new Set();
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
      p.loopStatus.active,
      p.isBailing,
      p.crawling,
    ].join();
    if (
      mark.s >= after &&
      ((trace && n % trace === 0) || (flag('events') && (status !== old || input.jumpPressed || input.jumpReleased)))
    )
      log(input.jumpPressed ? 'press' : input.jumpReleased ? 'pop' : '', p.surfaceName, q.x?.toFixed(2) ?? '-');
    if (flag('timing') && input.jumpReleased && p.state === 'air' && !p.wallPlantChain) log('takeoff');
    if (!pull && p.boardLedge) {
      pulls++;
      if (flag('events')) log('caught the lip');
    }
    if (p.wallPlantChain > chain) plants++;
    if (!loop && p.loopStatus.active) loops++;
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
    if (p.crawling) for (const lip of [-4, 46, 1564]) if (mark.s < lip - 1 && mark.s > lip - 9) crawled.add(lip);
    if (!p.freeSkate && board && p.state !== 'finished') feet++;
    board ||= p.freeSkate;
    if (
      options.bonus &&
      l.consumeBonusLanding(p.pos, {
        enabled: true,
        grounded: p.grounded,
        jump: input.jumpPressed || input.jumpReleased,
        rising: p.vVel > 0.2,
      })
    ) {
      log('bonus entry');
      return;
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
      still > (options.miss || (options.crawl && mark.s < 1573) ? 940 : 390) ||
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
        if (s >= after && s <= mark.s + 1) console.log('miss', s.toFixed(1), u.toFixed(1), k.mesh.position.y.toFixed(1));
      }
  assert(!options.bonus && (!options.clock || trial), 'side target missed');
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
      if (options.charged) assert(p.ttTime <= data.medalTimes.gold, 'gold time');
      console.log('trial', p.ttTime.toFixed(2), 'seconds');
    }
    assert.equal(l.checkpoints.filter((k) => k.active).length, trial ? 0 : 14);
    assert.equal(pulls, 0, 'a handhold interrupted the ride');
    assert.equal(plants, 16 + Math.max(0, options.miss - 1));
    assert.equal(maxChain, 6);
    assert.equal(loops, 2);
    assert.equal(p.hasCrystal, !trial && (options.prizes || options.charged));
    if (options.prizes) assert(grinds >= 6, 'all five lines and a recatch');
    if (options.crawl) assert.equal(crawled.size, 3, 'three tills');
    if (options.all || options.prizes) assert.equal(p.cratesBroken, count - (options.crawl ? 0 : 9), 'crate route');
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const data = JSON.parse(readFileSync(new URL('../../src/levels/' + id + '.json', import.meta.url), 'utf8'));
  await withSkateRuntime(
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
        const copy = env.level.captureData();
        assert.equal(copy.components.filter((c) => c.crawlUnder).length, 3, 'export keeps each crawl roof');
        const roof = copy.components.find((c) => c.crawlUnder);
        const base = { v: 1, name: 'Counter', spawn: [0, 0.1, 0], killY: -15 };
        const accepts = (c) => normalizeCustomLevelData({ ...base, components: [c] });
        assert(accepts({ ...roof, grp: undefined, yaw: 90 }));
        for (const change of [{ yaw: 45 }, { t: 'wall' }, { s: [8, 0.1, 6] }, { crawlUnder: 'yes' }])
          assert.equal(accepts({ ...roof, grp: undefined, ...change }), null, 'check crawlUnder shape');
      }
      if (args.includes('--verify')) {
        for (const sample of [
          ['--counter'],
          ['--clock'],
          ['--from=1302', '--bonus', '--prizes'],
          ['--from=1649', '--skip=1673', '--to=1805'],
          ['--from=1802', '--miss=6', '--to=1911'],
          ['--from=1802', '--late=11', '--to=1911'],
          ['--keys'],
          ['--charged'],
          ['--keys', '--prizes'],
          ['--all'],
          ['--trial', '--charged'],
        ])
          await run(sample);
      } else if (args.includes('--restarts')) {
        const stations = env.level.checkpoints.map((cp) => plan.station(cp.spawnPos.x, cp.spawnPos.z));
        for (const [i, s] of stations.entries())
          await run([...args, '--restart', '--from=' + s, '--to=' + ((stations[i + 1] ?? 2996) + 4)]);
      } else await run(args);
    },
    { levelEntry: { id, name: data.name, data }, prepareRuntime },
  );
}
