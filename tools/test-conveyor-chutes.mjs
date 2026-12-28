// Run with node tools/test-conveyor-chutes.mjs. Sample both sides of every
// wrap, including the returning lid of a three-high column on a rotated belt.
import assert from 'node:assert/strict';
import { makeInput, withSkateRuntime } from './jungle-cup-harness.mjs';

await withSkateRuntime(async ({ Level, scene, CONST, THREE, server, level: stock, player }) => {
  stock.dispose();
  const { CRATE_SIZE: size } = await server.ssrLoadModule('/src/crateDimensions.ts');
  const { crateTouchable } = await server.ssrLoadModule('/src/level.ts');
  const dt = CONST.fixedStep;
  for (const [axis, speed, yaw] of [['x', 3.5, 0], ['x', -3.3, 0], ['z', -4, 35]]) {
    const name = 'Conveyor ' + [axis, speed, yaw].join(' ');
    const data = { v: 1, name, spawn: [0, .1, 1.5], killY: -10, crateLayoutRevision: 1, components: [
      { t: 'conveyor', p: [0, 0, 0], s: axis === 'x' ? [12, .5, 6] : [6, .5, 12], axis, speed, yaw },
      { t: 'conveyor', p: [20, 0, 0], s: [8, .5, 4] },
      ...[0, 1, 2, 5].map(i => ({ t: 'crate', kind: 'wood', p: [0, i * size, 0] })),
      { t: 'checkpoint', p: [20, 0, 0] }, { t: 'gate', p: [23, 0, 0] },
    ] };
    const level = new Level(scene, { id: '__conveyor', name, data });
    const [belt, bare] = level.conveyors;
    const [base, middle, lid, floating] = level.crates;
    const start = level.crates.map(c => c.mesh.position.clone());
    const stack = [base, middle, lid];
    assert.ok(belt.chutes?.housing.parent === belt.mesh && !bare.chutes);
    assert.ok(!level.groundMeshes.includes(belt.chutes.housing));
    const casing = new THREE.Box3().setFromObject(belt.chutes.housing);
    let wraps = 0, lowering = false, lifting = false;
    for (let i = 0; i < Math.ceil(4 * belt.halfLen / (Math.abs(speed) * dt)); i++) {
      const before = lid.mesh.position.clone(), prevTop = lid.box.max.y;
      level.update(dt);
      const delta = lid.mesh.position.clone().sub(before);
      if (Math.abs(delta.dot(belt.dir)) > belt.halfLen) {
        wraps++;
        assert.ok(prevTop < belt.topY && lid.box.max.y < belt.topY, 'both ends of the transfer are enclosed');
        for (const c of stack) {
          assert.ok(!crateTouchable(c) && casing.containsBox(c.box));
          assert.equal(c.lastDelta.length(), 0, 'a rider cannot warp to the other end');
        }
      } else {
        assert.ok(Math.abs(delta.dot(belt.dir) - speed * dt) < 1e-8);
        if (prevTop > 0 && lid.box.max.y > 0) {
          if (delta.y < -.001) lowering = true;
          if (delta.y > .001) lifting = true;
        }
      }
      for (const [j, c] of stack.entries()) {
        assert.ok(c.alive && c.mesh.visible, 'the casing hides the intact box');
        assert.ok(c.box.getCenter(new THREE.Vector3()).distanceTo(c.mesh.position) < 1e-8);
        assert.ok(Math.abs(c.box.min.y - base.box.min.y - j * size) < 1e-8);
      }
      assert.ok(floating.mesh.position.equals(start[3]), 'an overhead box stays put');
    }
    assert.ok(lowering && lifting && wraps === 2);
    level.reset(true);
    for (let i = 0; !base.chute && i < 180; i++) level.update(dt);
    assert.ok(base.chute && crateTouchable(base));
    level.breakCrate(base);
    for (let i = 0; i < 90; i++) level.update(dt);
    assert.ok(!base.alive && Math.abs(middle.box.min.y) < 1e-7, 'the unsupported stack settles and returns');
    level.activateCheckpoint(level.checkpoints[0], 1, 0, 0, 'silent');
    level.reset(false);
    assert.ok(!base.alive && !middle.chute && middle.mesh.position.equals(start[1]));
    level.reset(true);
    for (const [i, c] of level.crates.entries())
      assert.ok(c.alive && !c.chute && c.mesh.position.equals(start[i]));
    level.dispose();
    console.log('PASS', name);
  }

  const name = 'Rider stepping off a metal crate';
  const level = new Level(scene, { id: '__rider', name, data: {
    v: 1, name, spawn: [0, 1.24, 0], killY: -5, components: [
      { t: 'conveyor', p: [0, 0, 0], s: [12, .5, 6], speed: 3.5 },
      { t: 'crate', p: [0, 0, 0], kind: 'metal' },
      { t: 'platform', p: [10, -.5, 0], s: [8, 1, 6] }, { t: 'gate', p: [13, 0, 0] },
    ],
  } });
  player.respawn(level, true);
  player.grounded = true;
  player.state = 'ride';
  player.standOnCrate(level.crates[0]);
  let rode = false;
  for (let i = 0; i < Math.ceil(1.95 / dt); i++) {
    const before = player.pos.x;
    player.step(dt, makeInput(), level);
    level.update(dt);
    if (player.pos.x > 3 && player.pos.y > 1) rode = true;
    assert.ok(player.pos.y >= -.01 && Math.abs(player.pos.x - before) < .15, 'no dive or teleport');
  }
  assert.ok(rode && player.grounded && player.pos.x > 5 && player.pos.y < .03);
  level.dispose();
  console.log('PASS', name);
});
