// node tools/hogsworth-harbour-greybox/bonus-contacts.mjs
// Isolate contacts that the clean collection route in play.mjs boxes avoids.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { normalizeGameInput } from '../blockworks-runner.mjs';
import { withSkateRuntime } from '../jungle-cup-harness.mjs';

const id = 'bonus-hogsworth-harbour-greybox';
const path = new URL('../../src/levels/hogsworth-harbour-greybox-bonus.json', import.meta.url);
const data = JSON.parse(await readFile(path, 'utf8'));
const levelEntry = { id, name: data.name, data };

await withSkateRuntime(({ THREE, player: p, level: l, CONST }) => {
  p.enterLevel(id);
  p.competitionMode = false;
  // The two signal faces stand behind the lane. Only the sail spans it.
  const inLane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -data.spawn[2]);
  const visible = l.outlinedSurfaces.filter(s => !s.component.invisible);
  const crossesLane = s => new THREE.Box3().setFromObject(s.mesh).intersectsPlane(inLane);
  const sail = visible.filter(crossesLane);
  const [up, diagonal] = visible.filter(s => !crossesLane(s)).sort((a, b) => a.mesh.position.x - b.mesh.position.x);
  assert.ok(up && diagonal, 'Missing spring signals');
  const surface = sail.find(s => !s.component.solidSides);
  assert.ok(surface, 'Missing topsail deck');
  const deck = new THREE.Box3().setFromObject(surface.mesh);
  const lip = deck.min.x, landing = deck.min.y;
  const bottom = Math.min(...sail.map(s => new THREE.Box3().setFromObject(s.mesh).min.y));
  let previous;
  function reset(x, y, open = true) {
    previous = {};
    p.respawn(l, true, false, { position: new THREE.Vector3(x, y, 0) });
    if (open) {
      for (const b of l.crates) if (b.bang) l.triggerBang(b);
    }
    l.update(0);
    l.root.updateMatrixWorld(true);
    assert.ok(l.outlinedSurfaces.every(s => s.active === open));
  }
  function tick(sample = {}) {
    const input = normalizeGameInput(sample, previous);
    p.beginFixedStep();
    p.step(CONST.fixedStep, input, l);
    l.update(CONST.fixedStep);
    p.flushLevelCrateRewards(l);
    p.commitRenderStep(l);
    input.consumeEdges();
    previous = input;
    assert.notEqual(p.state, 'dead');
  }

  // The last spring can launch into the front edge below grabbing height.
  // The posed head reaches higher than the short movement collider.
  for (const open of [false, true]) {
    reset(lip - 1.1, bottom - 2.5, open);
    if (!open) {
      // Starting the belt should light only the straight jump. The sail and
      // its diagonal signal wait for the overhead blast.
      const winch = l.crates.find(b => b.bang && b.mesh.position.y < landing);
      l.triggerBang(winch);
      l.update(0);
      assert.ok(up.active && !diagonal.active && sail.every(s => !s.active), 'Wrong signal at the winch');
    }
    p.state = 'air';
    p.grounded = false;
    p.walkVelocity.set(9, 0, 0);
    p.vVel = 10;
    let crossed = false;
    for (let i = 0; i < 18 && p.state === 'air'; i++) {
      tick({ moveX: 1 });
      if (p.pos.x > lip && p.pos.y < landing && p.interactionBoundsDiagnostics.max[1] > bottom) {
        crossed = true;
      }
    }
    assert.equal(crossed, !open, open ? 'Passed through the sail edge' : 'Blocked by the outline');
  }

  // A jump under the landing should still pass freely along the quay.
  for (const direction of [1, -1]) {
    reset(lip - direction * 5, .1);
    let peak = 0;
    for (let i = 0; i < 100; i++) {
      tick({ moveX: i < 32 ? 0 : direction, jumpHeld: (i >= 6 && i < 32) || i === 56, spinHeld: i >= 58 });
      peak = Math.max(peak, p.pos.y);
      assert.ok(p.interactionBoundsDiagnostics.max[1] < bottom, 'Jump reached the sail from below');
    }
    assert.ok(peak > 4 && (p.pos.x - lip) * direction > 0, 'Could not jump under the sail');
    assert.equal(p.cratesBroken, 0);
    assert.ok(!l.crates.some(b => b.nitroBang && b.bangUsed));
  }

  for (const board of [false, true]) {
    reset(lip + .75, landing + .54);
    p.state = 'air';
    p.grounded = false;
    p.freeSkate = p.airFromSkate = board;
    p.vVel = -42;
    for (let i = 0; i < 5; i++) {
      tick();
      assert.ok(p.pos.y >= landing - .01, 'Fell through the sail');
    }
    assert.ok(p.grounded && p.groundHit?.mesh === surface.mesh, 'Missed the solid landing');
  }
  console.log('PASS Storm Parlour signals, outline, glancing impact, lower jumps and high-speed landings');
}, { levelEntry, animationScheme: 'D' });
