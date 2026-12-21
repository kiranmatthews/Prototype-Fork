import assert from 'node:assert/strict';
import {readBank, GAMEPLAY_BANK} from './skate-gameplay-motion.mjs';
import {withSkateRuntime, makeInput} from './jungle-cup-harness.mjs';
const skate = await readBank(GAMEPLAY_BANK);

// Exercise the final gameplay overlay, including the handover from ordinary flight.
const data = {v:1, name:'Skate crate', spawn:[0,.02,0], killY:-80, components:[
  {t:'crate',kind:'wood',p:[0,0,0]}, {t:'crate',kind:'metal',p:[9,0,0]}, {t:'crate',kind:'bouncy',p:[18,0,0]},
  {t:'platform',p:[0,-.5,0],s:[300,1,500],edgeGrinding:false}, {t:'gate',p:[0,0,-230]}]};
await withSkateRuntime(async ({server, scene, player:p, level, CONST, THREE}) => {
  const {PlayableSkateMotion} = await server.ssrLoadModule('/src/skateReferenceLab/playableMotion.ts');
  const {skateboardSettings} = await server.ssrLoadModule('/src/skateboard/settings.ts');
  const {evaluateSkateboardSurfaceHeight} = await server.ssrLoadModule('/src/skateboard/model.ts');
  const {createCharacterAnimationRuntime} = await server.ssrLoadModule('/src/characterAnimationRuntime.ts');
  const {RigBinding,createPlayerStarterAnimationSuite} = await server.ssrLoadModule('/src/animation/index.ts');
  const rig = RigBinding.fromSculptRuntime(p.animationRig.root).definition;
  const runtime = createCharacterAnimationRuntime(p,createPlayerStarterAnimationSuite(rig));
  const motion = new PlayableSkateMotion(p, skate, {continuousTransitions:true});
  const dt = CONST.fixedStep, settings = skateboardSettings.value, scale = settings.overallScale;
  const point = new THREE.Vector3();
  const clearance = ({sole}) => {
    const toBoard = p.boardG.matrixWorld.clone().invert().multiply(sole.matrixWorld);
    const positions = sole.geometry.attributes.position;
    let gap = Infinity;
    for (let i = 0; i < positions.count; i++) {
      point.fromBufferAttribute(positions, i).applyMatrix4(toBoard);
      if (Math.abs(point.x) > settings.deckHalfWidth * scale) continue;
      const y = settings.boardToGroundDistance + evaluateSkateboardSurfaceHeight(settings,point.x/scale,point.z/scale);
      gap = Math.min(gap,point.y - scale*y);
    }
    return gap;
  };
  const joint = id => p.animationRig.jointsById.get(id).node;
  const metal = level.crates.find(crate => crate.metal).box;
  function checkStepClearance() {
    // Sample the curved underside along the deck. A level deck can clip
    // the leading edge even when both wheels end up safely on the lid.
    for (let i = 0; i <= 40; i++) {
      const z = -settings.deckTailLength + (settings.deckTailLength + settings.deckNoseLength) * i / 40;
      const y = settings.boardToGroundDistance + evaluateSkateboardSurfaceHeight(settings, 0, z) - settings.deckThickness;
      point.set(0, y, z).multiplyScalar(scale).applyMatrix4(p.boardG.matrixWorld);
      assert.ok(!metal.containsPoint(point), 'deck entered the metal crate during a step');
    }
  }
  const sample = () => {
    p.group.updateMatrixWorld(true);
    const upright = p.rootSurfaceAlignment.clone().invert();
    const at = node => node.getWorldPosition(new THREE.Vector3()).sub(p.pos).applyQuaternion(upright);
    const [hips,head,left,right] = ['hips','head','wristLeft','wristRight'].map(id=>at(joint(id)));
    const nose = new THREE.Vector3(0,0,1).transformDirection(p.boardG.matrixWorld).applyQuaternion(upright);
    return {hips, head, left, right, height:hips.y-at(p.boardG).y, nose:nose.y, lift:at(p.boardG).y,
      heading:nose.dot(p.axisF),
      gaps:p.proceduralFootwear.map(clearance), owner:motion.diagnostics.nativeOwner,
      footError:p.boardG.userData.skateContact?.footError};
  };
  const approaches = [
    {kind:'bounce', start:[0,3,1], speed:6, vy:-8},
    {kind:'jump', start:[18,3,1], speed:6, vy:-8},
    {kind:'step', start:[9,.22,2], speed:10, vy:4},
    {kind:'smash', start:[0,.02,4], speed:16, vy:0},
    {kind:'bump', start:[0,.02,1.7], speed:3, vy:0},
    ...[6.8, 10, 16].map(speed => ({kind:'trip', start:[9,.02,4], speed, vy:0})),
  ];
  // A low steel trip can leave his chest over the rim while the legs
  // plant on the lower floor. Check the skull itself throughout the rise.
  function checkTrip(speed, stance) {
    const box = metal.clone().expandByScalar(-.002), previous = new THREE.Vector3();
    const skull = joint('head'), meshes = [];
    skull.traverseVisible(o => { if (o.isMesh && !o.userData.characterRenderProxy) meshes.push(o); });
    assert.ok(meshes.length);
    const name = `metal trip at ${speed} m/s, stance ${stance}`;
    let fell = false, rising = false;
    for (let f = 0; f < 180; f++) {
      p.restoreRenderPose();
      p.rawInput = makeInput();
      p.step(dt, p.rawInput, level);
      level.update(dt);
      p.commitRenderStep(level);
      p.applyRenderInterpolation(1);
      if (!p.isBailing) {
        if (fell) break;
        continue;
      }
      skull.updateWorldMatrix(true, true);
      const at = skull.getWorldPosition(point);
      // The head is still travelling at impact speed at release. Measure
      // the handover onto the lid and the ensuing push back up.
      if (fell && (rising || p.characterHeadBounds.min.y <= metal.max.y + .2))
        assert.ok(previous.distanceTo(at) < .28, `${name}, head snapped at frame ${f}`);
      previous.copy(at);
      fell = true;
      rising ||= p.bailRecoverT >= 0;
      if (!p.characterHeadBounds.intersectsBox(box)) continue;
      for (const mesh of meshes) {
        for (let i = 0; i < mesh.geometry.attributes.position.count; i++) {
          mesh.getVertexPosition(i, point).applyMatrix4(mesh.matrixWorld);
          assert.ok(!box.containsPoint(point), `${name}, skull entered lid at frame ${f}`);
        }
      }
    }
    p.restoreRenderPose();
    assert.ok(fell && rising && !p.isBailing && p.grounded, `${name}, missing recovery`);
  }
  try {
    for (const stance of [1,-1]) for (const {kind, start, speed, vy} of approaches) {
      motion.setActive(false);
      level.reset(true);
      level.update(dt);
      const position = new THREE.Vector3(...start);
      p.competitionMode = false;
      p.enterLevel('skate-crate');
      p.respawn(level, true, true, {position, heading:new THREE.Vector3(0,0,-1)});
      p.pos.copy(position);
      p.prevPos.copy(position);
      p.axisF.set(0,0,-1);
      p.axisL.set(-1,0,0);
      p.freeSkate = p.airFromSkate = true;
      p.grounded = vy === 0;
      p.state = p.grounded ? 'ride' : 'air';
      p.speed = speed;
      p.invulnTimer = 0;
      p.sidePose = p.skatePose = p.deckPose = 1;
      p.skateMountT = -1;
      p.stance = stance;
      p.boardOllieAir = !p.grounded;
      p.airborneT = vy < 0 ? .4 : 0;
      p.vVel = vy;
      p.launchVy = 12;
      runtime.restart();
      motion.setActive(true);
      if (kind === 'trip') {
        checkTrip(speed, stance);
        continue;
      }
      const frames=[];
      for (let f=0;f<50;f++) {
        const pop=kind==='jump'&&p.crateMotion?.kind==='bounce'?Math.round(p.crateMotion.t/dt):-1;
        const input=p.rawInput=makeInput({jumpHeld:pop===10,jumpPressed:pop===10,jumpReleased:pop===11});
        p.step(dt,input,level);p.commitRenderStep(level);level.update(dt);
        frames.push({...sample(),kind:p.boardG.userData.cratePose?.kind,clip:p.animationClipHint,bail:p.isBailing});
        if (p.crateMotion?.kind === 'step') checkStepClearance();
      }
      const active = frames.filter(f => f.kind === kind);
      assert.ok(active.length >= 12, `${kind} never played in stance ${stance}`);
      assert.ok(active.every(f => f.owner === 'crate ' + kind && f.clip === 'player.skate' && !f.bail),
        `another clip took over ${kind}`);
      assert.ok(!frames.at(-1).kind && !frames.at(-1).owner?.startsWith('crate'), 'crate motion did not release');
      for (const f of active) {
        assert.ok(f.footError < .002, 'contact solver missed a foot');
        assert.ok(f.gaps.every(gap => gap > -.002 && gap < .014), `${kind} shoe missed grip by ${f.gaps} m`);
        for (const v of [f.head, f.left, f.right, f.hips]) assert.ok(Number.isFinite(v.length()));
      }
      const range = key => Math.max(...active.map(f=>f[key])) - Math.min(...active.map(f=>f[key]));
      const wrist = (f,lead) => ((stance > 0) === lead ? f.right : f.left).y - f.hips.y;
      if (kind === 'step') {
        assert.ok(active.some(f => f.nose > .5 && f.lift > .2 && wrist(f,false) > wrist(f,true) + .25),
          'front truck and rear arm did not rise together');
        assert.ok(active.some(f => f.nose < -.10 && wrist(f,true) > wrist(f,false) + .25),
          'tail did not clear the lid behind the front foot');
      } else if (kind === 'bounce') {
        assert.ok(range('height') > .28 && range('nose') > .2, 'missing spring off the lid');
      } else if (kind === 'jump') {
        assert.ok(frames.some(f => f.kind === 'bounce') && active.some(f =>
          f.nose > .42 && wrist(f,true) > wrist(f,false) + .45), 'second pop lost its leading arm or deck');
      } else if (kind === 'bump') {
        assert.ok(range('nose') > .13 && range('height') > .14, 'missing rock onto the rear wheels');
        assert.ok(active[0].heading < 0 && active.at(-1).heading > .95, 'board did not turn into the slow rebound');
      } else {
        assert.ok(range('nose') < .08 && range('height') > .07, 'shoulder charge lost its crouch or lifted the board');
      }
    }
  } finally { motion.dispose(); runtime.dispose(); }
}, { levelEntry: {id:'skate-crate', name:'Skate crate', data} });
console.log('Passed gameplay crate motions, deck, shoe and skull contact and trip recovery in both stances.');
