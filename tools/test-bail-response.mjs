import assert from 'node:assert/strict';
import { withSkateRuntime, makeInput } from './jungle-cup-harness.mjs';

await withSkateRuntime(async ({ THREE, Player, Level, CONST, TUNING, server }) => {
  const { BailResponse } = await server.ssrLoadModule('/src/character/bailResponse.ts');
  const { BailContactPatch } = await server.ssrLoadModule('/src/character/bailContactPatch.ts');
  const { BailGetUpPose } = await server.ssrLoadModule('/src/character/bailGetUpPose.ts');
  const { resolveBailGroundVelocity } = await server.ssrLoadModule('/src/character/bailGroundContact.ts');
  const dt = CONST.fixedStep, v = (x, y, z) => new THREE.Vector3(x, y, z);
  const up = v(0, 1, 0), face = v(0, 0, 1), origin = v(0, 0, 0);
  const reply = new BailResponse(), platform = new THREE.Mesh(new THREE.BoxGeometry(16, 1, 16));
  platform.position.y = -.5; platform.updateMatrixWorld(true);
  const floor = { mesh: platform, y: 0, normal: up };
  const wall = new THREE.Box3(v(-3, 0, -2.3), v(3, 4, -2));
  const half = v(.32, .8, .32), approach = v(0, -1, -10);
  for (let i = 0; i < 9; i++) {
    reply.beginWallPass(); reply.considerWall(wall, v(0, .5, -.12 * i), approach, half, 16); reply.endWallPass(dt);
  }
  assert.equal(reply.wall, wall); assert.ok(reply.wallNormal.equals(face));
  assert.equal(reply.wallContact(wall.clone(), face, 10), 0, 'a different wall cannot spend this brace');
  assert.equal(reply.wallContact(wall, face.clone().negate(), 10), 0, 'a different face cannot spend this brace');
  assert.ok(reply.wallContact(wall, face, 10) > .95);
  for (const [pos, velocity] of [[v(5, .5, 0), approach], [v(0, 7, 0), approach], [v(0, .5, 0), v(0, 0, 10)]]) {
    reply.beginWallPass(); reply.considerWall(wall, pos, velocity, half, 16); reply.endWallPass(dt);
    assert.equal(reply.wall, null, 'side miss, overflight or separating motion');
  }
  function prepare(surface, x = 0) {
    reply.reset();
    for (let i = 0; i < 10; i++) reply.step(dt, v(x, 1 - i * .09, 0), v(5, -8, 0), 26, surface, false);
  }
  prepare(floor); assert.ok(reply.landing(floor, 9) > .95);
  assert.equal(reply.landing(floor, 9), 0, 'a second hit must earn a fresh brace');
  for (const surface of [{ ...floor, slippy: true }, { ...floor, lethal: true }, { ...floor, outOfBounds: true }]) {
    prepare(surface); assert.equal(reply.landing(surface, 9), 0);
  }
  prepare(floor, 8.4); assert.equal(reply.floorTime, Infinity, 'forecast fell beyond the finite deck');
  prepare(floor); assert.equal(reply.landing(floor, 42), 0, 'an overwhelming impact defeats the brace');
  const skid = v(12, -10, 0), unprepared = skid.clone(), energy = skid.lengthSq();
  resolveBailGroundVelocity(skid, up, .5, 1.5, 1); resolveBailGroundVelocity(unprepared, up, .5);
  assert.ok(skid.x > unprepared.x && skid.y < unprepared.y && skid.lengthSq() <= energy);
  reply.reset(); reply.impact(18, 0); const one = reply.shock; reply.impact(18, 0);
  assert.ok(reply.shock > one, 'successive blows accumulate');
  for (let i = 0; i < 120; i++) reply.step(dt, origin, origin, 26, floor, true);
  assert.ok(reply.shock < .01, 'rest unloads the body');

  const patch = new BailContactPatch(), bones = new Array(14).fill(null);
  for (const [i, x] of [[4, -.5], [7, .5]]) {
    bones[i] = new THREE.Bone(); bones[i].position.set(x, .1, 0); bones[i].updateMatrixWorld(true);
  }
  const waist = v(0, 1, 0);
  patch.sample(bones, waist, up);
  assert.equal(patch.weights[2], .5); assert.equal(patch.weights[3], .5);
  assert.ok(patch.center.distanceTo(origin) < 1e-8);
  bones[7].position.y += .04; bones[7].updateMatrixWorld(true); patch.sample(bones, waist, up);
  assert.ok(patch.weights[2] > patch.weights[3] && patch.weights[3] > .15 && patch.center.x < 0);
  bones[7].position.y += .2; bones[7].updateMatrixWorld(true); patch.sample(bones, waist, up);
  assert.equal(patch.weights[2], 1); assert.equal(patch.weights[3], 0);
  const pose = new BailGetUpPose(); pose.sample(.36, 1, 0, 1);
  assert.ok(pose.secondPalm > .95 && pose.elbowPost === 0);
  pose.sample(.36, 1, 0, -1); assert.ok(pose.elbowPost > .95 && pose.secondPalm === 0);
  pose.sample(1, 1, 0, -1); assert.equal(pose.elbowPost, 0);

  const scene = new THREE.Scene(), level = new Level(scene, { id: 'bail-dynamics', name: 'Bail dynamics', data: {
    v: 1, name: 'Bail dynamics', spawn: [0, .04, 0], killY: -25, components: [
      { t: 'platform', p: [0, -.5, 0], s: [100, 1, 100], edgeGrinding: false }, { t: 'gate', p: [38, 0, 38] },
    ],
  } });
  level.wall(14, -3.0, 8, .5, 0, 4);
  const input = makeInput({ inventoryHeld: true }), rows = [];
  const random = Math.random;
  function rider(x, yaw = 0, physics = 'active') {
    let seed = 139;
    Math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
    const p = new Player(scene);
    p.bailPhysics = physics;
    p.respawn(level, true, true, { position: v(x, .04, 0), heading: v(Math.sin(yaw), 0, -Math.cos(yaw)) });
    p.step(dt, input, level); p.invulnTimer = 0; p.freeSkate = true; p.masks = 0; p.lives = 4;
    return p;
  }
  function flight(kind, assist) {
    const p = rider(kind === 'wall' ? 14 : -14, 0, 'classic');
    const response = p.bailResponse;
    const method = kind === 'wall' ? 'wallContact' : 'landing', original = response[method].bind(response);
    let first = null, ready = 0, observedWall = false, arm = 0, airborneGuard = 0, regions = 0;
    response[method] = (...args) => { const amount = original(...args); ready = Math.max(ready, amount); return assist ? amount : 0; };
    p.speed = kind === 'wall' ? 34 : 22;
    p.beginPvpKnockdown(kind === 'wall' ? 8 : 7, 1);
    let frame = 0;
    for (; frame < 200 && p.isBailing; frame++) {
      const hits = kind === 'wall' ? p.ragWallImpacts : p.ragImpacts;
      p.step(dt, input, level);
      if (response.wall) {
        observedWall = true;
        arm = Math.max(arm, Math.hypot(...p.bailMotion.protection.upperBodyDrive.slice(6, 24)));
      }
      if (!p.grounded) airborneGuard = Math.max(airborneGuard, response.guard);
      regions = Math.max(regions, p.ragImpactPose.patch.weights.filter(w => w > .02).length);
      if (first === null && (kind === 'wall' ? p.ragWallImpacts : p.ragImpacts) > hits) {
        first = { y: p.vVel, z: p.axisF.z * p.speed, x: p.axisF.x * p.speed, frame };
      }
    }
    assert.ok(first && p.grounded && !p.isBailing && p.lives === 4, kind+' recovery');
    if (kind === 'wall') assert.ok(observedWall && arm > .1, 'forearms responded before the actual wall');
    assert.ok(ready > .1 && regions > 0, JSON.stringify({ kind, assist, first, ready, regions, arm, airborneGuard }));
    scene.remove(p.group); level.discardedBoards.clear();
    return { first, ready, arm, airborneGuard, regions, recoveryFrame: frame };
  }
  function landOnPalms(sideForce) {
    // This fixture measures Classic's six-region spring impulse directly.
    const p = rider(0, 0, 'classic');
    p.beginPvpKnockdown(5, 1);
    for (const [wrist, x] of [[p.wristL, -.35], [p.wristR, .35]]) {
      wrist.position.copy(wrist.parent.worldToLocal(v(x, -.2, .3)));
    }
    p.group.updateMatrixWorld(true);
    p.kickRagdollContact(up, v(sideForce, 8, 0), 12);
    const weights = Array.from(p.ragImpactPose.patch.weights);
    assert.ok(Math.abs(weights[2] - .5) < .001 && Math.abs(weights[3] - .5) < .001);
    p.bailMotion.advanceContactWaves(dt / 2);
    const velocities = p.bailMotion.velocity.slice();
    scene.remove(p.group);
    return velocities;
  }
  function manual(speed, removeFloor) {
    const p = rider(0);
    p.speed = speed; p.enterManual(1);
    p.balance = 1; p.balanceVel = 5; p.balanceCritT = TUNING.bailGrace + .05;
    const grounds = level.groundMeshes, walls = level.walls;
    p.step(dt, input, level);
    const beganStagger = p.bailStagger.active;
    let plants = 0, tumble = p.ragActive, hits = 0, peakStep = 0;
    const feet = new Map();
    try {
      for (let i = 0; i < 220 && p.state !== 'dead' && p.isBailing; i++) {
        if (removeFloor && i === 8) { level.groundMeshes = []; level.walls = []; }
        p.step(dt, input, level);
        plants = Math.max(plants, p.bailStagger.plants); hits = Math.max(hits, p.ragImpacts);
        peakStep = Math.max(peakStep, p.bailStagger.plantWeight);
        if (p.bailStagger.active && p.bailStagger.plantWeight > .98) {
          const left = p.bailStagger.side * p.bailStagger.positiveSideHip > 0;
          const foot = (left ? p.ankleR : p.ankleL).getObjectByName(left ? 'socket-foot-left' : 'socket-foot-right');
          const miss = foot.getWorldPosition(new THREE.Vector3()).distanceTo(p.bailStagger.plant);
          feet.set(foot.name, Math.min(miss, feet.get(foot.name) ?? Infinity));
        }
        tumble ||= p.ragActive;
      }
      return { beganStagger, plants, tumble, hits, peakStep, feet: Object.fromEntries(feet),
        state: p.state, lives: p.lives, mounted: p.freeSkate, board: !!p.looseBoard };
    } finally { level.groundMeshes = grounds; level.walls = walls; scene.remove(p.group); level.discardedBoards.clear(); }
  }
  try {
    const still = landOnPalms(0), slide = landOnPalms(6);
    for (const wrist of [4, 7]) {
      const start = wrist * 3;
      const change = Math.hypot(...slide.slice(start, start + 3).map((x, i) => x - still[start + i]));
      assert.ok(change > .04, 'both loaded wrists must react on the first spring tick');
    }
    const soft = manual(5, false), hard = manual(15, false), lost = manual(5, true);
    console.log(JSON.stringify({ soft, hard, lost }));
    assert.ok(soft.beganStagger && soft.plants === 2 && !soft.tumble && !soft.hits && soft.peakStep > .95);
    assert.equal(Object.keys(soft.feet).length, 2, 'the rider alternates soles');
    assert.ok(Object.values(soft.feet).every(error => error < .12), JSON.stringify(soft.feet));
    assert.ok(!soft.mounted && soft.board && soft.state === 'ride' && soft.lives === 4);
    assert.ok(!hard.beganStagger && hard.tumble && hard.hits && hard.state === 'ride');
    assert.ok(lost.beganStagger && lost.tumble && lost.state === 'dead' && lost.lives === 3);
    for (const kind of ['floor','wall']) {
      const normal = flight(kind, false), prepared = flight(kind, true);
      console.log(JSON.stringify({ kind, normal, prepared }));
      assert.equal(prepared.first.frame, normal.first.frame);
      if (kind === 'floor') assert.ok(prepared.first.y < normal.first.y * .9 && Math.abs(prepared.first.z) >= Math.abs(normal.first.z));
      else assert.ok(prepared.first.z > 0 && prepared.first.z < normal.first.z * .9);
      rows.push(kind);
    }
    assert.equal(rows.length, 2);
  } finally { Math.random = random; level.dispose(); platform.geometry.dispose(); platform.material.dispose(); }
});
