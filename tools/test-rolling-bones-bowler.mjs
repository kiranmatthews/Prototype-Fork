// Exercise the real marker, storm, player and chase bindings. No screenshots
// or golden coordinates: the contacts are read back from the current clip.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { withSkateRuntime } from './jungle-cup-harness.mjs';

const id = 'rolling-bones-greybox';
const data = JSON.parse(await readFile(new URL('../src/levels/' + id + '.json', import.meta.url), 'utf8'));
// The animation fixture needs the real blocking and chase, not remote
// crate sculpts, collectible effects or decorative geometry.
const props = new Set(['His fist', 'His hand: wrist', 'Beam over the pier', 'His hand under the room',
  'His hand over the table', 'Drumming finger', 'The other stone', 'The other stone: the fire in it',
  'The hand in the roof', 'The biggest stone', 'A sole passes over',
  'His eyes', 'His eyes, on his palm', 'His eyes, behind his shoulder',
  'His head, in pieces', 'A hill of bones', 'White from within']);
data.components = data.components.filter(c => c.t === 'bolt' || c.t === 'bonusplatform' || props.has(c.nm) ||
  c.t === 'mesh' && (c.seen || c.cue?.holds));
await withSkateRuntime(async ({ THREE, level, player, server }) => {
  const { BOWLER_SHOTS } = await server.ssrLoadModule('/src/levels/rolling-bones-bowler.ts');
  const { bowlerClip } = await server.ssrLoadModule('/src/character/bowlerClips.ts');
  const { bowler: actor, storm, setPieces } = level;
  assert.equal(storm.performer, actor);
  const { rig, skull } = actor.motion, stage = actor.stage;
  await actor.ready;
  const v = () => new THREE.Vector3();
  const meter = bone => stage.worldToLocal(bone.getWorldPosition(v()));
  const checkPoint = (p, target, label) => assert.ok(p.distanceTo(v().fromArray(target)) < 1e-4,
    label + ' expected ' + target.join(', ') + ' got ' + p.toArray().join(', '));
  const rider = player.animationRig.root;
  const playerHead = rider.getObjectByName('meshy-head-surface');
  assert.ok(playerHead && skull.mesh);
  assert.notEqual(skull.mesh.material, playerHead.material);
  assert.notEqual(skull.mesh.geometry, playerHead.geometry);
  assert.equal(skull.mesh.geometry.attributes.position.count, playerHead.geometry.attributes.position.count);
  assert.equal(rig.meshyTorso.mesh.geometry, rider.getObjectByName('meshy-torso-surface').geometry);
  assert.equal(rig.meshyShorts.mesh.geometry, rider.getObjectByName('meshy-shorts-surface').geometry);
  assert.notEqual(rig.legs, rider.getObjectByName('hips'));
  assert.ok(rig.riderG.scale.x > 20);
  const scale = rig.riderG.scale.clone();
  const bind = playerHead.matrix.clone();
  const boltFor = name => storm.bolts.find(b => b.data.shows === name);
  function show(name, t) {
    const bolt = boltFor(name);
    assert.ok(bolt, name + ' has a source flash');
    actor.show(new Map([[name, { data: bolt.data, seconds: bolt.seconds, time: t * bolt.seconds }]]));
    actor.root.updateMatrixWorld(true);
    assert.ok(actor.root.visible, name + ' has a performance');
  }

  // The original hold cue is still authoritative. Its painted stand-in
  // never draws over the new finger rig or becomes a new physical object.
  const pinch = setPieces.bodies.find(b => b.cue.holds);
  assert.ok(pinch && !pinch.physical);
  assert.equal(pinch.mesh.layers.mask, 0);
  assert.ok(actor.root.visible);
  assert.ok(!rig.head.visible && rig.arms.right.shoulder.visible);
  assert.equal(actor.reserves.visible, false, 'the lantern reveals only the gripping arm');
  const open = boltFor('setter');
  const runner = open.trigger.centre.clone();
  storm.update(.01, runner, [], 0);
  storm.update(open.cue.delay + .01, runner, [], 1);
  assert.ok(actor.root.visible && rig.head.visible);
  assert.equal(level.root.getObjectByName('The bowler: setter'), undefined);
  storm.update(open.seconds + .01, runner, [], 2);
  assert.ok(!rig.head.visible);
  storm.reset(null);

  const { actors } = level.boulder.course;
  for (const [name, key] of Object.entries(BOWLER_SHOTS)) {
    const start = new THREE.Matrix4();
    for (let i = 0; i <= 20; i++) {
      const t = i / 20;
      // Contacts follow the actual flight clock. A player can wait under
      // the raised ball or pass through before the second flash.
      const thrower = actors[key.release];
      if (thrower) {
        const release = name === 'overhead' ? .33 : name === 'his arm' ? .88 : name === 'two stones' ? .86 : 0;
        thrower.aloft = Math.max(0, (t - release) * boltFor(name).seconds);
      }
      const pose = bowlerClip(name, t, thrower?.aloft);
      show(name, t);
      assert.ok(scale.equals(rig.riderG.scale), name + ' may not scale the skeleton');
      assert.equal(rig.head.visible, !!pose.face, name + ' head visibility');
      assert.equal(actor.reserves.visible, !!key.rack, name + ' stones follow the chest');
      actor.root.traverseVisible(node => {
        assert.ok(node.matrixWorld.elements.every(Number.isFinite), name + ' invalid ' + node.name);
        if (!node.isMesh) return;
        assert.ok(!node.castShadow && node.userData.visualOnly, name + ' remaining scenery must be visual only');
      });
      if (pose.head) checkPoint(meter(skull.mesh), pose.head, name + ' free skull');
      if (!pose.body || pose.scatter) continue;
      const { body } = pose;
      for (const side of ['left', 'right']) {
        const arm = rig.arms[side], leg = rig.lower[side], step = side === 'left' ? body.legL : body.legR;
        checkPoint(meter(arm.wrist), body[side].wrist, name + ' ' + side + ' hand');
        checkPoint(meter(arm.forearm.distalSocket), body[side].wrist, name + ' ' + side + ' sleeve');
        if (step) {
          checkPoint(meter(leg.ankle), step.ankle, name + ' ' + side + ' ankle');
          checkPoint(meter(leg.shin.distalSocket), step.ankle, name + ' ' + side + ' shin');
          if (step.ankle[1] > 0) {
            const shoe = leg.ankle.getObjectByName('sole-' + side), p = v();
            const toStage = new THREE.Matrix4().multiplyMatrices(stage.matrixWorld.clone().invert(), shoe.matrixWorld);
            const positions = shoe.geometry.getAttribute('position');
            for (let j = 0; j < positions.count; j++) {
              const bottom = p.fromBufferAttribute(positions, j).applyMatrix4(toStage).y;
              assert.ok(bottom > -.01, name + ' drove the outsole below the floor');
            }
          }
          if (!step.angles[0] && !step.angles[2] && step.ankle[1] > 0 && step.ankle[1] < 5) {
            const sole = leg.ankle.getObjectByName('socket-foot-' + side);
            assert.ok(Math.abs(meter(sole).y) < 1e-5, name + ' planted foot');
          }
        }
      }
      if (i === 0) start.copy(rig.neck.matrixWorld);
      if (i === 7) assert.ok(!rig.neck.matrixWorld.equals(start), name + ' should not be a freeze frame');
    }
  }

  // The same palm should meet the ramp from either flash, then stay in
  // place between them. No stale rotation after the cue changes frames.
  const body = name => setPieces.bodies.find(b => b.mesh.name === name);
  // Advance out of the opening hold before staging this later insert.
  pinch.mesh.visible = false;
  const wall = body('His hand: wrist');
  wall.phase = 'waiting';
  wall.time = wall.cue.delay;
  show('slap', wall.time / boltFor('slap').seconds);
  const palm = rig.arms.left.wrist;
  const at = bone => bone.getWorldPosition(v());
  const before = at(palm);
  setPieces.step(wall);
  show('slap', wall.cue.delay / boltFor('slap').seconds);
  checkPoint(at(palm), before.toArray(), 'arrival before the wall begins to move');
  wall.time = wall.cue.seconds;
  setPieces.step(wall);
  show('slap', .51);
  const onWall = at(palm);
  assert.ok(onWall.distanceTo(before) > 1, 'the hand must actually come down');
  show('his hand', .05);
  checkPoint(at(palm), onWall.toArray(), 'palm on the wall in the next shot');
  actor.show(new Map());
  checkPoint(at(palm), onWall.toArray(), 'palm on the wall between flashes');
  setPieces.rest(wall);

  // The roof slides past a planted shoe. Read its world-space ankle and
  // orientation from the rig, not the position of the cue that carries it.
  const crossing = body('A sole passes over');
  const ankle = rig.lower.left.ankle;
  crossing.mesh.visible = true;
  crossing.phase = 'moving';
  function stepAcross(t) {
    crossing.time = t * crossing.cue.seconds;
    setPieces.step(crossing);
    actor.show(new Map());
    assert.ok(actor.root.visible && rig.lower.left.hip.visible);
    ankle.updateWorldMatrix(true, false);
    return ankle.matrixWorld.clone();
  }
  const planted = stepAcross(.29), under = at(crossing.mesh);
  const through = stepAcross(.43);
  assert.ok(under.distanceTo(at(crossing.mesh)) > 1, 'the cue travels during the plant');
  assert.ok(planted.elements.every((v, i) => Math.abs(v - through.elements[i]) < 1e-4), 'planted sole');
  const heel = at(ankle).y;
  stepAcross(.91);
  assert.ok(at(ankle).y > heel, 'the heel lifts after contact');
  setPieces.rest(crossing);

  // The departing hand and the stone are independent moving cues. The
  // glove must ride up with the stone for the entire lift.
  const rack = body('The hand in the roof'), biggest = body('The biggest stone');
  rack.mesh.visible = true;
  rack.phase = 'moving';
  rack.time = rack.cue.seconds;
  setPieces.step(rack);
  actor.show(new Map());
  const liftHand = actor.motion.props.right;
  assert.equal(liftHand.root.parent, rack.mesh);
  const hold = at(liftHand.wrist).sub(at(biggest.mesh));
  const floor = at(biggest.mesh);
  rack.phase = 'leaving';
  rack.away = true;
  biggest.phase = 'moving';
  for (const t of [.1, .5, .85]) {
    rack.time = t * rack.cue.back;
    biggest.time = t * biggest.cue.seconds;
    setPieces.step(rack);
    setPieces.step(biggest);
    actor.show(new Map());
    checkPoint(at(liftHand.wrist).sub(at(biggest.mesh)), hold.toArray(), 'the stone stays in the glove');
  }
  assert.ok(at(biggest.mesh).y > floor.y + 1, 'the stone rises');
  setPieces.rest(rack);
  setPieces.rest(biggest);
  setPieces.rest(pinch);

  // A moving support and a drumming hand can both remain on the screen
  // as the actor plays a full shot, without taking control of his wrists.
  const room = level.movers.find(m => m.mesh.name === 'His hand under the room').mesh;
  const table = body('His hand over the table');
  table.mesh.visible = true;
  table.phase = 'done';
  const { props: grips } = actor.motion;
  show('palm outside', .4);
  assert.equal(grips.left.root.parent, room);
  assert.equal(grips.right.root.parent, table.mesh);
  assert.ok(rig.arms.left.shoulder.visible);
  assert.equal(table.mesh.layers.mask, 0);
  const finger = body('Drumming finger');
  const tip = grips.right.glove.fingers.outer.distal;
  const raised = at(tip);
  finger.mesh.visible = true;
  finger.phase = 'done';
  show('palm outside', .6);
  assert.ok(raised.y > at(tip).y, 'one cue depresses the corresponding fingertip');
  setPieces.rest(finger);
  setPieces.rest(table);

  show('lid', 0);
  const grab = at(actor.lid).sub(at(rig.arms.right.wrist));
  const lidStart = at(actor.lid);
  show('lid', .42);
  assert.ok(at(actor.lid).y > lidStart.y, 'the roof lifts with the glove');
  show('lid', 0);
  checkPoint(at(actor.lid).sub(at(rig.arms.right.wrist)), grab.toArray(), 'repeatable grip');

  // At speed these cuts can touch. The stance, silhouette and grip must
  // carry through on both strokes, including the lightning's second pulse.
  const joints = [rig.neck, skull.mesh, rig.arms.right.wrist, rig.arms.right.glove.fingers.index.distal,
    rig.arms.left.wrist, rig.lower.left.ankle, rig.lower.right.ankle];
  for (const [out, into] of [['let go', 'finish'], ['puzzled', 'offer'], ['offer', 'his arm'], ['like a pin', 'apart']]) {
    if (into === 'his arm') actors[BOWLER_SHOTS[into].release].aloft = 0;
    show(out, 1);
    const follow = joints.map(at);
    show(into, 0);
    joints.forEach((node, i) => checkPoint(at(node), follow[i].toArray(), out + ' → ' + into + ' ' + node.name));
  }

  // Load the same skinned artist hands as the browser. A wrist can be
  // exactly on its mark while a thumb passes right through the ball.
  const { createRiggedCartoonHandPairFromScene, attachAndSyncRiggedCartoonHandPair, RIGGED_CARTOON_HAND_ASSET_PATH } =
    await server.ssrLoadModule('/src/character/riggedCartoonHand.ts');
  const bytes = await readFile(new URL('../public/' + RIGGED_CARTOON_HAND_ASSET_PATH, import.meta.url));
  navigator.userAgent ??= 'node'; // The headless gamepad stub omits the field that GLTFLoader reads.
  const source = await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');
  const pair = createRiggedCartoonHandPairFromScene(source.scene);
  attachAndSyncRiggedCartoonHandPair(pair, rig.arms.left.glove, rig.arms.right.glove);
  function clearance(side, centre, radius) {
    const hand = pair[side], point = v();
    hand.syncFrom(rig.arms[side].glove);
    hand.root.updateWorldMatrix(true, true);
    let gap = Infinity;
    for (const mesh of hand.meshes) {
      mesh.skeleton.update();
      for (let i = 0; i < mesh.geometry.attributes.position.count; i++) {
        mesh.getVertexPosition(i, point).applyMatrix4(mesh.matrixWorld);
        gap = Math.min(gap, point.distanceTo(centre) - radius);
      }
    }
    return gap;
  }
  for (const [name, index] of [['let go', 0], ['overhead', 1], ['stride 1', 2], ['two stones', 3]]) {
    const release = actors[index];
    release.aloft = 0;
    show(name, name === 'two stones' ? 1 : .25);
    assert.ok(actor.ball.visible, 'held until launch: ' + name);
    checkPoint(at(actor.ball), release.hand.toArray(), name + ' release point');
    const ready = at(rig.arms.right.wrist);
    show(name, 1);
    checkPoint(at(rig.arms.right.wrist), ready.toArray(), name + ' maintains the hold if the rider waits');
    const sides = name === 'overhead' ? ['left', 'right'] : ['right'];
    const { r, mesh } = release.stone;
    for (const side of sides)
      assert.ok(Math.abs(clearance(side, release.hand, r)) < .02 * r, name + ' ' + side + ' cups the ball');
    release.phase = 'dropping';
    for (let i = 0; i < 18; i++) {
      level.boulder.course.update(1 / 60, player.pos);
      show(name, Math.min(1, (release.delay + release.aloft) / boltFor(name).seconds));
      assert.ok(!actor.ball.visible, 'no second ball in flight: ' + name);
      for (const side of sides) {
        const gap = clearance(side, at(mesh), r);
        assert.ok(gap > -.02 * r, name + ' ' + side + ' clips the throw by ' + -gap + ' m');
      }
    }
    release.phase = 'waiting';
  }
  pair.left.root.removeFromParent();
  pair.right.root.removeFromParent();

  const stone = level.boulder.course.actors.find(a => a.stone.mesh.userData.bowlerSkull);
  assert.ok(stone && stone.hand);
  assert.equal(actor.rollingSkull.mesh.parent, stone.stone.mesh);
  assert.equal(actor.rollingSkull.mesh.scale.y, 2 * stone.stone.r);
  stone.aloft = 0;
  const { body: coals, pair: eyes } = actor.eyes.get('his arm');
  coals.phase = 'waiting';
  coals.time = coals.cue.delay + coals.cue.seconds + .01;
  setPieces.step(coals);
  assert.equal(coals.phase, 'done');
  show('his arm', 1);
  checkPoint(skull.mesh.getWorldPosition(v()), stone.hand.toArray(), 'release marker');
  const orientation = node => node.getWorldQuaternion(new THREE.Quaternion());
  const held = orientation(skull.mesh), heldJaw = skull.mesh.morphTargetInfluences[0];
  assert.ok(!eyes.glow.visible, 'only the real sockets during a flash');
  const light = skull.mesh.localToWorld(v().set(0, -.051, .18));
  actor.show(new Map());
  assert.ok(eyes.glow.visible, 'his eyes can remain in the dark');
  const embers = eyes.glow.geometry.attributes.position, centre = v();
  for (let i = 0; i < embers.count; ++i) centre.add(v().fromBufferAttribute(embers, i));
  checkPoint(eyes.glow.localToWorld(centre.divideScalar(embers.count)), light.toArray(), 'coals sit in the sockets');
  const rolling = actor.rollingSkull.mesh;
  const jaw = () => rolling.morphTargetInfluences[0];
  stone.stone.mesh.visible = true;
  stone.phase = 'dropping';
  stone.aloft = 0;
  level.skullShow.update(level.boulder.course);
  assert.ok(held.angleTo(orientation(rolling)) < 1e-5, 'no change of orientation at the hand');
  assert.ok(Math.abs(jaw() - heldJaw) < 1e-5, 'no jaw pop at release');
  show('his arm', .75);
  assert.equal(rig.head.visible, false, 'no double head in flight');
  actor.show(new Map());
  assert.ok(!eyes.glow.visible, 'no eyes left behind when the skull flies');
  setPieces.rest(coals);
  stone.aloft = stone.flight;
  level.skullShow.update(level.boulder.course);
  assert.ok(orientation(rolling).angleTo(orientation(stone.stone.mesh)) < 1e-5, 'road owns the final spin');
  stone.phase = 'jammed';
  stone.stuck = stone.turns + 1;
  level.skullShow.update(level.boulder.course);
  const gasp = jaw();
  stone.stuck = stone.breaks;
  level.skullShow.update(level.boulder.course);
  assert.ok(gasp > jaw(), 'mouth closes before the skull breaks');
  // The impact cue starts just before the jam expires. Keep one face
  // throughout, then let the exact same triangles follow the road debris.
  const wreck = setPieces.bodies.find(b => b.mesh.name === 'His head, in pieces');
  assert.ok(wreck && !wreck.physical && actor.fragments);
  const heat = body('White from within');
  heat.mesh.visible = true;
  actor.show(new Map());
  assert.ok(!heat.mesh.layers.mask && actor.rollingSkull.impact.value > 0, 'the bolt illuminates actual sockets');
  setPieces.rest(heat);
  const skin = actor.fragments.skin;
  const sphere = stone.stone.mesh;
  wreck.bounds.getCenter(sphere.position);
  sphere.quaternion.identity();
  setPieces.shatter(wreck);
  actor.show(new Map());
  assert.ok(!skin.visible && !wreck.pieces.layers.mask, 'no overlap with the intact skull');
  sphere.visible = false;
  actor.show(new Map());
  wreck.pieces.updateMatrixWorld(true);
  assert.ok(skin.visible && skin.parent === wreck.pieces);
  assert.equal(skin.geometry.attributes.position.count, rolling.geometry.index.count);
  assert.equal(skin.skeleton.bones.length, wreck.blocks.length);
  const vertex = i => skin.getVertexPosition(i, v()).applyMatrix4(skin.matrixWorld);
  const seen = new Set();
  for (let i = 0; i < rolling.geometry.index.count; i += 3) {
    const block = skin.geometry.attributes.skinIndex.getX(i);
    assert.equal(block, skin.geometry.attributes.skinIndex.getX(i + 1));
    assert.equal(block, skin.geometry.attributes.skinIndex.getX(i + 2));
    if (seen.has(block)) continue;
    seen.add(block);
    const shape = rolling.getVertexPosition(rolling.geometry.index.getX(i), v()).applyMatrix4(rolling.matrixWorld);
    checkPoint(vertex(i), shape.toArray(), 'crown stays intact at impact');
  }
  assert.ok(seen.size > 1);
  const piece = wreck.blocks[skin.geometry.attributes.skinIndex.getX(0)];
  const rest = vertex(0), shift = v().set(4, 1, 0);
  piece.position.add(shift);
  actor.show(new Map());
  wreck.pieces.updateMatrixWorld(true);
  checkPoint(vertex(0), rest.add(shift).toArray(), 'follows its own piece');
  setPieces.fly(wreck, 10);
  actor.show(new Map());
  assert.ok(!skin.visible && !wreck.pieces, 'fragments retire on the cue clock');
  assert.equal(actor.rollingSkull.impact.value, 0);
  const heap = body('A hill of bones'), bolt = boltFor('heap');
  heap.mesh.visible = true;
  heap.phase = 'done';
  const hand = () => at(grips.right.wrist);
  const settle = time => actor.show(new Map([['heap', { ...bolt, time: time * bolt.seconds, echo: true }]]));
  settle(.22);
  const reaching = hand();
  assert.equal(grips.right.root.parent, heap.mesh);
  settle(.7);
  assert.ok(hand().y < reaching.y, 'the last hand falls back into the bones');
  setPieces.rest(heap);

  show('arm back', .43);
  const replay = rig.arms.left.wrist.matrixWorld.clone();
  show('apart', .8);
  show('ear', .34);
  show('arm back', .43);
  assert.deepEqual(rig.arms.left.wrist.matrixWorld.toArray(), replay.toArray());
  assert.ok(playerHead.matrix.equals(bind), 'isolated player transforms');
  assert.equal(playerHead.geometry.morphAttributes.position, undefined);
  storm.warm(true);
  assert.ok(actor.root.visible && storm.unseen.includes(skull.mesh));
  storm.warm(false);
  assert.ok(actor.root.visible && !rig.head.visible, 'the lantern still lights the pinch');
  level.resetSetPieces(true);
  assert.ok(setPieces.visited && !pinch.mesh.visible, 'the opening hold only plays once per visit');
  assert.equal(actor.root.visible, false, 'a retry cannot strand a giant hand over the player');
  console.log('Rolling Bones bowler passed • %d shots, skinned grips and releases, replay, skull release and player isolation', Object.keys(BOWLER_SHOTS).length);
}, { levelEntry: { id, name: data.name, data } });
