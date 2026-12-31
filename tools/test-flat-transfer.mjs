// Drive the real release off both lips of Monkey Luke's stage and out
// onto the next platform in Side Pipe Lab. Measure the displayed rig,
// including the last D + Park overlay and the half-tick render pose.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import {makeInput, withSkateRuntime} from './jungle-cup-harness.mjs';
import {GAMEPLAY_BANK, readBank} from './skate-gameplay-motion.mjs';

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
async function glb(name) {
  const bytes = await readFile(new URL('../public/skate/assets/' + name, import.meta.url));
  return loader.parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length), '');
}
const [rider, clips, jak, skate] = await Promise.all([
  glb('rider-8hLA3rnq.glb'), glb('clips-Cp8eKOfk.glb'), readBank('public/motion-study/jak/motion.json.gz'), readBank(GAMEPLAY_BANK),
]);

await withSkateRuntime(async ({server, scene, Level, Player, CONST, THREE}) => {
  const load = id => server.ssrLoadModule('/src/' + id + '.ts');
  const [{findLevel}, {L1}, {RigBinding,createPlayerStarterAnimationSuite}, {withSkatePresentationRig},
    {createCharacterAnimationRuntime}, {GameplayAnimationPresentation,gameplayAnimationDocument}, {ParkRiderPose},
    {skateboardSettings}, {evaluateSkateboardHalfWidth,evaluateSkateboardSurfaceHeight}, {boardGroundClearance},
    {flatTransferLanding}] = await Promise.all(['level','levels/side-pipe-lab','animation/index','animation/skateCatalog',
      'characterAnimationRuntime','gameplayAnimationScheme','shopifySkate/riderPose','skateboard/settings',
      'skateboard/model','skateReferenceLab/boardGrounding','flatTransferMotion'].map(load));
  const dt = CONST.fixedStep, s = skateboardSettings.value, scale = s.overallScale;
  const point = new THREE.Vector3(), at = node => node.getWorldPosition(new THREE.Vector3());
  const gap = (board, sole) => {
    const m = board.matrixWorld.clone().invert().multiply(sole.matrixWorld), vertices = sole.geometry.attributes.position;
    let nearest = Infinity;
    for (let i = 0; i < vertices.count; i++) {
      const {x,y,z} = point.fromBufferAttribute(vertices,i).applyMatrix4(m).divideScalar(scale);
      const u = z / (z > 0 ? s.deckNoseLength : s.deckTailLength);
      if (Math.abs(u) <= 1 && Math.abs(x) <= evaluateSkateboardHalfWidth(s,u))
        nearest = Math.min(nearest, scale * (y - s.boardToGroundDistance - evaluateSkateboardSurfaceHeight(s,x,z)));
    }
    return nearest;
  };
  // Both large drops in the original take have room to respond to speed.
  assert.ok(flatTransferLanding(.10,34,1).load > flatTransferLanding(.10,21,1).load);
  assert.equal(flatTransferLanding(.4,34,1), null);
  const paths = new Map();
  for (const id of ['caldera-vert','side-pipe-lab']) {
    const level = new Level(scene,findLevel(id));
    scene.updateMatrixWorld(true);
    const stage = id === 'caldera-vert';
    // Isolate the controller as well. An overlay can hide a stale native
    // joint for a complete ride, until the next unkeyed hang exposes it.
    for (const mode of ['controller','native','D+Park']) {
      const native = mode !== 'D+Park';
      const p = new Player(scene), board = p.boardG, joint = id => at(p.animationRig.jointsById.get(id).node);
      const rig = withSkatePresentationRig(RigBinding.fromSculptRuntime(p.animationRig.root,{strict:false}).definition);
      const doc = createPlayerStarterAnimationSuite(rig);
      const runtime = mode === 'controller' ? null : createCharacterAnimationRuntime(p,native ? doc : gameplayAnimationDocument(doc,rig,jak));
      const ink = new THREE.Texture();
      const presentation = native ? null : new GameplayAnimationPresentation(p,scene,{jak,skate,ink});
      const park = native ? null : new ParkRiderPose(p,board,{root:rider.scene,clips:clips.animations});
      park?.install(presentation.skate);
      try {
        for (const [speed, release, dir] of stage ? [[20,7,1],[20,21,-1],[20,46,1],[20,0,1]] : [[16,7,1],[25,7,1]]) {
          const key = [id,speed,release,dir].join('/'), name = key + ' ' + mode;
          p.restoreRenderPose(); p.rawInput = makeInput();
          level.reset(true); level.update(dt);
          p.competitionMode = false; p.endlessDeaths = true; p.enterLevel(id); p.respawn(level,true);
          p.resetPosition(level,new THREE.Vector3(stage ? 0 : L1.cross,stage ? 0 : L1.floorY,0),new THREE.Vector3(dir,0,0));
          p.speed = speed; p.skateOn = true; p.invulnTimer = 0; p.stance = -dir; p.camDir.set(0,0,-1);
          runtime?.restart(); park?.reset();
          let air = 0, landed = -1, exit = false, gather = 0, brace = 0, sole = 0, slip = 0, marks;
          const frames = [], path = [];
          const chest = p.animationRig.jointsById.get('chest').node;
          const neutral = new THREE.Quaternion();
          for (let f = 0; f < 165; f++) {
            if (air || p.vertAir) air++;
            p.restoreRenderPose(); p.beginFixedStep();
            p.rawInput = makeInput({moveX:dir, jumpPressed:air===release-4, jumpHeld:air>=release-4 && air<release,
              jumpReleased:!!release && air===release});
            p.step(dt,p.rawInput,level); level.update(dt); p.flushLevelCrateRewards(level); p.commitRenderStep(level);
            path.push([p.state,p.freeSkate,p.grounded,p.vVel,p.speed,...p.pos.toArray()]);
            exit ||= p.vertBoardRelease.transferred && !p.vertAir;
            const motion = board.userData.flatTransfer;
            if (!release) assert.ok(!motion,name+' wall return claimed a flat transfer');
            if (mode === 'controller' && (motion || landed >= 0)) {
              // One sample of the brace, then a finite rebound to neutral.
              const expected = motion ? p.stance * (.09 * motion.brace - .11 * motion.fold) : 0;
              neutral.setFromAxisAngle(point.set(0, 1, 0), expected);
              // The exiting wall pose can blend for a few ticks. Once
              // fully braced the only chest turn is the current sample.
              const tolerance = p.grounded || (motion?.brace ?? 0) > .75 ? .001 : .1;
              assert.ok(neutral.angleTo(chest.quaternion) < tolerance, name + ' retained chest rotation at ' + f);
            }
            if (motion && !p.grounded) {
              gather = Math.max(gather,motion.gather);
              brace = Math.max(brace,motion.brace);
            }
            if (air && p.grounded && landed < 0) landed = f;
            if (landed < 0) continue;
            if (!release) break;
            const age = f - landed;
            if (age > 25) assert.ok(!motion,name+' rebound did not settle');
            if (age === 37) break;
            assert.ok(p.grounded && p.freeSkate && !p.isBailing,name+' lost the ride');
            if (native && age > 24) continue;
            for (const alpha of [.5,1]) {
              p.applyRenderInterpolation(alpha);
              if (alpha < 1) presentation?.skate.constrainRenderPose();
              p.group.updateMatrixWorld(true);
              const shoes = p.proceduralFootwear.map(({sole:mesh}) => {
                const clearance = gap(board,mesh);
                assert.ok(clearance >= -.0005,name+' shoe went through the deck at '+age+' by '+clearance);
                sole = Math.max(sole,clearance);
                return board.worldToLocal(at(mesh));
              });
              assert.equal(shoes.length,2);
              if (age === 0 && alpha === 1) marks = shoes;
              if (marks && age <= 12) shoes.forEach((v,i) => { slip = Math.max(slip,Math.hypot(v.x-marks[i].x,v.z-marks[i].z)); });
              if (alpha < 1) p.restoreRenderPose();
            }
            const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(p.groundHit.normal,p.pos);
            assert.ok(Math.abs(boardGroundClearance(board,plane)) < .005,name+' wheels left the floor at '+age);
            const knees = ['Left','Right'].map(side => {
              const knee = joint('knee'+side);
              return Math.PI - joint('hip'+side).sub(knee).angleTo(joint('ankle'+side).sub(knee));
            });
            frames.push({hip:joint('hips').y-p.pos.y,head:joint('head').y-p.pos.y,knees});
          }
          assert.ok(landed > 0 && exit === !!release,name+' missed route');
          if (mode === 'controller') paths.set(key,path);
          else assert.deepEqual(path,paths.get(key),name+' physical route changed');
          if (!release) continue;
          if (release === 7) assert.ok(gather > .6 && brace > .8,name+' missed tuck or pre-landing reach');
          const low = Math.min(...frames.slice(3,11).map(f=>f.hip));
          assert.ok(frames[2].hip < frames[0].hip-.035 && frames[0].hip-low > .17,name+' missed the hit');
          assert.ok(frames[6].knees.every((v,i)=>v > frames[0].knees[i]+.27),name+' shortened without bending');
          assert.ok(frames[14].hip > low+.017 && frames[14].hip > frames[19].hip+.01,name+' missing rebound');
          assert.ok(frames[14].head > frames[9].head+.015,name+' shoulders did not follow through');
          assert.ok(sole < .005 && slip < .008,name+' sole gap '+sole+' slip '+slip);
          console.log('PASS',name,'compression',Math.round((frames[0].hip-low)*1000),'mm, sole gap',Math.round(sole*1000),'mm');
        }
        // Press Spin before the grab hand leaves the deck. The flip can
        // start several ticks later, without cancelling a half-turn of
        // the entire body at the handoff.
        if (!stage) {
          p.restoreRenderPose();
          level.reset(true); level.update(dt); p.enterLevel(id); p.respawn(level,true);
          p.resetPosition(level,new THREE.Vector3(L1.cross,L1.floorY,0),new THREE.Vector3(1,0,0));
          p.speed = 25; p.skateOn = true; p.stance = -1; p.camDir.set(0,0,-1);
          runtime?.restart(); park?.reset();
          let hang = 0, release = 0, peak = 0;
          for (let i = 0; i < 140; i++) {
            if (p.vertAir) hang++;
            const grab = hang > 0 && hang < 18, spin = hang >= 18;
            const q = p.bodyGroup.quaternion.clone();
            p.beginFixedStep();
            p.step(dt,makeInput({moveX:.71,moveY:spin ? .71 : 0,grabHeld:grab,grabPressed:hang===1,
              spinHeld:spin,spinPressed:hang===18}),level);
            level.update(dt); p.flushLevelCrateRewards(level); p.commitRenderStep(level);
            if (!spin) continue;
            peak = Math.max(peak, q.angleTo(p.bodyGroup.quaternion));
            if (p.flipT > 0) break;
            if (p.queuedFlip && p.spinning) release++;
          }
          assert.ok(release > 1 && p.flipT > 0, mode + ' missed the buffered grab release');
          assert.ok(peak < Math.PI / 3, mode + ' rider snapped by ' + peak + ' radians on release');
        }
      } finally { presentation?.dispose(); runtime?.dispose(); ink.dispose(); }
    }
    level.dispose();
  }
}, {animationScheme:'native',levelEntry:{id:'test',name:'test',data:{v:1,name:'test',spawn:[0,1,0],killY:-10,
  components:[{t:'gate',p:[0,0,-20]}]}}});
