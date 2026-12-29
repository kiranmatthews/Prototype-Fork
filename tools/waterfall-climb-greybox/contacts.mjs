import assert from 'node:assert/strict';
import { CROWN, FALLS, FOUNTAIN, UPPER, frame, place, project } from './course.mjs';

// Start a few ticks before each contact on the actual course. There is no
// input adjustment or placement between a catch and its landing or launch.
export async function checkContacts({ p, l, THREE, tick, stepFor, dt, server }) {
  function start(s, y, u, clock = 0) {
    const position = new THREE.Vector3(...place(s, y, u));
    const { tx, tz } = frame(s);
    const heading = new THREE.Vector3(tx, 0, tz);
    p.respawn(l, true, false, { position, heading });
    l.time = clock;
    l.update(0);
    l.update(dt);
    p.camDir.set(0, 0, -1);
    return heading;
  }

  function flight(s, y, u, clock, speed, vy, board) {
    const heading = start(s, y, u, clock);
    p.state = 'air';
    p.grounded = false;
    p.freeSkate = p.airFromSkate = board;
    p.axisF.copy(heading);
    p.walkVelocity.copy(heading).multiplyScalar(board ? 0 : speed);
    p.speed = speed;
    p.vVel = vy;
  }

  // A glancing approach on the bend, a vertical fall at the guide, an
  // airborne board and a rider whose chest has just crossed the moving rim.
  for (const [pad, s, y, u, time, speed, vy, board, moveX, moveY] of [
    ['Lily · Its wake', 272.25, 4.50, -.76, 4.2, 9, -5.95, false, 0, 1],
    ['Bloom · Off the needle', CROWN + 146.504, 95.92, -.41, 2.5, 0, -11.9, false, 0, 1],
    ['Bloom · Off the needle', CROWN + 147.27, 95.715, -.41, .567, 7.58, -10.38, true, .71, .71],
    ['Bloom · The eye', CROWN + 106.41, 91.456, 0, 1.767, 9, -11.9, false, 1, 0],
  ]) {
    flight(s, y, u, time - 3 * dt, speed, vy, board);
    for (let i = 0; i < 3 && p.state === 'air'; i++) tick({ moveX, moveY });
    assert.equal(p.state, 'hang', 'Missed ' + pad + ' at ' + s);
    assert.equal(l.movers[p.ledgeMoverId]?.mesh.name, pad);
    const launch = p.trampolineLaunchId;
    for (let i = 0; i < 90 && !p.grounded && launch === p.trampolineLaunchId; i++)
      tick({ moveX: s > CROWN ? 1 : 0, moveY: s > CROWN ? 0 : 1, jumpHeld: i >= 5 && i < 12 });
    // The direct climb ends planted. The first walking step then samples
    // the moving deck and triggers its spring, if it has one.
    if (p.grounded && launch === p.trampolineLaunchId) tick({});
    assert.equal(p.groundHit?.name, pad, 'Could not pull up on ' + pad);
    assert.equal(launch !== p.trampolineLaunchId, pad.startsWith('Bloom'), 'Wrong spring response on ' + pad);
  }
  for (const s of [CROWN + 42, CROWN + 147]) {
    flight(s, s < CROWN + 60 ? 80.2 : 95.35, 0, .55, 0, -14, false);
    tick({ moveX: 1 });
    assert.equal(p.state, 'dead', 'Saved a fall out of reach at ' + s);
  }

  const { cameraViewAt, CameraViewFraming } = await server.ssrLoadModule('/src/cameraViews.ts');
  function pullUp(stick, bank, top) {
    assert.equal(p.state, 'hang', 'Missed the lip at ' + bank);
    assert.ok(!p.trampolineAir && Math.abs(p.ledgeLip - top) < .01, 'Wrong grip at ' + bank);
    if (l.zoneAt(p.pos.x, p.pos.z)?.line) {
      // A camera looking back over the corner shows only the rider's head.
      const camera = new THREE.PerspectiveCamera(60, 16 / 9, .1, 300);
      const shot = cameraViewAt(l.cameraPresentationViews, ...p.ledgeAnchor.toArray());
      assert.ok(shot, 'No view at ' + bank);
      new CameraViewFraming().apply(camera, shot, p.ledgeAnchor, true, undefined, { travel: { x: 1, z: 0 }, distance: 12 });
      assert.ok(camera.position.x < place(bank, top)[0], 'Bank hides the hang at ' + bank);
    }
    for (let i = 0; i < 90 && !p.grounded; i++) tick({ ...stick, jumpHeld: i >= 5 && i < 12 });
    assert.ok(p.grounded && Math.abs(p.pos.y - top) < .01 && project(p.pos.x, p.pos.z, bank).d > bank,
      'Could not climb onto the bank at ' + bank);
  }

  // A tap jump off the first green leaf should catch the curved stone
  // while the feet are still above the pool.
  flight(41.95, .05, 0, 0, 0, -5, false);
  tick({ moveY: 1 });
  assert.equal(p.groundHit?.name, 'Lily · First drift');
  tick({ moveY: 1, jumpHeld: true });
  for (let i = 0; i < 60 && p.state !== 'hang' && p.state !== 'dead'; i++) tick({ moveY: 1 });
  assert.ok(p.pos.y > -.52, 'Missed the bank before water contact');
  pullUp({ moveY: 1 }, 48, .7);

  // Land on the flower, let it throw the rider, then steer towards shore.
  // Delaying Right puts the hands at the stone well above the waterline.
  // Check the whole flight and pull-up, including both final ascents.
  for (const [flower, s, y, bank, top, attempts] of [
    ['Long drop', FALLS + 181.4, 37.04, FALLS + 188.3, 47.5, [[36, 'hang']]],
    ['The eye', CROWN + 111, 91.42, CROWN + 117.8, 96.35, [[30, 'hang']]],
    ['Off the needle', CROWN + 151.5, 95.67, CROWN + 158.25, 106.15, [[40, 'hang']]],
    ['Fountain III', FOUNTAIN + 303.1, 134.27, FOUNTAIN + 310.25, 145.85, [[50, 'hang']]],
    ['Queen of the river', FOUNTAIN + 343.3, 145.02, FOUNTAIN + 351.5, 163.45,
      [[0, 'ride'], [44, 'hang'], [46, 'dead']]],
  ]) for (const [delay, expected] of attempts) {
    flight(s, y + .05, 0, 0, 0, -5, false);
    p.invulnTimer = 0;
    const launch = p.trampolineLaunchId;
    for (let i = 0; i < 140 && p.state === 'air'; i++) {
      tick({ moveX: i >= delay ? 1 : 0 });
      if (!i) {
        assert.equal(p.groundHit?.name, 'Bloom · ' + flower);
        assert.equal(p.trampolineLaunchId, launch + 1);
      }
    }
    assert.equal(p.state, expected, flower + ' after ' + delay + ' ticks');
    if (expected === 'hang') pullUp({ moveX: 1 }, bank, top);
    if (expected === 'ride') assert.ok(p.grounded && Math.abs(p.pos.y - top) < .01);
  }

  // First input after falling vertically. This is the last tick in
  // reach, so waiting for a second step to learn the direction is fatal.
  for (const grindHeld of [false, true]) {
    flight(FOUNTAIN + 351.5 - 1.04, 163.45 - 2.45, 0, 0, 0, -32, false);
    tick({ moveX: 1, grindHeld });
    assert.equal(p.state, grindHeld ? 'air' : 'hang', 'Last-step grip or Grind priority');
  }

  // The same stone must offer a climb at the lip and take a late kick
  // farther down, both on the curved banks and at the straight overlook.
  for (const [s, y, u, top] of [[299.1, 7.25, -1.5, 11.8], [UPPER + 392.5, 76, 2.8, 82.4], [CROWN + 80, 87, 0, 96.35]]) {
    const stick = s > CROWN ? { moveX: 1 } : { moveY: 1 };
    flight(s - 1.7, top - .6, u, 0, 9, -1, false);
    for (let i = 0; i < 16 && p.state === 'air'; i++) tick(stick);
    pullUp(stick, s, top);
    for (const board of [false, true]) {
      flight(s - 1.7, y, u, 0, board ? 12 : 9, 0, board);
      for (let i = 0; i < 16 && p.wallPlantContactT <= 0; i++) tick(stick);
      assert.ok(p.wallPlantContactT > 0, 'No wall contact at ' + s);
      assert.ok(project(p.pos.x, p.pos.z, s).d < s, 'Passed inside the stone');
      tick({ ...stick, jumpHeld: true });
      for (let i = 0; i < 10 && p.vVel <= 0; i++) tick(stick);
      assert.ok(p.vVel > 0 && p.wallPlantChain === 1, 'No kick at ' + s);
    }
  }

  start(UPPER + 25, 77.1, -2.7);
  stepFor(12);
  const clips = [];
  for (let i = 0; i < 245; i++) {
    tick({ moveY: 1 });
    if (clips.at(-1) !== p.animationClipHint) clips.push(p.animationClipHint);
  }
  assert.deepEqual(clips, ['player.run', 'player.slope-slide', 'player.run']);
  assert.ok(project(p.pos.x, p.pos.z, UPPER + 61).d > UPPER + 61);

  const camera = new THREE.PerspectiveCamera(60, 16 / 9, .1, 300);
  const subject = new THREE.Vector3(...place(CROWN + 88, 96.35));
  const shot = cameraViewAt(l.cameraPresentationViews, ...subject.toArray());
  new CameraViewFraming().apply(camera, shot, subject, true, undefined, { travel: { x: 1, z: 0 }, distance: 12 });
  camera.updateMatrixWorld();
  const view = camera.getWorldDirection(new THREE.Vector3());
  assert.ok(Math.abs(view.x) < .001 && view.z < -.99, 'Camera looking along the play plane');
  for (const c of l.crates.filter(c => c.nitro || c.tnt)) {
    const top = c.box.max.clone().project(camera);
    assert.ok(Math.abs(top.x) < 1 && Math.abs(top.y) < 1, 'Clipped the fuse or cage at the overlook');
  }

  const rope = l.ropeSwings[0];
  const home = rope.anchor.x;
  const green = l.crates.filter(c => c.nitro);
  // Hold for a complete swing. Then reproduce the old close placement
  // with a live box, both vulnerable and protected, without a spin.
  for (const [shift, protectedRide] of [[0, false], [1.5, false], [1.5, true]]) {
    start(CROWN + 88, 96.45, 0);
    rope.pivot.position.x = rope.anchor.x = home + shift;
    l.time = Math.PI * 1.5 / rope.speed;
    l.update(0);
    l.ropePointAt(rope, rope.len - .1, p.pos);
    p.pos.y -= 1.85;
    p.prevPos.copy(p.pos);
    p.beginRopeHold(l, rope, rope.len - .1);
    p.ropeFaceYaw = p.visualYaw = Math.PI / 2;
    p.invulnTimer = protectedRide ? 10 : 0;
    for (let i = 0; i < Math.ceil(2 * Math.PI / rope.speed / dt) && green.every(c => c.alive); i++) tick({});
    assert.equal(green.some(c => !c.alive), shift > 0);
    assert.equal(p.state, shift && !protectedRide ? 'dead' : 'rope');
    if (shift) assert.equal(l.explosions[0].safe, protectedRide);
  }
  rope.pivot.position.x = rope.anchor.x = home;
}
