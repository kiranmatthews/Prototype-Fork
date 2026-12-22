// Play the optional practice bay with production poses and unmodified controls.
// Measure planted sockets against the rendered rungs as well as the physics line.
import assert from 'node:assert/strict';
import { makeInput, withSkateRuntime } from './jungle-cup-harness.mjs';

const practiceWall = { id: 'ladder-wall', name: 'Ladder wall', data: {
  v: 1, name: 'Ladder wall', spawn: [2, .1, 0], killY: -10, components: [
    { t: 'platform', p: [0, -.5, 0], s: [20, 1, 40] },
    { t: 'ladder', p: [0, 4, 0], len: 4, yaw: 90 },
    { t: 'ropeladder', p: [5, 4.26, -5.46], len: 4, amp: .24, speed: 1.8 },
    { t: 'ladder', p: [-5, 3.6, -4.46], len: 3.6 },
    { t: 'platform', p: [-5, 3.35, -6.55], s: [3, .5, 3.7] },
    { t: 'gate', p: [0, 0, -16] },
  ],
} };

await withSkateRuntime(async ({ server, THREE, CONST, Level, scene, player: p, level: stock }) => {
  const { findLevel, normalizeCustomLevelData } = await server.ssrLoadModule('/src/level.ts');
  const { LADDERS } = await server.ssrLoadModule('/src/levels/side-pipe-lab.ts');
  const dt = CONST.fixedStep;
  p.competitionMode = false;
  const saved = normalizeCustomLevelData(JSON.parse(JSON.stringify(stock.captureData())));
  assert.equal(saved?.components.find(c => c.t === 'ladder')?.yaw, 90);
  const fixedRungs = stock.ladders[0].root.children.find(c => c.isInstancedMesh);
  const originalBuffer = fixedRungs.instanceMatrix.version;
  // Meet a rotated frame square on, without a platform behind it.
  const advance = (x, y) => {
    p.step(dt, makeInput({ moveX: x, moveY: y }), stock);
    stock.update(dt);
    p.commitRenderStep(stock);
  };
  for (let n = 0; n < 30; n++) advance(0, 0);
  for (let n = 0; n < 80; n++) advance(-1, 0);
  assert.ok(p.pos.x > .38 && p.pos.x < .55 && !p.heldLadder, `fixed frame stops the walk at x=${p.pos.x}`);
  for (let n = 0; n < 155; n++) advance(0, 1);
  const bare = stock.ladders[0];
  assert.ok(p.heldLadder === bare && Math.abs(p.pos.y - (bare.len - 2 * bare.pitch)) < .02,
    'a bare top holds with both hands on the lip for a jump');
  assert.equal(fixedRungs.instanceMatrix.version, originalBuffer, 'the fixed frame never re-uploads its transforms');
  p.respawn(stock, true);
  assert.equal(p.heldLadder, null);

  // A dangling end over a short air gap must drop a descending player
  // exactly once, even when Down is held all the way to the ground.
  const dangling = stock.ladders[1];
  stock.syncLadders();
  dangling.feet(0, p.pos).setY(0);
  p.prevPos.copy(p.pos);
  for (let n = 0; n < 32; n++) advance(0, 1);
  assert.ok(p.heldLadder === dangling);
  for (let n = 0; n < 42 && p.heldLadder; n++) advance(0, -1);
  assert.ok(p.state === 'air' && p.pos.y > .25, 'fall from the moving foot without snapping to a distant floor');
  for (let n = 0; n < 36 && !p.grounded; n++) {
    advance(0, -1);
    assert.equal(p.heldLadder, null, 'holding Down cannot re-grab on the way to the floor');
  }
  assert.ok(p.grounded && Math.abs(p.pos.y) < .02);

  // A deck straight ahead uses a different path over the lip. An odd
  // number of rungs also starts the stride on the other side.
  const front = stock.ladders[2];
  assert.equal(front.count, 5);
  front.feet(0, p.pos);
  p.prevPos.copy(p.pos);
  for (const direction of [1, -1]) {
    advance(0, direction);
    assert.equal(p.heldLadder, front);
    for (let n = 0; n < 190 && p.heldLadder; n++) advance(0, direction);
    assert.ok(p.grounded && Math.abs(p.pos.y - (direction === 1 ? 3.6 : 0)) < .02);
  }

  // Holding Down on a forward ladder keeps walking toward the camera.
  // Start on the foot that touched down, then turn through the first step.
  const facing = p.bodyGroup.quaternion.clone();
  const startTurn = facing.clone(), exitZ = p.pos.z;
  for (let n = 0; n < 24; ++n) {
    advance(0, -1);
    const delta = facing.angleTo(p.bodyGroup.quaternion);
    assert.ok(delta < .38, `rung to walk turned ${delta} rad on tick ${n}`);
    facing.copy(p.bodyGroup.quaternion);
  }
  assert.ok(facing.angleTo(startTurn) > 3 && p.pos.z > exitZ + .4, 'walk away without pausing');

  const entry = findLevel('side-pipe-lab');
  assert.ok(normalizeCustomLevelData(structuredClone(entry.data)));
  for (const [t, invalid] of [['ladder', { len: .5 }], ['ladder', { len: 300 }],
    ['ropeladder', { amp: -.1 }], ['ropeladder', { speed: 40 }]]) {
    const data = structuredClone(entry.data);
    Object.assign(data.components.find(c => c.t === t), invalid);
    assert.equal(normalizeCustomLevelData(data), null);
  }

  const level = new Level(scene, entry);
  try {
    scene.updateMatrixWorld(true);
    p.competitionMode = false;
    p.respawn(level, true);
    const [fixed, rope] = level.ladders;
    const ladders = data => data.components.filter(c => ['ladder','ropeladder','rigging'].includes(c.t));
    assert.deepEqual(ladders(level.captureData()), ladders(entry.data), 'preserve ladder and net settings in an editor copy');
    assert.equal(level.ladders.length, 3);
    assert.equal(level.ladders[2].rigging, true);
    assert.equal(fixed.rope, false);
    assert.equal(rope.rope, true);
    for (const ladder of [fixed, rope]) {
      assert.equal(ladder.count, 8);
      assert.ok(Math.abs(ladder.pitch - .7) < 1e-6);
    }
    const socket = new THREE.Vector3(), point = new THREE.Vector3(), offset = new THREE.Matrix4();
    const planted = new Set();
    const previous = new Map();
    let worstDeck = 0, worst = 0, largestStep = 0;
    const tick = (moveX = 0, moveY = 0, button = {}) => {
      p.step(dt, makeInput({ moveX, moveY, ...button }), level);
      level.update(dt);
      p.flushLevelCrateRewards(level);
      p.commitRenderStep(level);
      assert.ok(Math.abs(p.pos.z) < .05 && p.state !== 'dead', 'stay on the play plane');
      const grip = p.ladderGrip;
      if (grip && grip.age > .28 && grip.mount === 1) {
        for (const key of ['hips', 'head', 'socket-foot-left', 'socket-foot-right', 'socket-grip-left', 'socket-grip-right']) {
          p.group.getObjectByName(key).getWorldPosition(socket);
          const before = previous.get(key);
          if (before) {
            const delta = before.distanceTo(socket);
            largestStep = Math.max(largestStep, delta);
            assert.ok(delta < .16, `${key} jumped ${delta} m at stride ${grip.stride}`);
          }
          previous.set(key, socket.clone());
        }
        if (grip.pull === 0) checkContacts(grip.ladder);
      } else previous.clear();
      if (grip?.pull >= .74 && grip.age >= .23) {
        const side = grip.leadingSide === 1 ? 'right' : 'left';
        p.group.getObjectByName(`socket-foot-${side}`).getWorldPosition(socket);
        point.copy(grip.landing).addScaledVector(grip.ladder.right, grip.leadingSide * .2);
        worstDeck = Math.max(worstDeck, socket.distanceTo(point));
        assert.ok(worstDeck < .025, `${side} sole moved ${worstDeck} m off the deck at ${grip.pull}`);
        planted.add(grip.ladder);
      }
    };
    const until = (goal, moveX, moveY, reason) => {
      for (let i = 0; i < 320 && !goal(); i++) tick(moveX, moveY);
      assert.ok(goal(), `${reason} (${p.state} at ${p.pos.toArray()})`);
    };
    const on = (y) => p.state === 'ride' && p.grounded && Math.abs(p.pos.y - y) < .02;
    const held = (ladder) => p.state === 'rope' && p.heldLadder === ladder && !p.grounded;
    function checkContacts(ladder) {
      const mesh = ladder.root.children.find(c => c.isInstancedMesh);
      const step = p.ladderGrip.stride;
      const plantedFoot = ((ladder.count - Math.floor(step)) % 2 === 0 ? 1 : -1) * p.ladderGrip.leadingSide;
      for (const hand of [true, false]) {
        const side = (hand ? -plantedFoot : plantedFoot) === 1 ? 'right' : 'left';
        const socketName = hand ? 'grip' : 'foot';
        p.group.getObjectByName(`socket-${socketName}-${side}`).getWorldPosition(socket);
        const height = Math.min(ladder.count, Math.floor(step) + 1 + (hand ? 2 : 0));
        mesh.getMatrixAt(mesh.count - height, offset);
        mesh.localToWorld(point.setFromMatrixPosition(offset));
        point.addScaledVector(ladder.right, (side === 'right' ? 1 : -1) * (hand ? .365 : .2));
        if (!hand) { point.y += .061; point.addScaledVector(ladder.out, .055); }
        worst = Math.max(worst, socket.distanceTo(point));
        assert.ok(worst < .003, `${side} ${socketName} slipped ${worst} m from the rung at ${step}`);
      }
    }

    // From normal spawn to the fixed ladder, pause, reverse and climb out.
    until(() => on(LADDERS.floor), 0, 0, 'spawn on top of the wall yard');
    until(() => p.pos.x <= LADDERS.fixed + .1, -1, 0, 'walk left to the first ladder');
    assert.equal(p.heldLadder, null, 'walking past a ladder never grabs it');
    until(() => held(fixed), 0, 1, 'catch the fixed ladder');
    until(() => p.ladderGrip.stride >= 1, 0, 1, 'take the first step');
    const first = p.ladderGrip.height;
    for (let i = 0; i < 30; i++) tick(0, 1);
    assert.ok(Math.abs(p.ladderGrip.height - first - fixed.pitch) < 1e-6,
      'one rung per half second at full stick');
    for (let i = 0; i < 12; i++) tick(0, 1);
    const atRest = p.pos.clone();
    for (let i = 0; i < 24; i++) tick();
    assert.ok(atRest.distanceTo(p.pos) < 1e-6);
    // Stop part-way through a reach. The free glove closes and the toe
    // finds a bar. The small shift of weight never moves either grip.
    const idleBelt = p.group.getObjectByName('hips').getWorldPosition(socket).y;
    let breath = 0;
    for (let i = 0; i < 72; i++) {
      tick();
      breath = Math.max(breath, Math.abs(p.group.getObjectByName('hips').getWorldPosition(socket).y - idleBelt));
      for (const side of ['left', 'right']) for (const hand of [true, false]) {
        p.group.getObjectByName(`socket-${hand ? 'grip' : 'foot'}-${side}`).getWorldPosition(socket);
        const row = (socket.y - LADDERS.floor - (hand ? 0 : .061)) / fixed.pitch;
        assert.ok(Math.abs(row - Math.round(row)) < .005, `${side} contact between rungs at ${row}`);
        assert.ok(Math.abs(socket.z - fixed.anchor.z - (hand ? 0 : .055)) < .004);
      }
    }
    assert.ok(breath > .008 && breath < .04 && atRest.distanceTo(p.pos) < 1e-6);
    for (let i = 0; i < 22; i++) tick(0, -1);
    assert.ok(p.pos.y < atRest.y - .4);
    until(() => on(LADDERS.top), 0, 1, 'step onto the landing');
    until(() => held(fixed), 0, -1, 'take the fixed ladder back from the deck');
    until(() => on(LADDERS.floor), 0, -1, 'step down from the fixed ladder');
    until(() => held(fixed), 0, 1, 'remount from the floor');
    until(() => p.ladderGrip.pull > .34, 0, 1, 'pull over the lip');
    until(() => p.ladderGrip.pull === 0, 0, -1, 'reverse the transfer without changing feet');
    until(() => p.ladderGrip.pull > .34, 0, 1, 'pull up again');
    until(() => on(LADDERS.top), 0, 0, 'a neutral stick finishes the transfer');
    until(() => p.pos.x <= LADDERS.rope + 1.5, -1, 0, 'walk across the landing');

    // Cross the lip in reverse. Rest for a full swing and check both contacts.
    until(() => held(rope), 0, -1, 'descend from the deck onto the rope ladder');
    until(() => p.pos.y < LADDERS.floor + 2.2, 0, -1, 'climb down');
    const height = p.ladderGrip.height;
    let min = Infinity, max = -Infinity;
    for (let i = 0; i < Math.ceil(4 / dt); i++) {
      tick();
      assert.ok(held(rope));
      assert.equal(p.ladderGrip.height, height);
      min = Math.min(min, p.pos.x);
      max = Math.max(max, p.pos.x);
    }
    assert.ok(max - min > 1.2, 'the moving ladder carries the climber');
    until(() => on(LADDERS.floor), 0, -1, 'return to the practice floor');
    assert.equal(planted.size, 2, 'the leading shoe plants on the shared landing in both directions');
    until(() => held(rope), 0, 1, 'catch the moving foot of the ladder');
    until(() => on(LADDERS.top), 0, 1, 'climb the moving ladder onto the deck');
    until(() => held(rope), 0, -1, 'return to the rope ladder');
    until(() => on(LADDERS.floor), 0, -1, 'lower both feet to the floor');
    until(() => held(rope), 0, 1, 'catch again for the leap');
    until(() => p.pos.y > LADDERS.floor + 1.3, 0, 1, 'climb against the swing');
    tick(0, 0, { jumpHeld: true, jumpPressed: true });
    tick(-.8, .6, { jumpReleased: true });
    assert.ok(p.state === 'air' && !p.heldLadder && p.vVel > 0, 'jump on release');
    for (const y of [.6, 0, -1, 0, 1, -1, 1, 0, -1, 1, -1, 1]) {
      tick(-.8, y);
      assert.equal(p.heldLadder, null, 'rapid stick reversals cannot cancel the release cooldown');
    }
    until(() => on(LADDERS.floor), 0, 0, 'land on the practice floor');
    p.respawn(level, true);
    assert.equal(p.heldLadder, null);
    // A 5.6 m recording must still reach the deck on tick 140. Otherwise
    // the stick meant to cross to the rope frame stops the ascent instead.
    const { LadderGrip } = await server.ssrLoadModule('/src/ladder.ts');
    const { setLegacyContactReplay } = await server.ssrLoadModule('/src/boardRulesPolicy.ts');
    setLegacyContactReplay(true);
    try {
      const feet = fixed.feet(0, new THREE.Vector3()), supported = () => true;
      const old = LadderGrip.catch(fixed, feet, false, true, supported);
      assert.ok(old);
      for (const direction of [1, -1]) {
        for (let n = 1; n <= 140; n++)
          assert.equal(old.step(dt, direction, feet, supported), n === 140, 'recorded ladder timing');
      }
    } finally { setLegacyContactReplay(false); }
    console.log(`PASS Side Pipe Lab ladders · ${(max - min).toFixed(2)} m swing · worst planted deviation ${(worst * 1000).toFixed(1)} mm on rungs, ${(worstDeck * 1000).toFixed(1)} mm on deck · peak travel ${(largestStep * 100).toFixed(1)} cm/frame`);
  } finally {
    level.dispose();
  }
}, { animationScheme: 'D', levelEntry: practiceWall });
