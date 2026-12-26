// node tools/test-gouraud-vortex.mjs
import assert from 'node:assert/strict';
import { makeInput, withSkateRuntime } from './jungle-cup-harness.mjs';

const levelEntry = { id: 'gouraud-vortex', name: 'Gouraud Vortex' };
await withSkateRuntime(async ({ server, THREE, player, level, step }) => {
  const { findLevel, levelList } = await server.ssrLoadModule('/src/level.ts');
  const { debugLevelMenu } = await server.ssrLoadModule('/src/debugLevelMenu.ts');
  assert.deepEqual(findLevel(level.id), levelEntry);
  const row = debugLevelMenu(levelList()).find(entry => entry.id === level.id);
  assert.ok(row?.name === level.name && row.number === undefined, 'unnumbered debug picker entry');
  assert.ok(level.finishGlow.isEmpty() && !level.gateSpec && !level.clockPickup && !level.crystalPickup);
  assert.equal(level.crates.length, 0);
  assert.equal(level.walls.length + level.containmentWalls.length, 0, 'no barriers across the banks');

  const { mesh, radius } = level.vortex;
  const positions = mesh.geometry.getAttribute('position');
  const { GAME_FLOW_VORTEX_PROFILES } = await server.ssrLoadModule('/src/gameFlowVortexProfiles.ts');
  const { FieldSwirl } = await server.ssrLoadModule('/src/swirlfield.ts');
  const { preset, seed } = GAME_FLOW_VORTEX_PROFILES.menu;
  const menu = new FieldSwirl(preset, { seed });
  menu.update(0, new THREE.Camera());
  const [body, light] = menu.group.children;
  assert.deepEqual(mesh.geometry.index.array, body.geometry.index.array);
  assert.deepEqual(mesh.geometry.attributes.color.array, body.geometry.attributes.color.array);
  assert.deepEqual(mesh.geometry.attributes.glow.array, light.geometry.attributes.color.array);
  menu.dispose();
  assert.ok(mesh.visible && level.root.getObjectById(mesh.id) === mesh);
  assert.ok(level.groundMeshes.length === 1 && level.groundMeshes[0] === mesh);

  // Measure neighbouring vertices in the rideable part of the actual mesh.
  // Removing the tube curvature from the measurement isolates its relief.
  const depth = i => Math.hypot(positions.getX(i), positions.getY(i) - radius);
  let relief = 0, spacing = 0;
  for (let i = 1; i + preset.segs < positions.count; i++) {
    if (Math.abs(positions.getZ(i)) > 8 || positions.getY(i) > radius) continue;
    const next = i + preset.segs;
    relief = Math.max(relief, Math.abs(depth(i) - depth(next)));
    spacing = Math.max(spacing, Math.abs(positions.getZ(i) - positions.getZ(next)));
  }
  assert.ok(relief > 2 && spacing > 5, `full-scale ridges: ${relief} m relief, ${spacing} m spacing`);

  // Ray along the reported face normal, including when the bank goes vertical.
  // This checks the actual drawn triangles independently of the radial BVH ray.
  const probe = new THREE.Raycaster();
  function checkContact() {
    const normal = player.groundHit.normal;
    probe.ray.origin.copy(player.pos).addScaledVector(normal, .5);
    probe.ray.direction.copy(normal).negate();
    const hits = [];
    THREE.Mesh.prototype.raycast.call(mesh, probe, hits);
    const match = hits.some(hit => hit.point.distanceTo(player.pos) < 1e-4 &&
      hit.face.normal.transformDirection(mesh.matrixWorld).dot(normal) > .99999);
    assert.ok(match, `height and contact normal match a rendered facet at ${player.pos.toArray()}`);
  }

  player.competitionMode = false;
  player.enterLevel(level.id);
  let held = false;
  function tick(moveY = 0, jumpHeld = false, moveX = 0) {
    const input = makeInput({ moveY, moveX, jumpHeld, jumpPressed: jumpHeld && !held, jumpReleased: held && !jumpHeld });
    held = jumpHeld;
    player.rawInput = input;
    step(input);
    assert.ok(['ride', 'air'].includes(player.state) && !player.isBailing, `${player.state} at ${player.pos.toArray()}`);
  }
  function restart() {
    player.respawn(level, true);
    held = false;
    for (let i = 0; i < 20; i++) tick();
    assert.ok(player.grounded && !player.freeSkate && Math.abs(player.pos.z - level.spawnPos.z) < .1);
    checkContact();
  }

  restart();
  const initialY = player.pos.y;
  for (let i = 0; i < 60; i++) tick();
  assert.ok(Math.abs(player.pos.y - initialY) > .001, 'the animated deck carries a stationary runner');
  checkContact();
  for (let i = 0; i < 120; i++) tick(1);
  assert.ok(player.grounded && !player.freeSkate && player.pos.z < -10, 'ran down the tunnel');
  checkContact();

  for (let i = 0; i < 4200 && player.pos.z > -1024; i++) {
    tick(1, true);
    assert.ok(player.grounded, `lost the moving surface at z=${player.pos.z}`);
    if (i % 60 === 0) checkContact();
  }
  assert.ok(player.freeSkate && player.pos.z <= -1024, 'skated past a kilometre without reaching a finish');
  assert.equal(mesh.geometry.getAttribute('position'), positions, 'the ride reuses its vertex buffer');
  checkContact();
  tick(1);
  assert.ok(player.state === 'air' && player.airFromSkate, 'released an ollie');
  for (let i = 0; i < 120 && !player.grounded; i++) tick(1);
  assert.ok(player.grounded && player.freeSkate, 'landed on the board');
  checkContact();

  // Past vertical, forward speed alone cannot keep the board on the wall.
  assert.ok(!level.vortex.carries(radius + 1, 0, 45));
  assert.ok(level.vortex.carries(radius + 1, 10, 45));
  const camera = new THREE.PerspectiveCamera(level.cameraRig.camFov, 16 / 9, .1, 400);
  for (const side of [-1, 1]) {
    restart();
    for (let i = 0; i < 80; i++) tick(1);
    for (let i = 0; i < 210; i++) tick(1, true);
    let climbed = false, returned = false;
    for (let i = 0; i < 360; i++) {
      tick(1, true, i < 250 ? side : -side);
      level.vortex.frameCamera(camera, player.pos, 1 / 60, i === 0);
      camera.updateMatrixWorld();
      const frame = player.pos.clone().project(camera);
      assert.ok(Math.abs(frame.x) < .95 && Math.abs(frame.y) < .95 && frame.z < 1, 'wall ride stays in shot');
      assert.ok(player.freeSkate, 'kept the board');
      if (!player.grounded) continue;
      checkContact();
      if (side * player.pos.x > 11 && player.pos.y > 9 && side * player.groundHit.normal.x < -.8)
        climbed = true;
      if (climbed && player.pos.y < 4 && Math.abs(player.pos.x) < 7) returned = true;
    }
    assert.ok(climbed && returned, `climbed and rode back down the ${side < 0 ? 'left' : 'right'} wall`);
  }

  // Release high on the right wall. The pop goes into the tunnel and
  // the takeoff preserves the climb instead of punching through the face.
  restart();
  for (let i = 0; i < 80; i++) tick(1);
  for (let i = 0; i < 180; i++) tick(1, true);
  for (let i = 0; i < 84; i++) tick(1, true, 1);
  const launch = player.pos.clone();
  assert.ok(player.grounded && launch.x > 10 && launch.y > 6 && player.groundHit.normal.x < -.7);
  for (let i = 0; i < 10; i++) tick(1, false, 1);
  assert.ok(!player.grounded && player.pos.x < launch.x && player.pos.y > launch.y, 'popped into the tube');
  for (let i = 0; i < 120 && !player.grounded; i++) tick(1, false, 1);
  assert.ok(player.grounded && player.freeSkate, 'landed the wall ollie');
  checkContact();

  // Turning back towards the lens used to push the board below the
  // picture as the camera caught up. Cross a deep trough at 24 m/s.
  for (const aspect of [16 / 9, 9 / 16]) {
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    const rider = new THREE.Vector3(0, -2.5, 0);
    for (let i = 0; i < 45; i++) {
      rider.z += .4;
      level.vortex.frameCamera(camera, rider, 1 / 60, i === 0);
      camera.updateMatrixWorld();
      assert.ok(rider.clone().project(camera).y > -.92, 'board remains in frame on a return carve');
    }
  }

  restart();
  assert.equal(player.pos.y, initialY, 'restart restores the seeded surface phase');
  console.log('PASS Gouraud Vortex picker, ridges, 1 km skate, floor and wall ollies, both wall rides, camera, contact and restart.');
}, { levelEntry });
