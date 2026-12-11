import assert from 'node:assert/strict';
import { withSkateRuntime, makeInput } from './jungle-cup-harness.mjs';

await withSkateRuntime(async ({ THREE, player, level, step }) => {
  const decks = [
    ['south',[0,4.4,50],[0,0,1]], ['north',[0,4.4,-170],[0,0,-1]],
    ['east',[75,4.4,-42],[1,0,0]], ['west',[-75,4.4,-42],[-1,0,0]],
    ['south-east',[69,4.4,44],[1,0,1]], ['south-west',[-69,4.4,44],[-1,0,1]],
    ['north-east',[69,4.4,-164],[1,0,-1]], ['north-west',[-69,4.4,-164],[-1,0,-1]],
  ];
  const place = (p,h,speed) => {
    player.respawn(level,true,true,{position:new THREE.Vector3(...p),heading:new THREE.Vector3(...h).normalize()});
    player.axisF.set(...h).normalize();player.axisL.set(player.axisF.z,0,-player.axisF.x);
    player.speed=speed;player.freeSkate=true;
    player.groundHit=player.queryGround(level);
    assert.ok(player.groundHit,'missing actual support');
    player.pos.y=player.groundHit.y;player.prevPos.copy(player.pos);
    player.rideNormal.copy(player.groundHit.normal);
    player.points=1234;
  };
  let cases=0,worstRecovery=0;
  const recover = (label,eachStep) => {
    let wipeouts=0;player.onWipeout=()=>wipeouts++;
    player.bail();assert.equal(player.isBailing,true);
    let recovered=false;
    for(let frame=0;frame<360;frame++){
      step(makeInput());
      eachStep?.();
      assert.ok(player.pos.toArray().every(Number.isFinite),`${label}: nonfinite position`);
      assert.ok(player.pos.y>=-.05,`${label}: clipped below the foundation`);
      assert.ok(player.axisF.lengthSq()>.99,`${label}: the bail erased the travel heading`);
      assert.equal(player.totalDeaths,0,`${label}: recovery fell out of the park`);
      if(!player.isBailing){
        // (he gets up on foot, as on the Shopify page, his board where it fell: X with the stick mounts it again)
        assert.equal(player.freeSkate,false,`${label}: the board was handed back`);
        assert.equal(player.grounded,true,`${label}: finished recovery without support`);
        assert.equal(player.points,1234,'recovery erased banked points');
        assert.equal(wipeouts,1,'recovery created a second bail');
        assert.ok(player.groundHit?.normal.y>=.27,'stood up on vertical support');
        worstRecovery=Math.max(worstRecovery,(frame+1)/60);recovered=true;break;
      }
    }
    assert.ok(recovered,`${label}: soft locked for six seconds`);
    cases++;
  };
  // A feature tag applies to both the curved transition and its flat deck.
  // Each side/corner must recover at rest and at speed, facing in or out.
  for(const [name,p,h] of decks)for(const speed of [0,26])for(const dir of [-1,1]){
    place(p,h.map(v=>v*dir),speed);
    assert.equal(player.groundHit.vert,true);assert.equal(player.groundHit.normal.y,1);
    recover(`${name}/${speed}/${dir}`);
  }
  // Test immediately on either side of the coping seam, rather than only
  // giving the recovery several metres of uninterrupted flat deck.
  for(const z of [48.101,48.12])for(const dir of [-1,1]){
    place([0,4.4,z],[0,0,dir],20);recover(`lip seam ${z}/${dir}`);
  }
  // A falling bail must transition into the same supported recovery after
  // first contact, including the protected timer reserved during airtime.
  for(const [name,p,h] of decks){
    place(p,h,12);player.pos.y+=3;player.prevPos.copy(player.pos);
    player.state='air';player.grounded=false;player.vVel=-6;
    player.airFromSkate=true;player.airGrav='board';player.airMomentum=true;
    recover(`air to ${name}`);
  }
  // Standable transition faces also need recovery when travelling along
  // the wall: procedural roll-out must not repeatedly cancel its own get-up.
  for(const z of [46.3,47.5])for(const dir of [-1,1]){
    place([0,3,z],[dir,0,0],20);
    assert.ok(player.groundHit.normal.y>.27&&player.groundHit.normal.y<.97);
    recover(`along bank ${z}/${dir}`);
  }
  // Enter a real upper-vert contact through riding, then bail and let the
  // body fall back into the bowl. No fake standing support is inserted.
  // A park's swept vert hands a straight climb to its coping-locked hang
  // before the board reaches the vertical (docs/SKATE_PARK_TUNING.md, "Vert
  // hang time"), so the top of the wall is met there, in that hang.
  place([0,.1,10],[0,0,1],15.3);
  let reached=false;
  for(let frame=0;frame<200;frame++){
    step(makeInput({jumpHeld:true,jumpPressed:frame===0}));
    if(player.grounded&&player.rideNormal.y<.05||player.vertAir){reached=true;break;}
  }
  assert.ok(reached);recover('actual upper vert');
  // A wipeout part-way up the wall. Its face is ground to his point, which is carried level, and the wall is a
  // thin shell: the point once came out behind the face, in under the wall's own deck, and he got up down there
  // on the foundation. Every step of a real straight climb is tried; the park's wall may never stand over him.
  const fromAbove=new THREE.Raycaster(),straightDown=new THREE.Vector3(0,-1,0);
  const underOwnWall=()=>{
    fromAbove.set(new THREE.Vector3(player.pos.x,30,player.pos.z),straightDown);fromAbove.far=60;
    const top=fromAbove.intersectObjects(level.groundMeshes,false)[0];
    return !!top&&top.object.name==='vertramp'&&top.point.y>player.pos.y+1;
  };
  const climbing=()=>player.grounded&&player.groundHit?.vert===true&&player.rideNormal.y<.97;
  const climbSteps=[];
  place([0,.1,10],[0,0,1],15.3);
  for(let frame=0,lastY=player.pos.y;frame<200;frame++,lastY=player.pos.y){
    step(makeInput({jumpHeld:true,jumpPressed:frame===0}));
    if(climbing()&&player.pos.y>lastY+1e-3)climbSteps.push(frame);
    else if(climbSteps.length)break;
  }
  assert.ok(climbSteps.length>=6,'the straight climb was not found');
  for(const last of climbSteps){
    place([0,.1,10],[0,0,1],15.3);
    for(let frame=0;frame<=last;frame++)step(makeInput({jumpHeld:true,jumpPressed:frame===0}));
    assert.ok(climbing(),'the climb did not repeat');
    const label=`mid-climb at ${player.pos.y.toFixed(2)} m`;
    recover(label,()=>assert.ok(!underOwnWall(),`${label}: went through the wall, in under its deck`));
  }
  console.log(`PASS Jungle Cup bail recovery: ${cases} deck/corner/seam/air/transition/climb cases, no input, no heading loss/death or repeated bail; he gets up on foot. Longest recovery ${worstRecovery.toFixed(2)}s.`);
});
