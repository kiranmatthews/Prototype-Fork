// Focused fixed-step rides of the editor source. The same input pilot also works
// in launchReview on the local page. No layout is generated for these tests.
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { withSkateRuntime } from '../jungle-cup-harness.mjs';
import { normalizeGameInput } from '../blockworks-runner.mjs';
import { runValveHouseBonus } from '../valve-house-pilot.mjs';
import { plan } from './path.mjs';
import { rider } from './pilot.mjs';
import { recoveries } from './recovery.mjs';

const mode = process.argv[2] ?? 'tour';
assert(
  ['tour', 'boxes', 'bonus', 'trial', 'keys', 'recovery', 'restarts'].includes(mode),
  'Use tour, boxes, bonus, trial, keys, recovery or restarts'
);
const id = 'deadwater-park-greybox';
// Replays start over when the game loads a different room. Only record
// continuous rides on the main course, without any checkpoint setup.
const destination = process.argv.find(a => a.startsWith('--record='))?.slice(9);
assert(!destination || ['tour', 'keys', 'boxes', 'trial'].includes(mode), 'Record tour, keys, boxes or trial');
const bonus = mode === 'bonus',
  all = bonus || mode === 'boxes' || mode === 'keys';
const options = {
  all,
  bonus,
  keys: mode === 'keys' || mode === 'tour',
  trial: mode === 'trial',
  delay: mode === 'tour' ? 3 : 0,
};

