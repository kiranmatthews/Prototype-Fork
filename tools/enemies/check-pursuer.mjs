// node tools/enemies/check-pursuer.mjs
import assert from 'node:assert/strict';
import { Box3, Group, Ray, Vector3 } from 'three';
import { withEnemyModules } from './role-harness.mjs';

await withEnemyModules(async server=>{
  const load=name=>server.ssrLoadModule('/src/enemies/'+name+'.ts');
  const {ENEMY_ROSTER:{pursuer}}=await load('catalog');
  const {createEnemyVisual}=await load('runtime');
  const {EnemySignal}=await load('signals');
  const {EnemyMind}=await load('tactics');
  const {stepPursuer,PURSUER}=await load('pursuer');
  const {enemyFacing}=await load('direction');
  const {updateCombatBoxes,enemyHurtBox,enemyBodyHits,firstEnemyLanding}=await load('combat');
  const {speed,range,size:[w,h]}=pursuer,dt=1/60;
  const visual=createEnemyVisual('pursuer'),{group,joints,planted}=visual,p=group.position;
  const mesh=group.getObjectByName('Proxy'),root=new Group(),signal=new EnemySignal(root);
  const home=new Vector3(-13,2,-91),player=new Vector3(),pt=new Vector3(),ray=new Ray();
  const feet=new Box3(),hurt=new Box3(),size=new Vector3(1,.92,1);
  const world={
    playerPos:player,walls:[],crates:[],enemyTargetLive:true,
    projectilePathBlocked(a,b){
      ray.origin.copy(a);ray.direction.subVectors(b,a).normalize();
      const hit=box=>ray.intersectBox(box,pt)&&pt.distanceTo(a)<=a.distanceTo(b)+.28;
      return this.walls.some(hit)||this.crates.some(c=>c.alive&&!c.pending&&hit(c.box));
    },
  };
  let e,n,k,side,sign,frames=0,poses=0;
  const along=at=>(at[k]-home[k])*sign;
  function position(d,lateral=0,lift=0){
    const out=home.clone();
    out[k]+=sign*d;out[side]+=lateral;out.y+=lift;
    return out;
  }
  function stand(d,x,y){player.copy(position(d,x,y));}
  function cover(d,x=0){
    return new Box3().setFromCenterAndSize(position(d,x,.7),new Vector3(.035,1.4,.035));
  }
  function hit(at){
    feet.setFromCenterAndSize(pt.copy(at).setY(at.y+.46),size);
    return enemyBodyHits(e,enemyHurtBox(hurt,feet));
  }
  function tick(step=dt){
    const before=p.clone(),m=e.mind;
    if(step)n++;
    m.observe(player,step);
    stepPursuer(e,world,step);
    const move=Math.abs(p[k]-before[k]);
    assert.ok(move<=e.speed*step+1e-6&&along(p)>=-1e-6&&along(p)<=range+1e-6,'bounded travel');
    assert.equal(p[side],home[side]);
    visual.update(step,{time:n*dt,state:e.state,stateTime:e.stateT,speed:step?move/step:0,locked:m.locked,
      verticalVelocity:0,warning:m.warning,windup:e.windup,recovery:e.recovery});
    group.updateMatrixWorld(true);
    updateCombatBoxes(e);
    signal.update(e,world);
    const active=e.state==='chase',open=['recover','return','brake'].includes(e.state);
    assert.equal(signal.visible,active||e.state==='brace','stale or missing lane');
    assert.equal(e.touchHurt,active);
    assert.ok(e.stompKill);
    for(const flag of ['spinKill','meleeKill','slamKill'])assert.equal(e[flag],open,e.state+' '+flag);
    assert.ok(Number.isFinite(e.box.max.y)&&Math.abs(e.box.max.y-p.y-joints.Back.position.y)<1e-6);
    frames++;
    return hit(player);
  }
  function reset(q=0,options={}){
    world.walls.length=world.crates.length=0;
    world.nearbyFloorY=()=>home.y;
    world.enemyTargetLive=true;
    p.copy(home);group.rotation.set(0,0,0);visual.reset();
    e={kind:'pursuer',state:pursuer.start,stateT:0,group,visual,baseY:home.y,alive:true,homePosition:home,
      axis:q%2?'z':'x',attackSign:q<2?1:-1,x0:-range,x1:range,speed,mind:new EnemyMind(),box:new Box3(),...options};
    ({forward:k,side,sign}=enemyFacing(e));
    assert.equal(k,q%2?'x':'z');
    assert.equal(sign,q<2?-1:1);
    n=0;stand(-.15);tick(0);
    assert.ok(e.mind.previousBox.isEmpty()&&e.state==='watch'&&!e.mind.locked);
    assert.ok(Math.abs(e.box.max.y-home.y-h)<1e-6);
    assert.ok(Math.abs((k==='x'?Math.sin(group.rotation.y):Math.cos(group.rotation.y))-sign)<1e-8);
  }
  function advance(count){while(count-->0)tick();}
  function until(state){
    for(let i=0;i<650&&e.state!==state;i++)tick();
    assert.equal(e.state,state);
  }
  function trip(x=0){
    stand(-.15,x);tick();stand(.01,x);tick();
    assert.equal(e.state,'brace');
  }
  function pose(){
    return visual.skeleton.bones.map(b=>b.matrixWorld.clone());
  }
  function paused(){
    const saved=pose(),box=e.box.clone(),phase=e.stateT,warning=e.mind.warning;
    tick(0);
    assert.ok(saved.every((matrix,i)=>matrix.equals(visual.skeleton.bones[i].matrixWorld)));
    assert.ok(box.equals(e.box)&&phase===e.stateT&&warning===e.mind.warning,'zero-time tick advanced');
  }

  // The approach is directional. Even the first sample after a checkpoint
  // must not challenge a player who has already passed the line.
  let smallest=Infinity,contacts=0;
  for(let q=0;q<4;q++){
    reset(q);stand(.1);advance(120);
    for(let i=0;i<20;i++){player[k]-=.2*sign;tick();}
    assert.equal(e.state,'watch');
    for(let i=0;i<80;i++){stand(-3+i*.2,4.5);tick();}
    stand(2);advance(60);assert.equal(e.state,'watch');
    for(const pace of [9,12,23]){
      reset(q);
      let brace=0,chase=0,brake=0,fastest=0;
      while(n<260&&e.state!=='recover'){
        stand(-3+pace*n*dt);
        assert.ok(!tick(),'caught a '+pace+' m/s runner');
        if(e.state==='brace'&&!brace)brace=n;
        if(e.state==='chase'){
          if(!chase)chase=n;
          fastest=Math.max(fastest,Math.abs(e.mind.velocity[k]));
          smallest=Math.min(smallest,along(player)-along(p)-PURSUER.front-.4);
        }
        if(e.state==='brake'){
          if(!brake)brake=n;
          assert.ok(Math.abs(e.mind.velocity[k])<=fastest+1e-6,'sped up while braking');
          fastest=Math.abs(e.mind.velocity[k]);
        }
      }
      assert.ok(brace>0&&chase-brace===Math.round(PURSUER.wind/dt)&&brake>chase+75);
      assert.ok(e.state==='recover'&&Math.abs(along(p)-range)<1e-6,'missed finish line');
    }
    reset(q);trip();stand(4);until('chase');
    const {front,halfWidth}=PURSUER;
    assert.ok(hit(position(front+.399))&&!hit(position(front+.401)));
    assert.ok(hit(position(.3,halfWidth+.399))&&!hit(position(.3,halfWidth+.401)));
    assert.ok(!hit(position(-.55))&&!hit(position(.5,0,h)));
    advance(16);
    const sole=e.box.getCenter(new Vector3()).setY(e.box.max.y+.1);
    const land=offset=>{
      const a=sole.clone();a[side]=e.box.max[side]+offset;
      return firstEnemyLanding([e],a,a.clone().setY(a.y-.27),false);
    };
    assert.ok(land(.419)===0&&land(.421)===-1,'moving roof contact');
    while(e.state!=='brake'&&n<150)if(tick())contacts++;
    assert.equal(e.state,'brake');
    assert.ok(along(p)>4&&along(p)<5.1,'miss spent too late');
    stand(12);until('watch');advance(120);assert.ok(p.equals(home)&&e.state==='watch');
    stand(-2);tick();trip();
  }
  assert.ok(contacts>16&&smallest>2.4,'unsafe escape margin');

  // A sidestep from rest can wait until launch. A full reversal during
  // the warning cancels the run. A lost target cannot re-open an attack.
  reset();trip();stand(6);until('chase');
  for(let i=0;i<80;i++){
    const t=i*dt;
    stand(6,Math.min(3,5*(t<.2?t*t/.4:t-.1)));
    assert.ok(!tick(),'late sidestep failed');
  }
  assert.ok(e.spinKill&&!e.touchHurt);
  for(const abandon of ['reverse','warp','distant']){
    reset();trip();advance(20);
    if(abandon==='reverse')stand(-2);
    if(abandon==='warp')world.enemyTargetLive=false;
    if(abandon==='distant')stand(8,5);
    tick();assert.ok(!e.mind.locked&&!signal.visible);
    world.enemyTargetLive=true;stand(1);advance(180);
    assert.ok(e.state==='watch'&&p.equals(home));
  }
  reset();trip();stand(15);until('chase');advance(24);
  world.enemyTargetLive=false;tick();assert.equal(e.state,'brake');
  world.enemyTargetLive=true;until('recover');assert.ok(along(p)<7);

  // Thin shoulder cover, a partial ledge, a step, and cover arriving
  // mid-run all shorten the same committed line. A blocked retreat waits.
  for(const obstacle of ['wall','crate','ledge','hole','step','late']){
    reset();
    if(obstacle==='wall')world.walls.push(cover(9,.74));
    if(obstacle==='crate')world.crates.push({alive:true,box:cover(9,-.65)});
    if(['ledge','hole','step'].includes(obstacle))world.nearbyFloorY=(x,z)=>{
      if(home.z-z<9||home.z-z>9.4||obstacle==='ledge'&&x-home.x<.5)return home.y;
      return obstacle==='step'?home.y+.68:null;
    };
    trip();stand(17);until('chase');
    if(obstacle==='late'){advance(18);world.walls.push(cover(9,.2));}
    else{
      assert.ok(along(e.mind.target)<8,'projected past '+obstacle);
      world.walls.length=world.crates.length=0;
    }
    until('recover');
    assert.ok(along(p)>6.8&&along(p)<8,'crossed or missed '+obstacle);
    world.walls.push(cover(3,.73));until('return');advance(110);
    const stopped=p.clone();advance(10);assert.ok(p.equals(stopped)&&along(p)>4);
    world.walls.length=0;until('watch');assert.ok(p.equals(home));
  }
  reset();trip();stand(15);until('chase');advance(24);
  world.nearbyFloorY=(_,z)=>home.z-z>7?null:home.y;
  until('recover');assert.ok(along(p)<6,'ran past a withdrawn floor');
  reset();world.nearbyFloorY=(_,z)=>home.y+(home.z-z)*.075;
  trip();stand(17);until('chase');advance(37);
  assert.ok(Math.abs(p.y-home.y-.075*along(p))<1e-6,'lost ramp support');
  until('watch');assert.ok(p.equals(home));

  // A retry mid-run should produce the same pose and contact boxes.
  function replay(){
    reset(1,{windup:1.25,recovery:1.5});trip();stand(15);advance(74);
    assert.equal(e.state,'brace');paused();advance(34);paused();
    assert.equal(e.state,'chase');
    return {pose:pose(),box:e.box.clone(),hit:e.mind.contactBox.clone(),target:e.mind.target.clone()};
  }
  assert.deepEqual(replay(),replay());

  // Check actual skinned soles, roof and grip through a complete gallop,
  // braking, recovery and backwards trot. A held ankle must stay fixed.
  reset();trip(3.5);stand(27,2.5);
  let holds=0,air=0;
  while(e.state!=='watch'&&n<670){
    const paws=Object.keys(planted).map(id=>[id,joints[id].getWorldPosition(new Vector3()),planted[id]]);
    const before=p.clone();
    tick();
    for(const [id,at,held] of paws){
      joints[id].getWorldPosition(pt);
      if(held&&planted[id]){
        assert.ok(pt.distanceTo(at)<1e-5,'foot slid '+id+' '+e.state+' '+n+' '+pt.distanceTo(at));
        if(e.state==='chase'&&along(p)>3)holds++;
      }
      assert.ok(pt.sub(p).distanceTo(at.sub(before))<.34,'foot popped '+id+' '+e.state+' '+n);
    }
    if(!Object.values(planted).some(Boolean))air++;
    const bounds=new Box3().setFromObject(mesh,true);
    assert.ok(Math.abs(bounds.max.y-e.box.max.y)<.001,'landing plane mismatch '+e.state+' '+n);
    assert.ok(bounds.min.y>home.y-.00001,'below floor '+e.state+' '+n);
    assert.ok(bounds.max.x<=p.x+w/2+.001&&bounds.min.x>=p.x-w/2-.001,'side exceeds clearance');
    if(n%17===0)paused();
    poses++;
  }
  assert.ok(p.equals(home)&&holds>30&&air>0&&poses>500,'incomplete gait');
  const triangles=mesh.geometry.index.count/3;
  assert.ok(triangles<=30000);
  visual.dispose();signal.dispose();
  console.log('PASS pursuer',frames,'ticks,',poses,'skinned poses,',smallest.toFixed(2),'m clear at 9 m/s,',triangles,'triangles');
});
