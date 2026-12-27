// node tools/enemies/check-disc.mjs
import assert from 'node:assert/strict';
import { makeInput, withSkateRuntime } from '../jungle-cup-harness.mjs';

const data={v:1,name:'Return shot',spawn:[0,.1,11],killY:-12,components:[
  {t:'platform',p:[0,-.5,-20],s:[50,1,94]},
  {t:'enemy',foe:'disc',p:[0,0,0],phase:.5},
  {t:'enemy',foe:'disc',p:[0,0,-42],yaw:90},
  {t:'gate',p:[0,0,-58]},
]};
await withSkateRuntime(async ({level,player:p,step,CONST,THREE:T})=>{
  const dt=CONST.fixedStep, [e,side]=level.enemies, m=e.visual.joints;
  const proxy=e.group.getObjectByName('Proxy'), triangles=proxy.geometry.index.count/3;
  const near=(a,b,label='')=>assert.ok(Math.abs(a-b)<1e-5,label+' '+a+' vs '+b);
  const pt=new T.Vector3(), forward=new T.Vector3(), bounds=new T.Box3();
  const reset=()=>{
    p.respawn(level,true);
    level.enemyTargetLive=true;
    level.playerPos.set(0,0,11);
    assert.equal(level.projectiles.length,0);
    assert.ok(e.alive&&e.state==='track'&&!e.mind.locked&&!e.mind.warning);
  };
  const tick=(n=1)=>{
    for(let i=0;i<n;i++){
      level.time+=dt;level.updateEnemies(dt);level.updateProjectiles(dt);
      assert.ok(level.projectiles.length<=1,'overlapping shots');
    }
  };
  const wall=z=>new T.Box3(new T.Vector3(-2,0,z),new T.Vector3(2,2,z+.02));
  const contact=(shot,x,z,spin=true)=>{
    p.pos.copy(shot.mesh.position).setY(0);
    p.pos.x+=x;p.pos.z+=z;
    p.prevPos.copy(p.pos);
    p.spinTimer=spin?.2:0;
    p.collide(level);
  };
  const shoot=()=>{
    reset();tick(43);const shot=level.projectiles[0];
    assert.ok(shot?.mode==='disc'&&shot.owner===e);
    tick(51);
    return shot;
  };
  assert.ok(triangles<30000);

  // Run a real input through the full controller from first sight to impact.
  const input=makeInput();
  let shot, disposals=0, returned=0, killed=0, angle, wind, lock;
  for(let t=1;t<=170;t++){
    input.spinPressed=input.spinHeld=t===111;
    step(input);
    p.flushLevelCrateRewards(level);
    assert.notEqual(p.state,'dead');
    if(!e.alive){killed=t;break;}
    assert.ok(e.spinKill&&e.stompKill&&e.meleeKill&&e.slamKill&&e.touchHurt&&!e.spinRecoil);
    e.group.updateMatrixWorld(true);
    bounds.setFromObject(proxy,true);
    near(bounds.min.y,0,'planted turntable');near(bounds.max.y,e.box.max.y,'stomp pad');
    if(t===1)assert.equal(e.state,'charge');
    if(t===24)assert.ok(!e.mind.locked);
    if(t===25){
      assert.ok(e.mind.locked);lock=e.mind.target.clone();
      wind=m.Muzzle.getWorldPosition(pt).z;
      assert.ok(wind<.3&&m.LeftRail.position.x>.56);
    }
    if(t>=25&&t<=43)assert.ok(lock.equals(e.mind.target));
    if(t===42){
      assert.equal(level.projectiles.length,0);
      const before=m.Muzzle.getWorldPosition(pt).clone();
      const warning=e.mind.warning;
      angle=m.Wheel.rotation.z;
      level.updateEnemies(0);
      near(e.mind.warning,warning,'zero elapsed warning');
      near(m.Muzzle.getWorldPosition(pt).distanceTo(before),0,'zero elapsed muzzle');
      assert.ok(before.z>wind+.54);
    }
    if(t===43){
      shot=level.projectiles[0];
      assert.equal(e.state,'fire');
      assert.ok(shot?.owner===e&&shot.mode==='disc');
      near(shot.vel.length(),7);
      near(shot.previous.distanceTo(m.Muzzle.getWorldPosition(pt)),0,'socket');
      near(shot.previous.y,.7);
      near(shot.mesh.children[0].rotation.z-angle,22*dt*2,'spin handoff');
      for(const mesh of shot.mesh.children){
        assert.equal(mesh.userData.solidSurface,'none');
        for(const resource of [mesh.geometry,mesh.material])resource.addEventListener('dispose',()=>disposals++);
      }
    }
    if(!shot)continue;
    assert.deepEqual(level.projectiles,[shot]);
    shot.mesh.getWorldDirection(forward);
    near(forward.dot(shot.vel),shot.vel.length(),'face direction');
    if(shot.mode==='return'&&!returned){
      returned=t;
      near(shot.vel.length(),14);near(shot.life,1.5-dt);
      assert.ok(shot.vel.z<0&&shot.mesh.children[1].scale.z<.25);
      const c=shot.mesh.children[0].geometry.attributes.color;
      assert.ok(c.getY(0)>c.getX(0),'return rim did not change');
    }
    assert.equal(p.points,0,'reward before arrival');
  }
  assert.ok(returned>111&&returned<120&&killed>returned&&killed<165);
  p.flushLevelCrateRewards(level);
  assert.equal(p.points,CONST.ptsEnemy);
  assert.equal(disposals,4);assert.equal(shot.mesh.parent,null);
  assert.ok(side.alive&&!level.projectiles.length);

  // A shortcut, a target behind the post or a dormant target never fires.
  for(const pace of [9,12,23]){
    reset();
    for(let n=0;n<=42;n++){
      level.playerPos.z=16-pace*n*dt;
      tick();
    }
    assert.equal(level.projectiles.length,Number(pace<23),'approach '+pace);
    if(pace===23){level.playerPos.z=-10;tick(160);assert.equal(e.state,'track');}
  }
  reset();level.enemyTargetLive=false;tick(80);assert.equal(e.state,'track');
  level.enemyTargetLive=true;tick(25);level.enemyTargetLive=false;tick(30);
  assert.ok(!level.projectiles.length&&!e.mind.locked);
  reset();level.playerPos.set(11,1.25,-40);tick(25);
  const hold=side.mind.target.clone();
  level.playerPos.z-=4;tick(18);
  const oblique=level.projectiles[0];
  assert.ok(oblique?.owner===side&&side.mind.target.equals(hold));
  near(hold.sub(oblique.previous).normalize().dot(oblique.vel),7,'locked side shot');
  near(side.visual.joints.Muzzle.getWorldDirection(forward).dot(oblique.vel),7,'barrel alignment');

  for(const z of [.35,3.5]){
    reset();level.walls.push(wall(z));tick(52);
    assert.equal(e.state,'track');
    level.walls.pop();tick(32);
    assert.ok(e.mind.locked);
    level.walls.push(wall(z));tick(18);
    assert.ok(!level.projectiles.length&&!e.mind.locked&&!e.mind.volley,'late cover');
    level.walls.pop();
  }
  reset();tick(25);level.playerPos.x=3;tick(18);
  const miss=level.projectiles[0];
  near(miss.vel.x,0,'retargeted after lock');
  tick(142);assert.equal(level.projectiles[0],miss);
  tick();assert.equal(level.projectiles.length,0);
  tick(43);assert.equal(level.projectiles.length,0,'shortened second charge');
  tick();assert.equal(level.projectiles.length,1);

  const reflected=shoot();
  contact(reflected,1.71,0);assert.equal(reflected.mode,'disc');
  contact(reflected,1.69,0);assert.equal(reflected.mode,'return');
  const back=reflected.vel.clone();
  contact(reflected,0,0);contact(reflected,0,0,false);
  assert.ok(p.state!=='dead'&&reflected.vel.equals(back));
  level.walls.push(wall(3));tick(25);level.walls.pop();
  p.flushLevelCrateRewards(level);
  assert.ok(e.alive&&!level.projectiles.length&&!p.points,'blocked return scored');
  const nearMiss=shoot();
  contact(nearMiss,.71,0,false);assert.notEqual(p.state,'dead');
  contact(nearMiss,.69,0,false);assert.equal(p.state,'dead');
  assert.equal(level.projectiles.length,0);
  const stopped=shoot();
  contact(stopped,0,0);
  assert.equal(stopped.mode,'return','spin must win simultaneous contact');
  reset();assert.equal(stopped.mesh.parent,null);
  tick(19);reset();tick(42);assert.equal(level.projectiles.length,0,'stale lock');
  tick();const live=level.projectiles[0];
  p.pos.set(0,0,1.3);p.prevPos.copy(p.pos);p.spinTimer=.2;p.collide(level);
  assert.ok(!e.alive&&!level.projectiles.length&&!live.mesh.parent,'direct spin must clear live shot');
  console.log('PASS return shot, ticks 25 lock / 43 fire / '+returned+' return / '+killed+
    ' defeat, '+CONST.ptsEnemy+' points, '+triangles+' triangles, both axes, cover, timing and reset');
},{levelEntry:{id:'counters',name:data.name,data}});
