// Run the published data through the real Level and Player. See docs/SUNSET_SAFARI_GREYBOX.md.
// node tools/sunset-safari-greybox/play.mjs [--all] [--early=0.65] [--from=1] [--to=20] [--delay=0]
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { makeInput, withSkateRuntime } from '../jungle-cup-harness.mjs';
import { respond, ride, willowmill } from './ride.mjs';

const { values: args } = parseArgs({
  options: {
    all: { type: 'boolean' }, early: { type: 'string' },
    from: { type: 'string' }, to: { type: 'string' }, delay: { type: 'string' },
  }
});
const from = Number(args.from ?? 1), to = Number(args.to ?? 20), delay = Number(args.delay ?? 0);
assert(Number.isInteger(from) && Number.isInteger(to) && 1 <= from && from <= to && to <= 20);
assert(Number.isInteger(delay) && delay >= 0 && delay <= 3600);
const early = Number(args.early ?? .65);
assert(Number.isFinite(early) && early >= 0 && early <= 2);
const id = 'sunset-safari-greybox';
const data = JSON.parse(readFileSync(new URL('../../src/levels/sunset-safari-greybox-bonus.json', import.meta.url)));
const bonus = !!args.all && from <= 12 && to >= 12;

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

await withSkateRuntime(async ({ server, scene, Level, level: room, player: p, CONST }) => {
  const { loadGreyboxLevel } = await server.ssrLoadModule('/src/greyboxLevels.ts');
  const { registerBonusLevel, resolveBonusLevel } = await server.ssrLoadModule('/src/levels/themed-bonuses.ts');
  const { entry, bonus: linked } = await loadGreyboxLevel(id);
  registerBonusLevel(id, linked);
  assert.deepEqual(resolveBonusLevel(id), data);
  room.setActive(false);
  const course = new Level(scene, entry);
  // Restore the baseline the animation clips would write each frame in a browser.
  const hips = p.animationRig?.jointsById.get('hips')?.node, rest = hips?.position.clone();
  const dt = CONST.fixedStep;
  let frames = 0, bonusDone = false, paddle = 0, swim = 0;
  const seconds = () => (frames * dt).toFixed(2) + 's';
  const mark = (n, title) => console.log(seconds(), String(n).padStart(2, '0'), title, p.cratesBroken + p.bonusCrates);
  const buttons = ['jump', 'spin', 'grind', 'grab', 'transfer'];

  function play(level, route) {
    const mind = {};
    let previous = {};
    for (const want of route) {
      const w = respond(p, level, want, mind);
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
      if (p.paddleboarding) paddle++;
      else if (p.swimming) swim++;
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
    play(room, settle(willowmill(p)));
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
    assert.equal(course.checkpoints.length, 19);
    assert.equal(course.bonusCrateTotal, room.totalCrates);
    for (let i = 1; i < from; i++) assert(p.warpCheckpoint(course, 1));
    if (from > 1) p.respawn(course);
    play(course, settle(ride(p, course, { ...args, from, to, delay, early, bonus, mark })));
    assert.equal(bonusDone, bonus);
    // A checkpoint skip can put the player past an approach trigger. The
    // shelf is solid even when hidden, so surviving alone can't catch it.
    const rivers = course.setPieces.bodies.filter(b => b.mesh.name === 'The receding river');
    for (const section of [11, 12]) {
      if (from <= section && section <= to) {
        assert.equal(rivers[section - 11]?.phase, 'done', 'River still covers section ' + section);
      }
    }
    if (to === 20) assert.equal(p.state, 'finished', 'Missed the finish gate');
    if (from === 1 && to === 20) {
      assert(paddle > 30 && swim > 30, 'Expected both swimming and paddleboarding');
      assert(course.checkpoints.every(c => c.active), 'Missed a checkpoint');
      assert.equal(p.hasCrystal, !!args.all);
      if (args.all) assert.equal(p.cratesBroken + p.bonusCrates, course.totalCrates, 'Left a box behind');
      else assert(p.cratesBroken < course.totalCrates - course.bonusCrateTotal);
    }
    console.log('PASS', seconds(), p.state, p.cratesBroken, '+', p.bonusCrates, 'of', course.totalCrates,
      'boxes, crystal', p.hasCrystal);
  } finally {
    course.dispose();
  }
}, { levelEntry: { id: 'bonus:' + id, name: data.name, data } }).finally(() => { console.warn = warn; });
