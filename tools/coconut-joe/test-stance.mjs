// Use the real Character Lab skater, shoe geometry, grip profile and board.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { MeshBVH } from 'three-mesh-bvh';
import { withSkateRuntime } from '../jungle-cup-harness.mjs';

await withSkateRuntime(async ({ THREE, server, scene, player }) => {
  const { CutsceneActorInstance, sampleTransformKeys, sampleProceduralBeat } = await server.ssrLoadModule('/src/cutscene/actorRig.ts');
  const { RigBinding, createPlayerStarterAnimationSuite } = await server.ssrLoadModule('/src/animation/index.ts');
  const sceneFile = new URL('../../public/characters/coconut-joe/one-little-pop.json', import.meta.url);
  const { metadata, actors } = JSON.parse(readFileSync(sceneFile, 'utf8'));
  const spec = actors.find(actor => actor.role === 'primary-player');
  assert.ok(spec.proceduralActing.deckStance && spec.snapToGround && spec.transformKeys.length);

  // The director's head aim rotates the performance in Joe's local frame.
  // Sampling out of order must leave both the bob and the stage mark intact.
  {
    const { CoconutJoeActor } = await server.ssrLoadModule('/src/cutscene/coconutJoeActor.ts');
    const { CoconutJoe } = await server.ssrLoadModule('/src/character/coconutJoe/index.ts');
    const { performJoe } = await server.ssrLoadModule('/src/character/coconutJoe/performance.ts');
    const joe = new CoconutJoe(new Int8Array(readFileSync(new URL('husk.bin', sceneFile))), new THREE.Texture());
    const acting = { beats: [{ t: 0 }, { t: 2, headPitchDeg: 12, headYawDeg: -9, headRollDeg: 3 }] };
    const guest = actors.find(a => a.appearance.head === 'coconut-joe');
    const actor = new CoconutJoeActor({ ...guest, proceduralActing: acting }, joe);
    const stage = { origin: new THREE.Vector3(4, 1, 6), quaternion: new THREE.Quaternion().setFromAxisAngle(joe.root.up, 1.1) };
    performJoe(joe, guest.appearance.joeTake, 1);
    const bob = joe.pivot.position.clone();
    const angle = Math.PI / 360;
    const aim = new THREE.Quaternion().setFromEuler(new THREE.Euler(12 * angle, -9 * angle, 3 * angle, 'YXZ'));
    const target = aim.multiply(joe.pivot.quaternion);
    actor.sample(1, stage);
    const mark = joe.root.matrixWorld.clone();
    for (const time of [1, 2, 0, 1.7, 0.3]) {
      actor.sample(time, stage);
      actor.sample(1, stage);
      assert.ok(target.angleTo(joe.pivot.quaternion) < 1e-6);
      assert.ok(joe.pivot.position.equals(bob) && joe.root.matrixWorld.equals(mark));
    }
    actor.dispose();
  }

  const root = player.animationRig.root;
  // Match the mounted player and retargeted idle clip used in main.ts.
  const { withSkatePresentationRig } = await server.ssrLoadModule('/src/animation/skateCatalog.ts');
  const { gameplayAnimationDocument } = await server.ssrLoadModule('/src/gameplayAnimationScheme.ts');
  const skeleton = RigBinding.fromSculptRuntime(root, { strict: false }).definition;
  const binding = RigBinding.fromDefinition(root, withSkatePresentationRig(skeleton), { strict: false });
  const bank = JSON.parse(gunzipSync(readFileSync(new URL('../../public/motion-study/jak/motion.json.gz', import.meta.url))));
  const suite = gameplayAnimationDocument(createPlayerStarterAnimationSuite(binding.definition), binding.definition, bank);
  const idleClip = suite.clips.find(c => c.id === spec.idleClipId);
  assert.ok(idleClip);
  const { group, boardG: deck } = player;
  const origin = new THREE.Vector3(4, 2, -7);
  const rotation = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0), 1.91);
  player.pos.copy(origin);
  group.position.copy(origin);
  group.quaternion.copy(rotation);
  const show = deck.visible;
  const cuffs = ['left','right'].map(side => root.getObjectByName('shorts-leg-length-' + side));
  const shorts = root.getObjectByName('meshy-shorts-surface');
  const original = shorts.geometry;
  const originalWeights = original.attributes.skinWeight.array.slice();
  const rest = cuffs.map(c => ({ position: c.position.clone(), rotation: c.quaternion.clone() }));
  const stage = { origin, quaternion: rotation, heroHeadCenter: new THREE.Vector3(), heroHeadHeight: .656 };
  const first = sampleTransformKeys(spec.offset, spec.yawDeg, spec.transformKeys, 0);
  const mark = new THREE.Vector3().fromArray(first.offset).applyQuaternion(rotation).add(origin);
  const surface = (x, z) => mark.y + .071 * (x - mark.x) - .04 * (z - mark.z);
  let rays = 0;
  const footwear = [];
  for (const ankle of [player.ankleL,player.ankleR]) {
    ankle.traverseVisible(mesh => {
      const { characterPart:part } = mesh.userData;
      if (!mesh.isMesh || !/^procedural-footwear-(lace|side-stripe|outsole)$/.test(part)) return;
      const { geometry } = mesh;
      footwear.push({ mesh, geometry, before:geometry.attributes.position.array.slice(), released:false });
    });
  }
  const soles = footwear.filter(({ mesh }) => mesh.userData.characterPart === 'procedural-footwear-outsole');
  assert.equal(soles.length,2);
  const actor = new CutsceneActorInstance({
    spec, scene, primaryPlayer: player, primaryBinding: binding, idleClip,
    sampleGroundY(x, z) { rays++; return surface(x, z); },
  });
  for (const item of footwear) {
    assert.notEqual(item.mesh.geometry,item.geometry,item.mesh.name+' did not conform');
    item.mesh.geometry.addEventListener('dispose',()=>{ item.released = true; });
  }
  const anchors = new Map();
  assert.notEqual(original,shorts.geometry);
  const cloth = shorts.geometry.attributes.skinWeight;
  let bridged = false;
  for (let i=0; i<cloth.count; i++) {
    const weights = [cloth.getX(i),cloth.getY(i),cloth.getZ(i),cloth.getW(i)];
    assert.ok(Math.min(...weights)>=0 && Math.abs(weights.reduce((a,b)=>a+b)-1)<1e-6);
    if (weights[0] < originalWeights[4*i] && weights[1] > 0 && weights[2] > 0) bridged = true;
  }
  assert.ok(bridged, 'The centre seam should share some of its weight between the thighs');
  let released = false;
  shorts.geometry.addEventListener('dispose',()=>{ released = true; });
  actor.sample(0, stage, anchors, 'framing');
  assert.ok(group.position.distanceTo(origin) < 1e-6, 'Framing probe moved the player');
  actor.plantDeck(mark, first.yawDeg);
  assert.equal(rays, 4);
  const contact = scene.getObjectByName('Deck • contact');
  assert.ok(contact?.isMesh && !contact.material.depthWrite);
  const patches = contact.material.uniforms.wheel.value;

  const { settings } = deck.userData;
  const { overallScale, frontTruckLocalZ, rearTruckLocalZ, wheelTrackHalfWidth } = settings;
  const inverse = new THREE.Matrix4(), point = new THREE.Vector3();
  // Independently clip tread triangles against the edges of the grip in
  // plan view. A vertex-only check misses contacts across a rolled rail.
  function projectedTriangles(mesh, direction) {
    const { attributes: { position }, index } = mesh.geometry;
    const matrix = inverse.clone().multiply(mesh.matrixWorld);
    const pointAt = i => new THREE.Vector3().fromBufferAttribute(position, index ? index.getX(i) : i).applyMatrix4(matrix);
    const result = [];
    for (let i = 0; i < (index?.count ?? position.count); i += 3) {
      const triangle = new THREE.Triangle(pointAt(i), pointAt(i+1), pointAt(i+2));
      const plane = triangle.getPlane(new THREE.Plane());
      if (direction * plane.normal.y < 1e-8) continue;
      const vertices = [triangle.a,triangle.b,triangle.c];
      const { min, max } = new THREE.Box3().setFromPoints(vertices);
      result.push({ vertices, plane, min, max });
    }
    return result;
  }
  function measureSupport(sole, grip) {
    const rail = [Infinity,Infinity];
    for (const shoe of projectedTriangles(sole,-1)) for (const top of grip) {
      if (top.min.x > shoe.max.x || top.max.x < shoe.min.x ||
          top.min.z > shoe.max.z || top.max.z < shoe.min.z) continue;
      let polygon = shoe.vertices;
      for (let i = 0; i < 3 && polygon.length; i++) {
        const a = top.vertices[i], b = top.vertices[(i+1)%3];
        const inside = p => (b.z-a.z)*(p.x-a.x) - (b.x-a.x)*(p.z-a.z);
        const clipped = [];
        for (const [j,p] of polygon.entries()) {
          const q = polygon[(j+1)%polygon.length];
          const u = inside(p), v = inside(q);
          if (u >= 0) clipped.push(p);
          if ((u >= 0) !== (v >= 0)) clipped.push(p.clone().lerp(q,u/(u-v)));
        }
        polygon = clipped;
      }
      for (const p of polygon) {
        const i = p.x > 0 ? 1 : 0;
        rail[i] = Math.min(rail[i], top.plane.distanceToPoint(p) / top.plane.normal.y);
      }
    }
    assert.ok(Math.max(...rail) < .002, sole.name+' rocks on one rail '+rail);
    return Math.abs(Math.min(...rail));
  }
  const previous = new Map();
  function drift(ankle) {
    let distance = 0;
    ankle.traverseVisible(mesh => {
      if (!mesh.isMesh) return;
      const matrix = inverse.clone().multiply(mesh.matrixWorld);
      const attr = mesh.geometry.attributes.position;
      if (!previous.has(mesh)) previous.set(mesh,Array.from({ length:attr.count }, (_,i) =>
        new THREE.Vector3().fromBufferAttribute(attr,i).applyMatrix4(matrix)));
      const reference = previous.get(mesh);
      for (let i = 0; i < attr.count; i++) {
        point.fromBufferAttribute(attr,i).applyMatrix4(matrix);
        distance = Math.max(distance,point.distanceToSquared(reference[i]));
      }
    });
    return Math.sqrt(distance);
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
    if (time === 0) {
      const grip = projectedTriangles(tail,1);
      for (const { mesh } of soles) maxSoleError = Math.max(maxSoleError,measureSupport(mesh,grip));
    }
    maxSkate = Math.max(maxSkate,drift(player.ankleL),drift(player.ankleR));
    const key = sampleTransformKeys(spec.offset, spec.yawDeg, spec.transformKeys, time);
    if (key.offset[1] === 0) {
      grounded++;
      assert.ok(contact.visible);
      let patch = 0;
      for (const z of [frontTruckLocalZ, rearTruckLocalZ]) for (const sign of [-1, 1]) {
        point.set(sign * wheelTrackHalfWidth, settings.wheelRadius, z)
          .multiplyScalar(overallScale).applyMatrix4(deck.matrixWorld);
        const clearance = point.sub(mark).dot(floorNormal) - overallScale * settings.wheelRadius;
        assert.ok(Math.abs(patches[patch++].y - clearance) < .0001, 'Contact shadow missed a wheel');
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
      if (key.offset[1] > 1) assert.ok(!contact.visible);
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
  for (const { mesh, geometry, before, released } of footwear) {
    assert.ok(released,mesh.name);
    assert.equal(mesh.geometry,geometry);
    assert.deepEqual(geometry.attributes.position.array,before);
  }
  assert.ok(released);
  assert.equal(shorts.geometry,original);
  assert.deepEqual(original.attributes.skinWeight.array,originalWeights);
  assert.equal(contact.parent, null);
  cuffs.forEach((c,i) => {
    assert.ok(c.position.distanceTo(rest[i].position) < 1e-6 && c.quaternion.angleTo(rest[i].rotation) < 1e-6);
  });
  assert.ok(group.position.distanceTo(origin) < 1e-6 && group.quaternion.angleTo(rotation) < 1e-6);
  assert.equal(deck.visible, show);
  console.log('One Little Pop • deck contacts and clean exit', { grounded, airborne, maxSoleError, maxWheelError, maxSkate, tailGap, noseLift });

  // The same skater can start a new take immediately after the first.
  // Pin the tail on a cross-slope, catch the board, rewind and skip.
  const challenge = JSON.parse(readFileSync(new URL('bumba-man.json', sceneFile), 'utf8'));
  const pickup = challenge.actors.find(a => a.role === 'primary-player');
  const strike = pickup.proceduralActing.pickupAt;
  const cue = sampleTransformKeys(pickup.offset,pickup.yawDeg,pickup.transformKeys,0);
  const place = new THREE.Vector3().fromArray(cue.offset).applyQuaternion(rotation).add(origin);
  const auto = deck.matrixAutoUpdate;
  const hand = root.getObjectByName('wrist-left');
  const curl = root.getObjectByName('finger-middle-proximal-left');
  const grab = new CutsceneActorInstance({
    spec: pickup, scene, primaryPlayer: player, primaryBinding: binding, idleClip,
    sampleGroundY: (x,z) => place.y + .071*(x-place.x) - .04*(z-place.z),
  });
  grab.sample(0,stage,anchors,'framing');
  grab.plantDeck(place,cue.yawDeg);
  const snapshot = t => {
    grab.sample(t,stage,anchors);
    group.updateMatrixWorld(true);
    return [deck,hand,curl,player.ankleL,player.ankleR].flatMap(n => n.matrixWorld.toArray());
  };
  const start = snapshot(0);
  const open = curl.quaternion.clone();
  // The cuff can cut through the artwork on the deck even when the leg
  // joints clear both rails. Include the skater's live proportion morphs.
  const collisionDeck = tail.geometry.clone();
  const deckTree = new MeshBVH(collisionDeck);
  const denim = new THREE.BufferGeometry();
  const positions = shorts.geometry.attributes.position.clone();
  denim.setAttribute('position',positions);
  denim.setIndex(shorts.geometry.index.clone());
  denim.boundsTree = new MeshBVH(denim);
  function checkDenim(i) {
    for (let v=0; v<positions.count; v++) {
      shorts.getVertexPosition(v,point);
      positions.setXYZ(v,point.x,point.y,point.z);
    }
    denim.boundsTree.refit();
    inverse.copy(tail.matrixWorld).invert().multiply(shorts.matrixWorld);
    assert.ok(!deckTree.intersectsGeometry(denim,inverse),'Shorts crossed the deck at '+i);
  }
  let last, caught, impactClearance, highest = -Infinity;
  const vertices = tail.geometry.attributes.position;
  for (let i=-40; i<=Math.floor((challenge.metadata.duration-strike)*60); i++) {
    const frame = snapshot(strike+i/60);
    assert.ok(frame.every(Number.isFinite));
    checkDenim(i);
    let low = Infinity;
    for (let v=0; v<vertices.count; v++) {
      point.fromBufferAttribute(vertices,v).applyMatrix4(tail.matrixWorld);
      low = Math.min(low,point.sub(place).dot(floorNormal));
    }
    assert.ok(low >= -.00001, 'Tail sank into sand at '+i);
    if (i===0) impactClearance = low;
    if (i>30) {
      highest = Math.max(highest,low);
      const axis = point.setFromMatrixColumn(deck.matrixWorld,2).normalize();
      assert.ok(axis.dot(floorNormal)>.95, 'Dropped deck after catch');
      const wrist = deck.worldToLocal(hand.getWorldPosition(point));
      assert.ok(wrist.distanceTo(new THREE.Vector3(0,deck.userData.gripTop,settings.deckNoseLength*overallScale))<.32);
      assert.ok(curl.quaternion.angleTo(open)>.4, 'Fingers stayed open');
      caught ??= { t: strike+i/60, frame };
    }
    last = frame;
  }
  assert.ok(Math.abs(impactClearance)<.00001 && highest>.05);
  const compare = (a,b) => assert.ok(a.every((v,i) => Math.abs(v-b[i])<1e-6), 'Pickup changed on seek');
  compare(start,snapshot(0));
  compare(caught.frame,snapshot(caught.t));
  compare(last,snapshot(strike+Math.floor((challenge.metadata.duration-strike)*60)/60));
  grab.dispose();
  denim.dispose();
  collisionDeck.dispose();
  assert.equal(deck.matrixAutoUpdate,auto);
  assert.equal(deck.visible,show);
  assert.equal(shorts.geometry,original);
  assert.equal(scene.getObjectByName('Deck • contact'),undefined);
  assert.ok(group.position.distanceTo(origin)<1e-6 && group.quaternion.angleTo(rotation)<1e-6);
  console.log('BUMBA Man! • pickup, seeking and exit', {impactClearance,highest});
});
