import assert from 'node:assert/strict';
import {withSkateRuntime,makeInput} from './jungle-cup-harness.mjs';
import {build} from 'esbuild';
const bundle=await build({entryPoints:['src/levels/carlisle-tidal-relay.ts'],bundle:true,format:'esm',write:false});
const {CARLISLE_TIDAL_RELAY_LEVEL:data,CARLISLE_RELAY_JUMPS:jumps,carlislePoint}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64'));
await withSkateRuntime(async({server,player:p,level,THREE,CONST,TUNING})=>{
  const a=await server.ssrLoadModule('/src/animation/index.ts');
  const {LAUNCH_CLIPS,launchRiseProgress}=await server.ssrLoadModule('/src/animation/launchJump.ts');
  const {LaunchCamera,LAUNCH_CAMERA}=await server.ssrLoadModule('/src/launchCamera.ts');
  const {createCharacterAnimationRuntime}=await server.ssrLoadModule('/src/characterAnimationRuntime.ts');
  const rig=a.RigBinding.fromSculptRuntime(p.animationRig.root).definition;
  const suite=a.createPlayerStarterAnimationSuite(rig),motion=a.createProceduralMotionContext();
  const float=suite.clips.find(c=>c.id===LAUNCH_CLIPS.float);
  const preSlam=structuredClone(suite);
  preSlam.metadata.playerStarterCatalogVersion=47;
  preSlam.clips=preSlam.clips.filter(c=>c.id!==LAUNCH_CLIPS.slam);
  const dive=preSlam.clips.find(c=>c.id==='player.slam');
  dive.playbackSpeed=.92;
  const withSlam=a.reconcilePlayerStarterAnimationSuite(preSlam,rig);
  assert.equal(withSlam.clips.filter(c=>c.id===LAUNCH_CLIPS.slam).length,1);
  assert.deepEqual(withSlam.clips.find(c=>c.id===dive.id),dive,'spring recovery replaced an edited dive');
  const old=structuredClone(suite);old.metadata.playerStarterCatalogVersion=35;
  const oldFloat=old.clips.find(c=>c.id===LAUNCH_CLIPS.float);delete oldFloat.metadata.launchPedalRevision;
  oldFloat.playbackSpeed=1.1;
  oldFloat.tracks.find(t=>t.target==='hipLeft').keys[0].value=[0,0,0,1];
  const migrated=a.reconcilePlayerStarterAnimationSuite(old,rig);
  const updated=migrated.clips.find(c=>c.id===LAUNCH_CLIPS.float),backup=migrated.clips.find(c=>c.id===`${LAUNCH_CLIPS.float}.pre-bicycle`);
  assert.deepEqual(backup.tracks,oldFloat.tracks,'previous authored pose was not backed up');
  assert.equal(updated.playbackSpeed,oldFloat.playbackSpeed);
  for(const track of oldFloat.tracks.filter(t=>! /^(hip|knee|ankle|toe)(Left|Right)$/.test(t.target)))
    assert.deepEqual(updated.tracks.find(t=>t.id===track.id),track,'bicycle update changed another channel');
  assert.deepEqual(a.reconcilePlayerStarterAnimationSuite(migrated,rig),migrated,'bicycle migration repeated');
  const beforeOverlap=structuredClone(suite);beforeOverlap.metadata.playerStarterCatalogVersion=36;
  const oldRise=beforeOverlap.clips.find(c=>c.id===LAUNCH_CLIPS.rise);delete oldRise.metadata.launchPedalRevision;
  oldRise.playbackSpeed=.9;
  oldRise.tracks.find(t=>t.target==='hipLeft').keys[32].value=[0,0,0,1];
  const overlap=a.reconcilePlayerStarterAnimationSuite(beforeOverlap,rig);
  const newRise=overlap.clips.find(c=>c.id===LAUNCH_CLIPS.rise);
  assert.deepEqual(overlap.clips.find(c=>c.id===`${LAUNCH_CLIPS.rise}.pre-bicycle`).tracks,oldRise.tracks);
  assert.equal(newRise.playbackSpeed,.9);
  assert.notDeepEqual(newRise.tracks.find(t=>t.target==='hipLeft').keys,oldRise.tracks.find(t=>t.target==='hipLeft').keys);
  assert.deepEqual(overlap.clips.find(c=>c.id===LAUNCH_CLIPS.float),float,'overlap migration rewrote the float');
  assert.deepEqual(a.reconcilePlayerStarterAnimationSuite(overlap,rig),overlap);
  for(const id of Object.values(LAUNCH_CLIPS)){
    const clip=suite.clips.find(c=>c.id===id);assert.ok(clip,id);
    const poses=Array.from({length:65},(_,i)=>a.sampleComposedClip(clip,clip.duration*i/64,motion));
    assert.ok(!clip.tracks.some(t=>t.kind==='scale'),'whole-bone scaling');
    for(const pose of poses){
      for(const joint of Object.values(pose.joints))for(const values of Object.values(joint))
        if(Array.isArray(values))assert.ok(values.every(Number.isFinite),`${id}: nonfinite joint`);
      assert.ok(Object.values(pose.scalars).every(v=>v>.7&&v<1.3),`${id}: unsafe segment stretch`);
      if(pose.joints.root?.position)assert.ok(Math.hypot(...pose.joints.root.position)<.9,'duplicated world movement');
    }
    if(id.includes('board')){
      assert.ok(!clip.tracks.some(t=>/^(root|hips|hipLeft|hipRight|knee|ankle|toe)/.test(t.target)),`${id}: deck-owned joint`);
      assert.ok(!clip.tracks.some(t=>t.target.startsWith('deform.leg.')));
    }
    if(id.endsWith('float')){
      for(const joint of Object.keys(poses[0].joints)){
        const start=new THREE.Quaternion(...poses[0].joints[joint].quaternion),end=new THREE.Quaternion(...poses.at(-1).joints[joint].quaternion);
        assert.ok(start.angleTo(end)<1e-6,`${id}: ${joint} loop seam`);
      }
      for(const joint of ['shoulderLeft','elbowRight','wristLeft','head']){
        const q=new THREE.Quaternion(...poses[0].joints[joint].quaternion);
        assert.ok(poses.some(pose=>q.angleTo(new THREE.Quaternion(...pose.joints[joint].quaternion))>.08),`${id}: static ${joint}`);
      }
    }
  }
  const pedal=[];
  for(let i=0;i<=64;i++){
    const pose=a.sampleComposedClip(float,float.duration*i/64,motion);
    const x=id=>new THREE.Euler().setFromQuaternion(new THREE.Quaternion(...pose.joints[id].quaternion),'XYZ').x;
    assert.ok(Math.abs(x('hipLeft')+x('hipRight')+.76)<1e-6,'legs do not alternate');
    const hip=x('hipLeft'),knee=x('kneeLeft');
    pedal.push([-Math.cos(hip)-Math.cos(hip+knee),-Math.sin(hip)-Math.sin(hip+knee)]);
  }
  const area=Math.abs(pedal.slice(1).reduce((a,p,i)=>a+pedal[i][0]*p[1]-p[0]*pedal[i][1],0))/2;
  assert.ok(area>.15,'shoe motion collapsed to a straight kick instead of an oval');
  // A short spring gets one unhurried exchange of the leading foot.
  const riseClip=suite.clips.find(c=>c.id===LAUNCH_CLIPS.rise);
  const legAngle=(pose,joint)=>new THREE.Euler().setFromQuaternion(new THREE.Quaternion(...pose.joints[joint].quaternion),'XYZ').x;
  const finalRise=a.sampleComposedClip(riseClip,riseClip.duration,motion);
  const firstFloat=a.sampleComposedClip(float,0,motion);
  for(const part of ['hip','knee','ankle','toe'])for(const side of ['Left','Right']){
    const id=part+side;
    assert.ok(Math.abs(legAngle(finalRise,id)-legAngle(firstFloat,id))<1e-6,id+' snapped at the apex');
  }
  // Upright spring flight still has a moving lead knee and delayed arms.
  // Exercise both sides of the rise-to-float seam at the lab's regular pace.
  const {balanceVerticalBounce,tuneLaunchBackLean}=await server.ssrLoadModule('/src/animation/launchJump.ts');
  const knees=[],arms=[];
  for(let frame=32;frame<=50;frame++){
    const elapsed=frame/60, rise=launchRiseProgress(elapsed,1,19.56,19.56*.87/(33*.76),true);
    const sample=rise<1?tuneLaunchBackLean(a.sampleComposedClip(riseClip,rise,motion),TUNING.launchBackLean,rig)
      :a.sampleComposedClip(float,(frame-39)/60,motion);
    const pose=balanceVerticalBounce(sample,rig,1,rise,0,elapsed);
    const pitch=['root','hips','spine','chest'].reduce((sum,name)=>sum+legAngle(pose,name),0);
    assert.ok(Math.abs(pitch)<.12,'vertical launch pitched forward at the crest');
    assert.deepEqual(pose.scalars,sample.scalars);
    knees.push(legAngle(pose,'kneeLeft'));
    arms.push(legAngle(pose,'shoulderLeft'));
  }
  for(const angles of [knees,arms])assert.ok(Math.max(...angles)-Math.min(...angles)>.1,'frozen at the crest');
  const mounted=a.sampleComposedClip(suite.clips.find(c=>c.id===LAUNCH_CLIPS.boardFloat),.12,motion);
  const neutralBoard=balanceVerticalBounce(mounted,rig,1,1,0,.76);
  assert.deepEqual(Object.keys(neutralBoard.joints),Object.keys(mounted.joints),'added deck-owned channels');
  let previous,fastest=0;
  for(let i=0;i<=50;i++){
    const phase=launchRiseProgress(i/60,21*(1-i/50),21,50/60);
    if(phase<.22)continue;
    const pose=a.sampleComposedClip(riseClip,phase*riseClip.duration,motion);
    if(previous)for(const joint of ['hipLeft','hipRight','kneeLeft','kneeRight'])
      fastest=Math.max(fastest,Math.abs(legAngle(previous,joint)-legAngle(pose,joint)));
    previous=pose;
  }
  assert.ok(fastest<.15,'leg flick during the turn: '+fastest);
  for(const apex of [.8,2,4]){
    let last=-1;
    for(let t=0;t<=apex+.2;t+=1/120){const phase=launchRiseProgress(t,50*(1-t/apex),50);assert.ok(phase>=last&&phase<=1);last=phase;}
    assert.equal(last,1);
  }
  // Camera is a reversible overlay with a fixed lens; compare the same arc at
  // multiple render rates and assert both apex lag and finite release.
  const trajectories=[];
  for(const hz of [30,60,120]){
    const shot=new LaunchCamera(),camera=new THREE.PerspectiveCamera(49,16/9,.1,2000),subject=new THREE.Vector3();
    let maxLag=0;
    for(let i=0;i<hz*5;i++){
      const t=i/hz,flight=t<4;subject.set(t*3,flight?40*t-10*t*t:0,0);
      shot.restore(camera);camera.position.copy(subject).add(new THREE.Vector3(0,8,12));camera.lookAt(subject);
      const base=camera.position.clone(),q=camera.quaternion.clone();
      shot.apply(camera,subject,flight?{id:1,strength:1,elapsed:t,rise:Math.min(1,t/1.8),gather:t>3.62?(t-3.62)/.38:0,verticalSpeed:40-20*t,board:false}:null,1/hz,i===0,0);
      assert.equal(camera.fov,49);assert.ok(camera.position.toArray().every(Number.isFinite));
      if(t>2&&flight)maxLag=Math.max(maxLag,shot.diagnostics.height-subject.y-LAUNCH_CAMERA.height);
      if(Math.abs(t-3)<.001)trajectories.push(camera.position.clone());
      shot.restore(camera);assert.ok(camera.position.distanceTo(base)<1e-8);assert.ok(camera.quaternion.angleTo(q)<1e-7);
    }
    assert.ok(maxLag>3&&maxLag<=LAUNCH_CAMERA.maxExtraHeight+.001);assert.equal(shot.diagnostics.weight,0);
    shot.apply(camera,subject,null,1/hz,true);assert.equal(shot.diagnostics.weight,0);
  }
  assert.ok(trajectories[0].distanceTo(trajectories[2])<.35,'render-rate-dependent camera');
  // The long side lens stays parallel to play, including over a repeated
  // landing. Both a 5 m shelf and a full-height drum must leave headroom.
  for(const hz of [30,60,120])for(const [distance,fov,pitch,peak] of [[52,18,6,6.5],[52,18,6,10.2],[18,49,8,37]]){
    const camera=new THREE.PerspectiveCamera(fov,16/9,.1,2000),shot=new LaunchCamera();
    const pose=new THREE.Vector3(),a=THREE.MathUtils.degToRad(pitch);
    let high=-Infinity,atImpact=0;
    for(let i=0;i<=3*hz;i++){
      const t=i/hz,phase=t%1,active=t<2;
      pose.set(t*8,active?4*peak*phase*(1-phase):0,0);
      shot.restore(camera);
      camera.position.copy(pose).add(new THREE.Vector3(0,1.3+distance*Math.sin(a),distance*Math.cos(a)));
      camera.rotation.set(-a,0,0);
      const base=camera.position.clone(),angle=camera.quaternion.clone();
      const launch=active?{id:1+Math.floor(t),strength:.12,elapsed:phase,rise:phase*2,gather:0,verticalSpeed:4*peak*(1-2*phase),board:false}:null;
      shot.apply(camera,pose,launch,1/hz,i===0,1,true);
      camera.updateMatrixWorld();
      assert.equal(camera.fov,fov);
      assert.ok(camera.quaternion.angleTo(angle)<1e-7 && camera.position.x===base.x && camera.position.z===base.z);
      const head=pose.clone().add(new THREE.Vector3(0,2.5,0)).project(camera).y;
      assert.ok(head<.9 && pose.clone().project(camera).y>-.88,'side shot cropped the rider');
      high=Math.max(high,head);
      if(i===hz)atImpact=camera.position.y;
      if(i===hz+1 && peak<11)assert.ok(Math.abs(camera.position.y-atImpact)<.42,'jump cut between two bounces');
      if(t===3)assert.ok(camera.position.distanceTo(base)<1e-8,'side shot did not settle');
      shot.restore(camera);
      assert.ok(camera.position.distanceTo(base)<1e-8);
    }
    assert.ok(high>.56,'vertical follow hid the rise');
  }
  // A course may ask for more of the shot than a small net's height gives it, and have a side view lifted over the rider.
  {
    const reached=[];
    for(const hz of [30,60,120]){
      const shot=new LaunchCamera(),camera=new THREE.PerspectiveCamera(58,16/9,.1,2000),subject=new THREE.Vector3();
      let most=0;
      for(let i=0;i<=hz*3;i++){
        const t=i/hz,flight=t<1.4;subject.set(0,flight?26*t-18.6*t*t:0,-9*Math.min(t,1.4));
        shot.restore(camera);camera.position.copy(subject).add(new THREE.Vector3(0,6.6,7.5));camera.lookAt(subject.x,subject.y+1.4,subject.z-2);
        const base=camera.position.clone();
        shot.apply(camera,subject,flight?{id:1,strength:.12,elapsed:t,rise:Math.min(1,t/.7),gather:0,verticalSpeed:26-37*t,board:false}:null,1/hz,i===0,0,false,{weight:.85});
        most=Math.max(most,shot.diagnostics.weight);
        if(Math.abs(t-1.2)<.001)reached.push(camera.position.y-subject.y);
        shot.restore(camera);assert.ok(camera.position.distanceTo(base)<1e-8);
      }
      assert.ok(most>.8&&most<=.8500001,`an authored weight is the least a net gets (${most.toFixed(2)})`);
      assert.equal(shot.diagnostics.weight,0,'and it is let go of again');
    }
    assert.ok(Math.min(...reached)>9&&Math.max(...reached)-Math.min(...reached)<.4,`the shot stands over him before he is down again (${reached.map(v=>v.toFixed(1))} m up)`);
    const tilts=[];
    for(const hz of [30,60,120]){
      const camera=new THREE.PerspectiveCamera(18,16/9,.1,2000),shot=new LaunchCamera(),pose=new THREE.Vector3(),a=THREE.MathUtils.degToRad(6),plain=new THREE.PerspectiveCamera(18,16/9,.1,2000),without=new LaunchCamera();
      let lifted=0,last=0,jerk=0,speed=0;
      for(let i=0;i<=5*hz;i++){
        const t=i/hz,phase=t%1.4,active=t<2.8;
        pose.set(t*7,active?26*phase-18.6*phase*phase:0,0);
        const launch=active?{id:1+Math.floor(t/1.4),strength:.12,elapsed:phase,rise:Math.min(1,phase/.7),gather:0,verticalSpeed:26-37*phase,board:false}:null;
        for(const [eye,view,authored] of [[camera,shot,{weight:.85,sideTilt:26}],[plain,without,undefined]]){
          view.restore(eye);eye.position.copy(pose).add(new THREE.Vector3(0,1.3+52*Math.sin(a),52*Math.cos(a)));eye.rotation.set(-a,0,0);
          view.apply(eye,pose,launch,1/hz,i===0,1,true,authored);eye.updateMatrixWorld();}
        // it is lifted about him: the same distance off, square to the line, and he stands where he stood in the picture
        assert.ok(Math.abs(camera.position.distanceTo(pose)-plain.position.distanceTo(pose))<1e-6&&Math.abs(camera.position.x-plain.position.x)<1e-9,'the lifted side view keeps its distance and stays square to the line');
        const across=new THREE.Vector3(1,0,0).applyQuaternion(camera.quaternion);
        assert.ok(across.x>1-1e-9,'...so left and right are where they were');
        assert.ok(camera.position.clone().sub(pose).normalize().dot(plain.position.clone().sub(pose).normalize())<=1+1e-9&&pose.clone().project(camera).distanceTo(pose.clone().project(plain))<1e-6,'...and he does not move in it');
        const tilt=shot.diagnostics.tilt*180/Math.PI,now=(tilt-last)*hz;
        jerk=Math.max(jerk,Math.abs(now-speed)*hz);speed=now;last=tilt;lifted=Math.max(lifted,tilt);
        if(t===1)tilts.push(tilt);
        if(t>=4.6)assert.ok(camera.position.distanceTo(plain.position)<.02,'the side view did not come back down');
      }
      assert.ok(lifted>20&&lifted<=26*.85+1e-6&&jerk<1100,`it comes up over a bounce or two and never snaps (${lifted.toFixed(1)} degrees, ${jerk.toFixed(0)} degrees/s² at most)`);
      assert.equal(without.diagnostics.tilt,0,'a course that asks for nothing keeps its angle');
    }
    assert.ok(Math.max(...tilts)-Math.min(...tilts)<.6,`the lift depends on the frame rate (${tilts.map(v=>v.toFixed(2))})`);
  }
  const orbit=new LaunchCamera(),orbitCamera=new THREE.PerspectiveCamera(49),orbitSubject=new THREE.Vector3();
  orbitCamera.position.set(0,8,12);
  const orbitLaunch={id:1,strength:1,elapsed:1,rise:.7,gather:0,verticalSpeed:20,board:false};
  orbit.apply(orbitCamera,orbitSubject,orbitLaunch,1/60,false,.1);
  assert.equal(orbit.diagnostics.yaw,0,'stick deadzone moved launch view');
  orbit.restore(orbitCamera);orbit.apply(orbitCamera,orbitSubject,orbitLaunch,1/60,false,1);
  assert.ok(orbit.diagnostics.yaw<0,'horizontal stick did not orbit');
  const runtime=createCharacterAnimationRuntime(p,suite);p.competitionMode=false;p.endlessDeaths=true;
  const reports=[];
  for(const [index,board] of (process.env.BOARD_ONLY?[[0,true]]:[[0,false],[16,false],[39,false],[0,true]])){
    const jump=jumps[index],c=data.components.find(c=>c.nm===jump.name&&(c.t==='trampoline'||c.t==='mover'));
    const mover=jump.moving?level.movers.find(m=>m.mesh.name===jump.name):null;
    const start=mover?mover.mesh.position.clone().add(new THREE.Vector3(0,c.s[1]/2+.15,0)):new THREE.Vector3(...c.p).add(new THREE.Vector3(0,.15,0));
    p.respawn(level,true,false,{position:start,heading:new THREE.Vector3(0,0,-1)});p.freeSkate=board;p.airFromSkate=board;p.airGrav=board?'board':'foot';p.speed=board?8:0;p.state='air';p.grounded=false;p.vVel=-1;p.trampolineAir=false;p.bounceJump=false;p.airJumpUsed=true;
    const seen=new Set(),turnPedal=[];let launched=false,landed=false,frames=0,turningFrames=0;
    for(;frames<800;frames++){
      const target=new THREE.Vector3(...carlislePoint(...jump.to)),dx=target.x-p.pos.x,dz=target.z-p.pos.z;
      const f=dx*p.axisF.x+dz*p.axisF.z,s=dx*p.axisL.x+dz*p.axisL.z;
      const brake=board?p.speed*Math.abs(p.speed)/(2*Math.max(TUNING.airControl,12*(p.launchPresentation?.strength??0))*CONST.airBrakeFactor):0;
      const input=makeInput({moveY:launched&&(Math.abs(f)>1.5||Math.abs(brake)>.5)?Math.sign(f-brake):0,moveX:launched&&Math.abs(s)>2?Math.sign(s):0,jumpHeld:!launched});
      p.rawInput=input;const before=p.vVel;p.step(CONST.fixedStep,input,level);level.update(CONST.fixedStep);
      const pos=p.pos.clone(),vel=p.vVel;p.commitRenderStep(level);
      assert.ok(p.pos.distanceTo(pos)<1e-10&&p.vVel===vel,'presentation changed ballistic movement');
      assert.deepEqual(p.riderG.scale.toArray(),[1,1,1],'whole skeleton scaled');
      seen.add(p.animationClipHint);
      const turn=p.launchSomersaultProgress;
      if(turn!==null&&turn>0&&turn<1)turningFrames++;
      if(!board&&turn!==null&&turn>.25&&turn<.75)
        turnPedal.push(p.legL.rotation.x-p.legR.rotation.x);
      if(p.launchPresentation){
        if(!launched){
          p.state='dead';assert.equal(p.launchPresentation,null,'death kept active launch');p.state='air';
        }
        launched=true;
      }
      if(launched&&frames>20&&(p.grounded||before<0&&p.vVel>15)){landed=true;break;}
      if(p.state==='dead')break;
    }
    assert.ok(launched&&landed,`${jump.name}: missed native landing; ${p.state}; ${p.pos.toArray()}; speed ${p.speed}; ${[...seen]}`);
    console.log(JSON.stringify({pad:jump.name,board,frames,clips:[...seen]}));
    assert.ok(seen.has(board?LAUNCH_CLIPS.boardRise:LAUNCH_CLIPS.rise),`${jump.name} board=${board}: ${[...seen]}`);
    assert.ok(seen.has(board?LAUNCH_CLIPS.boardFloat:LAUNCH_CLIPS.float),`${jump.name} board=${board}: ${[...seen]}`);
    assert.ok(seen.has(board?LAUNCH_CLIPS.boardGather:LAUNCH_CLIPS.gather),'missing landing preparation');
    assert.ok(turningFrames>45,`${jump.name}: directional launch did not perform a slow somersault`);
    if(!board)assert.ok(Math.min(...turnPedal)<-.2&&Math.max(...turnPedal)>.2,
      `${jump.name}: legs did not exchange their lead during the somersault`);
    if(index===39){
      assert.equal(runtime.activeClipId,'player.roll-land','ordinary trampoline contact did not start the forward roll');
      for(let i=0;i<120;i++){p.step(CONST.fixedStep,makeInput(),level);level.update(CONST.fixedStep);p.commitRenderStep(level);}
      assert.equal(runtime.activeClipId,'player.idle','landing did not settle');
    }
    reports.push({pad:jump.name,board,frames,clips:[...seen]});
  }
  const pad=data.components.find(c=>c.nm===jumps[0].name&&c.t==='trampoline');
  p.respawn(level,true,false,{position:new THREE.Vector3(...pad.p).add(new THREE.Vector3(0,.15,0)),heading:new THREE.Vector3(0,0,-1)});
  p.state='air';p.grounded=false;p.vVel=-1;p.trampolineAir=false;p.bounceJump=false;p.airJumpUsed=true;
  let verticalLaunched=false;
  for(let i=0;i<95;i++){
    p.step(CONST.fixedStep,makeInput({jumpHeld:!verticalLaunched}),level);level.update(CONST.fixedStep);p.commitRenderStep(level);
    if(p.launchPresentation)verticalLaunched=true;
    assert.equal(p.launchSomersaultProgress,null,'neutral vertical launch invented a somersault');
  }
  assert.ok(verticalLaunched);
  p.freeSkate=true;p.airFromSkate=true;p.airGrav='board';p.boardOllieAir=false;p.airJumpUsed=false;
  // Abandon Ship is a rapid double tap of X: one tap alone keeps him on the board.
  p.step(CONST.fixedStep,makeInput({jumpPressed:true,jumpHeld:true}),level);
  p.step(CONST.fixedStep,makeInput({jumpReleased:true}),level);
  assert.ok(p.freeSkate&&!p.emergencyEjectLandingPending&&p.launchPresentation,'one tap in a spring flight threw the board');
  p.step(CONST.fixedStep,makeInput({jumpPressed:true,jumpHeld:true}),level);
  p.step(CONST.fixedStep,makeInput({jumpReleased:true}),level);
  assert.ok(p.emergencyEjectLandingPending,'native spring board-abandon gesture failed');
  assert.equal(p.launchPresentation,null,'spring pose masked Abandon Ship');
  assert.ok(p.launchCameraPresentation,'Abandon Ship cut the spring camera');
  assert.equal(p.launchSomersaultProgress,null,'spring somersault survived Abandon Ship');
  for(let i=0;i<15;i++)p.step(CONST.fixedStep,makeInput(),level);
  p.commitRenderStep(level);
  assert.ok(p.animationIntent.motion.inputs.forwardRollTuck>.5,'Abandon Ship lost its existing flip');
  assert.ok(Math.abs(p.bodyGroup.rotation.x)>.3,'Abandon Ship flip did not reach the visual root');
  p.respawn(level,true);assert.equal(p.launchPresentation,null,'respawn kept launch');
  runtime.dispose();console.log(JSON.stringify({camera:'30/60/120 Hz; fixed FOV; reversible; bounded descent lag',flights:reports},null,2));
},{levelEntry:{id:'carlisle-coast',name:data.name,data}});
