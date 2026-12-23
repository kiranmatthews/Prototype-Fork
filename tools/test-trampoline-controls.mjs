import assert from 'node:assert/strict';
import {withSkateRuntime,makeInput} from './jungle-cup-harness.mjs';

const data={v:1,name:'Trampoline controls',spawn:[0,1,0],killY:-30,components:[
 {t:'platform',p:[0,-.5,-200],s:[300,1,700]},
 {t:'trampoline',p:[0,.2,0],s:[24,.6,24],speed:64,amp:1.25},
 {t:'mover',p:[40,.2,0],s:[24,.6,24],axis:'x',amp:0,spin:8,bounce:64},
 {t:'trampoline',p:[80,.2,0],s:[5,.6,5],bounce:21,legacyBounce:16,amp:1.25},
 {t:'mover',p:[110,.2,0],s:[5,.6,5],axis:'z',amp:.5,speed:.4,bounce:24,legacyBounce:16},
 {t:'trampoline',p:[130,.2,0],s:[5,.6,5],speed:16,amp:1.25},
 {t:'trampoline',p:[-110,.5,0],s:[6,.5,6],bounce:19.56,legacyBounce:16,amp:1.4},
 {t:'trampoline',p:[-35,.2,0],s:[16,.6,16],bounce:38,amp:1.25},
 {t:'gate',p:[0,0,-500]},
]};

