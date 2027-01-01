// Practice starts in the actual bonus. The full board pilot stays input-only.
import assert from 'node:assert/strict';
import { withGates } from './ancient-gates-runner.mjs';

await withGates(({ p, l, THREE, tick, stepFor }) => {
  const pipe = l.halfpipes[0];
  const lip = pipe.cross - pipe.lipXOf(-1);
  function start(x, y, direction) {
    p.respawn(l, true, false, {
      position: new THREE.Vector3(x, y, 0), heading: new THREE.Vector3(direction, 0, 0),
    });
  }

  function runUp(moveX, jump = false) {
    start(pipe.cross + (jump ? 1 : 0), pipe.yBottom + .08, moveX);
    stepFor(36, { grabHeld: true }); // Brake to a stop and step off.
    stepFor(12);
    assert.ok(p.grounded && !p.freeSkate);
    const clips = new Set(), beats = new Set();
    let jumpStart;
    for (let frame = 0; frame < 300; frame++) {
      if (jump && p.pos.x < lip + 3.3) jumpStart ??= frame;
      tick({ moveX, jumpHeld: jumpStart !== undefined && frame - jumpStart < 18 });
      if (p.state === 'hang') {
        clips.add(p.animationClipHint);
        if (p.vertRun) beats.add(p.vertRun.frame.beat);
        else assert.ok(p.ledgeOnVert, 'The jump must catch the pipe lip');
      } else if (clips.size && p.grounded) break;
    }
    assert.ok(p.grounded && !p.freeSkate, 'Recover on foot');
    return { clips: [...clips], beats: [...beats] };
  }

  // The opening bowl has a usable deck behind one lip and a spine at the other.
  assert.deepEqual(runUp(-1).clips, ['player.vert-climb']);
  assert.ok(p.pos.x < lip);
  const miss = runUp(1);
  assert.deepEqual(miss.clips, ['player.vert-miss']);
  assert.ok(miss.beats.includes('slide') && miss.beats.includes('tumble') && miss.beats.includes('rise'));
  assert.ok(Math.abs(p.pos.y - pipe.yBottom) < .1);
  assert.deepEqual(runUp(-1, true).clips, ['player.hang', 'player.climb']);
  assert.ok(p.pos.x < lip);

  // A late board pop reaches the underside just inside the near edge.
  const shelves = l.captureData().components.filter(c => c.nm === 'Reliquary balcony');
  assert.ok(shelves.length);
  for (const { p: center, s: size } of shelves) {
    const ceiling = center[1] - size[1] / 2;
    start(center[0] - size[0] / 2 + .5, ceiling - 2.1, 1);
    p.state = 'air';
    p.grounded = false;
    p.airFromSkate = p.freeSkate = p.airMomentum = true;
    p.airGrav = 'board';
    p.vVel = 28;
    for (let i = 0; i < 8 && p.vVel > 0; i++) {
      tick();
      assert.notEqual(p.state, 'hang');
      assert.ok(p.pos.y + 2 * p.hitboxHalf.y <= ceiling + .005, 'Stay below the solid balcony');
    }
    assert.ok(p.vVel <= 0);
  }
  console.log('PASS on-foot climb, miss and recovery, jump catch and climb, and balcony undersides');
}, { bonus: true });
