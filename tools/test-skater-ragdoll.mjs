import assert from 'node:assert/strict';
import { withSkateRuntime, makeInput } from './jungle-cup-harness.mjs';

await withSkateRuntime(async ({ THREE, server, Player, Level, CONST }) => {
  const { BailTrial, yard, yardTrials } = await server.ssrLoadModule('/src/bailLab/trials.ts');
  const scene = new THREE.Scene(),
    level = new Level(scene, { id: 'bail-yard', name: yard.name, data: yard });
  const p = new Player(scene),
    trial = new BailTrial(p, level, 'rear');
  const input = makeInput({ inventoryHeld: true });
  p.rawInput = input;
  const rows = [];
  const costs = [];
  const { SkaterRagdollRig } = await server.ssrLoadModule('/src/character/skaterRagdollRig.ts');
  const simulate = SkaterRagdollRig.prototype.simulate;
  SkaterRagdollRig.prototype.simulate = function (...args) {
    const start = performance.now();
    const out = simulate.apply(this, args);
    costs.push(performance.now() - start);
    return out;
  };
  for (const physics of ['classic', 'active'])
    for (const name of Object.keys(yardTrials).filter((k) => k !== 'free')) {
      p.bailPhysics = physics;
      trial.reset(name);
      input.moveY = name === 'drop' ? 1 : 0;
      let begin = -1,
        finish = -1,
        active = false,
        deck = false,
        atImpact = 0;
      let contacts = [],
        lastHeight = 0,
        maxHeight = 0,
        biggestStep = 0;
      let releaseSpeed = null,
        exitY = null;
      let lastContact = -1,
        recovery = -1,
        releaseX = 0,
        releaseZ = 0,
        parts = 0,
        joints = 0;
      const trajectory = [],
        states = new Set();
      const ankle = new THREE.Vector3(),
        old = new THREE.Vector3();
      const hip = new THREE.Vector3(), lastHip = new THREE.Vector3();
      const shoulder = new THREE.Vector3(), other = new THREE.Vector3();
      let peakAirInclination = 0, riseTravel = 0, halfSecondLean = 0, tippedAt = -1;
      const riseStart = new THREE.Vector3();
      let lastStairHeight;
      for (let frame = 0; frame < 420; frame++) {
        trial.tick(CONST.fixedStep, input);
        const pos = p.pos;
        assert.ok(Number.isFinite(pos.x + pos.y + pos.z), JSON.stringify([physics, name, frame]));
        if (physics === 'active' && (p.isBailing || begin >= 0)) {
          const bones = p.ragdollPoseJoints();
          bones[8].getWorldPosition(hip).lerp(bones[11].getWorldPosition(other), .5);
          if (begin >= 0 && (!p.isBailing || p.bailRecoverT >= 0)) {
            assert.ok(hip.distanceTo(lastHip) < .6, 'Visible pelvis jumped during recovery: ' + name);
          }
          lastHip.copy(hip);
          if (begin >= 0 && (name === 'flick' && frame - begin < 74 || name === 'rolling' && frame - begin <= 60)) {
            bones[2].getWorldPosition(shoulder).lerp(bones[5].getWorldPosition(other), .5);
            shoulder.sub(hip).normalize();
            const angle = Math.acos(THREE.MathUtils.clamp(shoulder.y, -1, 1));
            if (name === 'rolling') {
              if (frame - begin === 30) halfSecondLean = angle;
              if (tippedAt < 0 && angle > THREE.MathUtils.degToRad(64)) tippedAt = frame - begin;
            } else peakAirInclination = Math.max(peakAirInclination, angle);
          }
          if (p.isBailing && p.bailRecoverT >= 0 && recovery < 0) riseStart.copy(pos);
          if (recovery >= 0) riseTravel = Math.hypot(pos.x - riseStart.x, pos.z - riseStart.z);
        }
        if (p.isBailing) {
          p.ankleR.getWorldPosition(ankle);
          if (begin < 0) {
            begin = frame;
            releaseX = pos.x;
            releaseZ = pos.z;
            atImpact = p.speed;
            old.copy(ankle);
          }
          biggestStep = Math.max(biggestStep, ankle.distanceTo(old));
          old.copy(ankle);
          active ||= !!p.articulated?.active;
          deck ||= p.ragdollDiagnostics.deckLoose;
          if (p.looseBoard && releaseSpeed === null) {
            releaseSpeed = p.looseBoard.velocity.dot(p.axisF);
          }
          if (name === 'drop' && exitY === null && p.ragImpacts) exitY = p.vVel;
          if (active) {
            const body = p.articulated.body;
            assert.ok(body.points.every(Number.isFinite));
            if (name === 'stairs' && p.ragActive) {
              if (lastStairHeight !== undefined)
                assert.ok(lastStairHeight - body.center.y < .16, 'Rider dropped a tread height in a single tick');
              lastStairHeight = body.center.y;
            }
            parts = body.world.bodies.filter((b) => b.mass > 0).length;
            joints = body.world.constraints.length;
            states.add(body.behavior.state);
            if (recovery < 0 && p.bailRecoverT >= 0) recovery = frame - begin;
            const elapsed = frame - begin;
            if (elapsed % 15 === 0 && elapsed <= 90)
              trajectory.push({
                frame: elapsed,
                height: body.center.y,
                travel: Math.hypot(pos.x - releaseX, pos.z - releaseZ),
                speed: Math.hypot(body.velocity.x, body.velocity.z),
              });

            contacts = p.bailContactOrder.slice();
            lastContact = -1;
            for (const id of body.contactOrder) {
              assert.ok(body.contactTimes[id] >= lastContact);
              lastContact = body.contactTimes[id];
            }
            for (let i = 1; i < body.points.length; i += 3)
              maxHeight = Math.max(maxHeight, body.points[i] - pos.y);
          }
          lastHeight = pos.y;
        } else if (begin >= 0) {
          finish = frame;
          break;
        }
      }
      rows.push({
        physics,
        name,
        begin,
        finish,
        ticks: finish - begin,
        active,
        deck,
        contacts,
        atImpact,
        lastHeight,
        maxHeight,
        biggestStep,
        releaseSpeed,
        exitY,
        recovery,
        trajectory,
        parts,
        joints,
        states: [...states],
        peakAirInclination,
        halfSecondLean,
        tippedAt,
        riseTravel,
      });
    }
  console.table(
    rows.map(({ physics, name, begin, ticks, active, deck, contacts, biggestStep }) => ({
      physics,
      name,
      begin,
      ticks,
      active,
      deck,
      first: contacts.slice(0, 3).join(', '),
      maxDisplacement: biggestStep.toFixed(2),
    })),
  );
  for (const row of rows) {
    assert.ok(row.begin >= 0 && row.finish > row.begin && row.ticks < 240, JSON.stringify(row));
    if (row.physics === 'active' && row.name !== 'runout') {
      assert.ok(row.active && row.contacts.length > 0 && row.maxHeight < 4, JSON.stringify(row));
      assert.equal(row.deck, row.name !== 'drop', JSON.stringify(row));
    }
  }
  for (const name of ['rear', 'nose']) {
    const [classic, active] = rows.filter((r) => r.name === name);
    assert.equal(active.begin, classic.begin);
    assert.ok(
      // (the get-up off the floor is hands down, a press, feet in under him and up: about a second,
      // where the lever from lying to standing it replaced took under half of one)
      active.recovery > 15 && active.ticks - active.recovery >= 15 && active.ticks < 195,
      'The manual must complete its fall and supported rise: ' + JSON.stringify(active),
    );
    assert.ok(active.parts >= 15 && active.joints === active.parts - 1);
  }
  const result = (name) => rows.find((r) => r.name === name && r.physics === 'active');
  const roll = result('rolling'),
    air = result('flick');
  assert.ok(
    roll.contacts[0].endsWith('foot') &&
      roll.contacts.some((p) => p.includes('knee')) &&
      roll.contacts.some((p) => p.includes('hand')),
    JSON.stringify(roll),
  );
  const half = roll.trajectory.find((p) => p.frame === 30);
  assert.ok(
    half.travel > 1.65 && half.speed > 1.2 && half.height < roll.trajectory[0].height * 0.65,
    JSON.stringify(roll),
  );
  // His hips no longer fold backwards, so his legs cannot trail far behind his trunk as it goes
  // over: it tips a little later than it did, and when depends on the stance he is released in.
  // That fall is one that the smallest difference at release sends a different way (the same
  // release taken after the other trials here, whose leftovers move with any change to them, has
  // run from 26 to 59 ticks). So it is held over a spread of starting moments, from a rider who
  // has done nothing else, and not for one of them: he always goes over, nearly always soon, and
  // has never gone on round by 0.5 s. (27 to 84 degrees at 0.5 s over twenty-four starting
  // moments; past 64 by 0.43 to 0.78 s.)
  {
    const fresh = new Player(scene), stage = new BailTrial(fresh, level, 'free');
    const calm = makeInput({ inventoryHeld: true });
    fresh.rawInput = calm; fresh.bailPhysics = 'active';
    const hips = new THREE.Vector3(), chest = new THREE.Vector3(), side = new THREE.Vector3();
    const spread = [];
    for (const idle of [0, 5, 11, 17, 23, 31, 43, 59, 71, 97, 131, 167]) {
      stage.reset('free');
      for (let i = 0; i < idle; i++) stage.tick(CONST.fixedStep, calm);
      stage.reset('rolling');
      let begin = -1, tipped = -1, half = 0;
      for (let frame = 0; frame < 120; frame++) {
        stage.tick(CONST.fixedStep, calm);
        if (fresh.isBailing && begin < 0) begin = frame;
        if (begin < 0 || frame - begin > 75) continue;
        const bones = fresh.ragdollPoseJoints();
        bones[8].getWorldPosition(hips).lerp(bones[11].getWorldPosition(side), .5);
        bones[2].getWorldPosition(chest).lerp(bones[5].getWorldPosition(side), .5);
        const angle = Math.acos(THREE.MathUtils.clamp(chest.sub(hips).normalize().y, -1, 1));
        if (frame - begin === 30) half = angle;
        if (tipped < 0 && angle > THREE.MathUtils.degToRad(64)) tipped = frame - begin;
      }
      spread.push({ idle, tipped, half: Math.round(THREE.MathUtils.radToDeg(half)) });
    }
    const soon = spread.filter((r) => r.tipped >= 0 && r.tipped <= 50).length;
    assert.ok(spread.every((r) => r.tipped >= 0 && r.tipped <= 75), 'Rolling shoulders and hips must always tip over within 1.25 s: ' + JSON.stringify(spread));
    assert.ok(soon >= spread.length - 2, `Rolling shoulders and hips must nearly always tip over within 0.83 s (${soon} of ${spread.length}): ` + JSON.stringify(spread));
    assert.ok(spread.every((r) => r.half < 110), 'The rolling trunk must not have gone on round by 0.5 s: ' + JSON.stringify(spread));
    stage.reset('free');
    fresh.group.removeFromParent();
  }
  assert.ok(roll.recovery > 30 && roll.states.includes('roll'), JSON.stringify(roll));
  assert.ok(roll.riseTravel < .4, 'Neutral get-up accelerated across the floor: ' + roll.riseTravel);
  assert.ok(air.peakAirInclination > Math.PI * .76, 'The measured airborne release lost its backward rotation');
  assert.ok(
    air.states.includes('flight') &&
      air.recovery > 45 &&
      air.trajectory.some((sample) => sample.height > air.trajectory[0].height + 0.45),
    JSON.stringify(air),
  );
  console.log('Rolling release', JSON.stringify(roll.trajectory), 'rise', roll.recovery);
  console.log('Airborne flip', JSON.stringify(air.trajectory), 'rise', air.recovery);
  assert.ok(result('rear').releaseSpeed > result('rear').atImpact, 'rear slip sends the deck down the line');
  assert.ok(result('nose').releaseSpeed < result('nose').atImpact, 'nose slip leaves the deck behind');
  assert.ok(
    result('rail').releaseSpeed < result('rail').atImpact * 0.6,
    'crossbar catches the travelling board',
  );
  assert.ok(result('rear').biggestStep < 0.5 && result('nose').biggestStep < 0.5, 'manual sole teleported');
  assert.ok(
    result('drop')
      .contacts.slice(0, 2)
      .every((part) => part.endsWith('foot')),
  );
  assert.ok(
    result('drop').exitY !== null && result('drop').exitY < 2,
    'feet-first impact launched the rider',
  );
  // A fling is a throw: he goes up off the ground, comes down on it, and nothing of his get-up begins before he has.
  // (It used to be held to last longer than a slip off the tail. Both run for about two and a half seconds, and
  // which is the longer turns on how each happens to come to rest: 205 ticks against 143 in this order of
  // incidents and 159 against 150 in another, from one and the same build.)
  const fling = result('fling');
  assert.ok(
    fling.contacts.length > 0 && Math.max(...fling.trajectory.map((sample) => sample.height)) > 3 && fling.recovery > 55,
    'a fling throws him up, and he has landed before he gets up: ' + JSON.stringify({ recovery: fling.recovery, trajectory: fling.trajectory }),
  );
  assert.equal(result('runout').active, false);
  // The render shortcut must clear the appearance layer before reapplying
  // physical strain, including consecutive bails without a character reload.
  const legs = [];
  for (let repeat = 0; repeat < 2; repeat++) {
    trial.reset('rolling');
    input.moveY = 0;
    // (measured once he is up and settled: how long a fall takes is not the same twice, and partway through getting
    // up his segments are still being given back the lengths he stands with)
    for (let frame = 0; frame < 420 && (frame < 180 || p.isBailing || p.bailRiseAge >= 0); frame++)
      trial.tick(CONST.fixedStep, input);
    assert.ok(!p.isBailing && p.bailRiseAge < 0, 'A rolling release was not over and settled in seven seconds');
    legs.push([p.kneeR.position.length(), p.ankleR.position.length()]);
  }
  assert.ok(
    legs[0].every((length, i) => Math.abs(length - legs[1][i]) < 0.015),
    'A repeated bail changed the rig proportions: ' + JSON.stringify(legs),
  );
  trial.reset('free');
  input.moveY = 0;
  p.bail(true, 6, 'contact', 6);
  assert.ok(p.isBailing);
  for (let frame = 0; frame < 240; frame++) {
    trial.tick(CONST.fixedStep, input);
    assert.ok(p.freeSkate && p.boardG.visible && !p.ragdollDiagnostics.deckLoose, 'Masked fall lost its deck');
  }
  assert.ok(!p.isBailing);
  costs.sort((a, b) => a - b);
  console.log('Articulated simulation and surface sampling per tick', {
    samples: costs.length,
    medianMs: costs[Math.floor(costs.length * 0.5)].toFixed(3),
    p95Ms: costs[Math.floor(costs.length * 0.95)].toFixed(3),
  });
  SkaterRagdollRig.prototype.simulate = simulate;
  level.dispose();
});
