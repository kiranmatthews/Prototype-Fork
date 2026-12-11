import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { withSkateRuntime, makeInput } from './jungle-cup-harness.mjs';
await withSkateRuntime(async ({ THREE, server, player, level, step, TUNING, CONST }) => {
  const { SkateChaseCamera, SKATE_CAMERA } = await server.ssrLoadModule('/src/skateChaseCamera.ts');
  const { skateSurfaceDirection, skateSurfaceHeading } = await server.ssrLoadModule('/src/skateParkPhysics.ts');
  const { Replayer } = await server.ssrLoadModule('/src/replay.ts');
  const place = (p,h,speed=TUNING.maxSpeed) => {
    player.respawn(level,true,true,{position:new THREE.Vector3(...p),heading:new THREE.Vector3(...h)});
    player.axisF.set(...h).normalize();player.axisL.set(player.axisF.z,0,-player.axisF.x);
    player.freeSkate=true;player.speed=speed;player.camDir.copy(player.axisF);
    player.groundHit=player.queryGround(level);player.rideNormal.copy(player.groundHit.normal);
  };
  for (const degrees of [0,30,60,89,90]) {
    const angle=degrees*Math.PI/180, normal=new THREE.Vector3(0,Math.cos(angle),-Math.sin(angle));
    const heading=new THREE.Vector3(.6,0,.8),direction=skateSurfaceDirection(new THREE.Vector3(),heading,normal);
    assert.ok(Math.abs(direction.x-.6)<1e-8,`${degrees}: approach angle collapsed on the wall`);
    assert.ok(Math.abs(direction.dot(normal))<1e-8);
    assert.ok(skateSurfaceHeading(new THREE.Vector3(),direction,normal).distanceTo(heading)<1e-8);
  }
  // Match the forward view on the measured drive lane. Other camera angles
  // change screen-relative intent under the shared platforming controller.
  place([-41,.1,-20],[0,0,-1],4);
  player.camDir.set(0,0,-1);
  for(let i=0;i<90;i++)step(makeInput({moveY:1}));
  assert.equal(player.speed,TUNING.cruiseSpeed);
  for(let i=0;i<82;i++)step(makeInput({jumpHeld:true,moveY:1}));
  assert.equal(player.speed,TUNING.maxSpeed);
  const beforeBrake=player.speed;
  for(let i=0;i<10;i++)step(makeInput({grabHeld:true}));
  assert.ok(player.speed<beforeBrake);

  // Start outside the new interior sessions when isolating perimeter vert.
  const cases=[
    ['north',[21,.1,-145],[0,0,-1]],['south',[0,.1,20],[0,0,1]],
    ['west',[-53,.1,-70],[-1,0,0]],['east',[57,.1,-16],[1,0,0]],
    ['north-west',[-63,.1,-158],[-1,0,-1]],['north-east',[63,.1,-158],[1,0,-1]],
    ['south-west',[-63,.1,38],[-1,0,1]],['south-east',[63,.1,38],[1,0,1]],
  ];
  let returns=0,apexChecks=0,worstShunt=0,worstFraming=0;
  for(const speed of [16,21,26])for(const [name,p,h] of cases){
    place(p,h,speed);
    const input=makeInput({jumpHeld:true,jumpPressed:true});
    const rig=new SkateChaseCamera(),camera=new THREE.PerspectiveCamera(SKATE_CAMERA.verticalFov,16/9,.1,400);
    let launch=null,landed=false;
    for(let i=0;i<500;i++){
      const previous=player.pos.clone(),wasVert=player.vertAir,oldVy=player.vVel,oldSpeed=player.speed;
      step(input);
      assert.ok(player.pos.toArray().every(Number.isFinite),`${name}: nonfinite position`);
      assert.ok(player.pos.distanceTo(previous)<1.1,`${name}: discontinuous travel`);
      assert.equal(player.isBailing,false,`${name}: ordinary vert caused bail`);
      if(!wasVert&&player.vertAir){
        launch={p:player.pos.clone(),n:player.vertNormal.clone(),vy:player.vVel,i};
        assert.ok(player.groundHit===null||player.groundHit?.vert===true,`${name}: left a non-vert surface`);
        assert.ok(player.pos.y>2.5,`${name}: left the transition before the steep face`);
        assert.ok(player.pos.y<4.85,`${name}: missed the lip`);
        assert.ok(player.vVel<=oldSpeed+TUNING.pipePop+(TUNING.chargeBoost+TUNING.groundGravity)*CONST.fixedStep+.05,`${name}: natural lip pop exceeded the shared impulse`);
      }
      if(launch&&wasVert&&player.vertAir&&!player.grounded&&name==='south'){
        assert.ok(Math.abs(player.vVel-oldVy+TUNING.pipeAirGravity*CONST.fixedStep)<1e-7,'gravity changed around apex');
        const t=(i-launch.i)*CONST.fixedStep;
        const expected=launch.p.y+launch.vy*t-.5*TUNING.pipeAirGravity*t*(t+CONST.fixedStep);
        assert.ok(Math.abs(player.pos.y-expected)<1e-7,'vert is not a ballistic arc');
      }
      rig.update(camera,{position:player.pos,heading:player.skateCameraHeading,up:player.skateCameraUp,vertAir:player.vertAir,
        vertNormal:player.vertNormal,verticalSpeed:player.vVel,speed:player.speed,grounded:player.grounded,bailing:player.skateCameraBailing},
        CONST.fixedStep,i===0,level.groundMeshes,TUNING);
      camera.updateMatrixWorld(true);
      for(const height of [0.1,1.5,3.0]){
        const ndc=player.pos.clone().addScaledVector(player.skateCameraUp,height).project(camera);
        worstFraming=Math.max(worstFraming,Math.abs(ndc.x),Math.abs(ndc.y));
        assert.ok(Math.abs(ndc.x)<.96&&Math.abs(ndc.y)<.96,`${name}: camera cropped rider (${ndc.x},${ndc.y})`);
      }
      const torso=player.pos.clone().addScaledVector(player.skateCameraUp,1.5);
      const view=torso.clone().sub(camera.position),distance=view.length();
      const sight=new THREE.Raycaster(camera.position,view.normalize(),.05,Math.max(.05,distance-.2));
      assert.equal(sight.intersectObjects(level.groundMeshes,false).length,0,`${name}: coping hides the rider`);
      if(player.vertAir&&!player.grounded&&Math.abs(player.vVel)<1){
        assert.ok(player.skateCameraUp.dot(player.vertNormal)>.98,`${name}: apex was forced upright`);
        assert.ok(camera.up.dot(player.vertNormal)>.65,`${name}: camera inverted the wall frame`);apexChecks++;
      }
      if(launch&&player.grounded){
        if(!name.includes('-')){
          const error=Math.abs(player.pos.clone().sub(launch.p).dot(launch.n));
          worstShunt=Math.max(worstShunt,error);
          // (under Shopify's coast the riders reach the perimeter pipes faster, and a landing at 22-23 m/s is found
          // up to 0.38 m into its last step: within 10.5 cm of the plane it launched from)
          assert.ok(error<.105,`${name}: ${error}m shunt from launch plane`);
        }
        assert.ok(player.speed>8,`${name}: drop-in lost momentum`);
        returns++;landed=true;break;
      }
      assert.ok(player.pos.y>=-.025,`${name}: fell under floor`);
    }
    assert.ok(landed,`${name} at ${speed}: stalled/never returned from vert`);
  }
  assert.ok(apexChecks>=24);
  // A charged ollie carries approach momentum into a real vert air.
  place([0,.1,31],[0,0,1]);
  let released=false, launched=false, peak=0;
  for(let i=0;i<300;i++){
    const release=!released && player.grounded && player.rideNormal.y<.4;
    released ||= release;
    step(makeInput({jumpHeld:!released,jumpPressed:i===0,jumpReleased:release}));
    launched ||= player.vertAir;
    peak=Math.max(peak,player.pos.y);
    if(launched&&player.grounded)break;
  }
  assert.ok(released&&launched&&player.grounded&&peak>4.4,'charged vert line did not clear the wall and ride away');

  // The same camera target has the same response at different render rates.
  const rotations=[];
  for(const hz of [30,60,120]){
    const rig=new SkateChaseCamera(),camera=new THREE.PerspectiveCamera(57,16/9,.1,400);
    const rider={position:new THREE.Vector3(),heading:new THREE.Vector3(0,0,-1),up:new THREE.Vector3(0,1,0),vertAir:false,vertNormal:new THREE.Vector3(0,0,1),verticalSpeed:0,speed:12,grounded:true,bailing:false};
    rig.update(camera,rider,0,true,[]);
    rider.vertAir=true;rider.grounded=false;rider.up.copy(rider.vertNormal);
    for(let i=0;i<hz;i++)rig.update(camera,rider,1/hz,false,[]);
    rotations.push(camera.quaternion.clone());
  }
  assert.ok(rotations[0].angleTo(rotations[1])<1e-6&&rotations[1].angleTo(rotations[2])<1e-6);

  let catches=0;
  for(const [name,p,h] of cases)for(const offset of [-.5,0,.5]){
    place(p,h,23);const input=makeInput({jumpHeld:true,jumpPressed:true});
    for(let i=0;i<240&&!player.vertAir;i++)step(input);
    assert.ok(player.vertAir,name);
    player.pos.addScaledVector(player.vertNormal,offset);player.pos.y+=4;
    player.prevPos.copy(player.pos);player.vVel=-45;player.vertLatVel=offset*4;player.vertTracked=false;
    for(let i=0;i<150&&!player.grounded;i++)step(makeInput());
    assert.ok(player.grounded&&player.pos.y>=-.025,`${name}: terminal-speed contact leaked`);
    assert.equal(player.totalDeaths,0);catches++;
  }
  player.respawn(level,true);const replay=JSON.parse(await readFile(new URL('./fixtures/jungle-cup-user-replay.json',import.meta.url),'utf8'));
  const replayer=new Replayer();replayer.begin(replay);const input=makeInput();let frames=0;
  while(replayer.active){
    if(!replayer.feed(input,player.camDir))break;step(input);frames++;
    assert.ok(player.pos.toArray().every(Number.isFinite));
    assert.ok(player.pos.y>=-.05,'user replay clipped below the foundation');
    assert.equal(player.totalDeaths,0,'user replay died');
  }
  replayer.end();assert.equal(frames,replay.frames);
  let stressFrames=0;
  let seedState=1;
  const random=Math.random;
  Math.random=()=>((seedState=(Math.imul(seedState,1664525)+1013904223)>>>0)/4294967296);
  try {
  for(let seed=0;seed<cases.length;seed++){
    const [,p,h]=cases[seed];place(p,h,23);let stalled=0;
    for(let i=0;i<2400;i++){
      const phase=i%180,turn=Math.sin(Math.floor(i/63)*2.17+seed*1.73);
      const input=makeInput({moveY:i%700<80?1:0,moveX:Math.abs(turn)<.3?0:turn*.7,
        jumpHeld:phase<140,jumpPressed:phase===0,jumpReleased:phase===140,
        grindHeld:i%530<45,grindPressed:i%530===0,spinHeld:i%421<10,spinPressed:i%421===0});
      const before=player.pos.clone();step(input);stressFrames++;
      assert.ok(player.pos.toArray().every(Number.isFinite));
      assert.ok(player.pos.y>=-.05,`stress ${seed}/${i}: floor penetration ${player.pos.toArray()}`);
      assert.equal(player.totalDeaths,0,`stress ${seed}/${i}: escaped park`);
      assert.ok(Math.abs(player.pos.x)<82&&player.pos.z<57&&player.pos.z>-177,`perimeter leak at ${seed}/${i}, ${player.state}, ${player.pos.toArray()}`);
      const stuck=player.grounded&&player.freeSkate&&!player.isBailing&&player.lipStallT<=0&&
        player.groundHit?.normal.y<.76&&before.distanceToSquared(player.pos)<1e-5;
      stalled=stuck?stalled+1:0;assert.ok(stalled<120,`stress ${seed}/${i}: welded to transition`);
    }
  }
  } finally { Math.random=random; }
  console.log(`PASS shared board on Jungle Cup: ${returns} vert returns, shared vert gravity, charged launch, full surface frame, ${catches} terminal contacts, ${frames} replay + ${stressFrames} stress frames. Camera: full rider visibility, wall-oriented apex, 30/60/120 Hz equivalence. Shunt ${worstShunt.toFixed(4)}m; framing ${worstFraming.toFixed(3)}.`);
});
