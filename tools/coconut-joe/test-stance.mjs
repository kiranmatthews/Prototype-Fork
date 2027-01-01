// Use the real Character Lab skater, shoe geometry, grip profile and board.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { withSkateRuntime } from '../jungle-cup-harness.mjs';

await withSkateRuntime(async ({ THREE, server, scene, player }) => {
  const { CutsceneActorInstance, sampleTransformKeys, sampleProceduralBeat } = await server.ssrLoadModule('/src/cutscene/actorRig.ts');
  const { RigBinding, createPlayerStarterAnimationSuite } = await server.ssrLoadModule('/src/animation/index.ts');
  const sceneFile = new URL('../../public/characters/coconut-joe/one-little-pop.json', import.meta.url);
  const { metadata, actors } = JSON.parse(readFileSync(sceneFile, 'utf8'));
  const spec = actors.find(actor => actor.role === 'primary-player');
  assert.ok(spec.proceduralActing.deckStance && spec.snapToGround && spec.transformKeys.length);
  const root = player.animationRig.root;
  const binding = RigBinding.fromSculptRuntime(root, { strict: false });
  const idleClip = createPlayerStarterAnimationSuite(binding.definition).clips.find(c => c.id === spec.idleClipId);
  assert.ok(idleClip);
  const { group, boardG: deck } = player;
  const origin = new THREE.Vector3(4, 2, -7);
  const rotation = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0), 1.91);
  player.pos.copy(origin);
  group.position.copy(origin);
  group.quaternion.copy(rotation);
  const show = deck.visible;
  const stage = { origin, quaternion: rotation, heroHeadCenter: new THREE.Vector3(), heroHeadHeight: .656 };
  const first = sampleTransformKeys(spec.offset, spec.yawDeg, spec.transformKeys, 0);
  const mark = new THREE.Vector3().fromArray(first.offset).applyQuaternion(rotation).add(origin);
  const surface = (x, z) => mark.y + .071 * (x - mark.x) - .04 * (z - mark.z);
  let rays = 0;
  const actor = new CutsceneActorInstance({
    spec, scene, primaryPlayer: player, primaryBinding: binding, idleClip,
    sampleGroundY(x, z) { rays++; return surface(x, z); },
  });
  const anchors = new Map();
  actor.sample(0, stage, anchors, 'framing');
  assert.ok(group.position.distanceTo(origin) < 1e-6, 'Framing probe moved the player');
  actor.plantDeck(mark, first.yawDeg);
  assert.equal(rays, 4);

  const { gripTop, settings } = deck.userData;
  const { overallScale, concaveDepth, frontTruckLocalZ, rearTruckLocalZ, wheelTrackHalfWidth } = settings;
  const soleHeight = gripTop + overallScale * concaveDepth;
  const inverse = new THREE.Matrix4(), point = new THREE.Vector3();
  const previous = [];
  function measure(shoe) {
    let lowest = Infinity;
    const center = new THREE.Vector3(), matrix = new THREE.Matrix4();
    let vertices = 0;
    shoe.traverseVisible(node => {
      if (!node.isMesh) return;
      const attr = node.geometry.attributes.position;
      matrix.multiplyMatrices(inverse, node.matrixWorld);
      for (let i = 0; i < attr.count; i++) {
        point.fromBufferAttribute(attr, i).applyMatrix4(matrix);
        lowest = Math.min(point.y, lowest);
        center.add(point);
        vertices++;
      }
    });
    assert.ok(vertices > 0);
    return { center: center.divideScalar(vertices), lowest };
  }
  let maxSoleError = 0, maxWheelError = 0, maxSkate = 0, grounded = 0, airborne = 0;
  const floorNormal = new THREE.Vector3(-.071, 1, .04).normalize();
  const tail = deck.getObjectByName('Deck_ContinuousRoundedKick');
  const impact = spec.proceduralActing.beats.find(beat => beat.tailPop === 1).t;
  const times = Array.from({ length: 1 + Math.round(metadata.duration * metadata.fps) }, (_, i) => i / metadata.fps);
  times.push(impact);
  let tailGap = Infinity, noseLift = 0;
  for (const time of times.sort((a, b) => a - b)) {
    const { tailPop } = sampleProceduralBeat(spec.proceduralActing, time);
    actor.sample(time, stage, anchors);
    group.updateMatrixWorld(true);
    inverse.copy(deck.matrixWorld).invert();
    for (const [side, ankle] of [player.ankleL,player.ankleR].entries()) {
      const { center, lowest } = measure(ankle);
      maxSoleError = Math.max(maxSoleError, Math.abs(lowest - soleHeight));
      previous[side] ??= center;
      maxSkate = Math.max(maxSkate, previous[side].distanceTo(center));
    }
    const key = sampleTransformKeys(spec.offset, spec.yawDeg, spec.transformKeys, time);
    if (key.offset[1] === 0) {
      grounded++;
      for (const z of [frontTruckLocalZ, rearTruckLocalZ]) for (const sign of [-1, 1]) {
        point.set(sign * wheelTrackHalfWidth, settings.wheelRadius, z)
          .multiplyScalar(overallScale).applyMatrix4(deck.matrixWorld);
        const clearance = point.sub(mark).dot(floorNormal) - overallScale * settings.wheelRadius;
        if (!tailPop || z === rearTruckLocalZ) maxWheelError = Math.max(maxWheelError, Math.abs(clearance));
        else {
          assert.ok(clearance > 0, 'Nose failed to lift at ' + time);
          noseLift = Math.max(noseLift, clearance);
        }
      }
      if (tailPop) {
        const pos = tail.geometry.attributes.position;
        let gap = Infinity;
        for (let i = 0; i < pos.count; i++) {
          point.fromBufferAttribute(pos, i).applyMatrix4(tail.matrixWorld);
          gap = Math.min(gap, point.sub(mark).dot(floorNormal));
        }
        assert.ok(gap > -.00001, 'Deck crossed the ground at ' + time);
        if (time === impact) tailGap = gap;
      }
    } else {
      airborne++;
      if (!tailPop) assert.ok(Math.abs(group.position.y - mark.y - key.offset[1]) < 1e-5, 'Jump followed terrain');
    }
  }
  assert.ok(noseLift > .1 && Math.abs(tailGap) < .0001, 'Kick missed the ground by ' + tailGap);
  assert.ok(maxWheelError < .0001, 'Wheel clearance ' + maxWheelError);
  assert.ok(maxSoleError < .0001, 'Sole clearance ' + maxSoleError);
  assert.ok(maxSkate < .0001, 'Shoe slid ' + maxSkate);
  assert.ok(grounded && airborne);
  assert.equal(rays, 4, 'Sampled the ground again during playback');
  actor.dispose();
  assert.ok(group.position.distanceTo(origin) < 1e-6 && group.quaternion.angleTo(rotation) < 1e-6);
  assert.equal(deck.visible, show);
  console.log('One Little Pop • deck contacts and clean exit', { grounded, airborne, maxSoleError, maxWheelError, maxSkate, tailGap, noseLift });
});
