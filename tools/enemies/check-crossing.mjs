// node tools/enemies/check-crossing.mjs
import assert from 'node:assert/strict';
import { makeInput, withSkateRuntime } from '../jungle-cup-harness.mjs';

const lab={range:2.85,wake:12,phase:.95};
const levelEntry={id:'crossing-test',name:'Crossing',data:{
  v:1,name:'Crossing',spawn:[0,.1,21],killY:-12,components:[
    {t:'platform',p:[0,-.5,-12],s:[12,1,80]},
    {t:'enemy',foe:'crossing',p:[0,0,0]},
    {t:'enemy',foe:'crossing',p:[0,0,-30],...lab},
    {t:'platform',p:[30,-.5,0],s:[44,1,12]},
    {t:'enemy',foe:'crossing',p:[30,0,0],yaw:90,...lab},
    {t:'gate',p:[0,0,-47]},
  ],
}};
const vitePlugins=[{name:'no-hmr',config:()=>({server:{hmr:false,ws:false},optimizeDeps:{noDiscovery:true}})}];
await withSkateRuntime(async({THREE:T,level,server,player:p,CONST,step})=>{
  const {enemyBodyHits,enemyHurtBox}=await server.ssrLoadModule('/src/enemies/combat.ts');
  const {ENEMY_ROSTER:{crossing:{size:[w,h],range,speed,attacks}}}=await server.ssrLoadModule('/src/enemies/catalog.ts');
  const [e,a,b]=level.enemies,{joints:j,planted}=e.visual,dt=CONST.fixedStep;
  const mesh=e.group.getObjectByName('Proxy'),triangles=mesh.geometry.index.count/3;
  const at=new T.Vector3(),box=new T.Box3(),size=new T.Vector3(1,.92,1);
  const near=(a,b,label)=>assert.ok(Math.abs(a-b)<1e-5,label+' '+a+' vs '+b);
  assert.deepEqual(attacks,[]);
  assert.ok(triangles>0&&triangles<=30000&&a.axis==='x'&&b.axis==='z');
  function tick(n=1){
    for(let k=0;k<n;k++){level.time+=dt;level.updateEnemies(dt);}
  }
  function checkFlags(actor){
    assert.ok(actor.alive&&actor.touchHurt&&!actor.stompKill&&!actor.meleeKill&&!actor.spinKill&&!actor.slamKill&&!actor.spinRecoil);
    assert.ok(actor.mind.targetBox.isEmpty()&&(!actor.attackBox||actor.attackBox.isEmpty())&&actor.mind.otherHand.isEmpty());
  }
  function reset(){
    level.time=0;p.rawInput=makeInput();p.respawn(level,false);
    p.invulnTimer=p.uberTimer=0;
    for(const actor of level.enemies){checkFlags(actor);assert.ok(actor.mind.previousBox.isEmpty());}
    assert.ok(a.asleep&&b.asleep);
  }
  function pose(actor){
    actor.group.updateMatrixWorld(true);
    return actor.visual.skeleton.bones.flatMap(bone=>bone.matrixWorld.toArray());
  }
  function contact(actor,x,z,y=0){
    box.setFromCenterAndSize(at.set(x,y+.46,z),size);
    return enemyBodyHits(actor,enemyHurtBox(box,box));
  }

  reset();
  const initial=pose(a),root=e.group.position;
  const feet=Object.keys(planted).map(name=>({joint:j[name],last:new T.Vector3(),held:false}));
  assert.equal(feet.length,6);
  let poses=0,holds=0,slip=0,error=0,turns=0,diagonal=false;
  function sample(deck=()=>0,limit=Infinity){
    e.group.updateMatrixWorld(true);
    checkFlags(e);poses++;
    let grounded=0;
    for(const foot of feet){
      const {joint}=foot;
      joint.getWorldPosition(at);
      if(planted[joint.name]){
        grounded++;
        if(foot.held){slip=Math.max(slip,foot.last.distanceTo(at));holds++;}
        foot.last.copy(at);
      }
      foot.held=planted[joint.name];
    }
    assert.ok(grounded>=3);
    let low=Infinity,high=-Infinity,right=-Infinity;
    for(let k=0;k<mesh.geometry.attributes.position.count;k++){
      mesh.getVertexPosition(k,at).applyMatrix4(mesh.matrixWorld);
      low=Math.min(low,at.y-deck(at.x,at.z));
      high=Math.max(high,at.y);
      right=Math.max(right,at.x);
    }
    error=Math.max(error,Math.abs(low),Math.abs(high-e.box.max.y));
    assert.ok(right<limit,'visual entered cover at '+right+' root '+root.x+' yaw '+e.group.rotation.y);
    for(const name of ['Front','Middle','Rear']){
      const {x,y,z}=j[name].getWorldPosition(new T.Vector3());
      assert.ok(contact(e,x,z,y)&&contact(e,x,z,y+h-.061)&&!contact(e,x,z,e.box.max.y-.059));
    }
  }
  for(let k=1;k<=360;k++){
    const dir=e.dir;
    level.playerPos.set(2*Math.sin(k),0,2*Math.cos(k));
    tick();sample();
    if(e.dir!==dir)turns++;
    near(root.z,0,'cross coordinate');
    assert.ok(Math.abs(root.x)<=range+1e-6);
    if(k<=60)near(root.x,k*speed*dt,'authored m/s');
    if(k%23===0){
      const before=pose(e);level.updateEnemies(0);
      assert.deepEqual(pose(e),before,'zero dt advanced gait');
    }
    if(e.state==='turn'&&Math.abs(Math.cos(2*e.group.rotation.y))<.25){
      diagonal=true;
      const {min,max}=e.box;
      assert.ok(!contact(e,min.x-.18,max.z+.18)||!contact(e,max.x+.18,max.z+.18),'empty turn corner hit');
    }
  }
  assert.ok(turns>=2&&diagonal&&holds>poses);
  assert.ok(a.asleep&&b.asleep);
  assert.deepEqual(pose(a),initial);
  assert.ok(a.state==='turn'&&b.state==='turn');
  let awake;
  for(const actor of [a,b]){
    level.playerPos.copy(actor.homePosition);
    for(let k=0;k<300;k++){
      tick();checkFlags(actor);
      if(k===0){assert.ok(!actor.asleep);if(actor===a)awake=pose(actor);}
      const side=actor.axis==='x'?'z':'x';
      near(actor.group.position[side],actor.homePosition[side],'fixed cross axis');
      for(const sign of [-1,1]){
        const line=actor.homePosition.clone();
        line[actor.axis]+=sign*4.85;
        assert.ok(!contact(actor,line.x,line.z),'outside path unsafe');
      }
    }
  }
  reset();assert.deepEqual(pose(a),initial);
  level.playerPos.copy(a.homePosition);tick();
  assert.deepEqual(pose(a),awake);

  const floor=level.nearbyFloorY,wall=new T.Box3(new T.Vector3(2.5,0,-1),new T.Vector3(2.6,2,1));
  const deck=(x,z)=>.10*x-.08*z;
  let probes=0;
  level.nearbyFloorY=(x,z,y)=>{
    if(x>8||z< -8)return floor.call(level,x,z,y);
    probes++;return deck(x,z);
  };
  reset();feet.forEach(foot=>foot.held=false);
  for(let k=0;k<240;k++){
    tick();sample(deck);near(root.y,deck(root.x,root.z),'floor support');
  }
  assert.ok(probes>0&&probes<240,'unexpected floor probes '+probes);
  level.nearbyFloorY=floor;

  // A crate, a wall or a missing floor starts a supported turn early.
  for(const obstacle of ['wall','crate','edge','step']){
    reset();feet.forEach(foot=>foot.held=false);
    if(obstacle==='wall')level.walls.push(wall);
    if(obstacle==='crate')level.crates.push({alive:true,box:wall});
    if(obstacle==='edge'||obstacle==='step')level.nearbyFloorY=(x,z)=>x>2.5&&Math.abs(z)<4?(obstacle==='edge'?null:.8):0;
    for(let k=0;k<75&&e.dir>0;k++){tick();sample(undefined,2.5);}
    assert.ok(e.dir<0&&root.x>0,obstacle+' did not turn');
    if(obstacle==='wall')level.walls.pop();
    if(obstacle==='crate')level.crates.pop();
    level.nearbyFloorY=floor;
  }
  reset();
  const front=wall.clone().translate(new T.Vector3(-.9,0,0)),rear=wall.clone().translate(new T.Vector3(-4.2,0,0));
  level.walls.push(rear,front);tick(65);
  assert.ok(e.state==='wait'&&root.x===0&&Object.values(planted).every(Boolean));
  level.walls.pop();tick(18);
  assert.ok(e.state==='patrol'&&root.x>0);
  level.walls.pop();

  // An attack, including a downward attack on the trailing edge, can
  // never open the armour. Ordinary recovery grace still protects the player.
  for(const mode of ['walk','crouch','spin','slide','stomp','slam','uber','grace']){
    reset();
    j.Rear.getWorldPosition(p.pos);
    if(mode==='spin')p.spinTimer=.25;
    if(mode==='slide')p.slideTimer=.25;
    if(mode==='crouch')p.crawling=true;
    if(mode==='uber')p.uberTimer=.25;
    if(mode==='grace')p.invulnTimer=.25;
    p.prevPos.copy(p.pos);
    if(mode==='slam'||mode==='stomp'){
      p.state='air';p.vVel=-10;p.grounded=false;p.slamActive=mode==='slam';
      p.prevPos.y=h+.12;p.pos.y=h-.08;
    }
    p.collide(level);
    assert.equal(p.state==='dead',mode!=='uber'&&mode!=='grace',mode);
    checkFlags(e);
    assert.equal(level.killEnemy(e,new T.Vector3(2,4,0),{},{}),false);
  }
  reset();
  for(const offset of [-.001,.001]){
    assert.equal(contact(e,0,.46*w+.4+offset),offset<0);
    assert.equal(contact(e,0,.38*w+.4+offset,h-.10),offset<0);
    assert.equal(contact(e,-1.135*w-.4-offset,0),offset<0);
  }
  for(let x=-1.28;x<=1.28;x+=.02)assert.ok(contact(e,x,0),'gap in the train');
  for(const x of [.41,.444,.48]){
    box.setFromCenterAndSize(at.set(x,.43*h,0),new T.Vector3(.01,.01,.01));
    assert.ok(enemyBodyHits(e,box),'missing coupler');
    box.translate(at.set(0,.25,0));
    assert.ok(!enemyBodyHits(e,box),'air above coupler');
  }

  function run(actor,jumpAt=0,route=0,delay=0){
    reset();
    const key=actor.axis==='x'?'z':'x',input=makeInput(key==='z'?{moveY:1}:{moveX:-1});
    p.pos.copy(actor.homePosition).setY(.1);
    p.pos[key]+=actor===e?21:16;
    p.pos[actor.axis]+=route;p.prevPos.copy(p.pos);
    let jumped=false,released=false,closest=Infinity,drop=Infinity,approach=0;
    for(let k=0;k<240;k++){
      const gap=p.pos[key]-actor.homePosition[key];
      if(gap< -5||p.state==='dead')break;
      if(gap<10&&delay>0){
        const stop=makeInput();
        while(delay>0){step(stop);delay--;}
      }
      if(jumpAt&&!jumped&&gap<=jumpAt){
        input.jumpPressed=input.jumpHeld=jumped=true;
        drop=gap;
      }else if(jumped&&!released){
        input.jumpReleased=released=true;input.jumpHeld=false;
      }
      const prev=p.pos[key];
      step(input);
      if(Math.abs(gap)<.9){
        closest=Math.min(closest,p.pos.y-h);
        approach=Math.max(approach,(prev-p.pos[key])/dt);
      }
    }
    assert.ok(actor.alive);
    if(p.state==='dead')return null;
    assert.ok(p.grounded&&p.pos[key]-actor.homePosition[key]< -4.9);
    return {closest,drop,approach};
  }
  const jumps=[];
  for(const actor of [e,a,b]){
    assert.equal(run(actor),null,'uncontested centre '+actor.axis);
    const jump=run(actor,2.9);
    assert.ok(jump&&jump.closest>0,'tap did not clear '+actor.axis);
    near(jump.approach,9,'approach speed');
    jumps.push(jump);
  }
  for(const sign of [-1,1])assert.ok(run(a,0,sign*4.85));
  reset();p.pos.copy(a.homePosition).setX(4.85);p.prevPos.copy(p.pos);
  const crouch=makeInput({grabHeld:true});
  for(let k=0;k<300;k++){
    step(crouch);
    assert.ok(p.crawling&&p.state!=='dead'&&a.alive,'outside crouch');
  }
  assert.equal(run(a,1.25),null,'late tap');
  assert.equal(run(a,4.7),null,'early tap');
  assert.ok(run(a,0,0,55),'waiting out the pass');
  assert.ok(slip<1e-5&&error<1e-5,'slip '+slip+' geometry error '+error);
  console.log('PASS crossing',{poses,holds,slip,error,probes,triangles,jumps});
},{levelEntry,vitePlugins});
