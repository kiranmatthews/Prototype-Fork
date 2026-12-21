// A clamber can land twice. Measure the rendered rider after the final
// overlay and handover, including the next touchdown beyond the far edge.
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
const data = {v:1, name:'Steel', spawn:[0,.02,5], killY:-40, components:[
  {t:'platform', p:[0,-.5,0], s:[8,1,80], edgeGrinding:false}, {t:'crate', kind:'metal', p:[0,0,0]},
  ...[.6,-1.5].flatMap((floor,i) => [
    {t:'platform', p:[10*(i+1),-.5,9], s:[8,1,20], edgeGrinding:false},
    {t:'crate', kind:'metal', p:[10*(i+1),0,0]},
    {t:'platform', p:[10*(i+1),floor-.5,-21], s:[8,1,40], edgeGrinding:false},
  ]),
  {t:'platform', p:[40,-.5,0], s:[20,1,80], edgeGrinding:false},
  ...[39.52,40.48].flatMap(x => [0,-.96].map(z => ({t:'crate', kind:'metal', p:[x,0,z]}))),
  {t:'gate',p:[0,0,-35]},
]};

await withSkateRuntime(async ({server, scene, level, Player, CONST, THREE}) => {
  const load = id => server.ssrLoadModule('/src/' + id + '.ts');
  const [{RigBinding, createPlayerStarterAnimationSuite}, {createCharacterAnimationRuntime},
    {GameplayAnimationPresentation, gameplayAnimationDocument}, {ParkRiderPose}, {skateboardSettings},
    {evaluateSkateboardSurfaceHeight, evaluateSkateboardHalfWidth}] = await Promise.all([
    'animation/index','characterAnimationRuntime','gameplayAnimationScheme','shopifySkate/riderPose','skateboard/settings','skateboard/model'
  ].map(load));
  const dt = CONST.fixedStep, spec = skateboardSettings.value, scale = spec.overallScale;
  const point = new THREE.Vector3();
  function clearance(board, sole) {
    const m = board.matrixWorld.clone().invert().multiply(sole.matrixWorld);
    const vertices = sole.geometry.attributes.position;
    let gap = Infinity;
    for (let i = 0; i < vertices.count; i++) {
      const {x,y,z} = point.fromBufferAttribute(vertices,i).applyMatrix4(m).divideScalar(scale);
      const u = z / (z > 0 ? spec.deckNoseLength : spec.deckTailLength);
      if (Math.abs(u) <= 1 && Math.abs(x) <= evaluateSkateboardHalfWidth(spec,u))
        gap = Math.min(gap, scale * (y - spec.boardToGroundDistance - evaluateSkateboardSurfaceHeight(spec,x,z)));
    }
    return gap;
  }

  for (const native of [false,true]) {
    const p = new Player(scene);
    const rig = RigBinding.fromSculptRuntime(p.animationRig.root).definition;
    const doc = createPlayerStarterAnimationSuite(rig);
    const runtime = createCharacterAnimationRuntime(p, native ? doc : gameplayAnimationDocument(doc,rig,jak));
    const ink = new THREE.Texture();
    const presentation = native ? null : new GameplayAnimationPresentation(p,scene,{jak,skate,ink});
    const park = native ? null : new ParkRiderPose(p,presentation.skate.retarget.board,{root:rider.scene,clips:clips.animations});
    park?.install(presentation.skate);
    const y = id => p.animationRig.jointsById.get(id).node.getWorldPosition(point).y;
    function tick(keys) {
      p.restoreRenderPose();
      p.beginFixedStep();
      p.rawInput = makeInput(keys);
      p.step(dt,p.rawInput,level);
      level.update(dt);
      p.flushLevelCrateRewards(level);
      p.commitRenderStep(level);
    }
    try {
      for (const [x, floor, stance, up] of [[0,0,-1,8], [0,0,-1,14], [10,.6,1,8], [20,-1.5,-1,8], [40,0,1,8]]) {
        const shared = x === 40, z = shared ? 11 : 5, sin = shared ? .3 : 0, cos = Math.sqrt(1-sin*sin);
        const name = (native ? 'native' : 'D + Park') + ' lane ' + x + ' release ' + up;
        const position = new THREE.Vector3(x - (z-.48)*sin/cos,shared ? 0 : .02,z);
        const heading = new THREE.Vector3(sin,0,-cos);
        presentation?.skate.setActive(false);
        p.restoreRenderPose();
        level.reset(true);
        level.update(dt);
        p.competitionMode = false;
        p.endlessDeaths = true;
        p.enterLevel('steel');
        p.respawn(level,true,false,{position,heading});
        p.pos.copy(position); p.prevPos.copy(position);
        p.axisF.copy(heading); p.axisL.set(-cos,0,-sin);
        p.freeSkate = p.airFromSkate = p.airMomentum = p.grounded = true;
        p.sidePose = p.deckPose = p.skatePose = 1;
        p.skateMountT = -1; p.invulnTimer = 0; p.airGrav = 'board'; p.visualYaw = -Math.asin(sin);
        p.stance = stance; p.state = 'ride'; p.speed = 15; p.vVel = 0; p.groundHit = p.queryGround(level);
        runtime.restart();
        presentation?.skate.setActive(true);
        park?.reset();
        if (shared) for (let i = 0; p.pos.z > z - 6*cos; i++) {
          assert.ok(i < 40, 'blocked approach ' + name);
          p.speed = 15;
          tick();
        }
        const frames = [];
        let step = false, lid = -1, airborne = -1, land = -1, gap = 0;
        for (let f = 0; f < 95; f++) {
          tick({jumpPressed:f===up-3, jumpHeld:f>=up-3 && f<up, jumpReleased:f===up});
          step ||= !!p.boardLedge?.metal;
          if (!step || p.boardLedge) continue;
          assert.ok(!p.isBailing && p.freeSkate, 'lost board ' + name);
          if (lid < 0 && p.grounded && p.pos.y > 1) lid = f;
          if (lid >= 0 && !p.grounded && airborne < 0) airborne = f;
          if (airborne >= 0 && p.grounded && land < 0) {
            land = f;
            assert.ok(p.boardLedgeOwnsRide, 'release ended before impact ' + name);
          }
          for (const alpha of [.5,1]) {
            p.applyRenderInterpolation(alpha);
            presentation?.skate.constrainRenderPose();
            p.group.updateMatrixWorld(true);
            if (lid >= 0 && p.boardLedgeOwnsRide) {
              assert.equal(p.proceduralFootwear.length,2);
              for (const {sole} of p.proceduralFootwear) gap = Math.max(gap,Math.abs(clearance(p.boardG,sole)));
            }
            if (alpha < 1) p.restoreRenderPose();
          }
          const deck = p.boardG.getWorldPosition(point).y;
          const h = id => y(id) - deck;
          frames[f] = {deck, head:y('head'), hips:h('hips'), knees:[h('kneeLeft'),h('kneeRight')], ankles:[h('ankleLeft'),h('ankleRight')]};
        }
        assert.ok(lid > 0 && airborne > lid && land > airborne && !p.boardLedgeOwnsRide, 'missing lid or release ' + name);
        assert.ok(Math.abs(frames[land].deck-floor) < .005, 'missed floor ' + name);
        assert.ok(gap < .005, 'sole missed grip by ' + gap + ' m ' + name);
        for (let i = lid; i < land+22; i++) {
          const a = frames[i-1], b = frames[i];
          assert.ok(Math.abs((b.head-a.head)-(b.deck-a.deck)) < .13, 'head popped ' + name + ' f' + i);
          assert.ok(b.ankles.every((h,j) => Math.abs(h-a.ankles[j]) < .02), 'ankle popped ' + name + ' f' + i);
          assert.ok(b.knees.every((h,j) => h > b.ankles[j] && h < b.hips), 'lost knee bend ' + name + ' f' + i);
        }
        const a = frames[land], b = frames[land+5], out = frames[land+13];
        assert.ok(a.head <= frames[land-1].head + .01 && b.head < a.head && out.hips-b.hips > .1, 'missing follow-through ' + name);
        assert.ok(a.hips-b.hips > .08 && a.knees.every((h,j) => h-b.knees[j] > .04), 'stiff touchdown ' + name);
        const mm = metres => Math.round(metres * 1000);
        console.log(name, 'land f' + land, 'head',mm(a.head-frames[land-1].head), 'hips',mm(a.hips-b.hips),
          'knee',mm(a.knees[0]-b.knees[0]), 'max sole gap',mm(gap), 'mm');
      }
    } finally {
      presentation?.dispose();
      runtime.dispose();
      scene.remove(p.group);
      ink.dispose();
    }
  }
}, {animationScheme:'native', levelEntry:{id:'steel',name:'Steel',data}});
