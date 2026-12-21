// Exercise the last overlay the game renders. Checking only the controller's
// native ollie misses a frozen pose in the source-motion layer above it.
import assert from 'node:assert/strict';
import {readBank, GAMEPLAY_BANK} from './skate-gameplay-motion.mjs';
import {withSkateRuntime, makeInput} from './jungle-cup-harness.mjs';

const skate = await readBank(GAMEPLAY_BANK);
const data = {v:1, name:'Skate air', spawn:[0,.02,0], killY:-80, components:[
  {t:'platform',p:[0,-.5,0],s:[300,1,500],edgeGrinding:false}, {t:'gate',p:[0,0,-230]}]};

await withSkateRuntime(async ({server, scene, player:p, Player, level, CONST, THREE}) => {
  const {PlayableSkateMotion} = await server.ssrLoadModule('/src/skateReferenceLab/playableMotion.ts');
  const {skateboardSettings} = await server.ssrLoadModule('/src/skateboard/settings.ts');
  const {evaluateSkateboardSurfaceHeight} = await server.ssrLoadModule('/src/skateboard/model.ts');
  const {createCharacterAnimationRuntime} = await server.ssrLoadModule('/src/characterAnimationRuntime.ts');
  const {RigBinding,createPlayerStarterAnimationSuite} = await server.ssrLoadModule('/src/animation/index.ts');
  const rig = RigBinding.fromSculptRuntime(p.animationRig.root).definition;
  const runtime = createCharacterAnimationRuntime(p,createPlayerStarterAnimationSuite(rig));
  const motion = new PlayableSkateMotion(p, skate, {continuousTransitions:true});
  const control = new Player(scene);
  const dt = CONST.fixedStep, settings = skateboardSettings.value, scale = settings.overallScale;
  const point = new THREE.Vector3();
  const shoes = ['left','right'].flatMap(side=>['sole','shoe','shoe-foxing','shoe-tongue'].map(part=>
    p.riderG.getObjectByName(`${part}-${side}`)));
  const wrapParts=[...shoes];
  for(const side of ['left','right'])p.riderG.getObjectByName(`stretch-bone-lower-leg-${side}`).traverse(mesh=>{
    if(mesh.isMesh)wrapParts.push(mesh);
  });
  // The board can be upside down. Test the two faces of the moving
  // deck against the shoe that is actually drawn, after the handover.
  function checkFlipClearance(label) {
    const inverse=p.boardG.matrixWorld.clone().invert();
    for(const mesh of p.flipKind==='imposs'&&p.flipT>0?wrapParts:shoes) {
      const vertices=mesh.geometry.attributes.position;
      const toDeck=inverse.clone().multiply(mesh.matrixWorld);
      for(let i=0;i<vertices.count;i++) {
        point.fromBufferAttribute(vertices,i).applyMatrix4(toDeck);
        const x=point.x/scale,z=point.z/scale;
        if(Math.abs(x)>.95*settings.deckHalfWidth||z<-.95*settings.deckTailLength||z>.95*settings.deckNoseLength)continue;
        const top=scale*(settings.boardToGroundDistance+evaluateSkateboardSurfaceHeight(settings,x,z));
        const depth=top-point.y;
        if(depth>.001&&depth<scale*settings.deckThickness-.001)
          assert.fail(`${label}: ${mesh.name} inside the rotating deck`);
      }
    }
  }
  // Measure the actual shoes on the curved deck, including Lab proportions.
  const clearance = ({sole}) => {
    const toBoard = p.boardG.matrixWorld.clone().invert().multiply(sole.matrixWorld);
    const positions = sole.geometry.attributes.position;
    let gap = Infinity;
    for (let i = 0; i < positions.count; i++) {
      point.fromBufferAttribute(positions, i).applyMatrix4(toBoard);
      const y = settings.boardToGroundDistance + evaluateSkateboardSurfaceHeight(settings,point.x/scale,point.z/scale);
      gap = Math.min(gap,point.y - scale*y);
    }
    return gap;
  };
  const joint = id => p.animationRig.jointsById.get(id).node;
  const {directStretchableBones}=await server.ssrLoadModule('/src/character/stretchableBone.ts');
  const tips=p.animationRig.deformations.flatMap(policy=>
    directStretchableBones(joint(policy.jointId)).map(bone=>[bone.distalSocket,joint(policy.downstreamJointIds[0])]));
  assert.ok(tips.length>=8,'both arm and leg segments must be checked');
  const tipPosition=new THREE.Vector3(),jointPosition=new THREE.Vector3();
  const sample = () => {
    p.group.updateMatrixWorld(true);
    const upright = p.rootSurfaceAlignment.clone().invert();
    const at = node => node.getWorldPosition(new THREE.Vector3()).sub(p.pos).applyQuaternion(upright);
    const [hips,head,left,right,kneeL,kneeR] = ['hips','head','wristLeft','wristRight','kneeLeft','kneeRight'].map(id=>at(joint(id)));
    const local = [left,right,kneeL,kneeR,head].map(v=>v.clone().sub(hips));
    const nose = new THREE.Vector3(0,0,1).transformDirection(p.boardG.matrixWorld).applyQuaternion(upright);
    return {head, left, right, local, height:hips.y-at(p.boardG).y, nose,
      gaps:p.proceduralFootwear.map(clearance), phase:motion.phase, owner:motion.diagnostics.nativeOwner, vy:p.vVel};
  };
  let ticks = 0, subframes = 0;
  function fly(stance, pop, {drop=0, grab=false, hold=35, spin=false, recharge=false, trick=[]}={}) {
    // Specials need a full meter and one directional tap before the button.
    const [x,y,kind,tap]=trick, twist=kind==='tornado', button=tap?10:8;
    const tweak=kind==='method'||kind==='japan';
    motion.setActive(false);
    for (const rider of [p,control]) {
      rider.competitionMode=false;
      rider.enterLevel('skate-air'); rider.respawn(level,true,true);
      rider.freeSkate=rider.airFromSkate=rider.grounded=true;
      rider.sidePose=rider.skatePose=rider.deckPose=1;
      rider.skateMountT=-1; rider.stance=stance; rider.speed=14; rider.state='ride';
    }
    runtime.restart(); motion.setActive(true);
    const frames=[];
    let held=false, landed=-1;
    for (let f=-hold-25; f<200; f++) {
      const jump = f>=-hold && f<0 || f>=pop-2 && f<pop || recharge && f>pop+20;
      const start=!!kind&&f===button;
      if(tap&&f===7)for(const rider of [p,control])rider.special.award(1200);
      const input = makeInput({jumpHeld:jump, jumpPressed:!held&&jump, jumpReleased:held&&!jump,
        spinHeld:start&&!twist, spinPressed:start&&!twist, moveY:start?y:0,
        moveX:start?x:tap&&f===8?tap:spin && f>0 && Math.abs(p.grabSpinAngle)<Math.PI-.02 && landed<0 ? 1 : 0,
        grabPressed:twist?start:grab&&f===pop+6, grabHeld:twist?f>=10&&f<66:grab&&f>=pop+6&&f<pop+17});
      if(tweak){
        input.spinPressed=input.spinHeld=false;
        input.grabPressed=start;input.grabHeld=f>=button&&f<button+18;
      }
      held=jump;
      for (const rider of [p,control]) {
        rider.beginFixedStep();
        if(f===1 && drop){rider.pos.y+=drop; rider.prevPos.y+=drop;}
        rider.rawInput=input;
        rider.step(dt,input,level);
        rider.commitRenderStep(level);
      }
      level.update(dt); ticks++;
      for(const [tip,end] of tips){
        const gap=tip.getWorldPosition(tipPosition).distanceTo(end.getWorldPosition(jointPosition));
        assert.ok(gap<.002,`${motion.phase} ${kind??'ollie'} frame ${f}: ${end.name} detached by ${gap} m`);
      }
      assert.ok(p.pos.distanceTo(control.pos)<1e-9, 'animation moved player');
      for (const key of ['state','grounded','freeSkate','speed','vVel','stance']) assert.equal(p[key],control[key],key);
      if(f<0)continue;
      if(f===pop)assert.equal(p.lastJumpType,'Board Double Jump');
      if(p.grounded && landed<0)landed=f;
      frames.push(sample());
      if(start){
        if(tap)assert.ok(twist?p.specialGrab:p.specialFlip,kind);
        else if(tweak)assert.equal(p.grabKind,kind);
        else assert.equal(p.flipKind,kind);
      }
      if(kind&&(p.flipT>0||p.grabPose>0)){
        const label=`${kind} stance ${stance} frame ${f}`;
        checkFlipClearance(label);
        const fixed=p.boardG.position.clone();
        if(!tap)for(const alpha of [.25,.5,.75]){
          p.applyRenderInterpolation(alpha);p.group.updateMatrixWorld(true);
          checkFlipClearance(`${label} +${alpha}`);subframes++;
          p.restoreRenderPose();
          assert.ok(p.boardG.position.equals(fixed),`${label}: drawing changed the fixed board`);
        }
      }
      if(landed>=0 && f>=landed+22)break;
    }
    assert.ok(landed>0 && !p.isBailing && p.freeSkate, 'did not land riding');
    return {frames,landed};
  }
  const maxStep=(frames,part)=>Math.max(...frames.slice(1).map((frame,i)=>frame[part].distanceTo(frames[i][part])));
  // Use hip-relative joints so neither moving through space nor pitching the
  // entire character with the flight direction can pass this check.
  function checkMoving(frames) {
    for(let i=6; i<frames.length; i++) {
      const from=frames[i-6].local;
      const travel=Math.max(...frames.slice(i-5,i+1).flatMap(f=>f.local.map((v,j)=>v.distanceTo(from[j]))));
      assert.ok(travel>.012,`held pose over six ticks at ${i} (${travel} m)`);
    }
  }
  try {
    for (const stance of [-1,1]) {
      // Short tap, apex, late reversal into another charge, and a drop long
      // enough for the authored clip to have finished even after the tap.
      for (const [pop,options] of [[5,{hold:3}],[21,{}],[31,{recharge:true}],[18,{drop:9}],[Infinity,{drop:9}]]) {
        const {frames,landed}=fly(stance,pop,options), air=frames.slice(0,landed);
        checkMoving(air);
        assert.ok(maxStep(air,'head')<.1 && maxStep(air,'left')<.22 && maxStep(air,'right')<.22,'cut during flight');
        assert.equal(frames[landed].phase,'land');
        assert.ok(maxStep(frames.slice(landed-1,landed+1),'head')<.05,'cut on touchdown');
        assert.ok(air.slice(6).every(f=>f.gaps.every(g=>g>=-.002 && g<.011)),'a shoe missed the deck');
        if (options.recharge) assert.equal(frames.at(-1).phase,'charge');
        if (!Number.isFinite(pop)) {
          const apex=air.reduce((a,b)=>Math.abs(a.vy)<Math.abs(b.vy)?a:b);
          assert.ok(air.at(-1).height-apex.height>.23,'single ollie needs a visible gather and extension');
          continue;
        }
        const rise=air.slice(pop), apex=rise.reduce((a,b)=>Math.abs(a.vy)<Math.abs(b.vy)?a:b);
        const reversal=air.slice(pop-1,pop+1);
        assert.ok(['head','left','right'].every(key=>maxStep(reversal,key)<.07),'snapped into second pop');
        assert.ok(Math.max(...rise.map(f=>f.nose.y))>.3 && Math.abs(air.at(-1).nose.y)<.05,'missing pop or catch');
        assert.ok(air.at(-1).height-apex.height>.2,'knees did not tuck and open');
      }
      const {frames,landed}=fly(stance,12,{drop:7,grab:true});
      const back=frames.findLastIndex(f=>f.owner==='grab / release')+1;
      assert.ok(back>29 && back<landed-10 && frames[back].phase==='air','lost grab or release');
      assert.ok(maxStep(frames.slice(back-1,back+2),'head')<.12,'cut out of grab');
      assert.ok(frames.slice(back+6,landed).every(f=>Math.abs(f.nose.y)<.12),'replayed the pop on release');
      checkMoving(frames.slice(back,landed));

      const turn=fly(stance,6,{spin:true});
      const spinning=turn.frames.slice(0,turn.landed);
      assert.ok(spinning[0].nose.angleTo(spinning.at(-1).nose)>3,'missing half turn');
      assert.ok(spinning.slice(1).every((f,i)=>f.nose.angleTo(spinning[i].nose)<.31),'jerk in a spinning double');
      for(const trick of [[-1,0,'kick'],[1,0,'heel'],[0,-1,'shove'],[0,1,'imposs'],
        [-1,-1,'varial'],[1,-1,'varial-heel'],[-1,1,'hardflip'],[1,1,'inward-heel'],
        [-1,1,'method'],[1,-1,'japan'],[1,0,'backflip',-1],[0,-1,'tornado',1]]) {
        fly(stance,Infinity,{drop:trick[3]?20:0,trick});
      }
    }
    assert.ok(subframes>1000);
    console.log(`PASS ${ticks} ticks and ${subframes} intermediate poses in both stances. Ollies, doubles, drops, recharge, grabs, spin, all eight flips and both air specials, with unchanged travel.`);
  } finally {
    motion.dispose(); runtime.dispose();
  }
},{levelEntry:{id:'skate-air',name:data.name,data}});
