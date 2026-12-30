// node tools/hogsworth-harbour-greybox/play.mjs low|high|outer|keys|boxes|cargo|trial|recovery|restarts
// "boxes" includes the Storm Parlour. "cargo" collects the harbour in a single continuous ride.
// The full rides use ordinary inputs from the playable spawn. Only the recovery
// checks set up checkpoint starts. Read the editable level through its picker.
import assert from 'node:assert/strict';
import { withSkateRuntime } from '../jungle-cup-harness.mjs';
import { normalizeGameInput } from '../blockworks-runner.mjs';
import { runStormPorch } from '../rooftop-porch-pilot.mjs';
import { harbourRider } from './pilot.mjs';

const mode = process.argv[2] ?? 'low';
assert(
  ['low', 'high', 'outer', 'keys', 'boxes', 'cargo', 'trial', 'recovery', 'restarts'].includes(mode),
  'Unknown route ' + mode,
);
const id = 'hogsworth-harbour-greybox';
const withBonus = mode === 'boxes',
  boxes = withBonus || mode === 'cargo',
  trial = mode === 'trial',
  high = mode === 'high',
  outer = mode === 'outer';
// Install the headless runtime before loading the greybox and registering its room.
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
    const { entry, bonus } = await loadGreyboxLevel(id);
    registerBonusLevel(id, bonus);
    const course = new Level(scene, entry);
    const dt = CONST.fixedStep;
    let previous = {},
      frames = 0,
      bonusFrames = 0,
      time = 0;
    const options = {
      arcade: high,
      lantern: high || boxes,
      boxes,
      bonus: withBonus,
      trial,
      grind: high || boxes || outer || mode === 'keys',
      keys: mode === 'keys',
      alt: outer,
    };
    let drive = harbourRider(entry.data, options);
    const distance = () => drive.locate(p.pos.toArray()).s;
    const where = () => [mode, Math.round(distance()) + 'm', p.state, 'tick', frames].join(' ');
    function tick(l, sample) {
      const input = normalizeGameInput(sample, previous);
      p.beginFixedStep();
      p.step(dt, input, l);
      l.update(dt);
      p.flushLevelCrateRewards(l);
      p.commitRenderStep(l);
      const enter =
        l === course &&
        l.consumeBonusLanding(p.pos, {
          enabled: !p.ttActive && !l.timeTrial && !p.comboRun && !p.skateCameraBailing,
          grounded: p.grounded,
          jump: input.jumpPressed || input.jumpReleased,
          rising: p.vVel > 0.2,
        });
      input.consumeEdges();
      previous = input;
      return enter;
    }

    // Mirror the room transition in main.ts. Bank only the boxes actually
    // cleared by the Storm Parlour input route.
    function parlour() {
      assert(withBonus && !bonusFrames && course.allowsBonus && !course.bonusRoundCompleted, where());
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
        const room = { p, l, source, report: { actions: [], evidence: [] }, frame: 0 };
        for (const input of runStormPorch(room)) {
          tick(l, input);
          room.frame++;
        }
        assert.equal(p.state, 'finished');
        assert.equal(p.cratesBroken, course.bonusCrateTotal);
        assert.equal(p.totalDeaths, 0);
        bonusFrames = room.frame;
        p.bankFlyingFruit();
        bank.bonusCrates = p.cratesBroken;
        bank.fruit = mergeCompletedBonusInventory(bank, p).fruit;
      } finally {
        l.dispose(course);
        course.setActive(true);
      }
      p.resumeSuspendedLevel(course, home, bank);
      p.bonusMode = false;
      p.endlessDeaths = true;
      p.restoreIdleFruit(fruit);
      course.activateBonusCheckpoint(home, bank.cratesBroken, bank.fruit, bank.points);
      previous = {};
    }

    const visits = new Map();
    const landmarks = [117, 495, 618, 975, 1082, 1345, 1367, 1717, 1747, 1800, 1930, 2116, 2227];
    function runTo(goal = Infinity) {
      let grinds = 0,
        hookStart = 0,
        hookEnd = 0;
      while (distance() < goal && p.state !== 'finished') {
        const before = p.state;
        if (tick(course, drive.sample(p, course))) parlour();
        frames++;
        if (frames === 20) assert(p.grounded, 'Unsupported spawn');
        if (frames > 16000 || p.isBailing || ['dead', 'gameover'].includes(p.state)) assert.fail(where());
        const here = drive.locate(p.pos.toArray());
        for (const s of landmarks)
          if (!visits.has(s) && here.s >= s) visits.set(s, { ...here, height: p.pos.y, state: p.state });
        if (p.state === 'grind') {
          if (before !== 'grind') grinds++;
          const { s } = here;
          if (s > 1003 && s < 1146) {
            if (before !== 'grind') hookStart = s;
            hookEnd = s;
          }
        }
      }
      if (high || boxes)
        assert(hookStart >= 1003 && hookEnd - hookStart > 110, 'Broken grind through Regatta Row');
      return grinds;
    }

    function recovery() {
      function startAt(i) {
        p.respawn(course, true);
        course.activateCheckpoint(course.checkpoints[i - 1], 0, 0, 0, 'silent');
        p.respawn(course, false);
        course.update(0);
        previous = {};
        for (let n = 0; n < 10; n++) tick(course, {});
        assert(p.grounded, where());
      }
      function fall(sample) {
        const cp = course.activeCheckpoint;
        for (let n = 0; n < 360 && p.state !== 'dead'; n++) tick(course, sample);
        assert.equal(p.state, 'dead', where());
        for (let n = 0; n < 490 && (p.state === 'dead' || !p.grounded); n++) tick(course, {});
        for (let n = 0; n < 10; n++) tick(course, {});
        assert(p.grounded && cp === course.activeCheckpoint && p.pos.distanceTo(cp.spawnPos) < 0.4, where());
      }
      if (mode === 'restarts') {
        for (let i = 1; i <= course.checkpoints.length; i++) {
          startAt(i);
          // From the shutter checkpoint catch the winding truss at low entry speed.
          drive = harbourRider(entry.data, { grind: i === 8 });
          const next = course.checkpoints[i];
          runTo(next ? drive.locate(next.spawnPos.toArray()).s + 4 : Infinity);
          assert(next ? next.active : p.state === 'finished', 'Failed to leave checkpoint ' + i);
          if (i === 8)
            assert.equal(
              course.setPieces.bodies.filter(b => b.cue.by === 'runner' && b.cue.gone && b.phase === 'done')
                .length,
              6,
            );
        }
        return console.log('PASS all nine starts from rest');
      }
      for (const i of [1, 2, 8]) {
        startAt(i);
        fall({ moveX: -1, jumpHeld: true });
        drive = harbourRider(entry.data, { grind: false });
        runTo(distance() + 18);
      }
      startAt(5);
      for (const target of [1258, 1394]) {
        drive = harbourRider(entry.data, { lantern: true, grind: false });
        runTo(target);
        fall({ moveX: 1, moveY: 0.3, jumpHeld: true });
        assert.equal(p.hasCrystal, target === 1394);
      }
      drive = harbourRider(entry.data, { grind: false });
      runTo();
      assert(p.hasCrystal && p.state === 'finished', where());
      console.log('PASS recovery with five falls and both sides of the lighthouse pickup');
    }

    try {
      p.enterLevel(id);
      p.competitionMode = false;
      p.endlessDeaths = true;
      p.onTTFinish = seconds => {
        time = seconds;
      };
      p.respawn(course, true);
      course.setRunModesEnabled(true);
      course.update(0);
      scene.updateMatrixWorld(true);
      assert.equal(course.checkpoints.length, 9);
      if (mode === 'recovery' || mode === 'restarts') return recovery();
      const grinds = runTo();
      assert.equal(p.totalDeaths, 0);
      assert.equal(p.hasCrystal, options.lantern);
      // The upper garden goes over the skylight. The minute channel runs
      // behind the clock. The collector breaks both, as well as the lantern.
      assert.equal(course.breakableScenery.brokenCount, boxes ? 3 : outer ? 1 : 2);
      const bodies = course.setPieces.bodies;
      assert(
        bodies.filter(b => b.cue.by === 'runner').every(b => b.phase === 'done'),
        'Missed a runner cue',
      );
      const racks = bodies.filter(b => b.cue.by === 'blast' && drive.locate(b.cue.zone).s > 2300);
      assert.equal(racks.length, 2);
      assert.equal(racks.filter(b => b.phase === 'broken').length, boxes ? 2 : 0, 'Finish magazines');
      const onSpine = s => visits.get(s).state === 'grind';
      const loft = visits.get(1717);
      if (high || mode === 'keys') assert(onSpine(1717) && Math.abs(loft.offset) < 1, 'Lost the tension line');
      else if (outer) assert(loft.offset < -4, 'Missed the port eave');
      else assert(loft.offset > 2 && loft.state === 'ride', 'Missed the slip to the spring');
      if (high || boxes) assert(onSpine(2116), 'Lost the winding ridge');
      if (high) {
        assert(visits.get(495).offset < -25, 'Missed the garden canopy');
        assert(visits.get(1930).offset > 5 && onSpine(1930), 'Missed the folding sail');
        assert(visits.get(975).offset < -9 && visits.get(975).state === 'grind', 'Missed the gutter rail');
        assert(
          course.enemies.some(e => e.kind === 'railRider' && !e.alive),
          'Missed the rail opponent',
        );
      }
      if (outer) {
        assert(visits.get(618).offset < -7 && onSpine(618), 'Missed the steel lids');
        assert(visits.get(2116).offset < -9 && visits.get(2227).offset < -13, 'Missed the clock bypass');
        assert(
          visits.get(1082).offset > 8 && visits.get(1082).state === 'ride',
          'Missed the switch-operated sail',
        );
        assert(visits.get(1345).offset < -12, 'Missed the cold chute');
        assert(visits.get(1800).offset < -12, 'Missed the sail outside the long gable');
      }
      if (!options.grind) assert.equal(grinds, 0);
      if (trial) assert(time > 0 && time <= entry.data.medalTimes.gold, 'Missed the clock or gold time');
      else
        assert(
          course.checkpoints.every(cp => cp.active),
          'Missed checkpoint ' + course.checkpoints.flatMap((cp, i) => (cp.active ? [] : [i + 1])).join(', '),
        );
      if (boxes) {
        assert(visits.get(117).height > 97, 'Missed the chimney spring');
        assert(visits.get(495).height < 77, 'Missed the winter garden');
        assert(visits.get(1367).offset > 30 && visits.get(1747).height > 54, 'Missed the lantern or spring');
        assert(
          bodies.every(b => b.phase === 'done' || b.phase === 'broken'),
          'Toll bar still in place',
        );
        assert.equal(course.enemies.filter(e => e.kind === 'carrier').length, 3);
        const missed = course.crates
          .filter(c =>
            c.bang || c.nitroBang ? !c.bangUsed : c.alive && (!c.metal || c.strapped) && !c.metalBounce,
          )
          .map(c => Math.round(drive.locate(c.mesh.position.toArray()).s));
        assert.deepEqual(missed, [], 'Switches or boxes left at ' + missed.join(', ') + ' m');
        assert.equal(p.cratesBroken, course.totalCrates - course.bonusCrateTotal);
        assert.equal(p.bonusCrates, withBonus ? course.bonusCrateTotal : 0);
      }
      assert.equal(p.gemEarned, withBonus, 'Box gem at the finish pad');
      console.log(
        'PASS',
        mode,
        JSON.stringify({
          seconds: +(frames * dt).toFixed(2),
          trial: +time.toFixed(2),
          grinds,
          boxes: p.cratesBroken,
          bonus: p.bonusCrates,
          bonusSeconds: +(bonusFrames * dt).toFixed(2),
          gem: p.gemEarned,
          crystal: p.hasCrystal,
          state: p.state,
        }),
      );
    } finally {
      course.dispose();
    }
  },
  { animationScheme: 'D', levelEntry: { id: 'start', name: start.name, data: start } },
);