await withSkateRuntime(async({player:p,level,CONST,TUNING,THREE,server})=>{
 p.competitionMode=false;
 const original=JSON.stringify(TUNING),dt=CONST.fixedStep,rows=[];
 const tick=(sample={})=>{const input=makeInput(sample);p.rawInput=input;p.step(dt,input,level);level.update(dt);};
 const launch=(x,{board=false,held=true,slam=false,entrySpeed}={})=>{
  p.respawn(level,true,false,{position:new THREE.Vector3(x,1,0),heading:new THREE.Vector3(0,0,-1)});
  p.freeSkate=board;p.speed=board?12:0;p.walkVelocity.set(0,0,0);
  if(entrySpeed!==undefined){
   p.airMomentum=p.airFromSkate=board;
   p.speed=entrySpeed;
  }
  // Fixture enters through a falling contact, not supported auto-launch.
  p.state='air';p.grounded=false;p.vVel=-1;p.trampolineAir=false;p.bounceJump=false;p.airJumpUsed=true;
  for(let i=0;i<60;i++){
   tick({jumpHeld:held,grabPressed:slam&&i===0,grabHeld:slam&&i===0});
   if(p.trampolineAir&&p.bounceJump)break;
  }
  assert.ok(p.trampolineAir&&p.bounceJump,'fixture did not hit the native spring');
  assert.equal(p.freeSkate,board);assert.equal(p.airGrav,'foot','bounce gravity changed');
  return {y:p.pos.y,vy:p.vVel,x:p.pos.x,z:p.pos.z,speed:p.speed};
 };
 for(const x of [0,40])for(const board of [false,true]){
  const start=launch(x,{board});
  for(let i=0;i<30;i++)tick();
  const neutral={x:p.pos.x-start.x,z:p.pos.z-start.z,y:p.pos.y,vy:p.vVel,speed:p.speed};
  assert.ok(Math.abs(neutral.x)<.001);assert.equal(p.freeSkate,board);
  if(board)assert.ok(Math.abs(neutral.speed-start.speed)<1e-8,'neutral input taxed board carry');
  else assert.ok(Math.abs(neutral.z)<.001);
  assert.ok(p.launchCameraPresentation?.strength>.99,'big air did not request the wide camera');
  const sideStart=launch(x,{board});
  for(let i=0;i<30;i++)tick({moveX:1});
  const side=p.pos.x-sideStart.x;
  assert.ok(side>7,'big bounce needs more than the old 4.5 m half-second sidestep');
  assert.ok(Math.abs(p.pos.y-neutral.y)<1e-8&&Math.abs(p.vVel-neutral.vy)<1e-8,`steering changed the vertical arc: ${JSON.stringify({x,board,start,sideStart,neutral,actual:{y:p.pos.y,vy:p.vVel}})}`);
  assert.ok(Math.abs((p.pos.z-sideStart.z)-neutral.z)<1e-8,'side input changed forward carry');
  for(let i=0;i<30;i++)tick({moveX:-1});
  assert.ok(Math.abs(p.pos.x-sideStart.x)<.01,'countersteering cannot undo the sidestep');
  const stop=p.pos.x;for(let i=0;i<6;i++)tick();assert.ok(Math.abs(p.pos.x-stop)<1e-8,'neutral input retained sideways drift');
  if(board){
   const speed=p.speed;for(let i=0;i<15;i++)tick({moveY:-1});
   assert.ok(p.speed<speed-2,'back input cannot shorten a mounted spring arc');
   launch(x,{board:true});tick({jumpReleased:true});
   assert.equal(p.emergencyEjectLandingPending,false,'releasing the bounce boost abandoned without a fresh press');
   // On the board, Abandon Ship is a rapid double tap of X: one tap alone keeps the board and adds no jump.
   const rise=p.vVel;tick({jumpPressed:true,jumpHeld:true});tick({jumpReleased:true});
   assert.equal(p.emergencyEjectLandingPending,false,'one tap in a mounted spring flight abandoned the board');
   assert.ok(p.freeSkate&&!p.looseBoard&&!p.doubleJumpAir&&p.vVel<rise,'one tap in a mounted spring flight changed the flight');
   tick({jumpPressed:true,jumpHeld:true});for(let i=0;i<8;i++)tick({jumpHeld:true});
   const carry=p.speed;tick({jumpReleased:true});
   assert.equal(p.lastJumpType,'Emergency Eject');assert.equal(p.emergencyEjectLandingPending,true);
   assert.equal(p.freeSkate,false);assert.ok(p.looseBoard);assert.equal(p.doubleJumpAir,false);
   assert.ok(Math.abs(p.speed-carry)<1e-8,'abandon-ship lost the existing forward carry');
   const vy=p.vVel;tick({jumpPressed:true,jumpHeld:true});tick({jumpReleased:true});
   assert.ok(p.vVel<vy,'abandon-ship granted an extra airborne jump');
  }else{
   launch(x);const loose=p.looseBoard;
   tick({jumpReleased:true});tick({jumpPressed:true,jumpHeld:true});tick({jumpReleased:true});
   // The integrated launch animation uses the shared air-pop/landing-roll
   // state on foot too; only a mounted rider discards a board.
   assert.equal(p.lastJumpType,'Trampoline Jump');assert.equal(p.doubleJumpAir,false);
   assert.equal(p.emergencyEjectLandingPending,true);assert.equal(p.looseBoard,loose);
   const vy=p.vVel;tick({jumpPressed:true,jumpHeld:true});tick({jumpReleased:true});
   assert.ok(p.vVel<vy,'foot spring granted a third jump');
  }
  rows.push({kind:x===0?'static':'moving',board,sidewaysMetresInHalfSecond:side,neutral});
 }
 // Short launches play the same sequence, with a restrained camera. A mover's
 // travel, a held bounce and an old speed-only file all have distinct meanings.
 const {normalizeCustomLevelData}=await server.ssrLoadModule('/src/level.ts');
 const capture=normalizeCustomLevelData(level.captureData());
 assert.equal(capture.components[3].bounce,21);
 assert.equal(capture.components[4].speed,.4);
 for(const override of [{bounce:0},{bounce:-1},{bounce:Infinity},{bounce:161},{bounce:'20'},{t:'speedpad',bounce:12}])
  assert.equal(normalizeCustomLevelData({...data,components:[{...data.components[3],...override}]}),null);
 const crest=(samples,peak)=>{
  const top=samples.filter(s=>peak-s.y<.5);
  return {nearPeak:top.length,across:top.at(-1).x-top[0].x};
 };
 for(const [x,bounce] of [[80,21],[110,24],[130,16]])for(const board of [false,true])for(const held of [false,true]){
  const start=launch(x,{board,held}),clips=new Set(),turn=[],degrees=[],samples=[];
  if(board)p.stance=x===110?-1:1;
  const boardTurn=[];
  assert.equal(start.vy,bounce*(held?1.25:1));
  assert.ok(p.launchCameraPresentation.strength>0&&p.launchCameraPresentation.strength<.3);
  let peak=0,frame=0,lastY=start.y,fastestRelease=0;
  for(;frame<150&&p.trampolineAir&&!p.grounded;frame++){
   clips.add(p.animationClipHint);
   samples.push({x:p.pos.x,y:p.pos.y-start.y});
   peak=Math.max(peak,p.pos.y-start.y);
   const pose=p.launchTurn;
   if(pose){
    turn.push(pose.progress);
    degrees.push(THREE.MathUtils.radToDeg(pose.angle));
    if(p.launchPresentation.rise<1)assert.ok(pose.progress<1,'full turn finished before the float');
   }
   const before=p.pos.x;
   tick({moveX:1});p.commitRenderStep(level);
   const progress=p.launchSomersaultProgress;
   if(board && progress!==null && progress>0 && progress<1){
     // At the first quarter turn the grip faces downrange, then back
     // towards takeoff at the third, including a diagonal sidestep.
     const travel=p.pos.clone().sub(p.prevPos).setY(0).normalize();
     p.boardG.updateWorldMatrix(true,false);
     const normal=new THREE.Vector3(0,1,0).transformDirection(p.boardG.matrixWorld);
     const joint=id=>p.animationRig.jointsById.get(id).node.getWorldPosition(new THREE.Vector3());
     const deck=p.boardG.getWorldPosition(new THREE.Vector3());
     assert.ok(p.boardG.userData.skateContact.footError<.005,'shoe came off the deck in the tuck');
     boardTurn.push({up:normal.y,along:normal.dot(travel),height:joint('head').distanceTo(deck),reach:joint('hips').distanceTo(deck)});
   }
   const step=p.pos.x-before;
   if(!frame)assert.ok(step>.7*TUNING.walkSpeed*dt && step<TUNING.walkSpeed*dt,'short launch sidestep');
   if(!p.grounded)assert.ok(Math.abs(step-(p.pos.x-start.x)/(frame+1))<.001,'sidestep sped up at the apex');
   if(frame<21){
    const y=p.pos.y;
    p.applyRenderInterpolation(1);
    if(frame===0) assert.ok(p.group.position.y<start.y-.1,'net and rider should compress together');
    if(frame===3) assert.ok(p.group.position.y>start.y,'rider lingered in the shallow net');
    if(frame===20) assert.ok(Math.abs(p.group.position.y-y)<.002,'rider should have followed the release');
    fastestRelease=Math.max(fastestRelease,p.group.position.y-lastY);
    lastY=p.group.position.y;
    assert.equal(p.pos.y,y);
    p.restoreRenderPose();
   }
  }
  assert.deepEqual([...clips],['rise','float','gather'].map(phase=>'player.launch-'+(board?'board-':'')+phase));
  assert.ok(turn.length>10&&turn.at(-1)===1&&turn.every((v,i)=>!i||v>=turn[i-1]),'single smooth turn');
  if(board){
   const inverted=boardTurn.reduce((a,b)=>a.up<b.up?a:b);
   assert.ok(inverted.up<-.95,'mounted rider never went upside down');
   const middle=boardTurn.indexOf(inverted);
   assert.ok(boardTurn.slice(0,middle).some(t=>t.along>.95),'mounted flip did not pitch forward into travel');
   assert.ok(boardTurn.slice(middle).some(t=>t.along<-.95),'mounted flip did not finish in the takeoff plane');
   for(const end of [boardTurn[0],boardTurn.at(-1)]){
    assert.ok(end.reach-inverted.reach>.25,'knees did not draw the board in and extend again');
    assert.ok(end.height-inverted.height>.45,'trunk did not fold and open through the turn');
   }
  }
  const steps=degrees.slice(1).map((angle,i)=>angle-degrees[i]);
  assert.ok(steps.every((step,i)=>!i||Math.abs(step-steps[i-1])<4),'somersault sped up at the float transition');
  const rebound=degrees.slice(turn.indexOf(1));
  assert.ok(rebound[0]>368&&Math.max(...degrees)<373,'missing or excessive follow-through');
  assert.ok(Math.min(...rebound)<359.9&&Math.min(...rebound)>357,'missing or excessive recoil');
  assert.ok(Math.abs(rebound.at(-1)-360)<.05,'somersault did not ease back upright');
  assert.ok(p.grounded&&!p.isBailing&&p.launchPresentation===null);
  assert.ok(Math.abs(peak-start.vy**2/(2*TUNING.riseGravity))<.25,'apex must track the authored impulse');
  assert.ok(fastestRelease<1.3*start.vy*dt,'sudden vertical catch-up after net release');
  rows.push({x,board,held,peak,frame,...crest(samples,peak),travel:p.pos.x-start.x});
 }
 // Steer during the push, then countersteer once the turn starts. The
 // deck and the rider should keep pitching along the launch line even on
 // a tall arc, where the normal board pose would bank into the new heading.
 for(const [x,entrySpeed,steer] of [[80,12,0],[80,-12,0],[80,0,1],[0,12,-1]])for(const stance of [1,-1]){
  launch(x,{board:true,held:x===0,entrySpeed});p.stance=stance;
  const joint=id=>p.animationRig.jointsById.get(id).node.getWorldPosition(new THREE.Vector3());
  let travel,dived=false,tucked=false;
  for(let frame=0;frame<160&&p.trampolineAir;frame++){
   tick({moveX:frame<3?0:travel?-steer:steer});p.commitRenderStep(level);
   const pose=p.launchTurn;
   if(!pose || pose.progress<=0)continue;
   travel??=p.pos.clone().sub(p.prevPos).setY(0).normalize();
   const nose=p.boardG.getWorldDirection(new THREE.Vector3());
   const up=new THREE.Vector3(0,1,0).transformDirection(p.boardG.matrixWorld);
   if(pose.angle<Math.PI && up.dot(travel)>.97 && nose.y<-.94)dived=true;
   if(up.y<-.98){
    // Inverted, the tucked head is behind the hips in world space.
    assert.ok(joint('head').sub(joint('hips')).dot(travel)<-.3,'torso folded across the deck');
    for(const side of ['Left','Right'])
     assert.ok(joint('wrist'+side).distanceTo(joint('knee'+side))<.65,'arm spread out in the tuck');
    tucked=true;
   }
   if(pose.progress>.6)break;
  }
  assert.ok(dived&&tucked,`missing nose-first tuck: speed ${entrySpeed}, steer ${steer}, stance ${stance}`);
 }
 // Side Pipe Lab's stationary chain. The ordinary and boosted drops cross
 // the deck at different points within a tick. Both should carry straight
 // through the impact, with one short dip and no pause before rising.
 const {CameraFallHold}=await server.ssrLoadModule('/src/cameraRig.ts');
 const camera=new CameraFallHold(), first=launch(-110,{held:false});
 const releaseFrames=18;
 let measured=0;
 for(const [held,period] of [[false,68],[true,68],[true,95],[false,95]]){
  const id=p.trampolineLaunchId, heights=[];
  for(let i=measured+1;i<=period+releaseFrames;i++){
   tick({jumpHeld:held});p.commitRenderStep(level);
   assert.equal(p.trampolineLaunchId,id+Number(i>=period),'linked launch timing changed');
   if(i>=period-2)for(const alpha of [0,.5,1]){
    p.applyRenderInterpolation(alpha);
    assert.equal(camera.shouldHold(p,level.killY,()=>p.cameraLandingAhead(level),()=>p.cameraCanRecoverFall(level)),
      false,'camera mistook net compression for a fall into a pit');
    if(alpha===1)heights.push(p.renderPosition.y-first.y);
    p.restoreRenderPose();
   }
  }
  const [before,approach,impact,...rise]=heights;
  assert.ok(approach-impact<=before-approach+.04,'one-frame plunge into the net');
  const low=Math.min(...heights),bottom=heights.indexOf(low)-2;
  assert.ok(low<-.35&&low>=-.451&&bottom>=0&&bottom<=2,'missed or prolonged compression');
  assert.ok(rise[4]>0&&rise[5]>rise[4],'slow rebound from the web');
  assert.ok(Math.abs(rise.at(-1)-(p.pos.y-first.y))<.001,'net offset outlasted release');
  // Thrown up he is never falling, however far below the last ledge. An ordinary jump has no such exception.
  assert.ok(p.vVel>0&&p.bounceJump,'still on his way up');
  assert.equal(p.cameraCanRecoverFall(level),true,'camera took the way up for a fall');
  p.bounceJump=false;assert.equal(p.cameraCanRecoverFall(level),false,'bounce kept overriding ordinary fall checks');p.bounceJump=true;
  measured=releaseFrames;
 }
 // Follow several hands-off bounces through the real web dip. The side
 // lens should return to the same frame, even though the launch ID changes.
 const {LaunchCamera}=await server.ssrLoadModule('/src/launchCamera.ts');
 const startY=launch(-110,{held:false}).y;
 const views=[[6.5,7.5,34,56,false],[52,1.3,6,18,true]].map(([distance,height,pitch,fov,side])=>{
  const angle=THREE.MathUtils.degToRad(pitch);
  const offset=new THREE.Vector3(0,height+(side?distance*Math.sin(angle):0),side?distance*Math.cos(angle):distance);
  return {shot:new LaunchCamera(),eye:new THREE.PerspectiveCamera(fov,16/9,.1,2000),angle,offset,side,ys:[]};
 });
 for(let frame=1;frame<=3*68;frame++){
  tick();p.commitRenderStep(level);p.applyRenderInterpolation(1);
  const spring=p.launchCameraPresentation;
  assert.equal(spring.regular?.deckY,startY);
  assert.equal(p.animationIntent.motion.inputs.launchBalance,1);
  for(const {shot,eye,angle,offset,side,ys} of views){
   const subject=p.renderPosition;
   shot.restore(eye);
   eye.position.copy(subject).add(offset);
   eye.rotation.set(-angle,0,0);
   shot.apply(eye,subject,spring,dt,frame===1,0,side);
   ys.push(eye.position.y);
   assert.ok(subject.clone().project(eye).y>-.88);
   assert.ok(subject.clone().add(new THREE.Vector3(0,2.5,0)).project(eye).y<.9);
  }
  p.restoreRenderPose();
 }
 for(const {ys,side} of views){
  for(let i=18;i<ys.length;i++){
   assert.ok(Math.abs(ys[i]-2*ys[i-1]+ys[i-2])<.10,'abrupt camera reversal, tick '+i);
   if(i>=136)assert.ok(Math.abs(ys[i]-ys[i-68])<.03,'linked camera drift, side='+side);
  }
 }
 // A new steering input eases out of the balanced pose. Releasing a boost
 // must not recategorize the flight already in progress.
 tick({moveX:1});
 const balance=p.animationIntent.motion.inputs.launchBalance;
 assert.ok(balance>0&&balance<1);
 launch(-110,{held:true});
 tick();
 assert.equal(p.launchCameraPresentation.regular,undefined);
 assert.equal(p.animationIntent.motion.inputs.launchBalance,0);
 const {Recorder,Replayer,isReplayFile}=await server.ssrLoadModule('/src/replay.ts');
 const recorder=new Recorder(),playback=new Replayer();
 recorder.start('test');recorder.record(makeInput());
 const current=recorder.export(),old={...current};delete old.trampolinePolicy;
 assert.equal(current.trampolinePolicy,7);
 for(const trampolinePolicy of [0,4.5,'5',8])
  assert.equal(isReplayFile({...current,trampolinePolicy}),false);
 // Measure from the net to the first return to deck height, before a
 // landing or a rebound can add distance. Both modes get the same boost.
 const reach=(x,held,entrySpeed,moveY)=>{
  const start=launch(x,{board:entrySpeed!==undefined,held,entrySpeed});
  const path=[];
  do{
   tick({moveY,jumpHeld:held});
   path.push([start.z-p.pos.z,p.pos.y-start.y]);
  }while(p.pos.y>start.y&&path.length<400);
  assert.ok(path.length<400&&path.length>50);
  return {distance:path.at(-1)[0],path};
 };
 for(const x of [0,40])for(const held of [false,true]){
  const run=reach(x,held,undefined,1);
  for(const [speed,stick] of [[TUNING.maxSpeed,1],[-TUNING.downhillMax,0]]){
   const ride=reach(x,held,speed,stick);
   assert.deepEqual(ride.path.map(p=>p[1]),run.path.map(p=>p[1]),'mounted bounce changed the vertical arc');
   assert.ok(Math.abs(ride.distance/run.distance-Math.sign(speed)*1.25)<1e-6,'tall spring overshot the running bounce');
  }
 }
 // A boosted 38 m/s spring exceeds 39 m/s at launch but is still an
 // ordinary pad. Compare the entire flight with the previous replay rules.
 const ordinary=()=>[false,true].map(held=>reach(-35,held,TUNING.maxSpeed,1));
 const coast=()=>[false,true].map(held=>reach(0,held,TUNING.cruiseSpeed,0));
 const liveOrdinary=ordinary(), slow=reach(0,false,8,0), cruising=coast();
 playback.begin({...current,trampolinePolicy:6});
 assert.deepEqual(ordinary(),liveOrdinary,'ordinary skate trampoline reach changed');
 assert.deepEqual(reach(0,false,8,0),slow,'slow approach to a tall spring changed');
 assert.deepEqual(coast(),cruising,'neutral cruise lost speed on a tall spring');
 assert.ok(reach(0,false,TUNING.maxSpeed,1).distance>80,'old recording lost fast board carry');
 playback.end();
 playback.begin(old);
 for(const x of [80,110]){
  assert.equal(launch(x,{held:false}).vy,16);
  assert.equal(p.launchCameraPresentation,null);
 }
 playback.end();
 playback.begin({...current,trampolinePolicy:1});
 assert.equal(launch(80,{held:false}).vy,17.5);
 assert.equal(launch(110,{held:true}).vy,25);
 assert.equal(launch(0,{held:false}).vy,64);
 playback.end();
 // Replay the unretimed release. Compare the same pads, boost choices and
 // steering on both feet and wheels, including moving takeoffs.
 playback.begin({...current,trampolinePolicy:2});
 for(const row of rows.filter(r=>r.x===80||r.x===110||r.x===130)){
  const start=launch(row.x,row);
  let frame=0,peak=0;
  while(frame<120&&p.trampolineAir&&!p.grounded){
   peak=Math.max(peak,p.pos.y-start.y);
   tick({moveX:1});frame++;
  }
  assert.ok(p.grounded&&!p.isBailing);
  if(row.x===80&&!row.held)assert.equal(frame,59,'earlier recording lost its flight time');
  assert.ok(row.frame>1.2*frame && row.frame<1.32*frame,'short flight lost its measured rise and release');
  assert.ok(Math.abs(row.peak-peak)<.01,'retiming changed the height');
  assert.ok(Math.abs(row.travel-(p.pos.x-start.x))<.4,'same input overshot the landing');
 }
 playback.end();
 // Replay the longer crest. Compare actual time and lateral travel in
 // the top half metre, as well as lift and reach across the entire jump.
 const {trampolineTiming}=await server.ssrLoadModule('/src/trampolineSurface.ts');
 const transfers=()=>[
  trampolineTiming(64),
  trampolineTiming(25,{userData:{trampolineNetBounds:true}}),
  trampolineTiming(33.6,{userData:{trampolineNetBounds:true,trampolineFirstConversion:28}}),
 ];
 const currentTransfers=transfers();
 const rounded={...current,trampolinePolicy:4};
 assert.ok(isReplayFile(rounded));
 playback.begin(rounded);
 assert.deepEqual(transfers(),currentTransfers,'changed a huge spring or a marine transfer');
 for(const row of rows.filter(r=>r.nearPeak)){
  const start=launch(row.x,row),samples=[];
  while(samples.length<150&&p.trampolineAir&&!p.grounded){
   samples.push({x:p.pos.x,y:p.pos.y-start.y});tick({moveX:1});
  }
  const peak=Math.max(...samples.map(s=>s.y)),travel=p.pos.x-start.x;
  const {nearPeak,across}=crest(samples,peak);
  assert.ok(p.grounded&&!p.isBailing);
  assert.ok(row.nearPeak<=.72*nearPeak,'lingered in the top half metre');
  assert.ok(row.across<.84*across,'glided sideways across the crest');
  assert.ok(Math.abs(peak-row.peak)<.01 && Math.abs(row.travel-travel)<.15,'lost the target platform');
 }
 const flight=(held,slam)=>{
  const {vy}=launch(-110,{held,slam}),id=p.trampolineLaunchId,heights=[];
  while(p.trampolineLaunchId===id&&heights.length<150){heights.push(p.pos.y);tick();}
  assert.equal(p.trampolineLaunchId,id+1);
  return {vy,heights};
 };
 const plain=flight(false,false),boost=flight(true,false);
 assert.equal(plain.heights.length,78);
 assert.equal(boost.heights.length,110);
 assert.deepEqual(flight(false,true),boost);
 playback.end();
 // The ledge-catch fix shipped with the same longer flight.
 playback.begin({...current,trampolinePolicy:5});
 assert.deepEqual(flight(false,false),plain);
 assert.deepEqual(flight(false,true),boost);
 playback.end();
 // Before policy 4, only held Jump earned the boost.
 const previous={...current,trampolinePolicy:3};
 assert.ok(isReplayFile(previous));
 playback.begin(previous);
 assert.deepEqual(flight(false,true),plain);
 assert.deepEqual(flight(true,true),boost);
 playback.end();
 const live=flight(true,false);
 assert.equal(live.heights.length,95);
 assert.deepEqual(flight(false,true),live);
 assert.deepEqual(flight(true,true),live);
 playback.begin(current);
 assert.deepEqual(flight(true,false),live);
 playback.end();
 assert.equal(launch(80,{held:false}).vy,21);
 assert.ok(p.launchCameraPresentation);
 // An ordinary board ollie retains its input sequence and has no spring steering.
 p.respawn(level,true,false,{position:new THREE.Vector3(-70,.12,0),heading:new THREE.Vector3(0,0,-1)});
 p.freeSkate=true;p.speed=12;for(let i=0;i<12;i++)tick({jumpHeld:true});tick({jumpReleased:true});
 assert.equal(p.boardOllieAir,true);assert.equal(p.launchCameraPresentation,null);
 const x=p.pos.x;for(let i=0;i<4;i++)tick({moveX:1});assert.ok(Math.abs(p.pos.x-x)<.001);
 // One tap in an ollie's air is the board's double jump; a second, quick tap throws the board.
 tick({jumpPressed:true,jumpHeld:true});tick({jumpReleased:true});
 assert.equal(p.lastJumpType,'Board Double Jump');assert.equal(p.freeSkate,true);
 tick({jumpPressed:true,jumpHeld:true});tick({jumpReleased:true});assert.equal(p.lastJumpType,'Emergency Eject');
 assert.equal(JSON.stringify(TUNING),original);
 console.log(JSON.stringify({rows,ordinaryOllie:true,footAirPop:true,shortLaunches:true,legacyReplay:true,tuningUnchanged:true},null,2));
 console.log('PASS trampoline sidesteps, countersteering, braking, neutral carry, native arcs and double-tap abandon-ship.');
},{levelEntry:{id:'__trampoline-controls',name:data.name,data}});
