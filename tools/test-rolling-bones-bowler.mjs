// Exercise the real marker, storm, player and chase bindings. No screenshots
// or golden coordinates: the contacts are read back from the current clip.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { withSkateRuntime } from './jungle-cup-harness.mjs';

const id = 'rolling-bones-greybox';
const data = JSON.parse(await readFile(new URL('../src/levels/' + id + '.json', import.meta.url), 'utf8'));
// The animation fixture needs the real blocking and chase, not remote
// crate sculpts, collectible effects or decorative geometry.
data.components = data.components.filter(c => c.t === 'bolt' || c.t === 'mesh' &&
  (c.seen || c.cue?.holds || c.nm === 'His fist' || c.nm === 'His hand: wrist'));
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
  const open = boltFor('setter');
  const runner = open.trigger.centre.clone();
  storm.update(.01, runner, [], 0);
  storm.update(open.cue.delay + .01, runner, [], 1);
  assert.ok(actor.root.visible && rig.head.visible);
  assert.equal(level.root.getObjectByName('The bowler: setter'), undefined);
  storm.update(open.seconds + .01, runner, [], 2);
  assert.ok(!rig.head.visible);
  storm.reset(null);

  for (const name of Object.keys(BOWLER_SHOTS)) {
    const start = new THREE.Matrix4();
    for (let i = 0; i <= 20; i++) {
      const t = i / 20;
      // Contacts follow the actual flight clock. A player can wait under
      // the raised ball or pass through before the second flash.
      const overhead = level.boulder.course.actors[1];
      overhead.aloft = Math.max(0, (t - .33) * boltFor(name).seconds);
      const pose = bowlerClip(name, t, name === 'overhead' ? overhead.aloft : undefined);
      show(name, t);
      assert.ok(scale.equals(rig.riderG.scale), name + ' may not scale the skeleton');
      assert.equal(rig.head.visible, !!pose.face, name + ' head visibility');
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

  const stone = level.boulder.course.actors.find(a => a.stone.mesh.userData.bowlerSkull);
  assert.ok(stone && stone.hand);
  assert.equal(actor.rollingSkull.mesh.parent, stone.stone.mesh);
  assert.equal(actor.rollingSkull.mesh.scale.y, 2 * stone.stone.r);
  show('his arm', 1);
  checkPoint(skull.mesh.getWorldPosition(v()), stone.hand.toArray(), 'release marker');
  stone.stone.mesh.visible = true;
  show('his arm', .75);
  assert.equal(rig.head.visible, false, 'no double head in flight');
  stone.stone.mesh.visible = false;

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
  console.log('Rolling Bones bowler passed • %d shots, live rig contacts, replay, skull release and player isolation', Object.keys(BOWLER_SHOTS).length);
}, { levelEntry: { id, name: data.name, data } });
