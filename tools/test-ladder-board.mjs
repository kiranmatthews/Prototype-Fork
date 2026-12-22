// Exercise the final overlay too. A second mount on leaving a ladder
// would hide the real board while its ink sequence plays.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { makeInput, withSkateRuntime } from './jungle-cup-harness.mjs';

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const asset = path => readFile(new URL('../public/' + path, import.meta.url));
const glb = async file => {
  const bytes = await asset('skate/assets/' + file);
  return loader.parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length), '');
};
const motion = async name => JSON.parse(gunzipSync(await asset('motion-study/' + name + '.json.gz')));
const [rider, clips, jak, skate] = await Promise.all([
  glb('rider-8hLA3rnq.glb'), glb('clips-Cp8eKOfk.glb'), motion('jak/motion'), motion('skate/gameplay'),
]);
const data = { v: 1, name: 'Mounted ladders', spawn: [0, .05, .9], killY: -10, components: [
  { t: 'platform', p: [0, -.5, 0], s: [40, 1, 40] },
  { t: 'ladder', p: [0, 4, 0], len: 4 },
  { t: 'platform', p: [0, 3.75, -2.4], s: [5, .5, 4] },
  { t: 'rigging', p: [10, 4.2, 0], len: 4.2, amp: .14, speed: 1.2 },
  { t: 'ropeladder', p: [-10, 4.2, 0], len: 4.2, amp: 0 },
  { t: 'platform', p: [-7.5, 3.95, .46], s: [2.8, .5, 3] },
  { t: 'ropeladder', p: [3.68, 5.6, 0], len: 5.6, amp: .072, speed: 1.6 },
  { t: 'gate', p: [0, 0, -16] },
] };

