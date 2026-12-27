import assert from 'node:assert/strict';
import {withSkateRuntime,makeInput} from './jungle-cup-harness.mjs';
import {checkRig} from './test-enemy-runtime.mjs';
import {checkCatalog} from './test-enemy-catalog.mjs';
import {checkPlayer} from './test-enemy-gameplay.mjs';

const data={v:1,name:'Counters',spawn:[0,.1,8],killY:-12,components:[
  {t:'platform',p:[0,-.5,0],s:[24,1,50]},{t:'gate',p:[0,0,-21]},
]};
await withSkateRuntime(async ({THREE:T,Level,scene,level:stock,CONST,player:p,server})=>{
  const mod=name=>server.ssrLoadModule('/src/enemies/'+name+'.ts');
  const {ENEMY_KINDS}=await mod('types');
  const {ENEMY_ROSTER}=await mod('catalog');
  const {enemyAttackHits,crossesEnemyTop,deflectSpin}=await mod('combat');
  const {createRig}=await mod('rig');
  const {createEnemyVisual}=await mod('runtime');
  await checkCatalog({server,ENEMY_KINDS,ENEMY_ROSTER,data});
  for(const k of [...ENEMY_KINDS,'grindosaurus'])checkRig(k,{createRig,createEnemyVisual,T});
  stock.dispose();
  const list=ENEMY_KINDS.map((foe,i)=>({t:'enemy',foe,p:[0,0,-i*56],...(foe==='striker'?{windup:.76,recovery:1.4}:{})}));
  const end=56*list.length;
  const level=new Level(scene,{id:'counters',name:data.name,data:{...data,components:[
    {t:'platform',p:[0,-.5,-end/2],s:[18,1,end+72]},...list,
    {t:'grindosaurus',p:[0,0,18],yaw:90,range:0,speed:0},{t:'gate',p:[0,0,-end]},
  ]}});
  scene.updateMatrixWorld(true);
  const dt=CONST.fixedStep;
  const actor=kind=>level.enemies.find(e=>e.kind===kind);
  const at=(e,x,z,y=0)=>level.playerPos.copy(e.homePosition).add(new T.Vector3(x,y,z));
  const step=(n=1)=>{
    for(let i=0;i<n;i++){
      level.time+=dt;
      level.updateEnemies(dt);
      level.updateProjectiles(dt);
      for(const e of level.enemies)if(e.signal?.visible){
        const geo=e.signal.mesh.geometry, count=geo.drawRange.count;
        assert.ok(count>0&&count%3===0&&count<=geo.attributes.position.count,e.kind+' signal buffer');
        for(const attr of [geo.attributes.position,geo.attributes.color]){
          assert.deepEqual(attr.updateRanges,[{start:0,count:count*attr.itemSize}],e.kind+' signal upload');
        }
        const xyz=geo.attributes.position.array, r2=geo.boundingSphere.radius**2;
        for(let j=0;j<count*3;j+=3){
          assert.ok(xyz[j]**2+xyz[j+1]**2+xyz[j+2]**2<=r2,e.kind+' signal outside culling sphere');
        }
      }
    }
  };
  const until=(e,state,max=5)=>{
    let t=0;
    while(e.state!==state && t<max){step();t+=dt;}
    assert.equal(e.state,state,e.kind+' missed '+state);
  };
  const reset=()=>{
    level.playerPos.set(100,10,100);
    level.reset(true);level.updateEnemies(0);
    p.state='ride';p.grounded=true;p.vVel=p.invulnTimer=p.uberTimer=p.spinTimer=p.slideTimer=0;
    p.crawling=p.slamActive=false;p.rawInput=makeInput();p.debrisSpinToken={};
  };
  const box=(pt,w=.1,h=.1)=>new T.Box3().setFromCenterAndSize(pt,new T.Vector3(w,h,w));
  const cover=(e,z=1)=>level.walls.push(box(e.homePosition.clone().add(new T.Vector3(0,1,z)),.18,2.4)
    .expandByVector(new T.Vector3(6,0,0)));
  const tip=new T.Vector3();
  try{
    assert.equal(level.enemies.length,ENEMY_KINDS.length);
    assert.deepEqual(level.captureData().components.filter(c=>c.t==='enemy').map(c=>c.foe??'grunt'),ENEMY_KINDS);
    reset();
    level.enemyTargetLive=false;
    for(const kind of ['guard','shover','striker','runner','ram','intercept','heavy','swoop','pounce','hunter','skimmer','antiAir']){
      const e=actor(kind);
      at(e,0,1.7,kind==='skimmer'?-1.65:0);
      for(let i=0;i<70;i++){
        level.stepEnemy(e,dt);
        assert.equal(e.state,ENEMY_ROSTER[kind].start,kind+' acquired an inactive player');
      }
    }
    level.enemyTargetLive=true;
    reset();
    for(const k of ['grunt','spiker','stompOnly','slider','turtle','airlane']){
      const e=actor(k);
      for(const [action,flag] of [['spin','spinKill'],['stomp','stompKill'],['slide','meleeKill'],['slam','slamKill']])
        assert.equal(e[flag],ENEMY_ROSTER[k].attacks.includes(action),k+' '+action);
      assert.ok(crossesEnemyTop(e,e.group.position.clone().setY(e.box.max.y+.6),e.group.position));
    }
    const spring=actor('turtle');
    const corner=(x,y,z)=>spring.box.max.clone().add(new T.Vector3(x,y,z));
    assert.ok(crossesEnemyTop(spring,corner(.55,.09,.31),corner(.33,-.24,.59)),'diagonal toe crossing');
    assert.ok(!crossesEnemyTop(spring,corner(.64,.09,.36),corner(.39,-.24,.6)),'diagonal clears both edges at different times');
    assert.ok(!crossesEnemyTop(spring,corner(.67,.04,0),corner(.32,-.64,0)),'already below the lip when the foot arrives');
    assert.ok(!crossesEnemyTop(spring,corner(.25,-.12,0),corner(.25,.08,0)),'upward pass');
    const skim=actor('skimmer'), breach=actor('leaper');
    assert.ok(skim.spinKill&&!skim.stompKill&&!skim.meleeKill);
    until(breach,'leap');
    assert.ok(breach.spinKill&&!breach.stompKill&&!breach.meleeKill);
    step(Math.ceil(.56/dt));
    assert.ok(breach.stompKill&&!breach.meleeKill);
    reset();
    const strike=actor('striker');
    const copy=level.captureData().components.find(c=>c.foe==='striker');
    assert.equal(copy.windup,.76);assert.equal(copy.recovery,1.4);
    at(strike,0,1.55);until(strike,'brace');step(38);assert.equal(strike.state,'brace');
    until(strike,'strike');step(Math.ceil(.13/dt));
    const underFist=strike.attackBox.getCenter(new T.Vector3()).setY(.46);
    const lowPlayer=box(underFist,.92,.92);
    assert.ok(!enemyAttackHits(strike,lowPlayer),'a duck clears the punch');
    assert.ok(enemyAttackHits(strike,lowPlayer,2),'a standing player takes the punch');
    until(strike,'recover');step(75);assert.equal(strike.state,'recover');
    reset();
    const moving=actor('shover');
    for(let i=0;i<80;i++){
      at(moving,0,10-9*i*dt);step();
      if(moving.state==='brace')break;
    }
    assert.equal(moving.state,'brace');assert.ok(level.playerPos.distanceTo(moving.homePosition)>5);
    reset();
    const stop=actor('stompOnly'),token={};
    assert.ok(deflectSpin(stop,token)&&!deflectSpin(stop,token));
    const planted=stop.group.position.clone();step(18);
    assert.ok(planted.equals(stop.group.position)&&stop.stompKill&&!stop.touchHurt);
    until(stop,'patrol');
    const guard=actor('guard');
    at(guard,0,1.7);step();
    assert.ok(!guard.spinKill&&guard.stompKill&&guard.spinRecoil);
    step(Math.ceil(.4/dt));
    const lock=guard.mind.target.clone();
    at(guard,2,-1);step(4);
    assert.ok(guard.spinKill&&guard.mind.target.equals(lock));
    until(guard,'strike');step(Math.ceil(.14/dt));
    for(const [side,b] of [['Right',guard.attackBox],['Left',guard.mind.otherHand]]){
      assert.ok(guard.visual.getAttackPosition(tip,side)&&b.containsPoint(tip));
    }
    cover(guard,.42);step();
    assert.ok(guard.attackBox.isEmpty()&&guard.mind.otherHand.isEmpty());
    level.walls.pop();
    until(guard,'recover');assert.ok(guard.attackBox.isEmpty()&&guard.spinKill);
    const hunter=actor('hunter');
    at(hunter,0,5);cover(hunter);step(70);
    assert.equal(hunter.state,'watch','cover blocks notice');
    level.walls.pop();until(hunter,'chase');step(14);
    assert.ok(hunter.group.position.z>hunter.homePosition.z);
    cover(hunter,2);until(hunter,'return');level.walls.pop();
    until(hunter,'watch');
    assert.ok(hunter.group.position.distanceTo(hunter.homePosition)<.12);
    at(hunter,0,2);until(hunter,'gather');at(hunter,3,0);
    until(hunter,'swipe');step(Math.ceil(.145/dt));
    assert.ok(!hunter.touchHurt && !hunter.attackBox.isEmpty());
    assert.ok(!enemyAttackHits(hunter,box(level.playerPos,.8,2)),'sidestep stays safe');
    until(hunter,'recover');
    assert.ok(hunter.attackBox.isEmpty());
    const trap=actor('dropper');
    at(trap,0,1);until(trap,'lock');at(trap,4,0);
    until(trap,'drop');assert.ok(trap.touchHurt&&!trap.spinKill);
    until(trap,'grounded');assert.ok(!trap.touchHurt&&trap.spinKill);
    const burrow=actor('burrower');
    at(burrow,1,1);until(burrow,'tremor');assert.ok(burrow.box.isEmpty());
    until(burrow,'exposed');assert.ok(burrow.meleeKill&&!burrow.spinKill&&!burrow.slamKill);
    const pulse=actor('pulse');
    at(pulse,0,2);until(pulse,'wave');step(20);
    const r=pulse.mind.radius,center=pulse.group.position;
    const hit=(x,y,z)=>enemyAttackHits(pulse,box(center.clone().add(new T.Vector3(x,y,z))));
    assert.ok(hit(r-.1,.13,0)&&!hit(0,.13,0)&&!hit(r-.1,1,0)&&!hit(r-.1,.13,r-.1));
    const rotor=actor('sweeper');
    until(rotor,'high');step(20);
    const low=box(rotor.group.position.clone().add(new T.Vector3(.98,-.6,0)),.4,.8);
    assert.ok(!enemyAttackHits(rotor,low)&&enemyAttackHits(rotor,low,2.25));
    for(const kind of ['sentry','burst']){
      reset();const e=actor(kind);
      at(e,0,10);cover(e,3);step(150);
      assert.equal(level.projectiles.length,0);
      level.walls.pop();until(e,'charge');step(Math.ceil(.39/dt));
      const point=e.mind.target.clone();at(e,4,6);
      until(e,'fire');assert.ok(e.mind.target.equals(point));
      const fired=new Set(level.projectiles);
      while(e.state==='fire'){step();for(const shot of level.projectiles)fired.add(shot);}
      assert.equal(fired.size,kind==='burst'?3:1);
      for(const shot of fired)assert.ok(Math.abs(shot.vel.x)<.01);
      level.killEnemy(e);assert.equal(level.projectiles.length,0);
    }
    reset();const mortar=actor('mortar');
    at(mortar,0,1.5);step(160);assert.equal(mortar.state,'track');
    at(mortar,0,8);until(mortar,'charge');step(Math.ceil(.45/dt));
    const mark=mortar.mind.target.clone();at(mortar,5,4);
    until(mortar,'burst');step(7);
    assert.ok(mortar.mind.target.equals(mark)&&enemyAttackHits(mortar,box(mark)));
    until(mortar,'cooldown');
    console.log('PASS fixed-step telegraphs, cover, target locks, contact windows, shot counts and recovery');
    await checkPlayer({T,p,dt,level,at,actor,step,until,reset});
  }finally{level.dispose();}
},{levelEntry:{id:'start',name:data.name,data}});
