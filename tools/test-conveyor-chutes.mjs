// node tools/test-conveyor-chutes.mjs
import assert from 'node:assert/strict';
import { makeInput, withSkateRuntime } from './jungle-cup-harness.mjs';

await withSkateRuntime(async ({ Level, scene, CONST, THREE, server, level: stock, player }) => {
  stock.dispose();
  const { CRATE_SIZE: size } = await server.ssrLoadModule('/src/crateDimensions.ts');
  const { crateTouchable } = await server.ssrLoadModule('/src/level.ts');
  const dt = CONST.fixedStep;
  const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-7, `${a} should equal ${b}`);

  // Look straight through the mouth from the walking lane. A single bounding
  // box around both portals would also contain the entire exposed belt.
  function checkCurtain(belt, center) {
    const housing = belt.chutes.housing;
    const rear = belt.right.clone().negate();
    const depth = center.clone().sub(belt.center).dot(rear);
    assert.ok(depth > 1.5 && !housing.material.transparent);
    // The crates stay world-aligned even when the belt turns.
    for (const corner of [new THREE.Vector3(), ...[-1, 1].flatMap(x =>
      [-1, 1].map(z => new THREE.Vector3(x * size / 2, 0, z * size / 2)))]) {
      const at = center.clone().add(corner);
      const ray = new THREE.Raycaster(at.addScaledVector(rear, -depth), rear, 0, depth);
      const hits = [];
      // Bypass the visual mesh's no-picking override to test the actual triangles.
      THREE.Mesh.prototype.raycast.call(housing, ray, hits);
      assert.ok(hits.length, 'the curtain must hide the entire crate at transfer');
    }
  }

  for (const [axis, speed, yaw] of [['x', 3.5, 0], ['x', -3.3, 0], ['z', -4, 35]]) {
    const name = 'Conveyor ' + [axis, speed, yaw].join(' ');
    const data = { v: 1, name, spawn: [0, .1, 1.5], killY: -10, crateLayoutRevision: 1, components: [
      { t: 'conveyor', p: [0, 0, 0], s: axis === 'x' ? [12, .5, 6] : [6, .5, 12], axis, speed, yaw },
      ...[0, 1, 2, 5].map(i => ({ t: 'crate', kind: 'wood', p: [0, i * size, 0] })),
      { t: 'platform', p: [20, -.5, 0], s: [8, 1, 6] },
      { t: 'checkpoint', p: [20, 0, 0] }, { t: 'gate', p: [23, 0, 0] },
    ] };
    const level = new Level(scene, { id: '__conveyor', name, data });
    const [belt] = level.conveyors;
    const [base, middle, lid, floating] = level.crates;
    const start = level.crates.map(c => c.mesh.position.clone());
    const stack = [base, middle, lid];
    assert.ok(belt.chutes?.housing.parent === belt.mesh);
    belt.chutes.housing.updateWorldMatrix(true, false);
    let wraps = 0, entering = false, emerging = false, returned = false;
    const step = Math.abs(speed) * dt;
    for (let i = 0; i < Math.ceil(8 * belt.halfLen / step) && wraps < 2; i++) {
      const before = base.mesh.position.clone(), hidden = stack.every(c => !crateTouchable(c));
      level.update(dt);
      const delta = base.mesh.position.clone().sub(before);
      const along = delta.dot(belt.dir) * Math.sign(speed), across = delta.dot(belt.right);
      if (along < -belt.halfLen) {
        wraps++;
        assert.ok(hidden && stack.every(c => !crateTouchable(c)), 'both sides of the wrap are out of reach');
        for (const c of stack) {
          checkCurtain(belt, c.mesh.position.clone().sub(delta));
          checkCurtain(belt, c.mesh.position);
          assert.equal(c.lastDelta.length(), 0, 'a rider cannot warp to the other end');
        }
      } else {
        assert.ok(delta.length() <= step * Math.PI / 2 + 1e-7 && along >= -1e-7, 'continuous travel through the bends');
        if (along > step * .2 && across < -step * .2) entering = true;
        if (along > step * .2 && across > step * .2) emerging = true;
        if (Math.abs(base.mesh.position.dot(belt.right)) < 1e-7 && Math.abs(base.mesh.position.dot(belt.dir)) < 1) {
          close(along, step);
          assert.ok(stack.every(crateTouchable));
          if (wraps) returned = true;
        }
      }
      for (const [j, c] of stack.entries()) {
        assert.ok(c.alive && (!crateTouchable(c) || c.mesh.visible), 'exposed crates must be visible');
        assert.ok(c.box.getCenter(new THREE.Vector3()).distanceTo(c.mesh.position) < 1e-7);
        close(c.box.min.y, j * size);
        close(c.mesh.position.x, base.mesh.position.x);
        close(c.mesh.position.z, base.mesh.position.z);
      }
      assert.ok(floating.mesh.position.equals(start[3]), 'an overhead box stays put');
    }
    assert.ok(entering && emerging && returned && wraps === 2);
    level.reset(true);
    for (let i = 0; base.mesh.position.dot(belt.right) > -.25 && i < 180; i++) level.update(dt);
    assert.ok(base.mesh.position.dot(belt.right) <= -.25 && crateTouchable(base));
    level.breakCrate(base);
    for (let i = 0; i < 100; i++) level.update(dt);
    assert.ok(!base.alive && crateTouchable(middle) && middle.mesh.position.dot(belt.dir) * speed < 0,
      'the unsupported stack settles and comes back out');
    close(middle.box.min.y, 0);
    close(lid.box.min.y, size);
    level.activateCheckpoint(level.checkpoints[0], 1, 0, 0, 'silent');
    level.reset(false);
    assert.ok(!base.alive && middle.mesh.position.equals(start[1]));
    level.reset(true);
    for (const [i, c] of level.crates.entries())
      assert.ok(c.alive && crateTouchable(c) && c.mesh.position.equals(start[i]));
    level.dispose();
    console.log('PASS', name);
  }

  for (const forcedOff of [false, true]) {
    const name = forcedOff ? 'Chutes disabled with a resting crate' : 'Only suspended crates';
    const level = new Level(scene, { id: '__plain', name, data: {
      v: 1, name, spawn: [-3, .1, 0], killY: -5, components: [
        { t: 'conveyor', p: [0, 0, 0], s: [12, .5, 6], speed: 3.5, ...(forcedOff && { chutes: false }) },
        { t: 'crate', p: [0, 3.4, 0], kind: 'wood' },
        ...(forcedOff ? [{ t: 'crate', p: [2, 0, 0], kind: 'wood' }] : []),
        { t: 'platform', p: [10, -.5, 0], s: [8, 1, 6] }, { t: 'gate', p: [13, 0, 0] },
      ],
    } });
    player.respawn(level, true);
    const start = level.crates.map(c => c.mesh.position.clone());
    for (let i = 0; i < 30; i++) {
      player.step(dt, makeInput(), level);
      level.update(dt);
    }
    assert.ok(!level.conveyors[0].chutes && player.grounded && player.pos.x > -2, 'plain belt carries the player');
    for (const [i, c] of level.crates.entries()) assert.ok(c.mesh.position.equals(start[i]), name);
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
  let rode = false, wrapped = false, released = false;
  for (let i = 0; i < Math.ceil(3 / dt); i++) {
    const before = player.pos.clone(), crateX = level.crates[0].mesh.position.x;
    player.step(dt, makeInput(), level);
    level.update(dt);
    if (player.pos.x > 2 && player.pos.y > 1) rode = true;
    if (level.crates[0].mesh.position.x < crateX - 6) wrapped = true;
    if (wrapped && player.grounded && player.pos.x > 2 && player.pos.y < .03) released = true;
    assert.ok(player.pos.y >= -.01 && Math.abs(player.pos.x - before.x) < .15, 'no dive or teleport');
  }
  assert.ok(rode && wrapped && released);
  level.dispose();
  console.log('PASS', name);
});
