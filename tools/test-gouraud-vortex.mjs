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

  const { mesh } = level.vortex;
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

  // Test the actual drawn triangles independently of the accelerated ground ray.
  const probe = new THREE.Raycaster();
  probe.ray.direction.set(0, -1, 0);
  function checkContact() {
    probe.ray.origin.copy(player.pos).y += 2.5;
    const hits = [];
    THREE.Mesh.prototype.raycast.call(mesh, probe, hits);
    const match = hits.some(hit => Math.abs(hit.point.y - player.pos.y) < 1e-4 &&
      hit.face.normal.transformDirection(mesh.matrixWorld).dot(player.groundHit.normal) > .99999);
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
  for (let i = 0; i < 60 && player.pos.x < 3; i++) tick(.8, false, .6);
  assert.ok(player.grounded && player.freeSkate && player.pos.x >= 3 && player.groundHit.normal.x < -.1,
    'carved onto an inward-facing bank');
  checkContact();
  for (let i = 0; i < 60; i++) tick(0, false, 1);
  assert.ok(player.grounded && player.pos.x < 5, 'the bank keeps the rider inside');
  restart();
  assert.equal(player.pos.y, initialY, 'restart restores the seeded surface phase');
  console.log('PASS Gouraud Vortex picker, animated facet contact, run, 1 km skate, ollie, bank and restart.');
}, { levelEntry });
