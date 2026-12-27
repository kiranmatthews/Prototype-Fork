// node tools/enemies/check-seeker.mjs
import assert from 'node:assert/strict';
import { makeInput, withSkateRuntime } from '../jungle-cup-harness.mjs';

const data={v:1,name:'Guided shot',spawn:[0,.1,11],killY:-12,components:[
  {t:'platform',p:[0,-.5,-15],s:[50,1,90]},
  {t:'enemy',foe:'seeker',p:[0,0,0],phase:.5,wake:20},
  {t:'enemy',foe:'seeker',p:[0,0,-40],yaw:90},
  {t:'gate',p:[0,0,-54]},
]};
await withSkateRuntime(async({level,player:p,step,CONST,THREE:T})=>{
  const [e,side]=level.enemies, dt=CONST.fixedStep, j=e.visual.joints;
  const proxy=e.group.getObjectByName('Proxy'), triangles=proxy.geometry.index.count/3;
  const pt=new T.Vector3(), bounds=new T.Box3(), facing=new T.Vector3();
  const near=(a,b,label='')=>assert.ok(Math.abs(a-b)<1e-5,label+' '+a+' vs '+b);
  function reset(){
    p.respawn(level,true);
    level.enemyTargetLive=true;
    level.playerPos.set(0,0,11);
    assert.ok(e.alive&&e.asleep&&e.state==='track'&&!e.mind.locked&&!e.mind.warning&&!e.spinKill);
    assert.equal(level.projectiles.length,0);
  }
  function tick(n=1){
    for(let i=0;i<n;i++){
      level.time+=dt;
      level.updateEnemies(dt);
      level.updateProjectiles(dt);
      assert.ok(level.projectiles.length<=1,'overlapping shots');
    }
  }
  const wall=z=>new T.Box3(new T.Vector3(-2,0,z),new T.Vector3(2,2,z+.03));
  function contact(x,z,spin=true){
    p.pos.set(x,0,z);
    p.prevPos.copy(p.pos);
    p.spinTimer=spin?.22:0;
    p.collide(level);
  }

  // A full controller pass, including an actual spin press, both sides of
  // the lock, a planted pad at each frame and the complete reload interval.
  assert.ok(triangles<30000);
  let shot, lock, commit, clear, disposals=0;
  const input=makeInput();
  for(let t=1;t<=170;t++){
    input.spinPressed=input.spinHeld=t===126;
    step(input);
    p.flushLevelCrateRewards(level);
    assert.ok(e.alive&&p.state!=='dead'&&!p.points,'ring intercept scored or killed');
    const open=t>=40&&t<170;
    for(const k of ['spinKill','stompKill','meleeKill','slamKill'])assert.equal(e[k],open,k+' '+t);
    assert.equal(e.spinRecoil,!open);assert.equal(e.touchHurt,!open);
    e.group.updateMatrixWorld(true);
    bounds.setFromObject(proxy,true);
    near(bounds.min.y,0,'planted');near(bounds.max.y,e.box.max.y,'contact height');
    if(t===1)assert.equal(e.state,'charge');
    if(t===27)assert.ok(!e.mind.locked);
    if(t===28){
      assert.ok(e.mind.locked&&e.mind.warning>.7&&e.signal.visible);
      lock=e.mind.target.clone();
      near(j.Muzzle.getWorldPosition(pt).z,.34,'draw');
      near(j.Ring.rotation.z,Math.PI,'cocking angle');
    }
    if(t>=28&&t<=40)assert.ok(lock.equals(e.mind.target));
    if(t===39){
      const before=j.Muzzle.getWorldPosition(pt).clone(), warning=e.mind.warning;
      level.updateEnemies(0);
      assert.equal(level.projectiles.length,0);
      near(e.mind.warning,warning);
      near(j.Muzzle.getWorldPosition(pt).distanceTo(before),0,'pause moved muzzle');
    }
    if(t===40){
      shot=level.projectiles[0];
      assert.ok(shot?.owner===e&&shot.mode==='seeker'&&e.state==='fire');
      near(shot.previous.distanceTo(j.Muzzle.getWorldPosition(pt)),0,'socket');
      near(shot.previous.y,.7);near(shot.previous.z,.89);
      assert.ok(j.Ring.scale.x<.01&&!e.signal.visible);
      for(const mesh of shot.mesh.children){
        assert.equal(mesh.userData.solidSurface,'none');
        for(const r of [mesh.geometry,mesh.material])r.addEventListener('dispose',()=>disposals++);
      }
      const ray=new T.Raycaster(pt.clone().setZ(4),new T.Vector3(0,0,-1));
      shot.mesh.updateMatrixWorld(true);
      assert.equal(ray.intersectObject(shot.mesh.children[0]).length,0,'filled centre');
      ray.ray.origin.x=.24;
      assert.ok(ray.intersectObject(shot.mesh.children[0]).length>0,'missing rim');
    }
    if(t===52)assert.ok(j.Pad.scale.x>.99&&j.LeftLid.scale.x<.2&&j.LeftFork.position.x>.45);
    if(!shot)continue;
    if(!level.projectiles.length){clear??=t;continue;}
    assert.equal(level.projectiles[0],shot);
    near(shot.vel.length(),5.5);
    near(shot.mesh.getWorldDirection(facing).dot(shot.vel),5.5,'face direction');
    if(shot.mode==='straight')commit??=t;
  }
  assert.ok(commit<clear&&clear===132);
  assert.equal(disposals,4);assert.equal(shot.mesh.parent,null);
  assert.equal(e.state,'track');near(j.Ring.scale.x,1);
  tick(39);assert.equal(level.projectiles.length,0,'early reload');
  tick();assert.equal(level.projectiles.length,1);

  // Moving only after the visible straight phase leaves time to clear the
  // ring from rest. Staying still without a spin is a real hit.
  for(const route of ['left','right','jump','idle']){
    reset();
    for(let t=1;t<=180&&p.state!=='dead';t++){
      const lag=t-commit;
      input.moveX=lag>4?(route==='left'?-1:route==='right'?1:0):0;
      input.jumpPressed=input.jumpHeld=route==='jump'&&lag===20;
      input.jumpReleased=route==='jump'&&lag===21;
      step(input);
      if(t>=commit&&level.projectiles.length){
        const pr=level.projectiles[0];
        assert.equal(pr.mode,'straight');near(pr.vel.z,5.5,'reacquired');
      }
    }
    assert.equal(p.state==='dead',route==='idle',route);
  }

  // A turn away from the launch line gets one combined 90 degrees/s
  // budget. A disappearing target or passing the plane is irreversible.
  reset();tick(28);level.playerPos.set(3,1.4,11);tick(12);
  const curve=level.projectiles[0];
  near(curve.vel.z,5.5,'retargeted on launch');
  const previous=new T.Vector3();
  for(let n=0;n<15;n++){
    previous.copy(curve.vel);tick();
    assert.ok(curve.vel.angleTo(previous)<=Math.PI/120+1e-6,'excess steering');
    near(curve.vel.length(),5.5);
  }
  assert.ok(curve.vel.x>1&&curve.vel.y>.4);
  level.playerPos.set(-6,0,-1);previous.copy(curve.vel);tick();
  level.playerPos.set(2,0,12);tick(10);
  assert.ok(curve.mode==='straight'&&curve.vel.equals(previous));
  reset();tick(40);const blind=level.projectiles[0];
  level.walls.push(wall(6));tick();level.walls.pop();
  level.playerPos.x=4;tick(7);
  assert.equal(blind.mode,'straight');near(blind.vel.z,5.5);
  tick(147);assert.ok(!level.projectiles.length&&!blind.mesh.parent,'expiry');
  near(blind.mesh.position.z,.89+2.6*5.5);

  reset();level.playerPos.set(11,1,-38);tick(40);
  const across=level.projectiles[0];
  assert.equal(across.owner,side);
  near(side.visual.joints.Muzzle.getWorldDirection(facing).dot(across.vel),5.5,'side socket');
  reset();level.playerPos.z=-10;tick(130);assert.equal(e.state,'track');
  level.playerPos.z=11;level.enemyTargetLive=false;tick(56);assert.equal(e.state,'track');
  level.enemyTargetLive=true;tick(30);level.enemyTargetLive=false;tick(10);
  assert.ok(!e.mind.locked&&!level.projectiles.length);
  for(const z of [.4,4]){
    reset();level.walls.push(wall(z));tick(50);
    assert.equal(e.state,'track');
    level.walls.pop();tick(34);assert.ok(e.mind.locked);
    level.walls.push(wall(z));tick(15);level.walls.pop();
    assert.ok(!level.projectiles.length&&!e.mind.volley&&!e.mind.locked);
  }
  for(const speed of [9,12,23]){
    reset();
    for(let n=0;n<=39;n++){level.playerPos.z=14-speed*dt*n;tick();}
    assert.equal(level.projectiles.length,Number(speed<23),'approach '+speed);
    assert.ok(e.stompKill&&e.spinKill&&!e.touchHurt);
    if(speed===23){
      level.playerPos.z=1.2;tick(100);
      assert.ok(e.stompKill&&!level.projectiles.length);
    }
  }

  reset();tick(69);
  const spent=level.projectiles[0];
  contact(1.71,spent.mesh.position.z);assert.equal(level.projectiles.length,1,'spin too wide');
  contact(1.69,spent.mesh.position.z);assert.equal(level.projectiles.length,0,'spin missed');
  assert.ok(e.alive&&!p.points);
  tick(45);assert.ok(e.stompKill,'short minimum opening');
  p.pos.set(0,e.box.max.y-.03,0);p.prevPos.copy(p.pos).y+=.13;
  p.vVel=-6;p.state='air';p.grounded=false;p.spinTimer=0;
  p.collide(level);
  assert.ok(!e.alive&&p.comboPoints===CONST.ptsEnemy&&p.vVel>0,'open stomp');
  reset();tick(28);contact(0,1.2);
  assert.ok(e.alive&&e.mind.blockedSpin&&!p.points,'closed spin');
  level.playerPos.copy(p.pos);tick();contact(0,1.2);
  assert.ok(e.alive&&e.spinKill&&!p.points,'blocked spin scored on opening');
  reset();tick(57);contact(0,1.3);
  assert.ok(!e.alive&&!level.projectiles.length&&p.points===CONST.ptsEnemy,'live owner takedown');
  reset();tick(40);const dropped=level.projectiles[0];reset();tick(39);
  assert.ok(!level.projectiles.length&&!dropped.mesh.parent,'stale reset');
  console.log('PASS guided shot, ticks 28 lock / 40 launch / '+commit+' straight / '+clear+
    ' clear, '+triangles+' triangles, both sidesteps, jump, spin, stomp, cover, reset and 9/12/23 m/s');
},{levelEntry:{id:'check-seeker',name:data.name,data}});