// The harness installs the game modules before we can load a grey box. Use
// an empty court until we can register this course's own bonus, as the picker does.
const start = {
  v: 1,
  name: 'Start',
  spawn: [0, 0.1, 0],
  killY: -10,
  components: [
    { t: 'platform', p: [0, -0.5, 0], s: [4, 1, 4] },
    { t: 'gate', p: [0, 0, -10] },
  ],
};
await withSkateRuntime(
  async ({ scene, server, Level, CONST, player: p, level: stock }) => {
    stock.setActive(false);
    const { loadGreyboxLevel } = await server.ssrLoadModule('/src/greyboxLevels.ts');
    const { registerBonusLevel, resolveBonusLevel } = await server.ssrLoadModule('/src/levels/themed-bonuses.ts');
    const { mergeCompletedBonusInventory } = await server.ssrLoadModule('/src/campaign.ts');
    const copy = await loadGreyboxLevel(id);
    registerBonusLevel(id, copy.bonus);
    const course = new Level(scene, copy.entry);
    const dt = CONST.fixedStep;
    const { Recorder, isReplayFile } = await server.ssrLoadModule('/src/replay.ts');
    const recorder = destination ? new Recorder() : null;
    let previous = {},
      frames = 0,
      bonusFrames = 0,
      time = 0;
    function tick(level, sample) {
      const input = normalizeGameInput(sample, previous);
      p.beginFixedStep();
      recorder?.record(input, p.camDir);
      p.step(dt, input, level);
      level.update(dt);
      p.flushLevelCrateRewards(level);
      p.commitRenderStep(level);
      const enter =
        level === course &&
        level.consumeBonusLanding(p.pos, {
          enabled: !p.ttActive && !level.timeTrial && !p.comboRun && !p.skateCameraBailing,
          grounded: p.grounded,
          jump: input.jumpPressed || input.jumpReleased,
          rising: p.vVel > 0.2,
        });
      input.consumeEdges();
      previous = input;
      return enter;
    }

    // Mirror the two world transitions in main.ts. The room earns its own
    // boxes through Valve House's existing input pilot, including the return hop.
    function valveHouse() {
      assert(course.allowsBonus && !course.bonusRoundCompleted);
      p.bankFlyingFruit();
      const bank = p.captureRunState(),
        fruit = p.captureIdleFruit(),
        home = course.bonusReturnPoint();
      course.setActive(false);
      const source = resolveBonusLevel(id);
      const l = new Level(scene, { id: 'bonus:' + id, name: source.name, data: source });
      try {
        p.respawn(l, true, true);
        p.bonusMode = true;
        p.uberTimer = bank.uberTimer ?? 0;
        p.lives = p.fruit = p.bonusCrates = 0;
        p.endlessDeaths = false;
        previous = {};
        l.update(0);
        scene.updateMatrixWorld(true);
        const shelf = source.components.find(k => k.nm === 'Upper reward gallery');
        const room = {
          launchX: 67,
          switchX: 83,
          shelf: { a: shelf.p[0] - shelf.s[0] / 2, y: shelf.p[1] + shelf.s[1] / 2 },
        };
        const runtime = {
          p,
          l,
          source,
          course: { rooms: [null, null, room] },
          report: { actions: [], evidence: [] },
          frame: 0,
        };
        for (const sample of runValveHouseBonus(runtime)) {
          tick(l, sample);
          runtime.frame++;
        }
        assert.equal(p.state, 'finished');
        assert.equal(p.cratesBroken, course.bonusCrateTotal);
        assert.equal(p.totalDeaths, 0);
        p.bankFlyingFruit();
        bank.bonusCrates = p.cratesBroken;
        bank.fruit = mergeCompletedBonusInventory(bank, p).fruit;
        bonusFrames = runtime.frame;
        console.log('Valve House', bank.bonusCrates, 'boxes in', bonusFrames, 'ticks');
      } finally {
        l.dispose(course);
        course.setActive(true);
      }
      p.resumeSuspendedLevel(course, home, bank);
      p.endlessDeaths = true;
      p.restoreIdleFruit(fruit);
      course.activateBonusCheckpoint(home, bank.cratesBroken, bank.fruit, bank.points);
      previous = {};
    }

    try {
      p.enterLevel(id);
      p.competitionMode = false;
      p.endlessDeaths = true;
      p.onTTFinish = seconds => {
        time = seconds;
      };
      p.respawn(course, true);
      recorder?.start(id, p.endlessDeaths);
      course.update(0);
      scene.updateMatrixWorld(true);
      if (mode === 'recovery' || mode === 'restarts') return recoveries(course, p, tick, mode === 'restarts');
      const drive = rider(plan, p, course, options);
      const where = () => mode + ' at ' + drive.s + ' m, tick ' + frames + ' (' + p.state + ')';
      while (p.state !== 'finished') {
        drive.update();
        const enter = tick(course, drive.next());
        if (++frames === 20) assert(p.grounded, 'Unsupported spawn');
        if (frames > 14000 || p.isBailing || p.state === 'dead' || p.state === 'gameover') assert.fail(where());
        if (enter) {
          assert(bonus && !bonusFrames, 'Unintended bonus landing ' + where());
          valveHouse();
        }
      }
      assert.equal(p.totalDeaths, 0);
      assert.equal(p.loopStatus.completed, 3);
      assert.equal(p.hasCrystal, all);

      if (options.trial)
        assert(time > 0 && time <= copy.entry.data.medalTimes.gold, 'Missed the watch or the gold time');
      else {
        assert(
          course.checkpoints.every(cp => cp.active),
          'Missed checkpoint ' + course.checkpoints.flatMap((cp, i) => (cp.active ? [] : [i + 1])).join(', ')
        );
        if (all) {
          const left = course.crates.filter(k => k.alive && !k.bang && !k.nitroBang);
          assert.equal(
            p.cratesBroken,
            course.totalCrates - course.bonusCrateTotal,
            'Missed ' + left.map(k => copy.entry.data.components[k.mesh.userData.editorIdx]?.nm).join(', ')
          );
          assert(
            course.crates.every(k => (k.bang || k.nitroBang ? k.bangUsed : !k.alive)),
            'Unspent switch or unbroken box'
          );
          assert.equal(p.bonusCrates, bonus ? course.bonusCrateTotal : 0);
        }
      }
      assert.equal(p.gemEarned, bonus, 'Missed the box gem at the pad');
      if (recorder) {
        const take = recorder.export();
        assert(isReplayFile(take) && !take.truncated && take.frames === frames, 'Incomplete replay');
        writeFileSync(destination, JSON.stringify(take), { flag: 'wx' });
      }
      console.log(
        'PASS',
        mode,
        JSON.stringify({
          seconds: +((frames + bonusFrames) * dt).toFixed(2),
          trial: +time.toFixed(2),
          boxes: p.cratesBroken,
          bonus: p.bonusCrates,
          total: course.totalCrates,
          gem: p.gemEarned,
          crystal: p.hasCrystal,
          loops: p.loopStatus.completed,
          state: p.state,
        })
      );
    } finally {
      course.dispose();
    }
  },
  { animationScheme: 'D', levelEntry: { id: 'start', name: start.name, data: start } }
);
