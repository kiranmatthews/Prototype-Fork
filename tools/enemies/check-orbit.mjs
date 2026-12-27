// node tools/enemies/check-orbit.mjs
import assert from 'node:assert/strict';
import { makeInput, withSkateRuntime } from '../jungle-cup-harness.mjs';

const levelEntry={id:'orbit-test',name:'Loop',data:{v:1,name:'Loop',spawn:[0,.1,8],killY:-12,components:[
  {t:'platform',p:[0,-.5,-22],s:[18,1,66]},
  ...[0,90,180,270].map((yaw,i)=>({t:'enemy',foe:'orbit',p:[0,0,-14*i],yaw,speed:[3.6,1.8,4.8,0][i],
    ...(i===1?{phase:.85,wake:6}:{})})),
  {t:'gate',p:[0,0,-51]},
]}};

await withSkateRuntime(async({THREE:T,server,level,player:p,CONST,TUNING})=>{
  const {crossesEnemyTop,enemyBodyHits,enemyHurtBox}=await server.ssrLoadModule('/src/enemies/combat.ts');
  const {ENEMY_ROSTER:{orbit}}=await server.ssrLoadModule('/src/enemies/catalog.ts');
  const [e,waiting,fast,idle]=level.enemies,dt=CONST.fixedStep;
  const {size:[,h],range:r,speed}=orbit,lap=2*Math.PI*r/speed,root=e.group.position;
  const mesh=e.group.getObjectByName('Proxy'),{joints,planted}=e.visual;
  const point=new T.Vector3(),feet=new T.Box3(),hurt=new T.Box3(),size=new T.Vector3(1,.92,1);
  const near=(a,b,what)=>assert.ok(Math.abs(a-b)<1e-5,what+' '+a+' vs '+b);
  function tick(n=1){
    for(let i=0;i<n;i++){
      level.time+=dt;
      level.updateEnemies(dt);
    }
  }
  function reset(){
    level.reset(true);p.rawInput=makeInput();p.respawn(level,true);
    p.state='ride';p.grounded=true;
    p.invulnTimer=p.uberTimer=p.spinTimer=p.slideTimer=p.vVel=0;
    level.playerPos.set(0,0,8);
    assert.ok(e.alive&&e.mind.previousBox.isEmpty()&&waiting.asleep);
  }
  function snapshot(actor){
    actor.group.updateMatrixWorld(true);
    return actor.visual.skeleton.bones.flatMap(b=>b.matrixWorld.toArray());
  }
  function paused(){
    const pose=snapshot(e),box=e.box.clone(),angle=e.mind.pathPhase;
    level.updateEnemies(0);
    assert.deepEqual(snapshot(e),pose);
    assert.ok(e.box.equals(box)&&angle===e.mind.pathPhase);
  }
  function contact(x,z){
    feet.setFromCenterAndSize(point.set(x,.46,z),size);
    return enemyBodyHits(e,enemyHurtBox(hurt,feet));
  }
  function position(actor,spoke,t){
    const pos=actor.group.position,home=actor.homePosition,a=spoke+t*actor.speed/r;
    near(pos.x-home.x,r*Math.sin(a),'X path');
    near(pos.z-home.z,r*Math.cos(a),'Z path');
    near(Math.cos(actor.group.rotation.y-a-Math.PI/2),1,'tangent');
    near(actor.box.max.y,pos.y+h,'stomp height');
  }

  // One planted diagonal must actually be stationary right out to the
  // toes. Verify the skinned geometry as well as the authored sockets.
  let poses=0,holds=0,slip=0,maxLift=0;
  function poseStep(deck=()=>0,wallX=Infinity){
    const before=root.clone();
    const paws=Object.keys(planted).map(name=>[name,planted[name],joints[name].getWorldPosition(new T.Vector3()),
      joints[name.replace('Ankle','Toe')].getWorldPosition(new T.Vector3())]);
    tick();poses++;
    e.group.updateMatrixWorld(true);
    assert.ok(Object.values(planted).filter(Boolean).length>=2);
    for(const [name,held,at,toe] of paws){
      if(held&&planted[name]){
        slip=Math.max(slip,joints[name].getWorldPosition(point).distanceTo(at),
          joints[name.replace('Ankle','Toe')].getWorldPosition(point).distanceTo(toe));
        assert.ok(slip<1e-5,'sliding planted paw '+name+' '+e.state);
        holds++;
      }
      assert.ok(joints[name].getWorldPosition(point).sub(root).distanceTo(at.sub(before))<.22,'paw popped');
    }
    let low=Infinity,high=-Infinity,right=-Infinity;
    for(let i=0;i<mesh.geometry.attributes.position.count;i++){
      mesh.getVertexPosition(i,point).applyMatrix4(mesh.matrixWorld);
      low=Math.min(low,point.y-deck(point.x,point.z));
      high=Math.max(high,point.y);
      right=Math.max(right,point.x);
    }
    maxLift=Math.max(maxLift,Math.abs(low));
    near(low,0,'sole vs deck');
    near(high,e.box.max.y,'roof vs landing');
    assert.ok(right<wallX,'turn clipped cover');
    near(joints.Back.getWorldPosition(point).distanceTo(e.box.getCenter(new T.Vector3()).setY(e.box.max.y)),0,'pad centre');
    assert.ok(e.touchHurt&&e.spinKill&&e.meleeKill&&e.stompKill&&e.slamKill);
  }

  reset();
  // Relative movement must be clipped to the landing interval. A late
  // arrival below the plate and the empty corners of its square miss.
  const centre=e.box.getCenter(new T.Vector3()),lid=e.box.max.x-centre.x;
  const toe=(x,z)=>crossesEnemyTop(e,new T.Vector3(x,h+.18,z),new T.Vector3(x,h-.2,z));
  const diagonal=.42+lid/Math.SQRT2;
  assert.ok(toe(diagonal-.001,centre.z+diagonal-.001)&&!toe(diagonal+.001,centre.z+diagonal+.001));
  assert.ok(toe(0,r-1.05)&&!toe(0,r+1.05),'no inside advantage');
  assert.ok(!contact(-.76,r+.70)&&contact(-.69,r+.54),'square corner or missing shoulder');
  const initial=snapshot(waiting);
  const count=Math.round(lap/dt),speeds=[5,9,12];
  const runs=speeds.map(()=>Array(count).fill(true));
  for(let i=1;i<=count+100;i++){
    level.playerPos.set(Math.sin(i)*4,0,Math.cos(i)*4);
    poseStep();
    position(e,0,i*dt);
    position(fast,Math.PI,i*dt);
    position(idle,1.5*Math.PI,i*dt);
    if(i===25||i===209)paused();
    if(i===32){
      const old=e.mind.previousBox.getCenter(new T.Vector3()),now=e.box.getCenter(new T.Vector3());
      assert.ok(crossesEnemyTop(e,old.clone().setY(h+.09),now.clone().setY(h-.3)));
      assert.ok(!crossesEnemyTop(e,old.add(new T.Vector3(2,0,2)).setY(h+.06),now.setY(h-1)));
    }
    for(let j=0;j<8;j++)assert.ok(!contact(1.4*Math.cos(j*Math.PI/4),1.4*Math.sin(j*Math.PI/4)),'unsafe centre');
    for(const [j,v] of speeds.entries()){
      for(let start=Math.max(0,i-100);start<=Math.min(count-1,i);start++){
        if(contact(0,4-(i-start)*v*dt))runs[j][start]=false;
      }
    }
  }
  const clean=runs.map(ok=>ok.filter(Boolean).length);
  assert.ok(clean.every(n=>n>count/2&&n<count-10),'free and contested entry times '+clean);
  assert.ok(waiting.asleep);
  assert.deepEqual(snapshot(waiting),initial);
  position(waiting,Math.PI/2,.85);
  level.playerPos.copy(waiting.homePosition);tick();
  assert.ok(!waiting.asleep);
  position(waiting,Math.PI/2,.85+dt);
  const awake=snapshot(waiting);
  reset();assert.deepEqual(snapshot(waiting),initial);
  level.playerPos.copy(waiting.homePosition);tick();
  assert.deepEqual(snapshot(waiting),awake);

  // Keep the sampled incline above the physical test platform's side
  // walls so that the entire ring is traversable in both directions.
  const floor=level.nearbyFloorY,deck=(x,z)=>.65+.12*x-.13*z;
  let probes=0;
  level.nearbyFloorY=(x,z,y)=>{
    if(z< -6)return floor.call(level,x,z,y);
    probes++;return deck(x,z);
  };
  reset();probes=0;
  for(let i=1;i<=count;i++){
    poseStep(deck);
    near(root.y,deck(root.x,root.z),'supported root');
    position(e,0,i*dt);
  }
  assert.ok(probes>0&&probes<=count,'unexpected floor probes '+probes);
  level.nearbyFloorY=floor;

  const wall=new T.Box3(new T.Vector3(1.85,-.1,1),new T.Vector3(1.86,1.8,4));
  for(const obstacle of ['wall','crate','edge','step']){
    reset();
    if(obstacle==='wall')level.walls.push(wall);
    if(obstacle==='crate')level.crates.push({alive:true,box:wall});
    if(obstacle==='edge'||obstacle==='step')level.nearbyFloorY=(x,z)=>x>1.85&&z>1?(obstacle==='edge'?null:.8):0;
    const limit=obstacle==='wall'||obstacle==='crate'?wall.min.x:Infinity;
    for(let i=0;i<40&&e.state==='patrol';i++)poseStep(undefined,limit);
    assert.equal(e.state,'turn',obstacle);
    const stop=root.clone();
    assert.ok(stop.x>.3&&stop.x<1.25,obstacle+' late stop');
    for(let i=0;i<48;i++){
      poseStep(undefined,limit);
      assert.ok(root.equals(stop),'drifting turn');
      if(i===18)paused();
    }
    assert.ok(e.dir===-1&&e.state==='patrol','blocked turn cadence');
    poseStep();assert.ok(root.x<stop.x);
    if(obstacle==='wall')level.walls.pop();
    if(obstacle==='crate')level.crates.pop();
    level.nearbyFloorY=floor;
  }

  // Trapped between two new solids, hold the ground instead of spinning
  // repeatedly. Removing the forward one releases the same arc.
  reset();
  const front=wall.clone().translate(new T.Vector3(-.82,0,0));
  const rear=wall.clone().translate(new T.Vector3(-2.89,0,0));
  const at=root.clone(),yaw=e.group.rotation.y;
  level.walls.push(rear,front);
  tick(65);
  assert.ok(e.state==='wait'&&root.equals(at)&&e.group.rotation.y===yaw);
  assert.ok(Object.values(planted).every(Boolean));
  level.walls.pop();tick(15);
  assert.ok(e.state==='patrol'&&root.x>0);
  level.walls.pop();

  for(const mode of ['contact','centre','spin','slide','stomp','slam']){
    reset();tick(24);
    p.pos.copy(mode==='centre'?e.homePosition:root);
    if(mode==='spin')p.spinTimer=.2;
    if(mode==='slide')p.slideTimer=.2;
    if(mode==='stomp'||mode==='slam'){
      p.pos.y=e.box.max.y-.1;
      p.state='air';p.grounded=false;p.vVel=-12;
      p.slamActive=mode==='slam';
    }
    p.prevPos.copy(p.pos);
    if(p.state==='air')p.prevPos.y+=.22;
    p.collide(level);
    assert.equal(p.state==='dead',mode==='contact',mode);
    assert.equal(e.alive,mode==='contact'||mode==='centre',mode);
    if(mode==='stomp')assert.equal(p.vVel,TUNING.crateBounce);
    if(mode==='slam')assert.ok(p.vVel<0);
  }
  const triangles=mesh.geometry.index.count/3;
  assert.ok(holds>poses&&triangles<=30000);
  console.log('PASS orbit',poses,'poses,',holds,'holds, max slip',slip.toExponential(2),
    'max deck error',maxLift.toExponential(2),'probes/lap',probes,'clean starts',clean,'of',count,triangles,'triangles');
},{levelEntry});
