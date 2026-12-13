import assert from 'node:assert/strict';
import { withSkateRuntime, makeInput } from './jungle-cup-harness.mjs';

await withSkateRuntime(async ({THREE, server, Level, Player, CONST}) => {
  const {SWIMMING, stepSwimVelocity, stepSwimBuoyancy} = await server.ssrLoadModule('/src/swimming.ts');
  const ends=[];
  for(const hz of [30,60,120]) {
    const v=new THREE.Vector3(),forward=new THREE.Vector3(0,0,-1);
    let y=5,vy=-12;
    for(let i=0;i<hz*2;i++) {
      stepSwimVelocity(v,forward,1,1,false,1/hz);
      const b=stepSwimBuoyancy(y,vy,1,1.4,1/hz);y=b.y;vy=b.velocity;
    }
    assert.ok(v.length()<=SWIMMING.fastSpeed+1e-9,'diagonal speed bonus');
    ends.push([v.x,v.z,y,vy]);
  }
  for(const e of ends)for(let i=0;i<4;i++)assert.ok(Math.abs(e[i]-ends[0][i])<1e-8,'frame-rate-dependent float/drag');
  const {createPlayerStarterAnimationSuite,reconcilePlayerStarterAnimationSuite} = await server.ssrLoadModule('/src/animation/playerCatalog.ts');
  const {RigBinding} = await server.ssrLoadModule('/src/animation/rigBinding.ts');
  const {createCharacterAnimationRuntime} = await server.ssrLoadModule('/src/characterAnimationRuntime.ts');
  const {normalizeCustomLevelData} = await server.ssrLoadModule('/src/level.ts');
  const scene=new THREE.Scene(),level=new Level(scene,{id:'jungle',name:'Jungle Ruins'});
  scene.updateMatrixWorld(true);
  const player=new Player(scene);player.rawInput=makeInput();player.respawn(level,true);
  const rig=RigBinding.fromSculptRuntime(player.animationRig.root).definition;
  const suite=createPlayerStarterAnimationSuite(rig);
  const runtime=createCharacterAnimationRuntime(player,suite);
  const swims=suite.clips.filter(c=>c.id.startsWith('player.swim'));
  assert.equal(swims.length,2);
  for(const c of swims){
    assert.equal(c.metadata.sourceAnimation.license,'CC0-1.0');
    assert.ok(c.tracks.length>=22);assert.equal(c.contacts.length,0);
    for(const track of c.tracks)assert.deepEqual(track.keys.at(0).value,track.keys.at(-1).value,'swim loop seam');
  }
  const old={...suite,metadata:{...suite.metadata,playerStarterCatalogVersion:19},clips:suite.clips.filter(c=>!c.id.startsWith('player.swim'))};
  assert.equal(reconcilePlayerStarterAnimationSuite(old,rig).clips.filter(c=>c.id.startsWith('player.swim')).length,2);
  const capture=level.captureData();assert.ok(normalizeCustomLevelData(capture),'shore capture rejected');
  assert.ok(capture.ocean.swimBounds);assert.ok(capture.components.some(c=>c.nm==='Jungle cove beach and seabed'));
  assert.equal(level.swimmingSurfaceAt(0,-100),null,'water leaked into original jungle route');
  const lives=player.lives;
  const waterCamera=new THREE.PerspectiveCamera();
  const tick=input=>{level.update(CONST.fixedStep);level.water.update(CONST.fixedStep,waterCamera);player.step(CONST.fixedStep,input,level);input.consumeEdges();
    assert.equal(player.lives,lives,'swimming consumed a life');assert.notEqual(player.state,'dead');
    assert.ok(player.pos.toArray().every(Number.isFinite));};
  let entered=false,exit=false;
  const headYs=[];
  for(let i=0;i<1600;i++){
    tick(makeInput({moveY:-1}));
    if(player.swimming){entered=true;assert.equal(player.freeSkate,false);assert.equal(runtime.activeClipId,'player.swim');}
    if(player.pos.z>52)break;
  }
  assert.ok(entered,'walk from spawn did not enter water');
  assert.ok(player.pos.z>42,'swimmer cannot traverse the cove');
  const swimPosition=player.pos.clone();
  for(let i=0;i<480;i++){
    tick(makeInput());
    const head=player.animationRig.jointsById.get('head')?.node;
    if(head)headYs.push(head.getWorldPosition(new THREE.Vector3()).y);
  }
  assert.equal(player.state,'swim');assert.equal(runtime.activeClipId,'player.swim-idle');
  assert.ok(player.swimVelocity.length()<.01,'released input kept accelerating');
  assert.ok(player.pos.distanceTo(swimPosition)<3,'idle drift failed to settle');
  for(let i=0;i<1600;i++){
    tick(makeInput({moveY:1}));
    if(entered&&player.grounded&&player.state==='ride')exit=true;
    if(player.pos.z<12)break;
  }
  assert.ok(exit&&player.pos.z<12,'cannot walk back out of the sea');
  assert.ok(!player.freeSkate,'water exit unexpectedly mounted the board');
  // A hard fall or an active knockdown enters buoyancy rather than soft-locking on the bed.
  player.pos.set(swimPosition.x,8,52);player.prevPos.copy(player.pos);player.state='air';player.grounded=false;
  player.vVel=-22;player.airFromSkate=true;player.bailDownT=1;player.ragActive=true;
  for(let i=0;i<360;i++)tick(makeInput());
  assert.equal(player.state,'swim');assert.equal(player.isBailing,false);
  assert.equal(player.paddleboarding,false,'a knockdown conjured a new board');
  // The new cove remains enclosed while pushing hard against each open-water edge.
  const b=capture.ocean.swimBounds;
  for (const [moveX,moveY] of [[-1,0],[1,0],[0,-1],[-1,-1],[1,-1]]) {
    player.respawn(level,true);player.pos.set(swimPosition.x,level.water.seaLevel-1.6,60);
    player.prevPos.copy(player.pos);player.state='air';player.grounded=false;
    for(let i=0;i<1400;i++)tick(makeInput({moveX,moveY,jumpHeld:true}));
    assert.equal(player.state,'swim','water edge lost buoyancy');
    assert.ok(player.pos.x>b[0]&&player.pos.x<b[2]&&player.pos.z<b[3],'escaped swimming boundary');
  }
  // The user's backward board entry used to leave the course frame exactly
  // opposite its target. Normalized lerp could never turn it around.
  const {readFile}=await import('node:fs/promises');
  const {Replayer}=await server.ssrLoadModule('/src/replay.ts');
  const replay=JSON.parse(await readFile(new URL('./fixtures/jungle-controller-camera-replay.json',import.meta.url),'utf8'));
  player.respawn(level,true);player.endlessDeaths=true;
  const take=new Replayer(),device=makeInput();take.begin(replay);
  let waterEntry=-1;
  try {
    for(let frame=0;frame<400;frame++){
      take.feed(device,player.camDir);player.step(CONST.fixedStep,device,level);level.update(CONST.fixedStep);player.commitRenderStep(level);
      if(player.swimming){
        waterEntry=frame;
        assert.equal(player.paddleboarding,false,'old take changed to a paddleboard');
        const lane=level.laneDirAt(player.pos.x,player.pos.y,player.pos.z);
        assert.ok(player.axisF.x*lane.x+player.axisF.z*lane.z>.999,'backward board entry inverted swimming');
        break;
      }
    }
  } finally {take.end();}
  // Earlier traversal changes wave phase; allow one tick at the moving surface.
  assert.ok(Math.abs(waterEntry-281)<=1,'supplied replay no longer reaches its original backward water entry');
  // All prior board headings must relinquish control to the course on entry.
  // Test every cardinal/diagonal device direction, then the real shore exit.
  for(const yaw of [0,Math.PI/2,Math.PI,3*Math.PI/2])for(const [mx,my] of [[0,1],[1,0],[0,-1],[-1,0],[.71,.71],[-.71,-.71]]){
    player.respawn(level,true);player.pos.set(8,-1.6,52);player.prevPos.copy(player.pos);
    player.axisF.set(Math.sin(yaw),0,Math.cos(yaw));player.axisL.set(Math.cos(yaw),0,-Math.sin(yaw));
    player.freeSkate=player.airFromSkate=true;player.state='air';player.grounded=false;player.speed=12;player.vVel=0;
    for(let i=0;i<90;i++){player.step(CONST.fixedStep,makeInput({moveX:mx,moveY:my}),level);level.update(CONST.fixedStep);}
    assert.ok(player.paddleboarding && player.boardG.visible);
    const lane=level.laneDirAt(player.pos.x,player.pos.y,player.pos.z),v=player.swimVelocity;
    const wx=lane.x*my-lane.z*mx,wz=lane.z*my+lane.x*mx;
    assert.ok((v.x*wx+v.z*wz)/(v.length()*Math.hypot(wx,wz))>.999,'swim intent depends on prior board heading');
  }
  // Skate down the real beach, turn around in the waves and keep rolling
  // uphill. No second mount gesture or grounded pickup should be needed.
  player.respawn(level,true);
  let waded=false;
  for (let i=0;i<400&&!player.swimming;i++){
    const water=level.swimmingSurfaceAt(player.pos.x,player.pos.z);
    const depth=water===null?0:water-(player.queryGround(level)?.y??-Infinity);
    tick(makeInput({moveY:-1,jumpHeld:true,jumpPressed:i===0}));
    if(depth>.25 && depth<1.25){
      waded=true;
      assert.ok(!player.swimming && !player.paddle.exit,'switched to paddling over shallow sand');
    }
  }
  assert.ok(waded,'did not ride through the shallows');
  assert.ok(player.paddleboarding && player.boardG.visible,'board disappeared going into the cove');
  for(let i=0;i<155;i++)tick(makeInput({moveY:-1}));
  for(let i=0;i<440&&player.swimming;i++)tick(makeInput({moveY:1}));
  assert.ok(player.grounded && player.freeSkate && player.boardG.visible && player.speed>5 && player.axisF.z<-.98,
    'beaching lost the board, heading or forward momentum');
  for(let i=0;i<105;i++)tick(makeInput({moveY:1}));
  assert.ok(player.pos.z<20 && player.freeSkate && player.skateMountT<0,'remount failed to roll onto dry sand');
  // A jump clearing the water keeps the real board in hand at first
  // contact. The running mount follows one step later, with no new input.
  const {PlayableSkateMotion}=await server.ssrLoadModule('/src/skateReferenceLab/playableMotion.ts');
  const {gunzipSync}=await import('node:zlib');
  const clips=JSON.parse(gunzipSync(await readFile(new URL('../public/motion-study/skate/motion.json.gz',import.meta.url))));
  const motion=new PlayableSkateMotion(player,clips,{continuousTransitions:true});
  player.pos.set(0,level.water.seaLevel+1.2,35);player.prevPos.copy(player.pos);
  player.state='air';player.grounded=false;player.airFromSkate=true;
  player.speed=3;player.vVel=-1.5;player.axisF.set(0,0,-1);player.camDir.copy(player.axisF);
  const run=extra=>tick(makeInput({moveY:1,moveAnalog:true,...extra}));
  for(let i=0;i<190 && player.pos.z>31.5;i++)run();
  assert.ok(player.paddleboarding);
  for(let i=0;i<20;i++)run({jumpHeld:true,jumpPressed:i===0});
  run({jumpReleased:true});
  assert.ok(player.carryingPaddleboard);
  for(let i=0;i<100 && !player.grounded;i++)run();
  assert.ok(player.grounded && player.carryingPaddleboard && !player.freeSkate && player.boardG.visible,
    'water jump should touch down on foot with the board');
  const landedZ=player.pos.z;
  let steps=0;
  while(!player.freeSkate && steps<20){
    run();steps++;
    assert.ok(player.grounded && player.boardG.visible && !player.isBailing);
  }
  assert.ok(steps>=5 && steps<=15 && player.steppingOntoPaddleboard && player.skateMountT>=0);
  assert.ok(landedZ-player.pos.z>.7 && player.speed>5,'running step lost approach speed');
  assert.equal(motion.sourceName,'BR_RUN_FWD_50_INTO_MOUNT');
  assert.equal(motion.boardScribble.active,false,'a second deck was summoned');
  for(let i=0;i<65;i++){
    run();
    assert.ok(player.boardG.visible && motion.boardAlpha>.99,'the carried board flashed out during the step-on');
  }
  motion.dispose();
  assert.ok(player.freeSkate && player.skateMountT<0 && player.boardG.visible);
  player.respawn(level,true);assert.equal(player.swimming,false);assert.equal(player.swimVelocity.length(),0);
  console.log('PASS animated-wave swimming, source loops/migration, 30/60/120 Hz buoyancy/drag, spawn → wade → swim → idle → shore, hard-fall recovery, reset, five fast edge approaches, ocean capture, board ride → paddle → remount and water jump → feet → running mount.');
  console.log('Water/head range', level.water.seaLevel, headYs.length? [Math.min(...headYs),Math.max(...headYs)]:[]);
  runtime.dispose();level.dispose();
});
