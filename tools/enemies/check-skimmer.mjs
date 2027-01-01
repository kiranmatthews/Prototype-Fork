// node tools/enemies/check-skimmer.mjs
import assert from 'node:assert/strict';
import { Box3, Color, Group, Vector3 } from 'three';
import { withEnemyModules } from './role-harness.mjs';

await withEnemyModules(async server=>{
  const load=name=>server.ssrLoadModule('/src/enemies/'+name+'.ts');
  const { createEnemyVisual }=await load('runtime');
  const { EnemyMind }=await load('tactics');
  const { EnemySignal }=await load('signals');
  const { frame,light }=await load('proxy');
  const { FIN,stepSkimmer,finLift }=await load('skimmer');
  const { crossesEnemyTop,enemyBodyHits,updateCombatBoxes }=await load('combat');
  const { ENEMY_ROSTER:{skimmer} }=await load('catalog');
  const { SWIMMING,stepSwimVelocity }=await server.ssrLoadModule('/src/swimming.ts');
  const {range,speed}=skimmer,dt=1/60;
  const visual=createEnemyVisual('skimmer'),{group,joints:j,skeleton}=visual;
  const stage=new Group(),signal=new EnemySignal(stage);
  const mesh=group.getObjectByName('Proxy'),triangles=mesh.geometry.index.count/3;
  const {skinIndex,color}=mesh.geometry.attributes;
  const paint=new Color(),teeth=[],back=[],web=[];
  for(let i=0;i<skinIndex.count;i++){
    const bone=skeleton.bones[skinIndex.getX(i)],hue=paint.fromBufferAttribute(color,i).getHex();
    if(bone===j.Jaw&&hue===light)teeth.push(i);
    if(bone===j.Tail||bone===j.Head&&hue===frame)back.push(i);
    if(bone===j.LeftWeb)web.push(i);
  }
  assert.ok(triangles<30000&&j.Jaw.parent===j.Head&&j.TailTip.parent===j.Peduncle);
  assert.deepEqual(skimmer.attacks,['spin','stomp']);
  const playerPos=new Vector3(),hurt=new Box3(),point=new Vector3();
  const zero=new Vector3(0,0,0),body=new Vector3(.8,1,.8);
  let water=0,depth=3,scans=0;
  function pool(x,z,_feet,volume){
    if(volume)volume.bottom=water-depth;
    return Math.abs(x)<6&&Math.abs(z)<6?water:null;
  }
  const world={playerPos,swimmingSurfaceAt:pool,walls:[],crates:[],
    projectilePathBlocked:()=>{scans++;return false;}};
  function tick(e,step=dt){
    const m=e.mind,time=e.t+=step;
    const old=group.position.clone();
    m.observe(playerPos,step);
    stepSkimmer(e,world,step);
    visual.update(step,{state:e.state,stateTime:e.stateT,time,speed:step?old.distanceTo(group.position)/step:0,
      verticalVelocity:e.vy,warning:m.warning,locked:m.locked,aimPitch:m.pitch,blades:m.blades,flight:m.pathPhase});
    group.updateMatrixWorld(true);
    updateCombatBoxes(e);
    assert.ok(e.spinKill&&e.stompKill&&!e.meleeKill&&!e.slamKill);
    assert.ok(Math.abs(group.position.y-e.baseY-finLift(e.state,e.stateT,m.hoverFrom))<1e-8);
    if(step>0)assert.ok(group.position.distanceTo(old)<.29,'position snapped in '+e.state);
    for(const b of skeleton.bones)assert.ok(b.matrixWorld.elements.every(Number.isFinite),b.name);
    assert.deepEqual(group.scale.toArray(),[1,1,1]);
    assert.deepEqual(j.Root.scale.toArray(),[1,1,1]);
  }
  function start(axis='x',level=0){
    water=level;depth=3;scans=0;
    world.swimmingSurfaceAt=pool;
    world.walls.length=world.crates.length=0;
    visual.reset();group.rotation.set(0,0,0);group.position.set(0,level,0);
    playerPos.set(0,water-SWIMMING.idleImmersion,3);
    const e={group,visual,alive:true,homePosition:group.position.clone(),axis,x0:-range,x1:range,speed,
      t:0,kind:'skimmer',state:skimmer.start,stateT:0,mind:new EnemyMind(),box:new Box3(),baseY:water,vy:0};
    tick(e,0);
    assert.ok(!e.mind.locked&&e.mind.previousBox.isEmpty()&&e.touchHurt);
    return e;
  }
  function until(e,test){
    for(let n=0;n<260;n++){if(test(e))return n;tick(e);}
    assert.fail('stuck in '+e.state);
  }
  const pose=()=>skeleton.bones.flatMap(b=>b.matrixWorld.elements);
  function swimmer(at,plunge=0){
    hurt.setFromCenterAndSize(at,body);
    hurt.max.y=at.y+SWIMMING.idleImmersion+.12-plunge;
    hurt.min.y=at.y+.06-plunge;
    return hurt;
  }

  // Read the drawn warning before the rush. Compare its far end with
  // the actual rounded cheek throughout the attack, on either bearing.
  function stripeEnd(e,forward){
    signal.update(e);
    const [{geometry,position,visible}]=stage.children;
    assert.ok(visible&&position.y>water,'submerged warning');
    let end=-Infinity;
    for(let i=0;i<geometry.drawRange.count;i++){
      point.fromBufferAttribute(geometry.attributes.position,i).add(position);
      end=Math.max(end,point.dot(forward));
    }
    return end;
  }

  // The same marked line must play out above and below world zero. After
  // lock feed a reversal and change the surface under the stationary fish.
  let frames=0;
  for(const [axis,y] of [['x',2.2],['z',-3.4]]){
    const e=start(axis,y), m=e.mind;
    if(axis==='z')playerPos.set(3,playerPos.y,0);
    until(e,e=>e.state==='flare');
    const first=m.target.clone();
    for(let i=0;i<12;i++){
      playerPos[axis]+=.032;
      tick(e);
      assert.equal(m.locked,i===11);
    }
    assert.ok(m.target[axis]>first[axis]+.45,'failed to lead a moving swimmer');
    const lock=m.target.clone(),origin=m.origin.clone();
    const forward=lock.clone().sub(origin).setY(0).normalize();
    const end=stripeEnd(e,forward);
    playerPos[axis]=-3;
    water+=.09;
    const wait=until(e,e=>{
      assert.ok(m.locked&&m.target.equals(lock));
      if(e.state==='rush')return true;
      assert.ok(Math.abs(group.position[axis]-origin[axis])<1e-6);
      return false;
    });
    assert.equal(wait,Math.round((FIN.warning-FIN.track)/dt));
    assert.ok(wait>=32&&e.baseY===water&&j.Jaw.rotation.x>.6&&j.Ribs.scale.z<.92);
    assert.ok(teeth.length&&teeth.every(i=>mesh.getVertexPosition(i,point).applyMatrix4(mesh.matrixWorld).y>water),
      'submerged jaw on the last warning pose');
    const wide=j.LeftWeb.getWorldPosition(point).distanceTo(j.RightWeb.getWorldPosition(new Vector3()));
    const heading=group.rotation.y,commit=pose();
    tick(e,0);
    assert.deepEqual(pose(),commit);
    assert.ok(Math.abs(stripeEnd(e,forward)-end)<1e-5,'the locked warning moved at launch');
    let reachedEnd=false;
    const posed=new Box3(),vertex=new Vector3();
    while(e.state==='rush'){
      frames++;
      assert.ok(m.locked&&m.target.equals(lock)&&group.rotation.y===heading);
      assert.ok(Math.abs(point.subVectors(group.position,origin).cross(forward).y)<1e-7);
      assert.ok(enemyBodyHits(e,swimmer(point.copy(group.position).setY(water-SWIMMING.idleImmersion))));
      assert.ok(!enemyBodyHits(e,swimmer(point,.94)),'deep plunge caught');
      const head=j.Head.getWorldPosition(point);
      assert.ok(enemyBodyHits(e,hurt.setFromCenterAndSize(head,zero))&&m.targetBox.containsPoint(head));
      const tip=head.clone().addScaledVector(forward,end-head.dot(forward));
      assert.ok(!enemyBodyHits(e,hurt.setFromCenterAndSize(tip,zero)),'bite beyond the warning');
      reachedEnd||=enemyBodyHits(e,hurt.setFromCenterAndSize(tip.addScaledVector(forward,-.1),zero));
      assert.ok(!enemyBodyHits(e,hurt.setFromCenterAndSize(m.contactBox.max,zero)),'square corner caught');
      assert.ok(e.box.containsBox(m.contactBox),'exposed cheek outside the landing surface');
      posed.makeEmpty();
      for(const i of back)posed.expandByPoint(mesh.getVertexPosition(i,vertex).applyMatrix4(mesh.matrixWorld));
      for(const k of ['x','z']){
        assert.ok(posed.min[k]>=e.box.min[k]-.05&&posed.max[k]<=e.box.max[k]+.05,'visible back outside the landing surface');
        const a=e.box.min[k]-m.targetBox.min[k],b=m.targetBox.max[k]-e.box.max[k];
        assert.ok(a>0&&Math.abs(a-b)<1e-6,'spin tolerance changes between head and tail');
      }
      if(Math.abs(e.stateT-FIN.rush/2)<dt/2){
        posed.makeEmpty();
        for(const i of web)posed.expandByPoint(mesh.getVertexPosition(i,vertex).applyMatrix4(mesh.matrixWorld));
        assert.ok(posed.min.y<water&&posed.max.y>water,'folded fin missed the surface');
      }
      const before=head.clone().setY(m.previousBox.max.y+.12),after=head.clone().setY(e.box.max.y-.10);
      assert.ok(crossesEnemyTop(e,before,after)&&!crossesEnemyTop(e,after,before),'descending sole only');
      if(e.stateT>.2){
        const folded=j.LeftWeb.getWorldPosition(point).distanceTo(j.RightWeb.getWorldPosition(new Vector3()));
        assert.ok(wide>folded*1.3&&j.Ribs.scale.z>1.08&&j.Jaw.rotation.x<.3);
      }
      tick(e);
    }
    assert.ok(reachedEnd,'empty water at the marked end of the rush');
    assert.ok(e.state==='recover'&&!m.locked);
    assert.ok(point.subVectors(group.position,lock).setY(0).length()<1e-6);
    playerPos.copy(origin).y=water-SWIMMING.idleImmersion;
    until(e,e=>{
      assert.ok(!enemyBodyHits(e,m.contactBox));
      return e.state==='swim';
    });
    assert.ok(point.subVectors(group.position,origin).setY(0).length()<1e-6);
    for(let i=0;i<18;i++){tick(e);assert.ok(!e.touchHurt);}
    playerPos.x=15;
    until(e,e=>e.touchHurt);
    assert.ok(m.cooldown>0&&scans<=5);
  }

  // A tide can cross the vertical bank tolerance in the time it takes
  // to turn around, or while a drifting crate blocks the return.
  for(const phase of ['swim','return']){
    const e=start();
    if(phase==='return')until(e,e=>e.state==='return');
    playerPos.z=12;
    const at=group.position.clone().setY(water);
    const crate={alive:true,box:new Box3().setFromCenterAndSize(at,new Vector3(.4,1,.4))};
    world.crates.push(crate);
    const delta=phase==='swim'?-.025:.025;
    for(let i=0;i<36;i++){
      water+=delta;
      crate.box.translate(point.set(0,delta,0));
      tick(e);
      assert.ok(e.baseY===water&&group.position.x===at.x&&group.position.z===at.z,'lost the tide in '+phase);
      if(phase==='return')assert.ok(!e.touchHurt);
    }
    crate.alive=false;
    until(e,e=>point.subVectors(e.group.position,at).setY(0).length()>.5);
    if(phase==='return')until(e,e=>e.state==='swim');
    assert.equal(e.baseY,water);
  }

  // Sample the same acceleration as a real keyboard swimmer. Delay a
  // lateral input one tick at a time, and include a stationary control.
  let margin=Infinity;
  for(const side of [-1,1]){
    let lastSafe=0;
    for(let delay=0;delay<=70;delay++){
      const e=start();
      until(e,e=>e.mind.locked);
      const velocity=new Vector3(),dir=e.mind.target.clone().sub(e.mind.origin).setY(0).normalize();
      let hit=false;
      for(let i=0;e.state!=='recover'&&i<80;i++){
        stepSwimVelocity(velocity,dir,i>=delay?side:0,0,false,dt);
        playerPos.addScaledVector(velocity,dt);
        if(enemyBodyHits(e,swimmer(playerPos))){hit=true;break;}
        tick(e);
      }
      if(hit)break;
      lastSafe=delay;
    }
    assert.ok(lastSafe>=20&&lastSafe<65,'digital input margin '+lastSafe);
    margin=Math.min(margin,lastSafe);
  }

  for(const kind of ['bank','shallow','dive','high','wall','crate']){
    const e=start();
    if(kind==='bank')world.swimmingSurfaceAt=(x,z)=>z>1.9&&z<2.45?null:water;
    if(kind==='shallow')depth=.29;
    if(kind==='dive')playerPos.y-=1.1;
    if(kind==='high')playerPos.y+=3.5;
    const block=new Box3(new Vector3(-4,-1,2.1),new Vector3(4,1,2.12));
    if(kind==='wall')world.walls.push(block);
    if(kind==='crate'){
      until(e,e=>e.state==='rush');
      tick(e);
      world.crates.push({alive:true,box:block});
    }
    for(let i=0;i<110;i++){
      tick(e);
      if(kind==='crate'){
        assert.ok(group.position.z<2.1&&(!e.touchHurt||e.state==='rush'));
        if(e.state==='recover')break;
      }else assert.notEqual(e.state,'rush',kind+' failed to prevent attack');
    }
    if(kind==='crate')assert.equal(e.state,'recover');
  }

  // A previously clear stroke is rechecked at launch, including both
  // shoulders and the water between the final pivot and the nose.
  for(const kind of ['bank','cover','lip']){
    const e=start();
    until(e,e=>e.mind.locked);
    const {origin,target}=e.mind;
    const edge=origin.clone().lerp(target,.52);
    const direction=target.clone().sub(origin).normalize();
    edge.x+=.33*direction.z;
    edge.z-=.33*direction.x;
    if(kind==='lip')edge.copy(target).addScaledVector(direction,.4*skimmer.size[0]);
    if(kind!=='cover')world.swimmingSurfaceAt=(x,z)=>Math.hypot(x-edge.x,z-edge.z)<.15?null:water;
    else world.walls.push(new Box3().setFromCenterAndSize(edge,new Vector3(.11,1.3,.11)));
    until(e,e=>e.state!=='flare');
    assert.ok(!e.touchHurt&&!e.mind.locked&&e.state==='recover');
    assert.ok(j.Jaw.rotation.x>.6&&j.Ribs.scale.z<.92,'aborted charge snapped forward');
    assert.ok(group.position.clone().setY(0).equals(origin),'moved through late '+kind);
  }

  // A waterless motion preview still has a dangerous body from the side.
  const preview=start();
  world.swimmingSurfaceAt=()=>null;
  hurt.setFromCenterAndSize(point.set(0,preview.group.position.y,preview.box.max.z),body);
  assert.ok(enemyBodyHits(preview,hurt));
  until(preview,e=>e.state==='rush');

  const retry=()=>{
    const e=start();until(e,e=>e.state==='rush');
    for(let i=0;i<18;i++)tick(e);
    return [pose(),e.mind.target.toArray(),e.mind.contactBox.clone()];
  };
  assert.deepEqual(retry(),retry());
  signal.dispose();
  visual.dispose();
  console.log('PASS '+frames+' live poses, both axes, depth, cover, retry, '+margin+' ticks to sidestep after lock, '+triangles+' triangles.');
});
