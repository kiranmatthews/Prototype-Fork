// node tools/enemies/check-ram.mjs
import assert from 'node:assert/strict';
import * as T from 'three';
import { withEnemyModules } from './role-harness.mjs';

await withEnemyModules(async server=>{
  const load=name=>server.ssrLoadModule('/src/enemies/'+name+'.ts');
  const {stepRam}=await load('ram');
  const {EnemyMind}=await load('tactics');
  const {ENEMY_ROSTER}=await load('catalog');
  const {updateCombatBoxes,enemyHurtBox,crossesEnemyTop}=await load('combat');
  const {createEnemyVisual}=await load('runtime');
  const {size:[w,h],speed,range,start}=ENEMY_ROSTER.ram, dt=1/60;
  const visual=createEnemyVisual('ram'), {group,joints:j}=visual, p=group.position;
  const player=new T.Vector3(), old=new T.Vector3(), ray=new T.Ray(), hit=new T.Vector3();
  const obstacle=(x,z,width=.08,depth=.04)=>new T.Box3().setFromCenterAndSize(
    new T.Vector3(x,.8,z),new T.Vector3(width,1.6,depth));
  const world={
    playerPos:player,walls:[],crates:[],nearbyFloorY:()=>0,
    projectilePathBlocked(a,b) {
      ray.origin.copy(a);ray.direction.subVectors(b,a).normalize();
      const blocked=(box,pad)=>ray.intersectBox(box,hit) && hit.distanceTo(a)<=a.distanceTo(b)+pad;
      return this.walls.some(box=>blocked(box,.28)) ||
        this.crates.some(c=>c.alive&&!c.pending&&blocked(c.box,.12));
    },
  };
  let e, frames=0;
  function reset(x=0,z=4) {
    world.walls.length=world.crates.length=0;
    world.nearbyFloorY=()=>0;
    visual.reset();group.rotation.set(0,0,0);p.setScalar(0);
    player.set(x,0,z);
    e={kind:'ram',state:start,stateT:0,homePosition:p.clone(),group,visual,baseY:0,
      x0:-range,x1:range,speed,box:new T.Box3(),mind:new EnemyMind()};
    stepRam(e,world,0);
    assert.ok(e.state==='watch'&&!e.touchHurt&&!e.mind.locked&&!e.mind.radius);
  }
  function tick(n=1) {
    for(let i=0;i<n;i++) {
      const m=e.mind, yaw=group.rotation.y;
      old.copy(p);
      m.observe(player,dt);
      stepRam(e,world,dt);
      updateCombatBoxes(e);
      visual.update(dt,{time:frames++*dt,state:e.state,stateTime:e.stateT,speed:p.distanceTo(old)/dt,
        warning:m.warning,locked:m.locked,verticalVelocity:0,lookYaw:1.2,alert:1});
      group.updateMatrixWorld(true);
      const rush=e.state==='rush';
      assert.equal(e.touchHurt,rush);
      for(const key of ['spinKill','stompKill','meleeKill','slamKill']) assert.equal(e[key],!rush,e.state+' '+key);
      assert.ok(p.length()<=range+1e-6 && p.distanceTo(old)<=dt*speed+1e-6,'instant move');
      assert.ok(Math.abs(group.rotation.y-yaw)<=dt*Math.PI*4+1e-6,'instant turn');
      assert.ok(m.locked || !m.radius,'stale warning');
      if(m.locked) assert.equal(j.Neck.rotation.y,0,'gaze followed a dodge');
      if(rush) assert.ok(j.LeftGuard.rotation.z<-1.56 && j.Back.position.y<h-.2,'exposed during rush');
      else assert.ok(Math.abs(j.Back.position.y-h)<1e-6,'landing plane');
      if(e.state==='stagger' && e.stateT>.4 && e.stateT<1) {
        assert.ok(j.LeftGuard.rotation.z>.25 && j.RightGuard.rotation.z<-.25,'stagger did not open');
      }
    }
  }
  function until(state) {
    for(let i=0;i<260&&e.state!==state;i++) tick();
    assert.equal(e.state,state);
  }
  function bodyHit(x,y) {
    const box=new T.Box3().setFromCenterAndSize(p.clone().add(new T.Vector3(x,y+.46,0)),new T.Vector3(1,.92,1));
    return e.touchHurt && e.mind.contactBox.intersectsBox(enemyHurtBox(box,box));
  }
  function lands(offset) {
    const a=e.box.max.clone().add(new T.Vector3(offset,.2,offset));
    return e.stompKill && crossesEnemyTop(e,a,a.clone().setY(a.y-1));
  }

  // An empty wake simulation, a player inside the body, a parallel pass,
  // cover before notice, and lost sight during tracking must all stay safe.
  reset();player.y=1000;tick(80);assert.equal(e.state,'watch');
  reset(0,.6);tick(60);assert.equal(e.state,'watch');
  reset(8,15);
  for(let i=0;i<180;i++) { player.z-=12*dt;tick();assert.equal(e.state,'watch'); }
  for(const side of [-1,1]) {
    reset(0,side*4);
    world.walls.push(obstacle(0,side*2,2));
    tick(60);assert.equal(e.state,'watch');
    world.walls.pop();tick(8);assert.equal(e.state,'brace');
    world.walls.push(obstacle(0,side*2,2));
    stepRam(e,world,0);assert.equal(e.state,'brace','paused simulation changed intent');
    tick(60);assert.equal(e.state,'watch');
  }
  for(const pace of [9,12]) {
    reset(0,20);
    while(player.z>0 && e.state==='watch') { player.z-=pace*dt;tick(); }
    assert.equal(e.state,'brace');assert.ok(player.z>pace*.8+5.5,'late warning');
    let contact=false;
    for(let i=0;i<90;i++) {
      player.z-=pace*dt;tick();
      contact ||= e.touchHurt && e.mind.contactBox.containsPoint(old.copy(player).setY(.5));
    }
    assert.ok(contact,'head-on approach missed');
  }
  reset(3,4);tick(3);player.x=-3;tick(13);
  assert.ok(e.mind.target.x<0,'failed to track before lock');
  tick(9);assert.ok(j.LeftGuard.position.y<.82*h && lands(.419),'late shoulder drop or closed too early');
  player.x=3;until('rush');
  assert.ok(e.mind.target.x<0 && !lands(0),'retargeted after lock or exposed during rush');
  for(const side of [-1,1]) {
    assert.ok(bodyHit(side*.999,0) && !bodyHit(side*1.001,0),'side contact margin');
  }
  assert.ok(bodyHit(0,1.119) && !bodyHit(0,1.121),'jump clearance');
  for(const [x,z] of [[0,4],[0,-4],[4,0],[-4,0],[3,4],[-4,-3]]) {
    reset(x,z);
    tick(15);assert.equal(e.state,'brace');assert.ok(!e.mind.locked);
    tick();assert.ok(e.mind.locked);
    const target=player.clone().setLength(range), yaw=group.rotation.y;
    assert.ok(target.distanceTo(e.mind.target)<1e-6);
    player.negate();
    tick(32);assert.equal(e.state,'brace');assert.ok(e.mind.locked);
    for(let i=1;i<=42;i++) {
      tick();assert.equal(e.state,'rush');assert.equal(group.rotation.y,yaw);
      assert.ok(target.distanceTo(e.mind.target)<1e-6 && Math.abs(p.length()-speed*i*dt)<1e-6);
    }
    tick(39);assert.equal(e.state,'recover');
    tick();assert.equal(e.state,'return');
    until('watch');assert.ok(p.length()<1e-6 && e.mind.cooldown>0);
  }

  // Lure it into a real box beyond the player. No direct crate mutation.
  reset(0,3);
  const crate={alive:true,pending:false,box:obstacle(0,5,1,1)};
  world.crates.push(crate);
  tick(16);const marked=e.mind.target.z;
  assert.ok(marked>3.5 && marked+w/2<4.5);
  player.x=3;until('stagger');assert.ok(crate.alive && Math.abs(p.z-marked)<1e-6);
  assert.ok(!bodyHit(0,0) && lands(.419) && !lands(.421),'stagger landing margin');
  tick(74);assert.equal(e.state,'stagger');
  tick();assert.equal(e.state,'return');
  const yaw=group.rotation.y;
  tick(9);assert.ok(group.rotation.y===yaw && p.z<marked-.2,'turned into cover');
  world.walls.push(obstacle(0,2,2));tick(95);assert.ok(p.z>2+w/2,'returned through a wall');
  world.walls.pop();until('watch');
  reset(0,3);world.crates.push(crate);tick(16);crate.alive=false;
  until('recover');assert.ok(Math.abs(p.z-marked)<1e-6,'removed cover extended the run');
  for(const side of [-1,1]) {
    reset();until('rush');
    world.walls.push(obstacle(.58*side,3.1,.02,.02));
    until('stagger');assert.ok(p.z+w/2<3.1 && p.z>2,'thin shoulder post');
    reset();
    world.nearbyFloorY=(x,z)=>x*side>.64 && z>=3.1 ? null : 0;
    until('recover');assert.ok(p.z+w/2<3.1 && p.z>2,'unsupported shoulder');
    until('watch');
  }
  reset();tick(16);world.nearbyFloorY=(x,z)=>z>2.6?-.8:0;
  until('recover');assert.ok(p.z+w/2<=2.6,'late drop');
  reset();tick(16);world.walls.push(obstacle(0,2,2));
  until('stagger');assert.ok(p.z+w/2<2);
  reset();tick();assert.ok(!e.mind.locked && j.LeftGuard.rotation.z===0);
  const triangles=group.getObjectByName('Proxy').geometry.index.count/3;
  assert.ok(triangles<=30000);
  visual.dispose();
  console.log('PASS ram',frames,'frames, six bearings, telegraph, stagger, clipped returns, reset,',triangles,'triangles');
});
