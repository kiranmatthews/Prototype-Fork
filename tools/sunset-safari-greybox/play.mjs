// Run the published data through the real Level and Player. See docs/SUNSET_SAFARI_GREYBOX.md.
// node tools/sunset-safari-greybox/play.mjs [--all] [--tides] [--rail=instep|spray|herd|horn|whisker|left|right] [--early=0.52] [--from=1] [--to=23] [--delay=0]
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { makeInput, withSkateRuntime } from '../jungle-cup-harness.mjs';
import { driver, respond } from './driver.mjs';
import { bearing } from './kit.mjs';
import { checkpoints, route, railRoute, willowmill } from './ride.mjs';
import { sightlines } from './survey.mjs';
import { testTides } from './tides.mjs';

const { values: args } = parseArgs({
  options: {
    all: { type: 'boolean' }, tides: { type: 'boolean' }, rail: { type: 'string' }, early: { type: 'string' },
    from: { type: 'string' }, to: { type: 'string' }, delay: { type: 'string' },
  }
});
const rail = args.rail === undefined ? null : railRoute(args.rail);
assert(!rail || (!args.all && !args.from && !args.to), 'Use --rail on its own');
const from = rail?.stretch ?? Number(args.from ?? 1), to = rail?.stretch ?? Number(args.to ?? checkpoints.length + 1);
const delay = Number(args.delay ?? 0);
assert(Number.isInteger(from) && Number.isInteger(to) && 1 <= from && from <= to && to <= checkpoints.length + 1);
assert(Number.isInteger(delay) && delay >= 0 && delay <= 3600);
const early = Number(args.early ?? .52);
assert(Number.isFinite(early) && early >= 0 && early <= 2);
const id = 'sunset-safari-greybox';
const data = JSON.parse(readFileSync(new URL('../../src/levels/sunset-safari-greybox-bonus.json', import.meta.url)));
const bonus = !!args.all && from <= 7 && to >= 7;

// The headless DOM has no URLs for the decorative sculpts. Collapse identical
// 404 warnings from the fallback crates. Preserve every other diagnostic.
const warn = console.warn;
const reported = new Set();
console.warn = (message, ...details) => {
  if (/^(Crate|Explosive|Metal) sculpt could not load/.test(message) && details[0]?.response?.status === 404) {
    if (!reported.has(message)) warn(message);
    reported.add(message);
  } else warn(message, ...details);
};

