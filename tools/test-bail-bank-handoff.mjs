// A wall wipeout can finish on a bank. Measure the drawn head, pelvis and
// soles across the last push and the first free steps, including half ticks.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import {makeInput, withSkateRuntime} from './jungle-cup-harness.mjs';

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const asset = name => readFile(new URL('../public/' + name, import.meta.url));
async function glb(file) {
  const bytes = await asset('skate/assets/' + file);
  return loader.parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length), '');
}
const motion = async name => JSON.parse(gunzipSync(await asset('motion-study/' + name + '.json.gz')));
const [rider, clips, jak, skate] = await Promise.all([
  glb('rider-8hLA3rnq.glb'), glb('clips-Cp8eKOfk.glb'), motion('jak/motion'), motion('skate/gameplay'),
]);

await withSkateRuntime(async ({server, scene, level: cup, Level, Player, CONST, THREE}) => {
  const load = id => server.ssrLoadModule('/src/' + id + '.ts');
  const [{RigBinding, createPlayerStarterAnimationSuite}, {createCharacterAnimationRuntime},
    {GameplayAnimationPresentation, gameplayAnimationDocument}, {ParkRiderPose}, {withSkatePresentationRig},
    {bailSurfaceHeight}] = await Promise.all([
    'animation/index', 'characterAnimationRuntime', 'gameplayAnimationScheme', 'shopifySkate/riderPose',
    'animation/skateCatalog', 'character/bailSurface'
  ].map(load));
  const v = (...xyz) => new THREE.Vector3(...xyz), dt = CONST.fixedStep;
  const bank = (name, grade, yaw) => new Level(scene, {id:name, name, data:{
    v:1, name, spawn:[0,.1,0], killY:-100, components:[
      grade ? {t:'ramp', p:[0,-40*grade,0], len:80, rise:80*grade, w:80, yaw}
        : {t:'platform', p:[0,-.5,0], s:[80,1,80], edgeGrinding:false},
      {t:'gate', p:[35,0,-35]}]}});
  // On the straight banks vary the fall line,
  // the direction he faces and the stick held through the end of the rise.
  const cases = [
    ['Jungle Cup',0,0,0], ['high wall',0,0,0], ['flat',0,0,0],
    ['along',.38,0,0], ['across',.38,90,0], ['reverse',.38,180,0],
    ['oblique',.38,-40,-.25], ['steep',1,-47,-.2],
    ['uphill run',.38,0,0,{moveY:1}], ['downhill run',.38,180,0,{moveY:1}],
    ['side run',.5,0,Math.PI/2,{moveX:-1}], ['diagonal run',.38,45,.2,{moveX:.68,moveY:.72}],
  ];
  const mm = metres => Math.round(metres * 1000);
  function check(name, frames, hand, jungle, high, moving) {
    const full = frames.filter(q => q.alpha === 1);
    const at = full.findIndex(q => q.f === hand);
    assert.ok(at >= 12 && full[at + 10], name + ' incomplete get-up');
    const delta = (i, j) => full[i].points[j].clone().sub(full[i-1].points[j]);
    const head = delta(at,0).length(), hips = delta(at,1).length();
    let headStep = 0, change = 0, peak = at, clearance = -Infinity;
    for (let i = at - 10; i <= at + 10; i++) {
      headStep = Math.max(headStep, delta(i,0).length());
      change = Math.max(change, delta(i,0).distanceTo(delta(i-1,0)));
      if (full[i].height > full[peak].height) peak = i;
    }
    assert.ok(head < (moving ? .13 : .05) && hips < (moving ? .09 : .04),
      name + ' snapped at control return, head ' + mm(head) + ' mm, hips ' + mm(hips) + ' mm');
    for (let i = 1; i < frames.length; i++) {
      const q = frames[i], from = frames[i - 1];
      if (Math.abs(q.f - hand) > 10) continue;
      // A quick stride can lift both heels after the push. Through the exchange
      // at least one shoe still bears weight. In the bowl check the whole arc.
      if (jungle || Math.abs(q.f - hand) <= 1) {
        clearance = Math.max(clearance, q.gap);
        assert.ok(q.gap > -.005 && q.gap < .055, name + ' sole clearance ' + mm(q.gap) + ' mm at ' + q.f);
      }
      for (let k = 0; k < q.points.length; k++) {
        const step = q.points[k].distanceTo(from.points[k]);
        assert.ok(step < (jungle ? .08 : .2), name + ' half-tick jump of ' + mm(step) + ' mm at ' + q.f);
      }
    }
    if (jungle) {
      const limit = high ? .125 : .075;
      assert.ok(headStep < limit && change < limit * .65, name + ' lost the arc of the rise');
      assert.ok(peak > at && peak < at + 7 && full[peak].height > full[at+10].height + .025,
        name + ' missing rebound through control return');
    }
    if (moving) assert.ok(full[at].root.distanceTo(full[at+10].root) > .3, name + ' ignored held input');
    console.log(name, 'control tick', hand, 'head', mm(head), 'hips', mm(hips), 'max clearance', mm(clearance), 'mm');
  }

  for (const native of [false, true]) for (const [label, grade, yaw, bearing, move] of cases) {
    const high = label === 'high wall', jungle = high || label === 'Jungle Cup';
    const level = jungle ? cup : bank(label, grade, yaw);
    const name = (native ? 'native ' : 'D + Park ') + label;
    const release = high ? 79 : 76, spill = jungle ? (high ? 83 : 89) : 6;
    const p = new Player(scene);
    const base = RigBinding.fromSculptRuntime(p.animationRig.root).definition;
    const rig = native ? base : RigBinding.fromDefinition(p.animationRig.root, withSkatePresentationRig(base)).definition;
    const doc = createPlayerStarterAnimationSuite(rig);
    const rt = createCharacterAnimationRuntime(p, native ? doc : gameplayAnimationDocument(doc,rig,jak));
    const ink = new THREE.Texture();
    const anim = native ? null : new GameplayAnimationPresentation(p, scene, {jak,skate,ink});
    const park = native ? null : new ParkRiderPose(p, anim.skate.retarget.board, {root:rider.scene, clips:clips.animations});
    park?.install(anim.skate);
    const random = Math.random, point = v();
    const joints = [p.headM, p.legs, p.ankleL, p.ankleR, p.kneeL, p.kneeR, p.wristL, p.wristR];
    try {
      let seed = 42;
      Math.random = () => ((seed = (Math.imul(seed,1664525) + 1013904223) >>> 0) / 4294967296);
      const heading = v(Math.sin(bearing), 0, Math.cos(bearing));
      level.discardedBoards.clear();
      p.competitionMode = jungle; p.endlessDeaths = true; p.rawInput = makeInput();
      p.respawn(level, true, true, {position:v(0,.1,jungle ? 10 : 0), heading});
      p.axisF.copy(heading); p.axisL.set(heading.z,0,-heading.x);
      p.speed = jungle ? 15.3 : 9; p.freeSkate = true; p.groundHit = p.queryGround(level);
      p.pos.y = p.groundHit.y; p.prevPos.copy(p.pos); p.rideNormal.copy(p.groundHit.normal);
      const frames = [];
      let hand = -1;
      for (let f = 0; f < 420; f++) {
        p.restoreRenderPose();
        if (f === spill) {
          if (jungle) { assert.ok(!p.grounded); p.bail(); }
          else { p.invulnTimer = 0; p.bail(p.speed, 'balance', 22); }
          assert.ok(p.isBailing, name + ' missed wipeout');
        }
        const was = p.isBailing, drive = p.bailRecoverT > p.bailRecoverDuration * .70 || hand >= 0;
        const input = p.rawInput = makeInput(jungle && f < release ? {jumpHeld:true, jumpPressed:f === 0} :
          jungle && f === release ? {jumpReleased:true} : drive ? move : {});
        p.beginFixedStep(); p.step(dt, input, level); level.update(dt);
        p.flushLevelCrateRewards(level); p.commitRenderStep(level);
        if (was && !p.isBailing) hand = f;
        const track = p.bailRecoverT > p.bailRecoverDuration * .5 || hand >= 0;
        for (const alpha of track ? [.5,1] : [1]) {
          p.applyRenderInterpolation(alpha);
          p.group.updateMatrixWorld(true);
          if (track) {
            const root = p.group.getWorldPosition(v()), hit = p.groundHit, normal = hit.normal;
            const points = joints.map(node => node.getWorldPosition(v()).sub(root));
            let gap = Infinity;
            for (const {sole} of p.proceduralFootwear) {
              for (let i = 0; i < sole.geometry.attributes.position.count; i++) {
                sole.getVertexPosition(i, point).applyMatrix4(sole.matrixWorld).sub(root);
                let distance = point.dot(normal);
                if (jungle) {
                  // Compare the whole sole with the curve, including the toe over the next facet.
                  point.add(root);
                  const y = bailSurfaceHeight(hit, point.x, point.y - distance / normal.y, point.z);
                  if (Number.isFinite(y)) distance = (point.y - y) * normal.y;
                }
                gap = Math.min(gap, distance);
              }
            }
            frames.push({f, alpha, points, root, gap, height:points[0].dot(normal)});
          }
          if (alpha < 1) p.restoreRenderPose();
        }
        if (hand >= 0 && f - hand >= 10) break;
      }
      if (jungle) {
        const expected = high ? (native ? 181 : 183) : (native ? 216 : 244);
        assert.equal(hand, expected, name + ' recovery clock changed');
        const y = p.groundHit.normal.y;
        assert.ok(high ? y > .4 && y < .45 : y > .45 && y < .95, name + ' missed the bank');
      }
      check(name, frames, hand, jungle, high, !!move);
    } finally {
      if (!jungle) level.dispose();
      Math.random = random; park?.dispose?.(); anim?.dispose(); rt.dispose(); ink.dispose(); scene.remove(p.group);
    }
  }
}, {animationScheme:'native'});
