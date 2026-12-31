// A skater sliding off the deck can turn feet down while the lip is still
// in reach. Drive the same per-tick body readings as a recorded wipeout so
// changes to the release animation cannot decide which way he falls.
import assert from 'node:assert/strict';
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

await withBlockworksRuntime(async ({ p, l, tick, stepFor, server, THREE }) => {
  const { GEOMETRY_POLICY, setGeometryReplayPolicy } = await server.ssrLoadModule('/src/footMovementPolicy.ts');
  const pose = () => [p.spineG, p.headM, p.wristL, p.wristR].map(joint => joint.getWorldPosition(new THREE.Vector3()));
  const motion = (before, after) => Math.max(...after.map((point, i) => point.distanceTo(before[i])));
  function tumble({ upright = 1, speed = 3, policy = GEOMETRY_POLICY, grabs = true, grindHeld = false, airborne = false } = {}) {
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
      const replayBail = { vx: 0, vz: -speed, upright: p.pos.y < -.5 ? upright : -.5,
        pinned: false, ready: false, canPush: false, perched: false };
      previous = pose();
      tick({ replayBail, grindHeld });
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
  console.log('PASS feet-first bail settles into grip until a fresh climb, other tumbles and old takes retain their outcomes');
}, { source: () => level, levelId: 'bail-ledge' });