await withSkateRuntime(async ({ THREE, server, scene, Level, level: room, player: p, CONST }) => {
  const rig = await server.ssrLoadModule('/src/cameraRig.ts');
  const shots = await server.ssrLoadModule('/src/cameraViews.ts');
  const { LaunchCamera } = await server.ssrLoadModule('/src/launchCamera.ts');
  const { loadGreyboxLevel } = await server.ssrLoadModule('/src/greyboxLevels.ts');
  const { registerBonusLevel, resolveBonusLevel } = await server.ssrLoadModule('/src/levels/themed-bonuses.ts');
  const { entry, bonus: linked } = await loadGreyboxLevel(id);
  registerBonusLevel(id, linked);
  assert.deepEqual(resolveBonusLevel(id), data);
  room.setActive(false);
  const course = new Level(scene, entry);
  const camera = sightlines(THREE, rig, shots, LaunchCamera, entry.data, course);
  const labels = entry.data.components.filter(c => c.t === 'checkpoint').map(c => c.nm.split(' · ')[1]);
  // Restore the baseline the animation clips would write each frame in a browser.
  const hips = p.animationRig?.jointsById.get('hips')?.node, rest = hips?.position.clone();
  const dt = CONST.fixedStep;
  let frames = 0, bonusDone = false, paddle = 0, swim = 0, grinding = 0;
  const [bendX, bendZ] = bearing().world(1431, 0);
  let low = Infinity, nextFlood = -Infinity;
  const seconds = () => (frames * dt).toFixed(2) + 's';
  const mark = (n, title) => console.log(seconds(), String(n).padStart(2, '0'), title, p.cratesBroken + p.bonusCrates);
  const buttons = ['jump', 'spin', 'grind', 'grab', 'transfer'];

  function* run() {
    const pilot = driver(p, course, rail ?? route(from, to, args.all, early), checkpoints[from - 2] ?? 0);
    for (let i = 0; i < delay; i++) yield {};
    let next = from, best = -Infinity, moved = 0, roots;
    for (let frame = 0; frame < 60 * 600; frame++) {
      const track = pilot.record();
      if (track.s >= 1389 && track.s <= 1486 && frame % 6 === 0) {
        const height = course.swimmingSurfaceAt(bendX, bendZ);
        assert.notEqual(height, null, 'Missing water at the bend');
        if (height < low) { low = height; nextFlood = height; }
        else nextFlood = Math.max(nextFlood, height);
      }
      if (track.s > best + .25) { best = track.s; moved = frame; }
      assert(frame - moved < 360, 'Stuck at ' + track.s.toFixed(1));
      if (frame % 4 === 0) camera.sample(p.pos, track.s, 4 * dt, p);
      if (next <= checkpoints.length && track.s >= checkpoints[next - 1] + 1.1) {
        mark(next, labels[next - 1]);
        if (next === 17) roots = camera.turn;
        if (next === 19 && roots !== undefined) {
          const spiral = Math.round(camera.turn - roots);
          assert(Math.abs(spiral - 360) < 18, 'Lost the turn around the baobab at ' + spiral + ' degrees');
        }
        assert(course.checkpoints[next - 1].active, 'Missed checkpoint ' + next);
        if (next++ === to) return;
      }
      yield pilot.next(track);
    }
    throw Error('Run stalled at ' + pilot.record().s.toFixed(1));
  }

  function play(level, moves, expectDeath = false) {
    const mind = {};
    let previous = {};
    for (const want of moves) {
      const w = level === course ? want : respond(p, level, want, mind);
      const input = makeInput({ moveX: w.x ?? 0, moveY: w.y ?? 0 });
      for (const k of buttons) {
        input[k + 'Held'] = !!w[k];
        input[k + 'Pressed'] = !!w[k] && !previous[k];
        input[k + 'Released'] = !w[k] && !!previous[k];
      }
      if (hips) hips.position.copy(rest);
      p.rawInput = input;
      p.beginFixedStep();
      p.step(dt, input, level);
      level.update(dt);
      p.flushLevelCrateRewards(level);
      p.commitRenderStep(level);
      frames++;
      if (p.state === 'grind') grinding++;
      if (p.paddleboarding) paddle++;
      else if (p.swimming) swim++;
      if (expectDeath && p.state === 'dead') return;
      assert(!p.isBailing && p.state !== 'dead' && p.state !== 'gameover',
        'Lost the line at ' + seconds() + ' ' + p.pos.toArray().map(v => v.toFixed(2)));
      if (p.state === 'finished') return;
      const landed = level.consumeBonusLanding(p.pos, {
        enabled: level === course, grounded: p.grounded,
        jump: input.jumpPressed || input.jumpReleased, rising: p.vVel > .2
      });
      input.consumeEdges();
      previous = w;
      if (landed) {
        assert(bonus && !bonusDone, 'Unexpected bonus landing');
        visitCache();
        previous = {};
        bonusDone = true;
      }
    }
  }

  function* settle(next) {
    for (let i = 0; i < 20; i++) yield {};
    assert(p.grounded, 'Unsupported start');
    yield* next;
  }

  // Exercise the actual bonus landing, room and return surface. The browser owns
  // the transition effects and inventory payout. Only the box tally matters here.
  function visitCache() {
    const state = p.captureRunState(), back = course.bonusReturnPoint();
    course.setActive(false);
    room.setActive(true);
    room.update(0);
    p.respawn(room, true, true);
    p.bonusMode = true;
    p.endlessDeaths = false;
    p.lives = p.fruit = 0;
    play(room, settle(willowmill(p, room)));
    assert.equal(p.state, 'finished');
    assert.equal(p.cratesBroken, course.bonusCrateTotal);
    console.log(seconds(), 'Willowmill Cache', p.cratesBroken);
    room.setActive(false);
    course.setActive(true);
    p.resumeSuspendedLevel(course, back, { ...state, bonusCrates: p.cratesBroken });
    p.endlessDeaths = true;
    course.activateBonusCheckpoint(back, p.cratesBroken, p.fruit, p.points);
  }

  try {
    course.update(0);
    scene.updateMatrixWorld(true);
    p.competitionMode = false;
    p.endlessDeaths = true;
    p.setCampaignRelics({ crystal: false, gem: false, combo: false });
    p.respawn(course, true);
    assert.equal(course.checkpoints.length, checkpoints.length);
    assert.equal(course.bonusCrateTotal, room.totalCrates);
    if (args.tides) {
      const { normalizeCustomLevelData } = await server.ssrLoadModule('/src/level.ts');
      return testTides(course, p, dt, play, normalizeCustomLevelData, camera);
    }
    for (let i = 1; i < from; i++) assert(p.warpCheckpoint(course, 1));
    if (from > 1) p.respawn(course);
    if (from === 7) assert(p.freeSkate, 'Lost the board on a Giraffe Gate retry');
    play(course, run());
    assert.equal(bonusDone, bonus);
    if (rail) {
      assert(grinding > (rail.stretch === 23 ? 75 : rail.stretch === 1 ? 105 : 135), 'Missed the grind');
      if (rail.stretch === 23) assert(paddle > 10, 'Missed the pool');
    }
    if (from <= 14 && to >= 14) {
      const bend = entry.data.components.find(c => c.tide?.id === 3);
      const lowMark = bend.p[1] + bend.vertices[1];
      assert(Math.abs(low - lowMark) < .05 && Math.abs(nextFlood - lowMark - bend.tide.rise) < .05,
        'The bend must drain and flood again');
    }
    if (to > checkpoints.length) assert.equal(p.state, 'finished', 'Missed the finish gate');
    console.log('Camera rotation', Math.round(camera.degrees), 'degrees, peak yaw and pitch',
      Math.round(camera.peakYaw), Math.round(camera.peakPitch), 'degrees/s');
    assert.deepEqual(camera.gaps.slice(0, 4), [], 'Camera jumped');
    assert.deepEqual(camera.frame.slice(0, 4), [], 'Lost the player');
    assert.deepEqual(camera.blocked.slice(0, 4), [], 'Static mesh hides the player');
    if (from === 1 && to > checkpoints.length) {
      assert(paddle > 30 && swim > 30, 'Expected both swimming and paddleboarding');
      assert(camera.degrees > 1800, 'Lost the bends in the steering lane');
      assert(course.checkpoints.every(c => c.active), 'Missed a checkpoint');
      assert.equal(p.hasCrystal, !!args.all);
      if (args.all) {
        const live = course.crates.filter(c => c.alive && !c.metal && !c.metalBounce && !c.bang && !c.nitroBang);
        const left = live.map(c => c.mesh.position.toArray().map(n => n.toFixed(1)).join(', '));
        assert.equal(p.cratesBroken + p.bonusCrates, course.totalCrates, 'Left boxes at ' + left.join(' / '));
      } else assert(p.cratesBroken < course.totalCrates - course.bonusCrateTotal);
    }
    console.log('PASS', seconds(), p.state, p.cratesBroken, '+', p.bonusCrates, 'of', course.totalCrates,
      'boxes, crystal', p.hasCrystal);
  } finally {
    camera.dispose();
    course.dispose();
  }
}, { levelEntry: { id: 'bonus:' + id, name: data.name, data } }).finally(() => { console.warn = warn; });
