import assert from 'node:assert/strict';
import { withSkateRuntime, makeInput } from './jungle-cup-harness.mjs';

const levelEntry = { id: '__banked_lip', name: 'Banked lip', data: {
  v: 1, name: 'Banked lip', spawn: [0, 1, 2], killY: -20, components: [{ t: 'gate', p: [40, 0, 0] }],
} };

await withSkateRuntime(async ({ level, player: p, server, THREE, CONST }) => {
  const { ParkSurfaceIndex } = await server.ssrLoadModule('/src/parkSurfaceIndex.ts');
  const { ParkChaseCamera } = await server.ssrLoadModule('/src/parkChaseCamera.ts');
  const { Replayer, Recorder } = await server.ssrLoadModule('/src/replay.ts');
  const dt = CONST.fixedStep;
  const tick = buttons => {
    p.step(dt, makeInput(buttons), level);
    level.update(dt);
    p.commitRenderStep(level);
  };
  p.competitionMode = false;
  const material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  const floor = level.groundMeshes.slice();
  let mesh, roof;
  // One solid with an exposed front edge. Tilt its top along the lip and
  // inward independently, then rotate the whole fixture in world space.
  const catchLip = (degrees, along = 0, inward = 0, ceiling = false) => {
    mesh?.geometry.dispose();
    roof?.geometry.dispose();
    roof = undefined;
    const geometry = new THREE.BoxGeometry(14, 4, 6).translate(0, -2, -3);
    const pts = geometry.attributes.position;
    for (let i = 0; i < pts.count; i++)
      pts.setY(i, pts.getY(i) + pts.getX(i) * along - pts.getZ(i) * inward);
    geometry.computeVertexNormals();
    mesh = new THREE.Mesh(geometry, material);
    mesh.rotation.y = THREE.MathUtils.degToRad(degrees);
    mesh.updateMatrixWorld(true);
    const n = new THREE.Vector3(0, 0, 1).applyQuaternion(mesh.quaternion);
    level.parkSurfaces = new ParkSurfaceIndex([mesh], true);
    level.groundMeshes = [...floor, mesh];
    if (ceiling) {
      roof = new THREE.Mesh(new THREE.BoxGeometry(4, .16, .4), material);
      roof.position.set(0, .88, -.65);
      level.parkSurfaces.add(roof);
    }
    p.respawn(level, true, true);
    p.freeSkate = p.airFromSkate = p.grounded = false;
    p.pos.copy(n).multiplyScalar(.535).setY(-1.15);
    p.prevPos.copy(p.pos);
    p.state = 'air'; p.vVel = -1; p.lastVelX = -4 * n.x; p.lastVelZ = -4 * n.z;
    p.rawInput = makeInput(); p.camDir.set(0, 0, -1);
    assert.ok(p.tryLedgeGrabMesh(level), 'catch the actual mesh edge');
    for (let i = 0; i < 18; i++) tick();
    assert.equal(p.ledgePhase, 'grip');
  };
  const jump = { jumpPressed: true, jumpHeld: true };
  const spin = { spinPressed: true, spinHeld: true };
  // A catch supports free look while both feet are still in the air.
  {
    const chase = new ParkChaseCamera(), camera = new THREE.PerspectiveCamera(60, 16 / 9, .1, 500);
    const look = (buttons = {}) => {
      const input = makeInput({ lookX: 0, lookY: 0, ...buttons });
      chase.beforeStep(p);
      tick(input);
      chase.afterStep(p);
      chase.update(camera, dt, p.pos, p, level, input, 1);
    };
    catchLip(0);
    look();
    const start = camera.getWorldDirection(new THREE.Vector3());
    const grip = p.pos.clone();
    for (let i = 0; i < 18; i++) look({ lookX: .85, lookY: .5 });
    const turned = camera.getWorldDirection(new THREE.Vector3());
    assert.ok(chase.diagnostics.orbiting && !chase.diagnostics.returning, 'ledge grip blocked free look');
    assert.ok(Math.abs(turned.y - start.y) > .1, 'ledge look lost pitch');
    assert.ok(start.setY(0).angleTo(turned.setY(0)) > .4, 'ledge look lost yaw');
    assert.ok(p.pos.distanceTo(grip) < .001 && !p.grounded && p.ledgePhase === 'grip');
    for (let i = 0; i < 12; i++) look({ moveX: 1, lookX: -.35 });
    assert.ok(p.state === 'hang' && p.pos.distanceTo(grip) > .1 && !chase.diagnostics.returning,
      'shimmy interrupted the orbit');
    look({ ...jump, lookX: .5 });
    assert.ok(p.ledgePhase === 'climb' && !chase.diagnostics.returning, 'pull-up interrupted the orbit');
    catchLip(0);
    for (let i = 0; i < 24 && p.state === 'hang'; i++) look({ moveY: -1, lookX: .3 });
    assert.ok(p.state === 'air' && chase.diagnostics.returning, 'letting go retained ledge look in free fall');
  }
  const climb = buttons => {
    tick(buttons);
    assert.equal(p.ledgePhase, 'climb');
    const target = p.ledgeClimbTo.clone();
    let peak = -Infinity;
    for (let i = 0; i < 48; i++) {
      const fx = p.spinEffectDiagnostics;
      assert.ok(p.bodyGroup.visible && !fx.characterRingsVisible && !fx.groundedSkateRingsVisible && !fx.sculptureVisible);
      if (p.ledgeClimbLift && p.ledgeClimbK <= .39) assert.ok(p.ledgeGripError < .025, 'glove lost the slope');
      peak = Math.max(peak, p.pos.y);
      tick();
    }
    assert.ok(p.grounded && !p.freeSkate && !p.isBailing && p.pos.distanceTo(target) < .04, 'land on the measured foothold');
    if (p.ledgeClimbLift) assert.ok(peak > Math.max(p.ledgeLip, target.y), 'clear the uphill foot');
  };

  for (const yaw of [45, -45]) {
    catchLip(yaw);
    climb({ moveY: 1 });
    catchLip(yaw, .55);
    climb({ moveY: 1 });
    catchLip(yaw, -.55);
    climb(spin);
    catchLip(yaw, .45, -.45);
    climb(jump);
  }
  // A late attack outlasts the grip. Its effects must stay hidden on the
  // first standing frame, and the next ordinary attack gets its own pose.
  catchLip(45, .55);
  tick(jump);
  for (let i = 0; i < 50 && p.ledgeClimbK < .92; i++) tick();
  assert.equal(p.state, 'hang');
  tick(spin);
  for (let i = 0; i < 5; i++) tick();
  assert.ok(p.grounded && p.spinning && p.bodyGroup.visible && !p.spinEffectDiagnostics.characterRingsVisible &&
    !p.spinEffectDiagnostics.sculptureVisible && p.animationClipHint !== 'player.spin');
  for (let i = 0; i < 60; i++) tick();
  tick(spin);
  assert.ok(p.spinning && p.animationClipHint === 'player.spin', 'ordinary spins still play after climbing');

  catchLip(45);
  const from = p.pos.clone();
  for (let i = 0; i < 60; i++) tick({ moveX: -1 });
  assert.ok(p.state === 'hang' && p.ledgePhase === 'grip' && from.distanceTo(p.pos) > .5, 'still shimmy along a diagonal');
  catchLip(0, .55, 0, true);
  tick(spin);
  assert.ok(p.spinning && p.bodyGroup.visible && !p.spinEffectDiagnostics.characterRingsVisible);
  assert.equal(p.ledgePhase, 'grip', 'a real ceiling still blocks the pull-up');

  const recorder = new Recorder(), replay = new Replayer();
  recorder.start(levelEntry.id); recorder.record(makeInput());
  replay.begin({ ...recorder.export(), geometryPolicy: 2 });
  try {
    catchLip(45); tick({ moveY: 1 });
    assert.equal(p.ledgePhase, 'grip', 'older recordings keep the original shimmy');
    catchLip(0, .55); tick(jump);
    assert.equal(p.ledgePhase, 'grip', 'older recordings keep their original clearance');
  } finally { replay.end(); }
  catchLip(0, .55); climb(jump);
  mesh.geometry.dispose(); material.dispose();
  console.log('PASS diagonal climbs, sloped hand plants, spin visibility, shimmy, headroom and replay compatibility.');
}, { levelEntry, animationScheme: 'D' });
