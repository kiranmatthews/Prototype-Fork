// node tools/enemies/check-airlane.mjs
import assert from 'node:assert/strict';
import { makeInput, withSkateRuntime } from '../jungle-cup-harness.mjs';

const lane=(x,y,z,options={})=>({t:'enemy',foe:'airlane',p:[x,y,z],...options});
const post={speed:0,range:0};
const data={v:1,name:'Aerial crossing',spawn:[0,.1,14],killY:-12,components:[
  {t:'platform',p:[0,-.5,-12],s:[64,1,90]},{t:'gate',p:[0,0,-54]},
  lane(0,0,0),lane(12,0,0,{yaw:90}),lane(-12,0,0,post),lane(-12,0,-5.7,{range:.65,speed:.88,yaw:90}),
  lane(-24,6,0,{...post,aloft:true,phase:1.2,wake:12}),
]};
await withSkateRuntime(async({THREE:T,player:p,level,server,step,CONST,TUNING})=>{
  const {crossesEnemyTop}=await server.ssrLoadModule('/src/enemies/combat.ts');
  const [cross,along,still,next,high]=level.enemies;
  const dt=CONST.fixedStep,point=new T.Vector3(),bounds=new T.Box3();
  const near=(a,b,msg)=>assert.ok(Math.abs(a-b)<1e-6,msg+' '+a+' vs '+b);
  assert.equal(dt,1/60);
  const actors=[cross,along];
  const mesh=cross.group.getObjectByName('Proxy'),j=cross.visual.joints;
  const tris=mesh.geometry.index.count/3;
  assert.ok(tris<30000&&j.LeftWrist.parent===j.LeftElbow&&j.LeftAftTip.parent===j.LeftAft);
  assert.ok(high.asleep&&!high.signal.visible);
  assert.equal(high.baseY,6);
  near(high.box.max.y,6.68,'authored landing height');
  near(high.stateT,1.2,'authored head start');
  assert.ok(high.mind.targetBox.min.x < high.group.position.x - 1.16,
    'a stationary side-view target presents the wing to a rising spin');
  const altitude=cross.box.min.y,top=cross.box.max.y;
  const tick=()=>{level.time+=dt;level.updateEnemies(dt);};
  const pose=()=>actors.flatMap(e=>[e.group.position[e.axis],e.group.rotation.y,
    ...e.visual.skeleton.bones.flatMap(b=>[...b.position,...b.quaternion,...b.scale])]);
  const replay=[],ray=level.nearbyFloorY.bind(level);
  let rays=0,bank=0,stretch=0,highTip=-Infinity,lowTip=Infinity;
  level.nearbyFloorY=(...args)=>{rays++;return ray(...args);};
  for(let i=0;i<430;i++){
    tick();
    if(i<110)replay.push(pose());
    if(i%13===0){
      const before=pose();
      level.updateEnemies(0);
      assert.deepEqual(pose(),before,'paused stroke moved');
    }
    for(const e of actors){
      const p=e.group.position,k=e.axis,m=e.mind;
      near(p.y,altitude,'bank changed altitude');
      near(e.box.max.y,top,'bank changed landing plane');
      assert.ok(p[k]>=e.x0&&p[k]<=e.x1);
      assert.ok(e.spinKill&&e.stompKill&&!e.slamKill&&!e.meleeKill&&e.touchHurt);
      assert.ok(e.signal.visible);
      near(e.signal.mesh.position.y,.036,'shadow height');
      near(e.signal.mesh.position[k],p[k],'shadow offset');
      const forward=k==='x'?Math.sin(e.group.rotation.y):Math.cos(e.group.rotation.y);
      assert.ok(e.dir*forward>=-1e-6,'backwards flight');
      const old=m.previousBox;
      assert.ok(Math.abs(old.min[k]-e.box.min[k])<=dt*e.speed+1e-6,'speed spike');
      const a=old.getCenter(new T.Vector3()).setY(top+.08);
      const b=p.clone().setY(top-.2);
      const across=k==='x'?'z':'x';
      a[across]=b[across]=e.box.max[across]+.419;
      assert.ok(crossesEnemyTop(e,a,b)&&!crossesEnemyTop(e,b,a),'edge crossing');
      a[across]+=.002;b[across]+=.002;
      assert.ok(!crossesEnemyTop(e,a,b),'missed toe accepted');
    }
    cross.group.updateMatrixWorld(true);
    bounds.setFromObject(mesh,true);
    near(bounds.min.y,altitude,'underwing');
    near(bounds.max.y,top,'overwing');
    assert.ok(cross.mind.targetBox.containsBox(bounds),'unreachable wing');
    near(j.Back.getWorldQuaternion(new T.Quaternion()).angleTo(new T.Quaternion()),0,'lid turn');
    j.LeftWrist.localToWorld(point.set(.2,0,0));
    highTip=Math.max(highTip,point.y);lowTip=Math.min(lowTip,point.y);
    bank=Math.max(bank,Math.abs(j.Centre.rotation.z));
    stretch=Math.max(stretch,Math.abs(j.Breast.scale.y-1));
    near(j.Root.scale.y,1,'whole rig scaled');
  }
  assert.ok(rays<430&&bank>.19&&stretch>.08&&highTip-lowTip>.25);
  level.nearbyFloorY=(x,z,y)=>Math.abs(x)<1?null:ray(x,z,y);
  level.reset(false);
  assert.ok(!cross.signal.visible,'floating shadow');
  for(let i=0;i<32;i++)tick();
  assert.ok(cross.signal.visible,'shadow missing after gap');
  const hold=cross.group.position.clone(),speed=cross.speed;
  cross.speed=0;tick();
  assert.ok(cross.group.position.equals(hold),'paused ferry moved');
  cross.speed=speed*.6;tick();
  near(cross.group.position.x-hold.x,cross.speed*dt,'restart skipped forward');
  cross.speed=speed;
  level.nearbyFloorY=ray;
  level.reset(false);
  assert.ok(cross.mind.previousBox.isEmpty()&&high.asleep);
  for(const expected of replay){
    tick();
    assert.ok(pose().every((v,i)=>Math.abs(v-expected[i])<1e-7),'checkpoint changed the route');
  }

  // Run the real controller at native timing. Read the visible player's
  // vertices, not the deliberately short platforming collision hull.
  function start(x,z,age=0){
    level.reset(true);p.respawn(level,true);
    p.pos.set(x,0,z);p.prevPos.copy(p.pos);
    p.grounded=true;p.state='ride';p.invulnTimer=0;
    for(let i=0;i<age;i++)tick();
  }
  start(3,4.3);
  let head=0,passes=0;
  for(let i=0;i<90;i++){
    step(makeInput({moveY:1}));
    p.group.updateMatrixWorld(true);
    p.riderG.traverseVisible(o=>{
      if(!o.isMesh||o.material.opacity===0)return;
      for(let v=0;v<o.geometry.attributes.position.count;v++)
        head=Math.max(head,o.getVertexPosition(v,point).applyMatrix4(o.matrixWorld).y);
    });
    if(Math.abs(p.pos.z)<.5&&Math.abs(p.pos.x-cross.group.position.x)<.5)passes++;
    assert.ok(cross.alive&&p.grounded);
  }
  assert.ok(head>2.5&&head<altitude-.06&&passes>=4&&p.pos.z<-2,'insufficient headroom '+head);

  // A brief tap and a separately timed spin work across the lane, against
  // the flow and chasing from behind. There is no contact on a floor spin.
  let starts=0;
  for(const [e,x,z,age] of [[cross,1.3,4.3,0],[along,12,5.2,0],[along,12,6.6,110]]){
    for(let spin=6;spin<=19;spin++){
      start(x,z,age);
      for(let i=0;i<32&&e.alive;i++){
        step(makeInput({moveY:1,jumpPressed:i===0,jumpHeld:i<3,jumpReleased:i===3,
          spinHeld:i>=spin&&i<spin+3,spinPressed:i===spin}));
      }
      assert.ok(!e.alive&&e.mind.bowling&&!e.signal.visible&&p.state==='air',
        e.axis+' approach '+age+' spin '+spin);
      starts++;
    }
  }
  start(-12,0);
  for(let n=0;n<20;n++)step(makeInput({spinHeld:n<3,spinPressed:n===0}));
  assert.ok(still.alive&&p.grounded);
  // A badly placed charged jump, coming up through the hull, cannot
  // steal the stomp. Outside the core the rowing wing stays safe.
  for(const dx of [1.05,0]){
    start(-12+dx,0);
    for(let n=0;n<56&&p.state!=='dead';n++)
      step(makeInput({jumpPressed:n===0,jumpHeld:n<25,jumpReleased:n===25}));
    assert.ok(still.alive);
    assert.equal(p.state==='dead',dx===0,'rising contact');
  }

  // A single crouch jump or a double can catch the last legal centimetre
  // and bounce to a second pad. Outside it, a fall clears both enemies.
  const edge=still.box.max.x;
  for(const mode of ['crouch','double','miss']){
    const crouch=mode==='crouch',charge=crouch?10:3;
    start(edge+(mode==='miss'?.421:.419),crouch?5.5:6.6);
    let bounces=0,doubled=false;
    for(let i=0;i<99;i++){
      const second=!crouch&&i===19,was=still.alive,chain=next.alive;
      step(makeInput({moveY:!crouch||i>charge?1:0,grabHeld:crouch&&i<charge,
        jumpPressed:i===0||second,jumpHeld:i<charge||second,jumpReleased:i===charge||!crouch&&i===20}));
      doubled||=p.airJumpUsed;
      assert.notEqual(p.state,'dead');
      if(was!==still.alive||chain!==next.alive){
        near(p.pos.y,top+.02,'landed off pad');
        assert.ok(!p.airJumpUsed&&p.vVel===TUNING.crateBounce&&p.state==='air');
        bounces++;
      }
    }
    assert.equal(doubled,!crouch);
    assert.equal(bounces,mode==='miss'?0:2,mode+' chain');
  }
  console.log('PASS airlane',mesh.skeleton.bones.length,'bones,',tris,'triangles,',
    (altitude-head).toFixed(3),'m running clearance,',starts,'jump-spin starts, both axes, reset and chained landings');
},{levelEntry:{id:'airlane',name:data.name,data},animationScheme:'D'});
