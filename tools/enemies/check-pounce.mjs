// node tools/enemies/check-pounce.mjs
import assert from 'node:assert/strict';
import { Box3, Group, Ray, Vector3 } from 'three';
import { withEnemyModules } from './role-harness.mjs';

await withEnemyModules(async server=>{
  const load=name=>server.ssrLoadModule('/src/enemies/'+name+'.ts');
  const {ENEMY_ROSTER:{pounce}}=await load('catalog');
  const {createEnemyVisual}=await load('runtime');
  const {EnemySignal}=await load('signals');
  const {EnemyMind}=await load('tactics');
  const {TUNING}=await server.ssrLoadModule('/src/tuning.ts');
  const {stepPounce}=await load('pounce');
  const {updateCombatBoxes,enemyHurtBox,crossesEnemyTop}=await load('combat');
  const {speed,range,size:[w,h]}=pounce,dt=1/60;
  const visual=createEnemyVisual('pounce'),{group,joints,planted}=visual,p=group.position;
  const mesh=group.getObjectByName('Proxy'),root=new Group(),signal=new EnemySignal(root);
  const ray=new Ray(),point=new Vector3(),player=new Vector3();
  const feet=new Box3(),hurt=new Box3(),size=new Vector3(1,.92,1);
  const wall=(x,z,width=.04)=>new Box3().setFromCenterAndSize(new Vector3(x,1.8,z),new Vector3(width,3.6,.02));
  const world={
    playerPos:player,walls:[],crates:[],nearbyFloorY:()=>0,
    enemyTargetBoard:false,enemyTargetGrounded:true,enemyBoardVelocity:new Vector3(),
    projectilePathBlocked(a,b){
      ray.origin.copy(a);ray.direction.subVectors(b,a).normalize();
      const blocked=box=>ray.intersectBox(box,point)&&point.distanceTo(a)<=a.distanceTo(b)+.28;
      return this.walls.some(blocked)||this.crates.some(c=>c.alive&&!c.pending&&blocked(c.box));
    },
  };
  function contact(box,x,z){
    feet.setFromCenterAndSize(point.set(x,.46,z),size);
    return box.intersectsBox(enemyHurtBox(hurt,feet));
  }
  let e,n,frames=0;
  function reset(x=0,z=5,options={}){
    world.walls.length=world.crates.length=0;
    world.nearbyFloorY=()=>0;
    world.enemyTargetBoard=false;
    world.enemyBoardVelocity.setScalar(0);
    p.setScalar(0);group.rotation.set(0,0,0);visual.reset();
    e={kind:'pounce',state:pounce.start,stateT:0,group,visual,baseY:0,vy:0,alive:true,homePosition:p.clone(),
      x0:-range,x1:range,speed,mind:new EnemyMind(),box:new Box3(),...options};
    n=0;player.set(x,0,z);
    tick(0);
    assert.equal(e.state,'watch');
    assert.ok(!e.mind.locked&&e.mind.previousBox.isEmpty()&&!signal.visible&&Math.abs(e.box.max.y-h)<1e-6);
  }
  function tick(step=dt){
    const old=p.clone(),m=e.mind;
    if(step)n++;
    m.observe(player,step);
    stepPounce(e,world,step);
    const move=Math.hypot(p.x-old.x,p.z-old.z);
    assert.ok(move<=speed*step+1e-6&&Math.hypot(p.x,p.z)<=range+1e-6,'unswept travel');
    visual.update(step,{time:n*dt,state:e.state,stateTime:e.stateT,speed:step?move/step:0,locked:m.locked,
      verticalVelocity:e.vy,flight:m.pathPhase,warning:m.warning,windup:e.windup,recovery:e.recovery});
    group.updateMatrixWorld(true);
    updateCombatBoxes(e);
    signal.update(e);
    const active=e.state==='pounce';
    assert.equal(e.touchHurt,active);
    for(const flag of ['spinKill','stompKill','meleeKill','slamKill'])assert.equal(e[flag],!active,e.state+' '+flag);
    assert.equal(signal.visible,e.state==='gather'||active,'lingering landing ring');
    if(signal.visible){
      const {x,z}=root.children[0].position;
      assert.ok(x===m.target.x&&z===m.target.z);
    }
    frames++;
    return active&&contact(m.contactBox,player.x,player.z);
  }
  function advance(count){for(let i=0;i<count;i++)tick();}
  function until(state){
    for(let i=0;i<325&&e.state!==state;i++)tick();
    assert.equal(e.state,state);
  }
  function stomp(margin){
    const a=e.box.max.clone().add(new Vector3(margin,.12,margin));
    return e.stompKill&&crossesEnemyTop(e,a,a.clone().setY(a.y-.25));
  }

  // Check the actual skinned soles and back, including the pivot into a
  // rear approach, complete load, aerial fold and last half-step home.
  let poses=0;
  for(const [x,z] of [[0,5],[3,4],[0,-4],[-4,0]]){
    reset(x,z);
    let gathered=0,locked=0,takeoff=0,landed=0,yaw=0,hits=0;
    const target=new Vector3();
    do{
      const paws=Object.keys(planted).map(k=>[k,joints[k].getWorldPosition(new Vector3()),planted[k]]);
      const before=p.clone();
      if(tick())hits++;
      for(const [name,at,held] of paws){
        joints[name].getWorldPosition(point);
        if(held&&planted[name])assert.ok(point.distanceTo(at)<1e-5,'skating planted paw '+name+' at '+n);
        assert.ok(point.sub(p).distanceTo(at.sub(before))<.16,'paw popped '+name+' at '+n);
      }
      const bounds=new Box3().setFromObject(mesh,true);
      assert.ok(Math.abs(bounds.max.y-e.box.max.y)<1e-5&&Math.abs(bounds.min.y-e.box.min.y)<1e-5,'pose mismatch '+n);
      assert.ok(bounds.min.y>-.00001,'below deck');
      poses++;
      const m=e.mind;
      if(!gathered&&e.state==='gather')gathered=n;
      if(!locked&&m.locked){locked=n;target.copy(m.target);yaw=group.rotation.y;player.negate();}
      if(m.locked)assert.ok(m.target.equals(target)&&group.rotation.y===yaw,'tracked after lock');
      if(gathered&&n===gathered+28){
        assert.ok(e.box.max.y<h-.18&&stomp(.419)&&!stomp(.421),'compression or toe counter');
        assert.ok(Object.values(planted).every(Boolean)&&e.spinKill&&e.meleeKill);
      }
      if(e.state==='pounce'){
        if(!takeoff)takeoff=n;
        const u=m.pathPhase;
        assert.ok(Math.abs(p.x-u*x)<1e-5&&Math.abs(p.z-u*z)<1e-5);
        assert.ok(Math.abs(p.y-4*u*(1-u)*(1.45+.12*Math.hypot(x,z)))<1e-5);
        assert.ok(Object.values(planted).every(v=>!v));
        if(Math.abs(u-.5)<.01)assert.ok(e.box.min.y>p.y+.16&&joints.LeftGuard.rotation.z===0);
        if(u>.97){
          assert.ok(!stomp(0));
          assert.ok(contact(m.contactBox,p.x+w/2+.309,p.z)&&!contact(m.contactBox,p.x+w/2+.311,p.z));
        }
        player.copy(target);
      }
      if(e.state==='recover'){
        if(!landed)landed=n;
        assert.ok(p.equals(target)&&!e.vy&&e.spinKill&&stomp(.419)&&!stomp(.421));
        if(n===landed+7)assert.ok(e.box.max.y<h-.18&&Object.values(planted).every(Boolean));
        if(n===landed+62)assert.ok(Math.abs(e.box.max.y-h)<1e-6&&joints.Plate.position.y===0);
      }
      if(n>330)assert.fail('did not come home');
    }while(!gathered||e.state!=='watch');
    assert.ok(locked-gathered===15&&takeoff-locked===21&&landed-takeoff>=36&&hits>=3);
    assert.ok(p.length()<1e-6&&!e.mind.locked&&e.mind.cooldown>0);
  }

  // After lock, replay every possible start tick against the committed
  // body. Include acceleration on a 5 m/s sidestep and a .2 s reversal.
  let shortest=Infinity;
  for(const approach of [17,19])for(const pace of [5,9,12]){
    reset(0,approach);
    const path=[];
    let hits=0;
    while(n<200&&e.state!=='recover'){
      player.z-=pace*dt;
      if(tick())hits++;
      if(e.state==='pounce')path.push([e.mind.contactBox.clone(),player.z]);
    }
    assert.ok(path.length>=36&&hits>=2,'clean approach missed '+approach+' m at '+pace+' m/s');
    for(const reverse of [true,false]){
      let good=0;
      for(let start=0;start<path.length;start++){
        let hit=false;
        for(const [i,[box,z]] of path.entries()){
          const t=Math.max(0,i-start)*dt;
          const seconds=t<.2?t*t/.4:t-.1;
          if(contact(box,reverse?0:5*seconds,z+(reverse?2*pace*seconds:0))){hit=true;break;}
        }
        if(hit)break;
        good++;
      }
      shortest=Math.min(shortest,good);
    }
  }
  assert.ok(shortest>=12,'too little time to dodge after takeoff');

  // A short restart reaches cruise during the leap. Catch a rider who
  // stays on line, but leave both turns open a quarter second after lock.
  let boardWarning=Infinity;
  for(const start of [17,20])for(const yaw of [0,Math.PI/4,-Math.PI/2,Math.PI])for(const side of [-1,0,1]){
    const inward=new Vector3(-Math.sin(yaw),0,-Math.cos(yaw));
    const across=new Vector3(inward.z,0,-inward.x);
    reset(-start*inward.x,-start*inward.z);
    world.enemyTargetBoard=true;
    let lock,hit,landing;
    while(n<200&&e.state!=='recover'){
      const pace=Math.min(TUNING.cruiseSpeed,TUNING.chargeDecay*(n+1)*dt);
      const turn=lock===undefined?0:Math.min(1,Math.max(0,((n-lock)*dt-.25)/.2));
      world.enemyBoardVelocity.copy(inward).multiplyScalar(pace).addScaledVector(across,side*5*turn);
      player.addScaledVector(world.enemyBoardVelocity,dt);
      if(tick())hit??=n;
      if(e.mind.locked&&lock===undefined){lock=n;landing=e.mind.target.clone();}
    }
    const label=JSON.stringify({start,yaw,side,lock,hit});
    assert.ok(landing&&e.state==='recover'&&p.equals(landing),label);
    if(side)assert.equal(hit,undefined,label);
    else{
      boardWarning=Math.min(boardWarning,(hit-lock)*dt);
      assert.ok(boardWarning>=.5,label);
    }
  }

  reset(-3.8,17);
  while(!e.mind.locked&&n<90){player.x+=2*dt;player.z-=9*dt;tick();}
  assert.ok(e.mind.locked&&e.mind.target.x>player.x+1.35,'did not lead the player lane');
  const mark=e.mind.target.clone();
  player.set(4,0,-1);until('recover');
  assert.ok(p.equals(mark),'chased a reversal');
  reset(0,17);
  world.enemyTargetBoard=true;
  world.enemyBoardVelocity.z=-TUNING.maxSpeed;
  for(let i=0;i<90;i++){
    player.addScaledVector(world.enemyBoardVelocity,dt);
    assert.ok(!tick()&&!e.mind.locked,'fired backwards at a fast pass');
  }

  for(const obstacle of ['wall','crate','lip','hole','high','inside']){
    reset();
    if(obstacle==='wall')world.walls.push(wall(.61,2));
    if(obstacle==='crate')world.crates.push({alive:true,box:wall(0,4)});
    if(obstacle==='lip')world.nearbyFloorY=(x,z)=>x<-.45&&z>5.25?null:0;
    if(obstacle==='hole')world.nearbyFloorY=(_,z)=>z>1.8&&z<2.3?null:0;
    if(obstacle==='high')player.y=1000;
    if(obstacle==='inside')player.z=.4;
    for(let i=0;i<100;i++){tick();assert.ok(!p.length()&&!e.touchHurt,obstacle+' failed to prevent takeoff');}
  }
  reset();advance(34);
  world.crates.push({alive:true,box:wall(.62,3)});
  tick(0);assert.ok(e.mind.locked);
  advance(4);assert.ok(!e.mind.locked&&!p.length()&&!signal.visible);
  for(const obstacle of ['wall','ledge']){
    reset();advance(49);
    if(obstacle==='wall')world.walls.push(wall(.62,4));
    else world.nearbyFloorY=(_,z)=>z>4.4?null:0;
    until('abort');
    const before=p.clone();
    until('recover');
    assert.ok(p.z===before.z&&p.z>0&&p.z<3.3&&p.y===0);
    until('watch');
    assert.ok(!p.length());
  }
  reset();advance(76);
  world.nearbyFloorY=(_,z)=>z>4.35?null:0;
  until('abort');until('recover');
  assert.ok(p.z+w*.52<=4.35,'landed with unsupported front paws');
  until('watch');

  // A zero-time pose request must preserve the live joints and warnings,
  // including on the first compressed frame and during a backing stride.
  reset(0,4,{windup:.75,recovery:1.25});
  for(const index of [9,28,45,46,64,86,160,181]){
    advance(index-n);
    const state=e.state,box=e.box.clone(),warning=e.mind.warning;
    const pose=visual.skeleton.bones.map(b=>b.matrixWorld.clone());
    tick(0);
    assert.ok(state===e.state&&box.equals(e.box)&&warning===e.mind.warning);
    assert.ok(pose.every((matrix,i)=>matrix.equals(visual.skeleton.bones[i].matrixWorld)));
  }
  assert.equal(e.state,'return');
  reset();until('return');
  world.walls.push(wall(0,2));advance(90);
  assert.ok(p.z>2+w/2&&p.z<4&&e.state==='return');
  const waiting=p.clone();advance(30);
  assert.ok(p.equals(waiting));
  world.walls.pop();until('watch');assert.ok(!p.length());

  reset();advance(62);
  const apex=e.box.clone(),phase=e.mind.pathPhase;
  assert.ok(e.touchHurt&&apex.min.y>2.2);
  tick(0);assert.ok(apex.equals(e.box)&&phase===e.mind.pathPhase);
  reset();advance(62);
  assert.ok(e.box.equals(apex)&&phase===e.mind.pathPhase,'changed after reset');
  const triangles=mesh.geometry.index.count/3;
  assert.ok(triangles<=30000);
  visual.dispose();signal.dispose();
  console.log('PASS pounce',frames,'ticks,',poses,'skinned poses,',shortest,'late dodge ticks,',
    boardWarning.toFixed(2),'s board warning,',triangles,'triangles');
});
