// A skater sliding off the deck can turn feet down while the lip is still
// in reach. Drive the same per-tick body readings as a recorded wipeout so
// changes to the release animation cannot decide which way he falls.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { withBlockworksRuntime } from './blockworks-runner.mjs';

const level = {
  v: 1, name: 'Tumble off a deck', spawn: [0, .1, .1], killY: -15,
  components: [
    { t: 'platform', p: [0, -2, 5], s: [12, 4, 10] },
    { t: 'platform', p: [0, -7.5, -5], s: [12, 1, 10] },
    { t: 'gate', p: [0, 0, 9] },
    { t: 'camnode', p: [0, 0, 10] }, { t: 'camnode', p: [0, 0, -10] },
  ],
};

await withBlockworksRuntime(async ({ p, l, tick, stepFor, server, THREE, dt }) => {
  const { GEOMETRY_POLICY, setGeometryReplayPolicy } = await server.ssrLoadModule('/src/footMovementPolicy.ts');
  const { RigBinding, createPlayerStarterAnimationSuite } = await server.ssrLoadModule('/src/animation/index.ts');
  const rig = RigBinding.fromSculptRuntime(p.animationRig.root).definition;
  const hips = p.animationRig.jointsById.get('hips').node;
  const hipY = () => hips.getWorldPosition(new THREE.Vector3()).y;
  const pose = () => [p.spineG, p.headM, p.wristL, p.wristR].map(joint => joint.getWorldPosition(new THREE.Vector3()));
  const motion = (before, after) => Math.max(...after.map((point, i) => point.distanceTo(before[i])));
  function tumble({ upright = 1, speed = 3, policy = GEOMETRY_POLICY, grabs = true, grindHeld = false, airborne = false, low = false } = {}) {
    setGeometryReplayPolicy(policy);
    l.ledgeGrabs = grabs;
    p.respawn(l, true);
    for (let i = 0; i < 5; i++) tick({});
    assert.ok(p.grounded);
    p.freeSkate = true;
    p.speed = speed;
    if (airborne) {
      // Start beside the same wall without sliding off its top.
      p.pos.set(0, -.6, -.54);
      p.prevPos.copy(p.pos);
      p.vVel = -4;
      p.state = 'air';
      p.grounded = false;
    }
    p.bail(speed, 'contact');
    const board = p.looseBoard;
    assert.ok(board && p.isBailing);
    let previous;
    for (let i = 0; i < 40 && p.state !== 'hang' && p.pos.y > -3; i++) {
      const replayBail = { vx: 0, vz: -speed, upright: !low && p.pos.y < -.5 ? upright : -.5,
        pinned: false, ready: false, canPush: false, perched: false };
      previous = pose();
      tick({ replayBail, grindHeld });
      if (low && p.bailDropY !== null && p.pos.y < p.bailDropY - .7) {
        // A tumble can leave the solved body far below the controller.
        // Lower just the picture, then let the real detector take the lip.
        p.offsetBailSkin(p.riderG, false, 0, p.bailDropY - 2.5 - hipY(), 0);
        previous = pose();
        p.bailFeedback.upright = upright;
        assert.ok(p.tryLedgeGrabMesh(l));
        p.finishVisualStep(p.rawInput, 0);
        p.commitRenderStep(l);
      }
    }
    if (p.state !== 'hang') {
      assert.ok(p.pos.y < -3 && p.isBailing && p.articulated.active, 'a miss must leave the fall live');
      return false;
    }
    assert.ok(!p.isBailing && !p.articulated.active && !p.ragActive && !p.freeSkate);
    assert.equal(p.invulnTimer, 0);
    assert.equal(p.looseBoard, board);
    assert.ok(p.ledgeNormal.z < -.9 && Math.abs(p.ledgeLip) < .01);
    if (policy === GEOMETRY_POLICY) {
      // Include the last rendered tumble. Starting at the first hanging
      // frame would miss a metre-long snap of the wrists at the handoff.
      const shift = motion(previous, pose());
      assert.ok(shift < .26, `ragdoll snapped into the catch by ${shift} m`);
    }
    return true;
  }

  // The camera faces -Z, so pulling back reaches the deck behind him.
  const toward = { moveY: -1 }, jump = { jumpHeld: true };
  for (const held of [toward, jump]) {
    assert.equal(tumble(), true, 'feet down, still moving away from the edge');
    let previous = pose();
    for (let i = 0; i < 90; i++) {
      // Mash while the body settles, then keep one input through the end
      // of the catch and past the ordinary ledge's hold-to-climb delay.
      tick(i < 15 ? { jumpHeld: i % 4 === 0, spinHeld: i % 4 === 2 } : held);
      assert.ok(p.state === 'hang' && p.ledgePhase === 'grip' && !p.ledgeClimbQueued,
        `recovery input moved him out of grip at tick ${i}`);
      assert.ok(!p.spinning, 'a recovery press became an attack');
      const now = pose(), shift = motion(previous, now);
      assert.ok(shift < (i < 32 ? .3 : .08), `unstable grip at tick ${i}: ${shift} m`);
      previous = now;
    }
    tick({});
    tick(held);
    assert.equal(p.ledgePhase, 'climb', 'fresh input did not start a pull-up');
    stepFor(60);
    assert.ok(p.grounded && !p.isBailing && !p.freeSkate && p.pos.z > 0 && Math.abs(p.pos.y) < .01,
      'the grab must allow a normal climb back onto the deck');
  }

  assert.equal(tumble(), true);
  stepFor(60, toward);
  tick({ ...toward, ...jump });
  assert.equal(p.ledgePhase, 'climb', 'a fresh jump still works while the old direction is held');

  assert.equal(tumble({ policy: 20 }), true);
  tick(jump);
  assert.ok(p.ledgeClimbQueued, 'policy 20 buffered a jump during the catch');
  stepFor(12);
  assert.equal(p.ledgePhase, 'climb', 'older recordings keep their early climb');
  assert.equal(tumble({ upright: -.9 }), false, 'head first');
  assert.equal(tumble({ upright: 0 }), false, 'sideways');
  assert.equal(tumble({ airborne: true, speed: 0 }), false, 'already airborne when the bail started');
  assert.equal(tumble({ speed: 14 }), false, 'out of reach');
  assert.equal(tumble({ grabs: false }), false, 'disabled ledges');
  assert.equal(tumble({ grindHeld: true }), false, 'grind intent');
  assert.equal(tumble({ policy: 19 }), false, 'older recordings keep the fall');
  setGeometryReplayPolicy(GEOMETRY_POLICY);

  // Exercise the shipped D hang and its actual grip sockets on the same deck.
  const { gameplayAnimationDocument } = await server.ssrLoadModule('/src/gameplayAnimationScheme.ts');
  const { JAK_DIRECT_PHYSICS } = await server.ssrLoadModule('/src/animation/jakDirectMotion.ts');
  const { createCharacterAnimationRuntime } = await server.ssrLoadModule('/src/characterAnimationRuntime.ts');
  const bank = JSON.parse(gunzipSync(await readFile(new URL('../public/motion-study/jak/motion.json.gz', import.meta.url))));
  const runtime = createCharacterAnimationRuntime(p, gameplayAnimationDocument(createPlayerStarterAnimationSuite(rig), rig, bank));
  p.onFootJumpStudy = { ...JAK_DIRECT_PHYSICS, flip: true };
  assert.equal(tumble(), true);
  assert.equal(p.bailLedgeReach, null, 'the short catch should not get a second launch');
  assert.equal(tumble({ low: true }), true);
  assert.ok(p.bailLedgeReach, 'low catch did not plan a reach');
  const soles = ['left', 'right'].map(side => p.riderG.getObjectByName('socket-foot-' + side));
  const plants = [0, 0];
  const gloves = [p.gloveLeft.gripSocket, p.gloveRight.gripSocket];
  const targets = [p.ledgeHands.left.clone(), p.ledgeHands.right.clone()];
  const heights = [], contacts = [null, null];
  const duration = Math.ceil(p.handoverSeconds / dt);
  for (let frame = 0; frame <= duration + 6; frame++) {
    if (frame) tick();
    assert.ok(p.state === 'hang' && p.ledgePhase === 'grip');
    heights.push(hipY());
    if (contacts.every(time => time === null)) soles.forEach((sole, side) => {
      // The vertical front face of this deck is at z = 0.
      const z = sole.getWorldPosition(new THREE.Vector3()).z;
      if (z >= -.05 && z <= 0) plants[side]++;
    });
    gloves.forEach((glove, hand) => {
      const distance = glove.getWorldPosition(new THREE.Vector3()).distanceTo(targets[hand]);
      assert.ok(Number.isFinite(distance));
      if (distance < .01) contacts[hand] ??= frame;
      if (contacts[hand] !== null) assert.ok(distance < .025, `hand ${hand} slipped by ${distance} m at ${frame}`);
    });
  }
  assert.ok(Math.max(...plants) >= 2, 'the shoe must brace against the wall before the hands catch');
  assert.ok(contacts.every(frame => frame !== null && frame < duration), 'both hands must plant before the settle ends');
  const first = Math.min(...contacts), second = Math.max(...contacts);
  assert.ok(first < second, 'the trailing glove must arrive after the first');
  const low = Math.min(...heights.slice(0, first));
  assert.ok(low < heights[0] - .08 && heights[first] > low + .5, 'missing low gather or upward drive');
  // After the push peaks, stretching the second arm must not accelerate
  // the pelvis again. The rebound should be smaller than the weight drop.
  const rise = heights.slice(heights.indexOf(low), second + 1);
  const steps = rise.slice(1).map((y, i) => y - rise[i]);
  for (let i = steps.indexOf(Math.max(...steps)) + 1; i < steps.length; i++)
    assert.ok(steps[i] <= steps[i - 1] + .005, 'a second impulse interrupted the reach');
  const sag = Math.min(...heights.slice(second, duration + 1));
  assert.ok(heights[second] > sag + .06, 'the arms did not give under load');
  assert.ok(heights[duration] > sag + .01 && heights[duration] < heights[second], 'missing damped rebound');
  runtime.dispose();
  console.log('PASS short and low catches settle into grip until a fresh climb, other tumbles and old takes retain their outcomes');
}, { source: () => level, levelId: 'bail-ledge' });