await withSkateRuntime(async ({ server, scene, level, Player, CONST, THREE }) => {
  const [{ RigBinding, createPlayerStarterAnimationSuite }, { createCharacterAnimationRuntime },
    { GameplayAnimationPresentation, gameplayAnimationDocument }, { ParkRiderPose }] = await Promise.all([
    'animation/index', 'characterAnimationRuntime', 'gameplayAnimationScheme', 'shopifySkate/riderPose',
  ].map(id => server.ssrLoadModule('/src/' + id + '.ts')));
  const dt = CONST.fixedStep;
  for (const native of [false, true]) {
    const p = new Player(scene);
    const rig = RigBinding.fromSculptRuntime(p.animationRig.root).definition;
    const doc = createPlayerStarterAnimationSuite(rig);
    const runtime = createCharacterAnimationRuntime(p, native ? doc : gameplayAnimationDocument(doc, rig, jak));
    const ink = new THREE.Texture();
    const presentation = native ? null : new GameplayAnimationPresentation(p, scene, { jak, skate, ink });
    const park = native ? null : new ParkRiderPose(p, presentation.skate.retarget.board, { root: rider.scene, clips: clips.animations });
    park?.install(presentation.skate);
    const board = p.boardG, settings = board.userData.settings;
    const top = settings.boardToGroundDistance * settings.overallScale;
    const head = p.group.getObjectByName('meshy-head-surface');
    const shoes = ['left', 'right'].map(side => p.group.getObjectByName('socket-foot-' + side));
    const at = new THREE.Vector3(), centre = at.clone(), previous = at.clone(), forward = at.clone();
    const turn = new THREE.Quaternion(), before = turn.clone(), toDeck = new THREE.Matrix4();
    let frames = 0, thrown = 0, peak = 0, maxTurn = 0;

    function start(index, yaw = 0, stance = -1) {
      presentation?.skate.setActive(false);
      p.restoreRenderPose();
      level.reset(true);
      level.update(dt);
      const position = level.ladders[index].feet(0, new THREE.Vector3()).setY(.005).setZ(.9);
      const heading = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
      p.competitionMode = false;
      p.respawn(level, true, false, { position, heading });
      p.axisF.copy(heading);
      p.axisL.set(heading.z, 0, -heading.x);
      p.state = 'ride';
      p.groundHit = p.queryGround(level);
      p.freeSkate = p.keepBoardAtRest = p.grounded = true;
      p.sidePose = p.deckPose = p.skatePose = 1;
      p.skateMountT = -1;
      p.visualYaw = yaw;
      p.stance = stance;
      p.deckYawOffset = stance === 1 ? Math.PI : 0;
      runtime.restart();
      presentation?.skate.setActive(true);
      park?.reset();
      thrown = level.discardedBoards.diagnostics.thrown;
      for (let n = 0; n < 23; n++) tick({}, false);
      assert.ok(p.freeSkate && board.visible);
      previous.set(0, top, 0).applyMatrix4(board.matrixWorld).sub(p.pos);
      board.getWorldQuaternion(before).normalize();
    }
    function tick(keys = {}, check = true, expectFlip = false) {
      p.restoreRenderPose();
      p.beginFixedStep();
      p.rawInput = makeInput(keys);
      p.step(dt, p.rawInput, level);
      level.update(dt);
      p.commitRenderStep(level);
      p.group.updateMatrixWorld(true);
      if (!check) return;
      frames++;
      assert.ok(p.boardG === board && board.visible && p.bodyGroup.visible, 'one visible deck');
      assert.equal(level.discardedBoards.diagnostics.thrown, thrown);
      assert.ok(!p.looseBoard && !p.isBailing && !presentation?.skate.boardScribble.active);
      assert.equal(!!p.flipT, expectFlip);
      centre.set(0, top, 0).applyMatrix4(board.matrixWorld);
      const grip = p.ladderGrip;
      if (grip) {
        assert.ok(grip.board && !p.freeSkate && !p.airFromSkate);
        if (grip.age > .48 && !grip.pull) {
          const pelvis = p.group.getObjectByName('hips').getWorldPosition(at);
          const gap = centre.distanceTo(pelvis);
          assert.ok(gap > .26 && gap < .56, 'board follows the back through the spin');
          // All three fixtures face +Z. Project the complete board box
          // onto the face normal, including both ends and truck widths.
          const m = board.matrixWorld.elements;
          const extent = .19 * Math.abs(m[2]) + .74 * Math.abs(m[10]) + (top + .03) * Math.max(0, -m[6]);
          assert.ok(m[14] - extent > grip.ladder.anchor.z + .1, 'deck clears the rigging');
          assert.ok(Math.abs(forward.setFromMatrixColumn(board.matrixWorld, 2).length() - 1) < .001);
        }
      }
      centre.sub(p.pos);
      board.getWorldQuaternion(turn).normalize();
      peak = Math.max(peak, previous.distanceTo(centre));
      maxTurn = Math.max(maxTurn, turn.angleTo(before));
      assert.ok(peak < .32 && maxTurn < .65, 'continuous deck path, including a reversed catch');
      previous.copy(centre);
      before.copy(turn);
      for (const alpha of [1, .5]) {
        if (alpha < 1) {
          p.applyRenderInterpolation(alpha);
          presentation?.skate.constrainRenderPose();
          p.group.updateMatrixWorld(true);
        }
        toDeck.copy(board.matrixWorld).invert().multiply(head.matrixWorld);
        const vertices = head.geometry.attributes.position;
        for (let i = 0; i < vertices.count; i += 16) {
          at.fromBufferAttribute(vertices, i).applyMatrix4(toDeck);
          assert.ok(Math.abs(at.x) > .19 || Math.abs(at.z) > .74 || at.y < 0 || at.y > top + .03, 'clear skull');
        }
        if (alpha < 1) p.restoreRenderPose();
      }
    }
    function climb(moveY, goalY) {
      tick({ moveY });
      assert.ok(p.ladderGrip?.board);
      for (let n = 0; n < 240 && p.ladderGrip; n++) tick({ moveY });
      assert.ok(p.freeSkate && p.grounded && Math.abs(p.pos.y - goalY) < .01);
      for (let n = 0; n < 34; n++) tick();
      assert.ok(!p.ladderBoardOwnsRide && p.freeSkate && p.skateMountT < 0);
      toDeck.copy(board.matrixWorld).invert();
      assert.ok(shoes.some(shoe => {
        shoe.getWorldPosition(at).applyMatrix4(toDeck);
        return Math.abs(at.y - top) < .045 && Math.abs(at.x) < .18 && Math.abs(at.z) < .7;
      }), 'sole planted on the grip at rest');
    }
    function chargeAcross(side, stance) {
      start(side > 0 ? 0 : 3, 0, stance);
      for (let n = 0; n < 66; n++) tick({ moveY: 1 });
      for (let n = 0; n < 24; n++) tick({ moveX: side, jumpHeld: true, jumpPressed: n === 0 });
      assert.ok(p.ladderGrip?.charge > .85);
    }
    // Take a lateral jump in both directions. Check the displayed turn
    // between ticks too, when separate local rotations can unwind the
    // entire body despite matching endpoints in world coordinates.
    function leapAcross(side, stance) {
      chargeAcross(side, stance);
      const watched = ['hips', 'head'].map(id => p.animationRig.jointsById.get(id).node);
      const chest = p.animationRig.jointsById.get('chest').node;
      const lead = p.group.getObjectByName('socket-grip-' + (side > 0 ? 'right' : 'left'));
      const last = watched.map(node => node.getWorldQuaternion(new THREE.Quaternion()).normalize());
      for (let n = 0; n < 52; ++n) {
        tick({ moveX: side, jumpReleased: n === 0 });
        if (!p.ladderGrip) {
          assert.ok(p.freeSkate && p.airFromSkate && p.ladderBoardOwnsRide, 'mounted control during the reach');
          assert.ok(centre.y > .95 && centre.distanceTo(watched[0].getWorldPosition(at).sub(p.pos)) < .56,
            'keep the board slung until the next grip');
          assert.ok(forward.setFromMatrixColumn(chest.matrixWorld, 2).normalize().z < -.65, 'face the rungs');
        }
        if (n === 14) {
          assert.ok((lead.getWorldPosition(at).x - p.pos.x) * side > .73, 'reach out with the leading glove');
          assert.ok(shoes[1].getWorldPosition(at).x - shoes[0].getWorldPosition(forward).x > 1.15,
            'push into split legs');
        }
        for (const alpha of [.5, 1]) {
          p.applyRenderInterpolation(alpha);
          presentation?.skate.constrainRenderPose();
          p.group.updateMatrixWorld(true);
          watched.forEach((node, i) => {
            node.getWorldQuaternion(turn).normalize();
            const angle = last[i].angleTo(turn);
            assert.ok(angle < .31, `${node.name} turned ${angle} radians in half a step at ${n} + ${alpha}`);
            last[i].copy(turn);
          });
          p.restoreRenderPose();
        }
      }
      assert.equal(p.heldLadder, level.ladders[side > 0 ? 3 : 0], 'catch across the gap');
      assert.ok(p.ladderGrip.board, 'climb with the same board after a lateral jump');
    }
    function releaseAcross(away) {
      chargeAcross(1, -1);
      for (let n = 0; n < 30; n++) {
        tick({ moveX: 1, moveY: away || n >= 8 ? -1 : 0, jumpReleased: n === 0 });
        if (n === 7 && !away) assert.ok(centre.y > .95, 'reachable until the direction changes');
        assert.ok(!p.heldLadder && p.freeSkate && p.airFromSkate, 'steer away freely');
        if (n === (away ? 18 : 26))
          assert.ok(!p.ladderBoardOwnsRide && centre.y < .6, 'return the same board underfoot');
      }
    }
    try {
      start(0);
      climb(1, 4);
      climb(-1, 0);
      start(2, Math.PI / 2, 1);
      climb(1, 4.2);
      climb(-1, 0);
      start(1);
      for (let n = 0; n < 75; n++) tick({ moveY: 1 });
      for (let n = 0; n < 47; n++) tick({ moveX: -.9, spinPressed: n === 7 });
      assert.ok(p.ladderGrip.across < -.5);
      for (let n = 0; n < 14; n++) tick({ jumpHeld: true, jumpPressed: n === 0, moveX: -.7 });
      tick({ jumpReleased: true, moveX: -.7 });
      for (let n = 0; n < 32; n++) tick();
      assert.ok(p.freeSkate && p.airFromSkate && !p.ladderBoardOwnsRide);
      // Catch the swinging face in a fast descent. Restart while carrying
      // the board and verify the mount is no longer owned by this catch.
      start(1);
      p.state = 'air';
      p.grounded = false;
      p.groundHit = null;
      p.airFromSkate = true;
      p.pos.y = 1.7;
      p.prevPos.copy(p.pos);
      p.vVel = -14;
      for (let n = 0; n < 44; n++) tick({ moveY: 1 });
      assert.equal(p.ladderGrip?.entry, 'save');
      p.respawn(level, true);
      assert.ok(!p.ladderBoardOwnsRide && !p.ladderGrip);
      start(0);
      for (let n = 0; n < 7; n++) tick({ moveY: 1 });
      tick({ jumpPressed: true, jumpHeld: true });
      tick({ jumpReleased: true });
      for (let n = 0; n < 26; n++) tick();
      assert.ok(p.freeSkate && !p.ladderBoardOwnsRide);
      for (const stance of [-1, 1]) for (const side of [-1, 1]) leapAcross(side, stance);
      releaseAcross(true);
      releaseAcross(false);
      // A flip overrides the reach. Keep measuring the deck as its grip
      // passes upside down, then verify the trick owns the end of the turn.
      chargeAcross(1, 1);
      for (let n = 0; n < 29; n++) {
        tick({ moveX: 1, jumpReleased: n === 0, spinPressed: n === 11, spinHeld: n >= 11 }, true, n >= 11);
      }
      assert.ok(p.freeSkate && p.airFromSkate && !p.ladderBoardOwnsRide);
      console.log('PASS mounted ladders', native ? 'native' : 'D + Park', frames, 'ticks, peak deck travel', peak.toFixed(3), 'm');
    } finally {
      presentation?.dispose();
      runtime.dispose();
      ink.dispose();
    }
  }
}, { animationScheme: 'native', levelEntry: { id: 'mounted-ladders', name: data.name, data } });
