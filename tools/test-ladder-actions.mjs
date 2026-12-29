// Player controls, objective contacts and routes from spawn. The pose and
// board suites measure the resulting joint and deck paths separately.
import assert from 'node:assert/strict';
import { makeInput, withSkateRuntime } from './jungle-cup-harness.mjs';

const practice = { id: 'rung-actions', name: 'Rung actions', data: {
  v: 1, name: 'Rung actions', spawn: [0, .1, 4.25], killY: -12, components: [
    { t: 'platform', p: [0, -.5, 0], s: [14, 1, 18] },
    { t: 'ladder', p: [0, 5.6, 0], len: 5.6 },
    { t: 'crate', kind: 'wood', p: [1.27, 3.24, .46] },
    { t: 'gate', p: [0, 0, -6] },
  ],
} };

await withSkateRuntime(async ({ server, scene, Level, player: p, level: stock, CONST, THREE }) => {
  const load = name => server.ssrLoadModule('/src/' + name + '.ts');
  const { findLevel } = await load('level');
  const { LadderGrip } = await load('ladder');
  const { hookRung } = await load('animation/ladderCatch');
  const { Replayer, Recorder, isReplayFile } = await load('replay');
  const { legacyLadderReplay, ladderReachEnabled, netVaultEnabled, screenNetVaultEnabled } = await load('boardRulesPolicy');
  const { GEOMETRY_POLICY, legacySupportReplay, legacyTeeterReplay } = await load('footMovementPolicy');
  const { LADDERS } = await load('levels/side-pipe-lab');
  const { fixedStep: dt } = CONST;
  const up = { moveY: 1 }, down = { moveY: -1 }, left = { moveX: -1 }, right = { moveX: 1 };
  const at = () => [p.state, p.pos.toArray().map(n => n.toFixed(2)).join(' '), p.surfaceName].join(' ');
  const vec = () => new THREE.Vector3();
  let level = stock, ticks = 0;
  function start() {
    level.reset(true);
    p.enterLevel(level.id);
    p.competitionMode = false;
    p.endlessDeaths = true;
    p.respawn(level, true);
    scene.updateMatrixWorld(true);
    run(21);
    assert.ok(p.grounded && p.state === 'ride' && !p.heldLadder, 'supported approach');
  }
  function tick(keys = {}) {
    const input = makeInput(keys);
    p.restoreRenderPose();
    p.beginFixedStep();
    p.rawInput = input;
    p.step(dt, input, level);
    level.update(dt);
    p.flushLevelCrateRewards(level);
    p.commitRenderStep(level);
    ticks++;
    assert.ok(p.state !== 'dead' && !p.isBailing && Number.isFinite(p.pos.lengthSq()), at());
  }
  function run(frames, input) {
    for (let i = 0; i < frames; ++i) tick(input);
  }
  // A contact can stay on its target even while the knee or wrist
  // flips around it. Inspect the displayed bend on both sides.
  function watchTurn(joint, degrees) {
    const current = new THREE.Quaternion();
    const limbs = ['left', 'right'].map(side => {
      const node = p.group.getObjectByName(joint + '-' + side);
      return { node, previous: node.getWorldQuaternion(new THREE.Quaternion()).normalize() };
    });
    return () => {
      for (const { node, previous } of limbs) {
        node.getWorldQuaternion(current).normalize();
        const turn = THREE.MathUtils.radToDeg(previous.angleTo(current));
        assert.ok(turn < degrees, node.name + ' turned ' + turn.toFixed(1) + '° in one tick at ' + at());
        previous.copy(current);
      }
    };
  }
  // The wrist can rotate smoothly while the fingers still bend back
  // over the forearm. Measure the free hand in elbow space.
  function checkFreeHand(side) {
    const hand = p.group.getObjectByName('wrist-' + side);
    const fingers = vec().set(0, -1, 0).applyQuaternion(hand.quaternion);
    const bend = THREE.MathUtils.radToDeg(hand.position.angleTo(fingers));
    assert.ok(bend < 95, side + ' hand folded ' + bend.toFixed(1) + '° at ' + at());
  }
  function until(check, input, limit = 300) {
    for (let i = 0; i < limit; ++i) {
      tick(input);
      if (check()) return;
    }
    assert.fail('No ' + check + ' at ' + at());
  }
  function loadJump(frames, input = {}) {
    tick({ ...input, jumpPressed: true, jumpHeld: true });
    run(frames - 1, { ...input, jumpHeld: true });
  }
  function jump(frames, input) {
    loadJump(frames, input);
    tick({ ...input, jumpReleased: true });
    assert.equal(p.state, 'air', 'charged launch at ' + at());
  }
  function hopUp(ladder) {
    const start = p.ladderGrip.height;
    jump(25, up);
    assert.equal(p.ropeReleaseDuration, 0, 'look for a higher bar on the way up');
    let reach = 0, previous;
    const hip = p.group.getObjectByName('hips');
    until(() => {
      const next = hip.getWorldPosition(vec());
      if (previous) assert.ok(Math.abs(next.sub(previous).dot(ladder.out)) < .26, 'ease the belt back to the frame ' + at());
      previous = hip.getWorldPosition(vec());
      if (p.ladderSpot?.grip.ladder === ladder) reach = Math.max(reach, p.ladderSpot.open);
      if (p.heldLadder) return true;
      assert.ok(p.state === 'air' && p.pos.clone().sub(ladder.anchor).dot(ladder.out) > .18,
        'stay outside the ladder instead of climbing through the deck ' + at());
    }, up, 48);
    assert.equal(p.heldLadder, ladder, 'regain the same face');
    const upper = p.ladderGrip.lastStep; // the top two rungs are hand holds
    assert.ok(p.ladderGrip.height >= Math.min(start + ladder.pitch, upper) && p.ladderGrip.height > start,
      'take at least a rung or reach the highest foothold from ' + start + ' at ' + at());
    assert.ok(reach > .65, 'open the glove before landing the upward leap');
  }
  function climbOff(input, expectedY) {
    assert.ok(p.heldLadder);
    until(() => !p.heldLadder, input);
    assert.ok(p.grounded && Math.abs(p.pos.y - expectedY) < .02, 'feet on landing at ' + at());
  }

  start();
  const [steel] = stock.ladders;
  // No special button for a catch. Run, jump and let go of the stick
  // when the gloves are in reach, without explicitly asking for Up.
  jump(23, up);
  until(() => p.pos.z < .94, up, 32);
  assert.ok(p.ladderSpot?.grip.ladder === steel && p.ladderSpot.open > .6, 'reach before the contact tick');
  until(() => p.heldLadder, {}, 4);
  assert.equal(p.heldLadder, steel);
  assert.equal(p.ladderGrip.entry, 'air');
  assert.ok(p.ladderGrip.height > 2 && p.ladderGrip.height < 3.7, 'mid-height catch');
  const y = p.ladderGrip.height;
  run(25);
  assert.equal(p.ladderGrip.height, y, 'the climber can wait on that exact hold');
  const [target] = stock.crates;
  assert.ok(target.alive);
  tick({ spinPressed: true, spinHeld: true });
  assert.ok(!p.spinning && target.alive, 'wind-up before contact');
  until(() => !target.alive, {}, 14);
  assert.ok(p.spinning, 'reaches the overhead crate during the sweep');
  run(32);
  assert.ok(p.heldLadder === steel && !p.spinning && !p.ladderGrip.spin, 'regrips after the attack');
  loadJump(25, right);
  assert.ok(p.ladderGrip.charge > .99 && p.ladderGrip.height === y, 'hold the charge on the rung');
  tick({ jumpReleased: true, ...right });
  assert.ok(!p.heldLadder && p.vVel > 10);
  assert.ok(!p.ladderReach && p.ropeReleaseDuration > 0, 'open space keeps the charged backflip');
  run(13, up);
  assert.ok(p.state === 'air' && !p.heldLadder, 'no recapture by the same frame at takeoff');

  // Feet below the frame. No contact on the back, beyond an arm's
  // reach, or while deliberately dropping through the catching zone.
  const from = steel.feet(0, vec()), unsupported = () => false;
  const flight = { vx: 0, vy: -9, vz: 0, planar: false, board: false, requested: false };
  const catchAt = (x, y, z, skip = false) =>
    LadderGrip.catch(steel, vec().set(x, y, z), skip, false, unsupported, flight);
  for (const sign of [-1, 1]) {
    const save = catchAt(.92 * sign, 1.4, from.z);
    assert.ok(save?.entry === 'save' && save.catchSide === -sign);
    assert.equal(catchAt(1.18 * sign, 1.4, from.z), null);
  }
  const low = catchAt(0, -1.5, from.z);
  assert.ok(low?.entry === 'save' && low.catchGap === 1.5);
  assert.equal(catchAt(0, -1.8, from.z), null);
  assert.equal(catchAt(0, 1, -.2), null);
  assert.equal(catchAt(0, 1, from.z, true), null);

  const recorder = new Recorder(), player = new Replayer();
  recorder.start('side-pipe-lab');
  recorder.record(makeInput(up));
  const file = recorder.export();
  assert.ok(isReplayFile(file));
  assert.equal(file.ladderPolicy, 5);
  assert.equal(file.geometryPolicy, GEOMETRY_POLICY);
  for (const invalid of [0, 4.5, 6, '5']) assert.equal(isReplayFile({ ...file, ladderPolicy: invalid }), false);
  // The original rigging recordings predate the new edge saves.
  const original = { ...file, ladderPolicy: 1, geometryPolicy: 10 };
  assert.ok(isReplayFile(original));
  player.begin(original);
  try {
    assert.ok(!legacyLadderReplay() && !ladderReachEnabled(), 'existing rigging recordings keep their spin input');
    assert.ok(!legacySupportReplay() && legacyTeeterReplay(), 'version 10 keeps its support and edge rules');
    assert.equal(catchAt(.92, 1.4, from.z)?.entry, 'save');
  } finally { player.end(); }
  player.begin({ ...file, ladderPolicy: undefined, geometryPolicy: 9 });
  try {
    assert.ok(legacyLadderReplay() && legacySupportReplay());
    assert.equal(catchAt(.92, 1.4, from.z), null, 'old takes preserve their misses');
  } finally { player.end(); }
  assert.ok(ladderReachEnabled() && !legacyLadderReplay() && !legacySupportReplay() && !legacyTeeterReplay());

  // Jump from the same low hold on every try. A single tick of Up just
  // before the apex should be enough, even when released before the catch.
  function rungTap(when, after = {}) {
    start();
    until(() => p.heldLadder, up, 60);
    until(() => p.ladderGrip.height >= 1.2, up, 96);
    jump(2, when === 0 ? up : {});
    for (let n = 1; n <= 38 && !p.heldLadder; n++)
      tick(when === 0 || n === when ? up : n > when ? after : {});
    return p.heldLadder === steel ? hookRung(p.ladderGrip, true, vec()).y : 0;
  }
  assert.equal(rungTap(6), 0, 'early Up must not queue a whole jump');
  assert.equal(rungTap(-1), 0, 'a free jump still leaves the ladder');
  const heldRow = rungTap(0);
  assert.ok(heldRow > 0 && rungTap(18) > heldRow, 'a well-timed tap hooks a higher bar than held Up');
  assert.ok(rungTap(26) > heldRow, 'a tap just after the apex also works');
  assert.equal(rungTap(18, down), 0, 'Down cancels a pending catch');
  assert.equal(rungTap(18, left), 0, 'steering away cancels the buffered tap');
  const heldOnly = { ...file, ladderPolicy: 2 };
  assert.ok(isReplayFile(heldOnly));
  player.begin(heldOnly);
  try {
    assert.ok(ladderReachEnabled() && !netVaultEnabled());
    assert.equal(rungTap(18), 0, 'earlier recordings require held Up');
    assert.equal(rungTap(0), heldRow, 'holding Up keeps the same hold');
  } finally { player.end(); }

  const timed = { ...file, ladderPolicy: 3 };
  assert.ok(isReplayFile(timed));
  player.begin(timed);
  try {
    assert.ok(!netVaultEnabled(), 'V3 keeps the old net jump');
    assert.ok(rungTap(18) > heldRow, 'V3 catches the timed tap on a ladder');
  } finally { player.end(); }
  const vertical = { ...file, ladderPolicy: 4 };
  assert.ok(isReplayFile(vertical));
  player.begin(vertical);
  try {
    assert.ok(netVaultEnabled() && !screenNetVaultEnabled(), 'V4 only recognises upward releases');
  } finally { player.end(); }
  assert.ok(screenNetVaultEnabled(), 'live play can aim over an angled yard again');

  // Enter the real forward practice bay down the centre and steer to
  // either rail. A digital stick all the way out must still find a hold.
  level = new Level(scene, findLevel('side-pipe-lab-forward'));
  try {
    const [fixed, rope, net] = level.ladders;
    // Aim just outside the left post. Moving the launch back by five
    // ticks changes a deep one-arm swing into a catch at shoe height.
    const pointOf = id => p.group.getObjectByName(id).getWorldPosition(vec());
    for (const low of [false, true]) {
      const position = fixed.anchor.clone().addScaledVector(fixed.out, low ? 6.58 : 5.83)
        .addScaledVector(fixed.right, .99).setY(LADDERS.floor + .1);
      p.respawn(level, true, false, { position, heading: fixed.out.clone().negate() });
      run(24);
      jump(22, up);
      until(() => p.heldLadder, up, 42);
      const g = p.ladderGrip;
      assert.ok(p.heldLadder === fixed && g?.entry === 'save' && !g.board, at());
      const high = g.catchSide === -1 ? 'left' : 'right', free = high === 'left' ? 'right' : 'left';
      const bar = fixed.at(Math.round(g.caughtStride + 2.82) * fixed.pitch, vec());
      const startY = pointOf('hips').y;
      let lowest = startY, anchor, planted = 0;
      for (let i = 0; i < 34; i++) {
        const hips = pointOf('hips');
        lowest = Math.min(lowest, hips.y);
        if (i < 16) checkFreeHand(free);
        if (i >= 4 && i < 17) {
          const on = pointOf('socket-grip-' + high).sub(bar);
          assert.ok(Math.abs(on.y) < .05 && Math.abs(on.dot(fixed.out)) < .05, 'hold the bearing glove at ' + i + ' on ' + g.caughtStride + ' offset ' + on.toArray());
          if (i === 8) assert.ok(pointOf('socket-grip-' + free).sub(bar).dot(fixed.out) > .5, 'free arm trails the fall');
        }
        if (low) {
          const sole = pointOf('socket-foot-' + free);
          assert.ok(sole.y > LADDERS.floor - .006, 'do not swing below a solid floor');
          if (sole.y < LADDERS.floor + .008 && i < 14) {
            anchor ??= sole;
            assert.ok(sole.distanceTo(anchor) < .012, 'the push foot takes weight without sliding');
            planted++;
          }
        }
        tick();
      }
      assert.ok(startY - lowest > (low ? .35 : .65) && pointOf('hips').y - lowest > .24, 'stretch then recoil');
      if (low) assert.ok(planted >= 5, 'land into the catch');
      else {
        // The low-hop clamber probe sees a deck one tick before
        // the reaching glove touches the neighbouring ladder.
        run(11);
        run(10, up);
        run(27);
        jump(25, right);
        until(() => p.heldLadder, right, 32);
        assert.equal(p.heldLadder, rope, 'take the rope without vaulting through it');
      }
    }
    for (const [ladder, side] of [[fixed, left], [rope, right]]) {
      start();
      run(111, down);
      run(15);
      run(21, side);
      run(22);
      assert.ok(Math.abs(p.pos.z) > 2.34, 'at the edge of the six-metre lane');
      until(() => p.heldLadder, up, 44);
      assert.equal(p.heldLadder, ladder, at());
      assert.ok(!p.ladderGrip.planar && p.ladderGrip.entry === 'floor');
      run(62, up);
      run(21);
      hopUp(ladder);
      until(() => p.ladderGrip.pull > .26, up);
      const before = p.pos.clone();
      run(7, down);
      assert.ok(p.ladderGrip.pull < .18 && p.pos.distanceTo(before) < .7, 'reverse over the lip');
      run(2, up);
      climbOff({}, LADDERS.top);
      assert.ok(p.pos.x > ladder.anchor.x + .7 && Math.abs(p.pos.z - ladder.anchor.z) < .05);
      tick(down);
      assert.ok(p.heldLadder === ladder && p.ladderGrip.entry === 'deck', 'step back over the edge');
      // Cross the last gap of a charged leap upright with the near hand
      // already reaching. The same charge into open air can still flip.
      until(() => p.ladderGrip.height < 1.15, down);
      run(22);
      const aim = side === left ? right : left;
      loadJump(24, aim);
      const rear = aim === right ? 'left' : 'right';
      const shoe = p.group.getObjectByName('socket-foot-' + rear);
      const fingers = p.group.getObjectByName('socket-grip-' + rear);
      const fromTread = shoe.getWorldPosition(vec()), fromHold = fingers.getWorldPosition(vec());
      tick({ jumpReleased: true, ...aim });
      assert.ok(p.ladderReach?.ladder === (ladder === fixed ? rope : fixed) && !p.ropeReleaseDuration);
      // The upward launch and the lateral speed belong to the controller.
      // Measure only the motion the turning and stretching add to the skull.
      const head = p.group.getObjectByName('head'), point = vec();
      const last = head.getWorldPosition(vec()).sub(p.pos);
      const release = ticks;
      until(() => {
        // On the first step the controller has already moved away.
        // Keep pressure on the old ladder for one last frame.
        if (ticks === release + 1) {
          assert.ok(shoe.getWorldPosition(point).distanceTo(fromTread) < .07, 'push against a tread');
          assert.ok(fingers.getWorldPosition(point).distanceTo(fromHold) < .07, 'peel the second glove last');
        }
        head.getWorldPosition(point).sub(p.pos);
        assert.ok(last.distanceTo(point) < .21, 'continuous head arc across the gap at ' + at());
        last.copy(point);
        return p.heldLadder;
      }, aim, 35);
      assert.equal(p.heldLadder, ladder === fixed ? rope : fixed);
      assert.ok(!p.ladderReach && !p.ladderGrip.board);
      const next = p.heldLadder;
      const row = Math.min(next.count, Math.round(p.ladderGrip.caughtStride + 2.55));
      const hand = p.group.getObjectByName('socket-grip-' + (aim === right ? 'right' : 'left'));
      const trailing = p.group.getObjectByName('wrist-' + (aim === right ? 'left' : 'right'));
      // The support mesh merges separate boxes. The cap is wider than
      // the post and the bolt projects further out only at its centre.
      const support = next.root.children.find(mesh => mesh.isMesh && !mesh.isInstancedMesh);
      const pos = support.geometry.attributes.position;
      const toSupport = support.matrixWorld.clone().invert();
      const posts = [];
      assert.ok(pos.count >= 24 && pos.count % 24 === 0);
      for (let i = 0; i < pos.count; i += 24) {
        const box = new THREE.Box3();
        for (let j = i; j < i + 24; ++j) box.expandByPoint(point.fromBufferAttribute(pos, j));
        posts.push(box.expandByScalar(.001));
      }
      const local = new THREE.Matrix4();
      let vertices = 0;
      const rung = vec();
      for (let n = 0; n < 8; n++) {
        tick(down);
        checkFreeHand(rear);
        next.at(row * next.pitch, rung, .35 * aim.moveX);
        const slip = hand.getWorldPosition(point).distanceTo(rung);
        assert.ok(slip < .004, `leading hand moved ${slip} m off the bar on catch tick ${n + 1}`);
        // A curved reach can miss the post at both ends of a tick but
        // still cut through it halfway. Check the actual glove surface.
        for (const alpha of [.25, .5, .75, 1]) {
          p.applyRenderInterpolation(alpha);
          p.group.updateMatrixWorld(true);
          trailing.traverseVisible(mesh => {
            if (!mesh.isMesh) return;
            local.multiplyMatrices(toSupport, mesh.matrixWorld);
            for (let i = 0; i < mesh.geometry.attributes.position.count; ++i) {
              ++vertices;
              mesh.getVertexPosition(i, point).applyMatrix4(local);
              for (const post of posts) if (post.containsPoint(point))
                assert.fail(`glove inside ladder support at ${n + alpha}, ${point.toArray()}`);
            }
          });
          p.restoreRenderPose();
        }
      }
      assert.ok(vertices > 0, 'trailing glove rendered');
      climbOff(down, LADDERS.floor);
    }
    // Get on the board during a normal forward charge. Jump from the
    // first ladder to its neighbour without steering away from the face.
    for (const [first, next, align, aim] of [[fixed, rope, left, right], [rope, fixed, right, left]]) {
      start();
      run(130, down);
      run(30);
      until(() => p.pos.z * align.moveX > 1.15, align, 60);
      run(22);
      jump(53, up);
      assert.ok(p.freeSkate, 'the approach is a forward ollie');
      until(() => p.heldLadder, up, 38);
      assert.ok(p.heldLadder === first && p.ladderGrip.board && p.ladderGrip.height > .9, at());
      run(24, up);
      loadJump(25, aim);
      tick({ ...aim, jumpReleased: true });
      assert.ok(p.freeSkate && p.axisF.z * aim.moveX > .94);
      run(10, aim);
      assert.equal(p.grabSpinAngle, 0, 'holding the launch direction keeps the board on line');
      until(() => p.heldLadder, aim, 46);
      assert.ok(p.heldLadder === next && p.ladderGrip.board && p.boardG.visible, 'catch the neighbour at ' + at());
      const takeWeight = watchTurn('hip', 50);
      for (let i = 0; i < 25; ++i) {
        tick();
        takeWeight();
      }
      climbOff(up, LADDERS.top);
      assert.ok(p.freeSkate && p.axisF.x > .99 && p.boardG.visible, 'resume in the direction of the landing');
    }
    start();
    until(() => p.pos.x < net.anchor.x - 2.3, down);
    run(30);
    jump(23, up);
    until(() => p.heldLadder, up, 36);
    assert.ok(p.heldLadder === net && p.ladderGrip.entry === 'air' && p.ladderGrip.height > 2);
    run(108, up);
    const grip = p.ladderGrip;
    assert.equal(grip.height, grip.lastStep, 'hold on the high rope with no deck in front');
    run(40, right);
    assert.ok(grip.across > 1.1 && p.pos.z > .9);
    loadJump(22, left);
    assert.ok(grip.across > 1.1 && grip.charge > .8, 'aim without shuffling during preload');
    tick({ jumpCancelled: true });
    run(8);
    assert.ok(p.heldLadder === net && grip.charge === 0, 'cancel does not leap');
    run(110, left);
    assert.ok(grip.across < -1.92 && p.pos.z < -1.8, 'screen left brings the deck within reach');
    climbOff(up, LADDERS.top);
    assert.ok(p.pos.z < -.9 && p.pos.x > net.anchor.x);
    tick(down);
    assert.ok(p.heldLadder === net && p.ladderGrip.entry === 'deck');
    climbOff(down, LADDERS.floor);

    // Walk into the same web, then view the release from either side
    // and head-on. The course and the yaw of the net never change.
    for (const [view, aim, vault, old] of [
      [[0,-1],right,true], [[0,1],left,true], [[.27,-.96],right,true],
      [[0,-1],left,false], [[1,0],right,false], [[0,-1],right,false,true],
    ]) {
      if (old) player.begin(vertical);
      try {
        start();
        until(() => p.pos.x < net.anchor.x - 2.3, down);
        run(30);
        jump(23, up);
        until(() => p.heldLadder, up, 36);
        run(108, up);
        assert.equal(p.heldLadder, net);
        p.camDir.set(view[0],0,view[1]).normalize();
        jump(24, aim);
        assert.equal(p.netLeap, vault ? 'rise' : null, JSON.stringify({view,aim,old}));
        if (vault) {
          until(() => p.pos.x > net.anchor.x, aim, 34);
          assert.ok(p.pos.y > net.anchor.y + .14, 'clear the same yard from either camera');
        }
      } finally {
        p.camDir.set(0,0,-1);
        if (old) player.end();
      }
    }
  } finally { level.dispose(); }

  level = new Level(scene, findLevel('side-pipe-lab'));
  try {
    const [fixed, , net] = level.ladders;
    start();
    until(() => p.pos.x < fixed.anchor.x + .67, left);
    run(8);
    run(174, up);
    run(12);
    assert.equal(p.heldLadder, fixed);
    hopUp(fixed);
    climbOff(up, LADDERS.top);
    // A low hop drops almost half a rung on the last free tick. The
    // glove used to aim one rung low and flick back up on attachment.
    for (const steerAway of [false, true]) {
      start();
      until(() => p.pos.x < fixed.anchor.x + .67, left);
      run(8);
      run(96, up);
      run(12);
      jump(steerAway ? 25 : 6, up);
      if (steerAway) {
        run(24, up);
        const freeArm = watchTurn('shoulder', 65);
        for (let i = 0; i < 17; i++) {
          tick(right);
          freeArm();
          assert.ok(!p.heldLadder, 'steering away cancels the regrip');
        }
      } else {
        run(26, up);
        const bend = watchTurn('elbow', 60);
        let sought;
        for (let i = 0; i < 12; i++) {
          tick(up);
          bend();
          if (p.ladderSpot) sought = p.ladderSpot.height;
        }
        assert.equal(p.heldLadder, fixed);
        assert.ok(Math.abs(hookRung(p.ladderGrip, true, vec()).y - sought) < .02, 'predict the right row');
      }
    }
    start();
    until(() => p.pos.x < fixed.anchor.x + .67, left);
    run(8);
    run(113, up);
    run(12);
    jump(25, {});
    assert.ok(p.ropeReleaseDuration > .4, 'neutral release keeps the backflip');
    const centre = p.group.getObjectByName('socket-head-visual-center');
    until(() => {
      const head = centre.getWorldPosition(vec());
      if (head.y < fixed.anchor.y + .3)
        assert.ok(head.sub(fixed.anchor).dot(fixed.out) > .34, 'clear the face through the flip ' + at());
      return p.grounded;
    }, {}, 55);
    start();
    until(() => p.pos.x < net.anchor.x + 4.9, left);
    run(29);
    until(() => p.heldLadder, up, 6);
    assert.equal(p.heldLadder, net, at());
    run(125, up);
    run(60, right);
    run(165, up);
    assert.ok(p.ladderGrip.planar && p.ladderGrip.across > 2.6 && !p.ladderGrip.pull);
    const high = p.pos.y;
    run(151, left);
    assert.ok(p.ladderGrip.across < -2.6 && Math.abs(high - p.pos.y) < .02, 'cross the high rope');
    climbOff(up, LADDERS.top);
    assert.ok(p.pos.x < net.anchor.x - net.halfWidth && Math.abs(p.pos.z) < .01, 'step onto the side deck');
    tick(down);
    assert.equal(p.heldLadder, net);
    climbOff(down, LADDERS.floor);

    // The same hold/release sequence as an ordinary side-scroll ollie.
    start();
    jump(48, right);
    run(7, up);
    assert.ok(!p.heldLadder && Math.abs(p.grabSpinAngle) > .5, 'Up still turns an ollie away from the ladders');
    // Cancel late, when the reaching glove is already out over the nose.
    // Leave time for the shoulder to come back before the spin resumes.
    start();
    jump(48, left);
    run(12, up);
    const stretched = p.ladderSpot?.open;
    assert.ok(stretched > .5 && !p.heldLadder, 'reach before contact');
    const turningBack = watchTurn('wrist', 48);
    for (let i = 0; i < 4; ++i) {
      tick(down);
      turningBack();
    }
    assert.ok(p.ladderSpot?.open < stretched && !p.heldLadder && Math.abs(p.grabSpinAngle) < .15,
      'withdraw the glove before turning');
    for (let i = 0; i < 14; ++i) {
      tick(down);
      if (i < 8) turningBack();
    }
    assert.ok(!p.heldLadder && !p.ladderSpot && Math.abs(p.grabSpinAngle) > .15,
      'holding Down passes the ladder and restores the turn');
    // Carry a board into the ladder, let go of Up after take-off, then
    // give a single new Up before the peak.
    start();
    jump(48, left);
    until(() => p.heldLadder, up, 20);
    run(32, up);
    const startHeight = p.ladderGrip.height;
    jump(6, up);
    run(4, up);
    run(13);
    tick(up);
    until(() => p.heldLadder, {}, 16);
    assert.ok(p.heldLadder === fixed && p.ladderGrip.board && p.ladderGrip.height >= startHeight + fixed.pitch,
      'carry the board to a higher hold on a timed re-press');
    // Attack while the deck is still climbing past the elbow. The free
    // hand used to bend back over the cuff as it changed direction.
    for (const moveX of [-1, 1]) {
      start();
      jump(48, left);
      until(() => p.heldLadder, up, 20);
      run(12, up);
      assert.ok(p.ladderGrip?.stowing);
      const hand = p.ladderGrip.catchSide < 0 ? 'right' : 'left';
      const turn = watchTurn('wrist', 65);
      for (let i = 0; i < 8; i++) {
        tick({ moveX, spinPressed: i === 0, spinHeld: true });
        assert.equal(p.ladderGrip.spinSide, moveX);
        assert.ok(p.ladderGrip.spin > 0 && p.boardG.visible);
        turn();
        checkFreeHand(hand);
      }
      run(26);
      assert.ok(p.heldLadder === fixed && !p.ladderGrip.spin, 'regain the hold after the early spin');
    }
    // Load the very next jump on the first tick of the catch. The
    // shoulder dips as the free glove passes the truck and turns up.
    start();
    jump(48, left);
    until(() => p.heldLadder, up, 20);
    const chargingHand = p.ladderGrip.catchSide < 0 ? 'right' : 'left';
    const curl = watchTurn('wrist', 55);
    for (let i = 0; i < 23; i++) {
      tick({ ...right, jumpPressed: i === 0, jumpHeld: true });
      curl();
      checkFreeHand(chargingHand);
    }
    assert.ok(p.ladderGrip?.charge > .9 && p.boardG.visible, 'charge through the board catch');
    tick({ ...right, jumpReleased: true });
    assert.ok(p.freeSkate && !p.heldLadder && p.vVel > 8, 'launch with the collected board');

    start();
    jump(48, left);
    assert.ok(p.freeSkate);
    let reaching = 0;
    for (let n = 0; n < 11; ++n) {
      tick(up);
      if (p.ladderSpot?.grip.ladder === fixed) {
        reaching++;
        assert.ok(Math.abs(p.grabSpinAngle) < .15, 'Up reaches instead of turning away from the ladder');
      }
    }
    assert.ok(reaching >= 6, 'spot the fixed ladder before an on-board catch');
    until(() => p.heldLadder, up, 16);
    assert.ok(p.heldLadder === fixed && p.ladderGrip.board && p.boardG.visible);
    const scooping = p.ladderGrip.catchSide < 0 ? 'right' : 'left';
    for (let i = 0; i < 31; i++) {
      if (i < 21) checkFreeHand(scooping);
      tick();
    }
    tick({ spinPressed: true });
    run(32);
    assert.ok(p.heldLadder === fixed && p.ladderGrip.board, 'keeps the deck through the attack');
    loadJump(24, right);
    tick({ jumpReleased: true, ...right });
    assert.ok(p.freeSkate && !p.heldLadder && p.vVel > 8 && p.axisF.x > .98, 'aimed release back onto the board');
  } finally { level.dispose(); }
  console.log('Ladder controls, spin hit, charged leap and both lab approaches passed at', ticks, 'fixed ticks');
}, { levelEntry: practice });
