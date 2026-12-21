// Play the optional practice bay with production poses and unmodified controls.
// Measure planted sockets against the rendered rungs as well as the physics line.
import assert from 'node:assert/strict';
import { makeInput, withSkateRuntime } from './jungle-cup-harness.mjs';

const practiceWall = { id: 'ladder-wall', name: 'Ladder wall', data: {
  v: 1, name: 'Ladder wall', spawn: [2, .1, 0], killY: -10, components: [
    { t: 'platform', p: [0, -.5, 0], s: [20, 1, 40] },
    { t: 'ladder', p: [0, 4, 0], len: 4, yaw: 90 },
    { t: 'ropeladder', p: [5, 4.26, -5.46], len: 4, amp: .24, speed: 1.8 },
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
  for (let n = 0; n < 110; n++) advance(0, 1);
  assert.ok(p.heldLadder === stock.ladders[0] && Math.abs(p.pos.y - 2.4) < .02, 'a bare top holds for a jump');
  assert.equal(fixedRungs.instanceMatrix.version, originalBuffer, 'the fixed frame never re-uploads its transforms');
  p.respawn(stock, true);
  assert.equal(p.heldLadder, null);

  // A dangling end over a short air gap must drop a descending player
  // exactly once, even when Down is held all the way to the ground.
  const dangling = stock.ladders[1];
  stock.syncLadders();
  dangling.feet(0, p.pos).setY(0);
  p.prevPos.copy(p.pos);
  for (let n = 0; n < 12; n++) advance(0, 1);
  assert.ok(p.heldLadder === dangling);
  for (let n = 0; n < 24 && p.heldLadder; n++) advance(0, -1);
  assert.ok(p.state === 'air' && p.pos.y > .25, 'fall from the moving foot without snapping to a distant floor');
  for (let n = 0; n < 36 && !p.grounded; n++) {
    advance(0, -1);
    assert.equal(p.heldLadder, null, 'holding Down cannot re-grab on the way to the floor');
  }
  assert.ok(p.grounded && Math.abs(p.pos.y) < .02);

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
    const ladders = data => data.components.filter(c => c.t === 'ladder' || c.t === 'ropeladder');
    assert.deepEqual(ladders(level.captureData()), ladders(entry.data), 'preserve both ladder settings in an editor copy');
    assert.equal(level.ladders.length, 2);
    assert.equal(fixed.rope, false);
    assert.equal(rope.rope, true);
    const socket = new THREE.Vector3(), point = new THREE.Vector3(), offset = new THREE.Matrix4();
    const planted = new Set();
    let worstDeck = 0, worst = 0;
    const tick = (moveX = 0, moveY = 0, button = {}) => {
      p.step(dt, makeInput({ moveX, moveY, ...button }), level);
      level.update(dt);
      p.flushLevelCrateRewards(level);
      p.commitRenderStep(level);
      assert.ok(Math.abs(p.pos.z) < .05 && p.state !== 'dead', 'stay on the play plane');
      const grip = p.ladderGrip;
      if (grip?.pull > .87) {
        const side = grip.leadingSide === 1 ? 'right' : 'left';
        p.group.getObjectByName(`socket-foot-${side}`).getWorldPosition(socket);
        point.copy(grip.landing).addScaledVector(grip.ladder.right, grip.leadingSide * .2);
        worstDeck = Math.max(worstDeck, socket.distanceTo(point));
        assert.ok(worstDeck < .025, `${side} sole moved ${worstDeck} m off the deck at ${grip.pull}`);
        planted.add(grip.ladder);
      }
    };
    const until = (goal, moveX, moveY, reason) => {
      for (let i = 0; i < 240 && !goal(); i++) tick(moveX, moveY);
      assert.ok(goal(), `${reason} (${p.state} at ${p.pos.toArray()})`);
    };
    const on = (y) => p.state === 'ride' && p.grounded && Math.abs(p.pos.y - y) < .02;
    const held = (ladder) => p.state === 'rope' && p.heldLadder === ladder && !p.grounded;
    function checkContacts(ladder) {
      const mesh = ladder.root.children.find(c => c.isInstancedMesh);
      const step = p.ladderGrip.stride;
      for (const hand of [true, false]) {
        const side = (Math.floor(step) % 2 === 0) === hand ? 'right' : 'left';
        const socketName = hand ? 'grip' : 'foot';
        p.group.getObjectByName(`socket-${socketName}-${side}`).getWorldPosition(socket);
        const height = Math.floor(step) + 1 + (hand ? 4 : 0);
        mesh.getMatrixAt(mesh.count - height, offset);
        mesh.localToWorld(point.setFromMatrixPosition(offset));
        point.addScaledVector(ladder.right, (side === 'right' ? 1 : -1) * (hand ? .32 : .2));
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
    for (let i = 0; i < 66; i++) { tick(0, 1); if (i > 18) checkContacts(fixed); }
    const atRest = p.pos.clone();
    for (let i = 0; i < 24; i++) { tick(); checkContacts(fixed); }
    assert.ok(atRest.distanceTo(p.pos) < 1e-6);
    for (let i = 0; i < 12; i++) tick(0, -1);
    assert.ok(p.pos.y < atRest.y - .4);
    until(() => on(LADDERS.top), 0, 1, 'step onto the landing');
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
      checkContacts(rope);
      min = Math.min(min, p.pos.x);
      max = Math.max(max, p.pos.x);
    }
    assert.ok(max - min > 1.2, 'the moving ladder carries the climber');
    until(() => on(LADDERS.floor), 0, -1, 'return to the practice floor');
    assert.equal(planted.size, 2, 'the leading shoe plants on the shared landing in both directions');
    until(() => held(rope), 0, 1, 'catch the moving foot of the ladder');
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
    console.log(`PASS Side Pipe Lab ladders · ${(max - min).toFixed(2)} m swing · worst planted deviation ${(worst * 1000).toFixed(1)} mm on rungs, ${(worstDeck * 1000).toFixed(1)} mm on deck`);
  } finally {
    level.dispose();
  }
}, { animationScheme: 'D', levelEntry: practiceWall });
