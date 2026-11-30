import assert from 'node:assert/strict';
import { withSkateRuntime, makeInput } from './jungle-cup-harness.mjs';

await withSkateRuntime(async ({ THREE, server, Level, Player, CONST }) => {
  const { BailProtection } = await server.ssrLoadModule('/src/character/bailProtection.ts');
  const up = new THREE.Vector3(0, 1, 0), origin = new THREE.Vector3();
  const floor = new THREE.Mesh(new THREE.BoxGeometry(24, 1, 24), new THREE.MeshBasicMaterial());
  floor.position.y = -.5;
  floor.updateMatrixWorld(true);
  const surface = { y: 0, normal: up, mesh: floor };
  const rig = new THREE.Group(), joints = new Array(14).fill(null);
  function add(index, parent, x, y, z) {
    const bone = new THREE.Bone();
    bone.position.set(x, y, z);
    parent.add(bone);
    joints[index] = bone;
    return bone;
  }
  for (const [side, arm, leg] of [[-1, 2, 8], [1, 5, 11]]) {
    const shoulder = add(arm, rig, side * .3, 1.55, 0);
    const elbow = add(arm + 1, shoulder, side * .08, -.33, 0);
    add(arm + 2, elbow, side * .12, -.29, -.05);
    const hip = add(leg, rig, side * .13, .93, 0);
    const knee = add(leg + 1, hip, 0, -.43, .05);
    add(leg + 2, knee, 0, -.38, -.05);
  }
  const feedback = new BailProtection();
  const energy = (drive, start, end) => Math.hypot(...drive.slice(start * 3, end * 3));
  const observe = (travel, spin, grounded = true, traction = true, height = 0, support = surface) => {
    rig.position.y = height;
    rig.updateMatrixWorld(true);
    origin.y = height;
    feedback.observe(joints, origin, support, 0, travel, spin, grounded, traction);
    return feedback.drive.slice();
  };
  const zero = new THREE.Vector3(), push = new THREE.Vector3(5, 0, 0);
  assert.equal(energy(observe(zero, zero), 0, 14), 0, 'quiet centred stance');
  const right = observe(push, zero);
  assert.ok(energy(right, 11, 14) > .1 && energy(right, 2, 11) === 0, 'only the foot on the falling side reaches');
  feedback.reset();
  const left = observe(push.clone().negate(), zero);
  assert.ok(energy(left, 8, 11) > .1 && energy(left, 11, 14) === 0);
  assert.equal(energy(observe(push, zero, true, false), 0, 14), 0, 'slick support cannot catch a step');

  const bank = new THREE.Group(), bankMesh = floor.clone();
  bank.add(bankMesh);
  bank.rotation.x = rig.rotation.x = .32;
  bank.updateMatrixWorld(true);
  const bankDrive = observe(push, zero, true, true, 0, { y: 0, mesh: bankMesh, normal: up.clone().applyQuaternion(bank.quaternion) });
  assert.ok(bankDrive.every((value, i) => Math.abs(value - right[i]) < 1e-6), 'slope-relative step');
  rig.rotation.x = 0;

  const lid = { box: new THREE.Box3().setFromObject(floor), alive: true, pending: false };
  const onLid = { y: 0, normal: up, crate: lid };
  assert.ok(energy(observe(push, zero, true, true, 0, onLid), 11, 14) > .1);
  lid.pending = true;
  assert.equal(energy(observe(push, zero, true, true, 0, onLid), 0, 14), 0, 'ghost crate lid');
  lid.pending = false;
  lid.alive = false;
  assert.equal(energy(observe(push, zero, true, true, 0, onLid), 0, 14), 0, 'removed lid');

  // The root still has a grounded hit. The proposed foot lands beyond this
  // narrow ledge, so extending the root's plane would command a false step.
  const ledge = new THREE.Mesh(new THREE.BoxGeometry(.4, 1, 3), floor.material);
  ledge.position.y = -.5;
  ledge.updateMatrixWorld(true);
  assert.equal(energy(observe(push, zero, true, true, 0, { ...surface, mesh: ledge }), 0, 14), 0);
  rig.rotation.z = .98;
  const drop = new THREE.Vector3(0, -6, 0);
  assert.equal(energy(observe(drop, zero, false, true, 5), 0, 14), 0, 'distant floor');
  assert.equal(energy(observe(drop.clone().negate(), zero, false, true, .4), 0, 14), 0, 'separating flight');
  const near = observe(drop, zero, false, true, .35);
  assert.ok(energy(near, 2, 5) > energy(near, 5, 8) + .1, 'downhill shoulder takes the lead');
  assert.equal(energy(near, 8, 14), 0, 'airborne legs cannot take a support step');
  assert.equal(energy(observe(drop, zero, false, true, .35, { ...surface, mesh: ledge }), 0, 14), 0,
    'palms beyond a ledge have no surface to brace against');
  rig.rotation.z *= -1;
  const reflected = observe(drop, zero, false, true, .35);
  assert.ok(energy(reflected, 5, 8) > energy(reflected, 2, 5) + .1, 'opposite side braces');

  const scene = new THREE.Scene(), level = new Level(scene, { id: 'protective-bail', name: 'Bail test',
    data: { v: 1, name: 'Bail test', spawn: [0, .04, 0], killY: -40, components: [
      { t: 'platform', p: [0, -.5, 0], s: [90, 1, 90], edgeGrinding: false }, { t: 'gate', p: [30, 0, -30] },
    ] } });
  const random = Math.random;
  function ride(mode, active, yaw) {
    let seed = 737;
    Math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
    const rider = new Player(scene), input = makeInput({ inventoryHeld: true });
    rider.respawn(level, true, true, { position: new THREE.Vector3(0, .04, 0), heading: new THREE.Vector3(Math.sin(yaw), 0, -Math.cos(yaw)) });
    rider.step(CONST.fixedStep, input, level);
    rider.freeSkate = true; rider.speed = 12; rider.balance = 1; rider.invulnTimer = 0;
    const response = rider.bailMotion.protection;
    if (!active) response.observe = () => response.reset();
    if (mode === 'balance') rider.bail(false, rider.speed, 'balance', 20);
    else rider.beginPvpKnockdown(5, 1);
    const marks = [], point = new THREE.Vector3(), other = new THREE.Vector3();
    for (let frame = 0; frame < 140; frame++) {
      rider.step(CONST.fixedStep, input, level);
      rider.group.updateMatrixWorld(true);
      const bones = rider.ragdollPoseJoints();
      const position = (i, out) => out.setFromMatrixPosition(bones[i].matrixWorld);
      const handDepth = (i) => position(i, point).y - position(i + 2, other).y;
      marks.push({ time: frame, hit: rider.ragImpacts, airborne: !rider.grounded,
        legDrive: energy(response.drive, 8, 14), armDrive: energy(response.drive, 2, 8),
        span: position(10, point).distanceTo(position(13, other)), handDepth: Math.max(handDepth(2), handDepth(5)) });
      if (!rider.isBailing) break;
    }
    assert.ok(rider.grounded && !rider.isBailing && rider.state === 'ride', 'supported recovery completes');
    assert.equal(energy(response.drive, 0, 14), 0, 'motors released at get-up');
    scene.remove(rider.group);
    level.discardedBoards.clear();
    return marks;
  }
  try {
    for (const yaw of [0, Math.PI / 2]) {
      const balance = ride('balance', true, yaw), passiveBalance = ride('balance', false, yaw);
      assert.ok(balance.some(row => row.legDrive > .1), 'gameplay balance loss requests a catch step');
      const widening = Math.max(...balance.slice(0, 22).map((row, i) => row.span - passiveBalance[i].span));
      const fall = ride('air', true, yaw), passiveFall = ride('air', false, yaw);
      assert.ok(fall.some(row => row.airborne && !row.hit && row.armDrive > .1), 'arm responds before first impact');
      const reach = Math.max(...fall.filter(row => row.time < 32).map(row => row.handDepth - passiveFall[row.time].handDepth));
      assert.ok(widening > .01 && reach > .025, `missing physical limb response: stance ${widening}, palm ${reach}`);
      console.log(JSON.stringify({ yaw, widerStanceMetres: widening, extraHandReachMetres: reach }));
    }
    const rider = new Player(scene), input = makeInput({ inventoryHeld: true });
    rider.respawn(level, true);
    rider.step(CONST.fixedStep, input, level);
    rider.masks = 0; rider.lives = 4; rider.invulnTimer = 0;
    rider.freeSkate = true; rider.speed = 12; rider.balance = 1;
    rider.bail(false, rider.speed, 'balance', 20);
    rider.step(CONST.fixedStep, input, level);
    assert.ok(energy(rider.bailMotion.protection.drive, 8, 14) > .1);
    const grounds = level.groundMeshes, walls = level.walls;
    level.groundMeshes = []; level.walls = [];
    try {
      for (let frame = 0; frame < 180 && rider.state !== 'dead'; frame++) {
        rider.step(CONST.fixedStep, input, level);
        if (!rider.grounded) assert.equal(energy(rider.bailMotion.protection.drive, 0, 14), 0, 'lost support releases the limbs');
      }
      assert.equal(rider.state, 'dead', 'a catch step cannot save a pit fall');
      assert.equal(rider.lives, 3);
    } finally {
      level.groundMeshes = grounds; level.walls = walls;
      scene.remove(rider.group);
    }
  } finally {
    Math.random = random;
    level.dispose();
    floor.geometry.dispose(); ledge.geometry.dispose(); floor.material.dispose();
  }
});
