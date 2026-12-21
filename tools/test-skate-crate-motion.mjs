import assert from 'node:assert/strict';
import {readBank, GAMEPLAY_BANK} from './skate-gameplay-motion.mjs';
import {withSkateRuntime, makeInput} from './jungle-cup-harness.mjs';
const skate = await readBank(GAMEPLAY_BANK);

// Exercise the final gameplay overlay, including the handover from ordinary flight.
const data = {v:1, name:'Skate crate', spawn:[0,.02,0], killY:-80, components:[
  {t:'crate',kind:'wood',p:[0,0,0]}, {t:'crate',kind:'metal',p:[9,0,0]}, {t:'crate',kind:'bouncy',p:[18,0,0]},
  ...[0,-1.2,-2.4].map(z=>({t:'crate',kind:'wood',p:[-10,0,z]})),
  {t:'platform',p:[0,-.5,0],s:[300,1,500],edgeGrinding:false}, {t:'gate',p:[0,0,-230]}]};
await withSkateRuntime(async ({server, scene, player:p, level, CONST, THREE}) => {
  const {PlayableSkateMotion} = await server.ssrLoadModule('/src/skateReferenceLab/playableMotion.ts');
  const {skateboardSettings} = await server.ssrLoadModule('/src/skateboard/settings.ts');
  const {evaluateSkateboardSurfaceHeight, evaluateSkateboardHalfWidth} = await server.ssrLoadModule('/src/skateboard/model.ts');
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
  function checkStepClearance(box, where) {
    let front = false, rear = false;
    // The rail, nose and soles can hit the corner even with clear wheels.
    for (let i = 0; i <= 40; i++) {
      const z = -settings.deckTailLength + (settings.deckTailLength + settings.deckNoseLength) * i / 40;
      const half = evaluateSkateboardHalfWidth(settings, i / 20 - 1);
      for (const x of [-half, 0, half]) {
        const y = settings.boardToGroundDistance + evaluateSkateboardSurfaceHeight(settings, x, z) - settings.deckThickness;
        point.set(x, y, z).multiplyScalar(scale).applyMatrix4(p.boardG.matrixWorld);
        assert.ok(!box.containsPoint(point), 'deck in steel ' + where);
      }
    }
    for (const z of [settings.frontTruckLocalZ, settings.rearTruckLocalZ]) for (const side of [-1, 1]) {
      point.set(side * settings.wheelTrackHalfWidth, 0, z).multiplyScalar(scale).applyMatrix4(p.boardG.matrixWorld);
      assert.ok(!box.containsPoint(point), 'wheel in steel ' + where);
      if (Math.abs(point.y - metal.max.y) < .006 && metal.containsPoint(point.setY(metal.max.y))) {
        if (z === settings.frontTruckLocalZ) front = true;
        else rear = true;
      }
    }
    for (const {sole} of p.proceduralFootwear) {
      const positions = sole.geometry.attributes.position;
      for (let i = 0; i < positions.count; i++) {
        point.fromBufferAttribute(positions, i).applyMatrix4(sole.matrixWorld);
        assert.ok(!box.containsPoint(point), 'boot in steel ' + where);
      }
    }
    return {front, rear};
  }
  function checkClamber(stance, angle) {
    const box = metal.clone().expandByScalar(-.002), up = new THREE.Vector3();
    const palm = p.group.getObjectByName('socket-grip-left'), grip = p.group.getObjectByName('socket-grip-right');
    const boot = p.group.getObjectByName('socket-foot-' + (stance > 0 ? 'right' : 'left'));
    let brace = 0, planted = 0, frontFirst = false, wheels = false, catchFrame = -1;
    let previous, lastPosition, lastVelocity;
    p.airMomentum = true;
    p.airGrav = 'board';
    p.axisF.set(angle,0,-Math.sqrt(1 - angle * angle));
    p.axisL.set(p.axisF.z,0,-p.axisF.x);
    p.visualYaw = -Math.asin(angle);
    for (let i = 0; i < 80; i++) {
      const where = `stance ${stance}, angle ${angle}, frame ${i}`;
      p.restoreRenderPose();
      p.beginFixedStep();
      p.rawInput = makeInput();
      p.step(dt, p.rawInput, level);
      level.update(dt);
      p.commitRenderStep(level);
      assert.ok(!p.isBailing && p.freeSkate, 'lost the board ' + where);
      const b = p.boardLedge;
      if (!b?.metal) {
        if (!planted) continue;
        if (catchFrame < 0) catchFrame = i;
        if (i <= catchFrame + 2) {
          const pose = sample();
          assert.ok(pose.footError < .002 && pose.gaps.every(g => g > -.004 && g < .014), 'missed deck on return ' + where);
        }
        continue;
      }
      assert.ok(p.crateMotion?.kind === 'step' && p.animationClipHint === 'player.board-clamber', 'missed clamber ' + where);
      for (const mix of [.5, 1]) {
        p.applyRenderInterpolation(mix);
        p.group.updateMatrixWorld(true);
        const touch = checkStepClearance(box, where);
        if (b.t / b.seconds > .78) {
          frontFirst ||= touch.front && !touch.rear;
          wheels ||= touch.front && touch.rear;
        }
        if (mix < 1) p.restoreRenderPose();
      }
      const q = p.boardG.getWorldQuaternion(new THREE.Quaternion()).normalize();
      if (previous) assert.ok(previous.angleTo(q) < .4, 'deck snapped ' + where);
      previous = q;
      const position = p.boardG.getWorldPosition(new THREE.Vector3());
      if (lastPosition) {
        const velocity = position.clone().sub(lastPosition);
        if (lastVelocity) assert.ok(velocity.distanceTo(lastVelocity) < .22, 'deck lurched ' + where);
        lastVelocity = velocity;
      }
      lastPosition = position;
      const phase = b.t / b.seconds;
      if (phase >= .4 && phase <= .51) {
        assert.equal(motion.diagnostics.nativeOwner, 'ledge clamber / release');
        assert.ok(palm.getWorldPosition(point).distanceTo(b.hold) < .015, 'palm left the lip ' + where);
        brace++;
      }
      if (phase >= .49 && phase <= .59) {
        assert.ok(boot.getWorldPosition(point).distanceTo(b.metal.plant) < .012 &&
          Math.abs(point.y - metal.max.y) < .012 && metal.containsPoint(point.setY(metal.max.y)), 'missed plant ' + where);
        p.boardG.worldToLocal(grip.getWorldPosition(point));
        assert.ok(Math.abs(point.x + settings.deckHalfWidth * scale) < .05 && Math.abs(point.z - .16) < .04 &&
          Math.abs(up.set(0,1,0).applyQuaternion(q).y) < .27, 'lost rail grip ' + where);
        planted++;
      }
    }
    p.restoreRenderPose();
    assert.ok(brace >= 3 && planted >= 3 && frontFirst && wheels && catchFrame > 0 && !p.crateMotion && !p.boardLedgeOwnsRide,
      'missing brace, step, wheel contact or release');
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
    {kind:'step', start:[8.15,.48,2.3], speed:8, vy:4, angle:.46},
    ...[true,false].flatMap(native => [
      {kind:'smash', start:[0,.02,2.95], speed:4, vy:0, native, drive:true},
      {kind:'bump', start:[0,.02,2.45], speed:4, vy:0, native},
      {kind:'smash', start:[-10,.02,6.5], speed:16, vy:0, native},
    ]),
    ...[6.8, 10, 16].map(speed => ({kind:'trip', start:[9,.02,4], speed, vy:0})),
  ];
  function checkWood(kind, native, drive) {
    p.visualYaw=0;
    p.groundHit=p.queryGround(level);
    const arms = ['Left','Right'].flatMap(side=>['shoulder','elbow','wrist'].map(id=>joint(id+side)));
    const frames=[];
    for (let f=0; f<53; f++) {
      p.restoreRenderPose();
      p.beginFixedStep();
      p.step(dt,p.rawInput=makeInput({moveY:drive?1:0}),level);
      level.update(dt);
      p.commitRenderStep(level);
      p.applyRenderInterpolation(1);
      frames.push({...sample(), action:p.crateMotion?.kind, time:p.crateMotion?.t, phase:motion.phase,
        pose:p.boardG.userData.cratePose, load:p.boardG.userData.woodCompression,
        arms:arms.map(j=>j.quaternion.clone())});
    }
    p.restoreRenderPose();
    const active=frames.filter(f=>f.action===kind), hit=frames.indexOf(active[0]);
    const name=`${native?'native':'D'} ${drive?'driven ':''}${kind}, stance ${p.stance}`;
    assert.ok(hit>0 && active.length>=12, `missing impact ${name} at ${hit}, ${active.length} ticks`);
    assert.ok(!p.crateMotion && !p.isBailing && p.freeSkate, `lost release ${name}`);
    assert.equal(p.cratesBroken,kind==='bump'?0:drive?1:3, name);
    for (let i=hit; i<frames.length; i++) {
      const f=frames[i], prev=frames[i-1];
      assert.ok(!f.pose && !f.owner && (!drive || !f.load), 'wood replaced the ride '+name);
      assert.ok(f.arms.every((q,j)=>q.angleTo(prev.arms[j])<(native ? .005 : drive ? .16 : .06)), 'arm snapped '+name);
      assert.ok(Math.abs(f.height-prev.height)<.04 && Math.abs(f.head.y-prev.head.y)<.06, 'body snapped '+name);
    }
    if (drive) {
      if (!native) assert.ok(active.every(f=>f.phase.startsWith('push')), 'lost the push '+name);
      return;
    }
    assert.ok(active.every((f,i)=>Math.abs(f.time-dt*i)<1e-5), 'a row restarted compression '+name);
    assert.ok(active.every(f=>f.footError<.002 && Math.abs(f.nose)<.03 &&
      f.gaps.every(g=>g>-.002 && g<.035)), 'lost the rolling contact '+name);
    assert.ok(active.some(f=>f.load?.torso<.98) && active.some(f=>f.load?.torso>1.005), 'no rebound '+name);
    const dip=active[0].height-Math.min(...active.map(f=>f.height));
    assert.ok(dip>(kind==='bump' ? .022 : .055) && dip<.11, 'lost the knee bend '+name);
    if (kind==='bump') assert.ok(active[0].heading<0 && active.at(-1).heading>.95, 'lost the turn '+name);
  }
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
    for (const stance of [1,-1]) for (const {kind, start, speed, vy, angle = 0, native, drive} of approaches) {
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
      // Carry through the arrow so the release is over open air. A still
      // rider is preparing the next hit on this same box by frame 49.
      if (kind === 'jump') p.airMomentum = true;
      p.airborneT = vy < 0 ? .4 : 0;
      p.vVel = vy;
      p.launchVy = 12;
      runtime.restart();
      motion.setActive(!native);
      if (kind === 'smash' || kind === 'bump') {
        checkWood(kind, native, drive);
        continue;
      }
      if (kind === 'trip') {
        checkTrip(speed, stance);
        continue;
      }
      if (kind === 'step') {
        checkClamber(stance, angle);
        continue;
      }
      const frames=[];
      for (let f=0;f<50;f++) {
        const pop=kind==='jump'&&p.crateMotion?.kind==='bounce'?Math.round(p.crateMotion.t/dt):-1;
        const input=p.rawInput=makeInput({jumpHeld:pop===10,jumpPressed:pop===10,jumpReleased:pop===11});
        p.step(dt,input,level);p.commitRenderStep(level);level.update(dt);
        frames.push({...sample(),kind:p.boardG.userData.cratePose?.kind,clip:p.animationClipHint,bail:p.isBailing});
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
      if (kind === 'bounce') {
        assert.ok(range('height') > .28 && range('nose') > .2, 'missing spring off the lid');
      } else if (kind === 'jump') {
        assert.ok(frames.some(f => f.kind === 'bounce') && active.some(f =>
          f.nose > .42 && wrist(f,true) > wrist(f,false) + .45), 'second pop lost its leading arm or deck');
      }
    }
  } finally { motion.dispose(); runtime.dispose(); }
}, { levelEntry: {id:'skate-crate', name:'Skate crate', data} });
console.log('Passed gameplay crate motions, deck, shoe and skull contact and trip recovery in both stances.');
