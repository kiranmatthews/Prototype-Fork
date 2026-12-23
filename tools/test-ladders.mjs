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
  const world = key => p.group.getObjectByName(key).getWorldPosition(new THREE.Vector3());
  for (const direction of [1, -1]) {
    advance(0, direction);
    assert.equal(p.heldLadder, front);
    const steps = new Set();
    for (let n = 0; n < 190 && p.heldLadder; n++) {
      advance(0, direction);
      const grip = p.ladderGrip;
      if (!grip) continue;
      const { mount, pull, landing } = grip;
      if (mount > .61 && mount < .76) {
        assert.ok(Math.abs(world('socket-foot-right').y) < .012, 'one shoe still carrying weight on the floor');
        assert.ok(world('socket-foot-left').y > .33, 'opposite knee lifting toward the odd first step');
        steps.add('floor');
      }
      if (pull > .32 && pull < .38) {
        const hold = front.at(front.len, new THREE.Vector3(), -.365);
        assert.ok(world('socket-grip-left').distanceTo(hold) < .01, 'support fingers stay on the top bar');
        assert.ok(world('wrist-left').y > hold.y + .12, 'palm turns over the bar to push down');
        assert.ok(world('head').sub(world('hips')).dot(front.out) < -.38, 'shoulders lean over the support');
        const last = front.at(front.len - front.pitch, new THREE.Vector3(), -.224);
        assert.ok(world('socket-foot-left').distanceTo(last) < .105, 'push off the last foothold');
        steps.add('press');
      }
      if (pull > .68 && pull < .73) {
        const shoe = landing.clone().addScaledVector(front.right, .2);
        assert.ok(world('socket-foot-right').distanceTo(shoe) < .012, 'one shoe planted on the deck');
        assert.ok(world('socket-foot-left').y > landing.y + .11, 'other shoe still clearing the lip');
        assert.ok(world('hips').y < landing.y + .88, 'bend over the planted knee');
        steps.add('step');
      }
    }
    assert.equal(steps.size, 3, 'support the body through all three transfers in both directions');
    assert.ok(p.grounded && Math.abs(p.pos.y - (direction === 1 ? 3.6 : 0)) < .02);
  }

  // Holding Down on a forward ladder keeps walking toward the camera.
  // Start on the foot that touched down, then turn through the first step.
  const facing = p.bodyGroup.quaternion.clone();
  const startTurn = facing.clone(), exitZ = p.pos.z;
  const toe = world('socket-toe-left');
  for (let n = 0; n < 24; ++n) {
    advance(0, -1);
    if (n < 4) assert.ok(world('socket-toe-left').distanceTo(toe) < .045,
      'pivot on the shoe which came down from the last rung');
    if (n === 3) assert.ok(world('socket-foot-right').y > .09, 'lift the other foot into the turn');
    const delta = facing.angleTo(p.bodyGroup.quaternion);
    assert.ok(delta < .38, `rung to walk turned ${delta} rad on tick ${n}`);
    facing.copy(p.bodyGroup.quaternion);
  }
  assert.ok(facing.angleTo(startTurn) > 3 && p.pos.z > exitZ + .4, 'walk away without pausing');

  // Test a slight bias which reverses the half-turn, then both diagonals.
  // The last rung still chooses the supporting shoe as the player steers.
  for (const steer of [-.05, -1, 1]) {
    p.respawn(stock, true);
    front.feet(0, p.pos);
    p.prevPos.copy(p.pos);
    for (let n = 0; n < 36; ++n) advance(0, 1);
    assert.equal(p.heldLadder, front);
    for (let n = 0; n < 76 && p.heldLadder; ++n) advance(0, -1);
    assert.ok(!p.heldLadder && p.grounded);
    const planted = world('socket-toe-left');
    for (let n = 0; n < 3; ++n) {
      advance(steer, -1);
      assert.ok(world('socket-toe-left').distanceTo(planted) < .045, `pivot while steering ${steer}`);
    }
    assert.ok(world('socket-foot-right').y > .075, `step clear while steering ${steer}`);
    // A raised heel can swing into the lowest bar as the run takes over.
    for (let n = 3; n < 20; ++n) {
      advance(steer, -1);
      const shoe = world('socket-foot-left');
      if (shoe.y > .31) assert.ok(shoe.sub(front.anchor).dot(front.out) > .10,
        `lift the trailing shoe clear of the rung while steering ${steer}`);
    }
  }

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
    const gripDepths = () => ['left', 'right'].map(side => p.group.getObjectByName('socket-grip-' + side).position.z);
    const ordinary = gripDepths();
    const planted = new Set();
    const previous = new Map();
    // A pinned sole socket can still put the toe through the bar on
    // the return stroke. Check both actual shoes on the steel frame.
    const shoes = ['left', 'right'].map(side => p.group.getObjectByName('ankle-' + side));
    const tread = new THREE.Vector3();
    let shoeChecks = 0;
    function checkSoles(grip) {
      for (const ankle of shoes) {
        ankle.updateWorldMatrix(true, true);
        ankle.traverseVisible(mesh => {
          if (!mesh.isMesh || mesh.userData.characterRenderProxy) return;
          const count = mesh.geometry.attributes.position.count;
          for (let i = 0; i < count; ++i) {
            mesh.getVertexPosition(i, tread).applyMatrix4(mesh.matrixWorld);
            if (tread.y < LADDERS.floor - .006)
              assert.fail(ankle.name + ' below the floor during mount ' + grip.mount);
            tread.sub(fixed.anchor);
            const row = Math.round(-tread.y / fixed.pitch);
            if (row >= 0 && row < fixed.count && Math.abs(tread.y + row * fixed.pitch) < .055 &&
                Math.abs(tread.dot(fixed.right)) < fixed.halfWidth && Math.abs(tread.dot(fixed.out)) < .075)
              assert.fail(ankle.name + ' inside rung at stride ' + grip.stride);
          }
          shoeChecks += count;
        });
      }
    }
    let worstDeck = 0, worst = 0, largestStep = 0;
    const tick = (moveX = 0, moveY = 0, button = {}) => {
      p.step(dt, makeInput({ moveX, moveY, ...button }), level);
      level.update(dt);
      p.flushLevelCrateRewards(level);
      p.commitRenderStep(level);
      assert.ok(Math.abs(p.pos.z) < .05 && p.state !== 'dead', 'stay on the play plane');
      const grip = p.ladderGrip;
      if (grip?.ladder === fixed && grip.pull === 0 && !grip.spin && !grip.charge) checkSoles(grip);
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
      if (grip?.exitSide && grip.pull > .32 && grip.pull < .45) {
        const { ladder, exitSide } = grip;
        const side = exitSide > 0 ? 'right' : 'left';
        ladder.at(ladder.len, point, exitSide * ladder.halfWidth);
        point.y += ladder.rope ? .073 : .41;
        assert.ok(world(`socket-grip-${side}`).distanceTo(point) < .012, 'load the corner while stepping around it');
        assert.ok(world(`wrist-${side}`).y > point.y + .12, 'corner supports the wrist');
      }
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
    const bar = LADDERS.floor + (Math.floor(p.ladderGrip.stride) + 4) * fixed.pitch;
    let hooks = 0;
    for (let i = 0; i < 30; i++) {
      tick(0, 1);
      const glove = Math.max(world('socket-grip-left').y, world('socket-grip-right').y);
      const shoe = Math.max(world('socket-foot-left').y, world('socket-foot-right').y);
      if (glove > bar + .08 && shoe < bar - 2 * fixed.pitch - .12) hooks++;
    }
    assert.ok(hooks >= 2, 'hook over the next bar before the shoe finishes its step');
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
    assert.ok(shoeChecks > 0, 'visible shoes checked in motion');
    const closed = gripDepths();
    assert.ok(closed.every(z => z < 0), 'rung sits inside both curled gloves');
    p.enterAnimationPreview();
    assert.deepEqual(gripDepths(), ordinary, 'Studio owns the unmodified hand sockets');
    p.resetAnimationPreview();
    p.exitAnimationPreview();
    assert.deepEqual(gripDepths(), closed, 'restore the grip on returning to the ladder');
    for (let i = 0; i < 22; i++) tick(0, -1);
    assert.ok(p.pos.y < atRest.y - .4);
    until(() => on(LADDERS.top), 0, 1, 'step onto the landing');
    until(() => held(fixed), 0, -1, 'take the fixed ladder back from the deck');
    until(() => on(LADDERS.floor), 0, -1, 'step down from the fixed ladder');
    // Releasing immediately and reversing a tick later must not flash
    // a fully extended pose between two grounded frames.
    for (const ticks of [1, 2]) {
      for (let i = 0; i < 16; i++) tick();
      assert.deepEqual(gripDepths(), ordinary, 'the next grounded pose retains the ordinary hand sockets');
      const center = () => world('socket-head-visual-center').sub(p.pos);
      let previous = center();
      for (const direction of [1, -1]) {
        for (let i = 0; i < ticks; i++) {
          tick(0, direction);
          const now = center();
          assert.ok(previous.distanceTo(now) < .16, 'a short tap carries the drawn pose through the reversal');
          previous = now;
        }
        assert.ok(direction > 0 ? held(fixed) : on(LADDERS.floor), 'tap on and off the first rung');
      }
    }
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
    // Approach the same bar from opposite running strides. An older
    // recording uses a different catch envelope but still needs the
    // incoming palm and elbow, even on the very first climbing tick.
    const { setLegacyLadderReplay } = await server.ssrLoadModule('/src/boardRulesPolicy.ts');
    const arm = side => {
      const wrist = world('wrist-' + side);
      return {
        wrist: wrist.clone().sub(p.pos), elbow: world('elbow-' + side).sub(p.pos),
        glove: wrist.lerp(world('socket-grip-' + side), .55),
      };
    };
    const hands = () => [arm('left'), arm('right')];
    try {
      for (const legacy of [false, true]) for (const sign of [-1, 1]) {
        setLegacyLadderReplay(legacy);
        const position = new THREE.Vector3(LADDERS.fixed - sign * 4, LADDERS.floor + .05, 0);
        p.respawn(level, true, false, { position, heading: new THREE.Vector3(1, 0, 0) });
        for (let n = 0; n < 19; ++n) tick();
        for (let n = 0; n < 44; ++n) tick(sign);
        for (let n = 0; n < 9; ++n) tick();
        let before = hands();
        for (let n = 0; n < 17; ++n) {
          tick(0, 1);
          assert.ok(held(fixed), 'running turn onto steel');
          const after = hands();
          const head = world('socket-head-visual-center');
          assert.ok(after[0].glove.distanceTo(after[1].glove) > .52, 'keep both gloves apart through the turn');
          for (let i = 0; i < 2; ++i) {
            const tag = ' on mount tick ' + n + ' from ' + sign + (legacy ? ' in playback' : '');
            assert.ok(after[i].wrist.distanceTo(before[i].wrist) < (n ? .30 : .065), 'carry the incoming wrist' + tag);
            assert.ok(after[i].elbow.distanceTo(before[i].elbow) < (n ? .23 : .065), 'no elbow reversal' + tag);
            assert.ok(after[i].glove.distanceTo(head) > .51, 'open the glove outside the skull' + tag);
          }
          before = after;
        }
      }
    } finally { setLegacyLadderReplay(false); }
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
}, { animationScheme: process.env.GAMEPLAY_ANIMATION_SCHEME ?? 'D', levelEntry: practiceWall });
