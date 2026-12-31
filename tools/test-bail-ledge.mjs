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

await withBlockworksRuntime(async ({ p, l, tick, server }) => {
  const { GEOMETRY_POLICY, setGeometryReplayPolicy } = await server.ssrLoadModule('/src/footMovementPolicy.ts');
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
    for (let i = 0; i < 40 && p.state !== 'hang' && p.pos.y > -3; i++) {
      const replayBail = { vx: 0, vz: -speed, upright: p.pos.y < -.5 ? upright : -.5,
        pinned: false, ready: false, canPush: false, perched: false };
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
    for (let i = 0; i < 16; i++) tick({});
    assert.equal(p.state, 'hang');
    tick({ jumpHeld: true });
    for (let i = 0; i < 60; i++) tick({});
    assert.ok(p.grounded && !p.isBailing && !p.freeSkate && p.pos.z > 0 && Math.abs(p.pos.y) < .01,
      'the grab must allow a normal climb back onto the deck');
    return true;
  }

  assert.equal(tumble(), true, 'feet down, still moving away from the edge');
  assert.equal(tumble({ upright: -.9 }), false, 'head first');
  assert.equal(tumble({ upright: 0 }), false, 'sideways');
  assert.equal(tumble({ airborne: true, speed: 0 }), false, 'already airborne when the bail started');
  assert.equal(tumble({ speed: 14 }), false, 'out of reach');
  assert.equal(tumble({ grabs: false }), false, 'disabled ledges');
  assert.equal(tumble({ grindHeld: true }), false, 'grind intent');
  assert.equal(tumble({ policy: 19 }), false, 'older recordings keep the fall');
  setGeometryReplayPolicy(GEOMETRY_POLICY);
  console.log('PASS feet-first bail catches and climbs, other tumbles and older takes keep falling');
}, { source: () => level, levelId: 'bail-ledge' });
