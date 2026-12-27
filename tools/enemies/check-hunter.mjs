// node tools/enemies/check-hunter.mjs
import assert from 'node:assert/strict';
import {makeInput,withSkateRuntime} from '../jungle-cup-harness.mjs';

const levelEntry={id:'hunter-test',name:'Hunter',data:{
  v:1,name:'Hunter',spawn:[0,.1,6],killY:-12,components:[
    {t:'platform',p:[0,-.5,-8],s:[24,1,46]},
    {t:'enemy',foe:'hunter',p:[0,0,0]},{t:'gate',p:[0,0,-28]},
  ]}};
const vitePlugins=[{name:'no-hmr',config:()=>({server:{hmr:false,ws:false}})}];
await withSkateRuntime(async ({THREE:T,level,player:p,CONST,step,server})=>{
  const {enemyAttackHits}=await server.ssrLoadModule('/src/enemies/combat.ts');
  const {HUNTER}=await server.ssrLoadModule('/src/enemies/hunter.ts');
  const dt=CONST.fixedStep,[e]=level.enemies,{group,visual:v,homePosition:home}=e,j=v.joints;
  const mesh=group.getObjectByName('Proxy'),skin=mesh.geometry.attributes.skinIndex;
  const head=mesh.skeleton.bones.indexOf(j.Club);
  const indices=Array.from({length:skin.count},(_,i)=>i).filter(i=>skin.getX(i)===head);
  const feet=['LeftAnkle','RightAnkle'].map(name=>({name,at:new T.Vector3(),down:false}));
  const dir=new T.Vector3(),cross=new T.Vector3(),tip=new T.Vector3(),at=new T.Vector3(),prev=new T.Vector3();
  const shape=new T.Box3(),size=new T.Vector3(),origin=new T.Vector3();
  const stats={poses:0,slip:0,contact:0,tipStep:0,release:0,dodge:Infinity,speed:0,reach:0};
  function place(z,x=0){
    p.pos.copy(home).addScaledVector(dir,z).addScaledVector(cross,x);
    p.prevPos.copy(p.pos);
    level.playerPos.copy(p.pos);
  }
  function reset(z=1.7,yaw=0){
    level.time=0;p.rawInput=makeInput();p.respawn(level,true);
    p.state='ride';p.grounded=true;
    p.vVel=p.invulnTimer=p.uberTimer=p.spinTimer=p.slideTimer=p.spinCd=p.slideCd=0;
    dir.set(Math.sin(yaw),0,Math.cos(yaw));cross.set(dir.z,0,-dir.x);
    group.rotation.y=yaw;v.reset();place(z);level.updateEnemies(0);
    for(const foot of feet)foot.down=false;
    v.getAttackPosition(prev);
    assert.ok(e.alive&&e.state==='watch'&&group.position.equals(home)&&!e.touchHurt);
    assert.ok(!e.signal.visible&&!e.mind.sweeping&&!e.mind.locked&&!e.mind.lost);
    assert.ok(!e.attackBox||e.attackBox.isEmpty());
  }
  function tick(n=1){
    for(let i=0;i<n;i++){
      const old=group.position.clone();
      level.time+=dt;level.updateEnemies(dt);
      stats.poses++;
      assert.ok(!e.touchHurt&&e.spinKill&&e.stompKill&&e.meleeKill&&e.slamKill);
      assert.ok(group.position.distanceTo(home)<=(e.x1-e.x0)/2+1e-6);
      stats.speed=Math.max(stats.speed,old.distanceTo(group.position)/dt);
      assert.ok(v.getAttackPosition(tip));
      stats.tipStep=Math.max(stats.tipStep,prev.distanceTo(tip));
      if(e.state==='recover'&&e.stateT===0)stats.release=Math.max(stats.release,prev.distanceTo(tip));
      prev.copy(tip);
      for(const foot of feet){
        j[foot.name].getWorldPosition(at);
        if(v.planted[foot.name]){
          if(foot.down)stats.slip=Math.max(stats.slip,at.distanceTo(foot.at));
          foot.at.copy(at);
        }
        foot.down=v.planted[foot.name];
      }
    }
  }
  function until(state,max=420){
    let count=0;
    while(e.state!==state&&count<max){tick();count++;}
    assert.equal(e.state,state,'expected '+state+' after '+count+' ticks, got '+e.state);
    return count;
  }
  const wall=(x0,x1,z)=>new T.Box3(new T.Vector3(x0,0,z),new T.Vector3(x1,2,z+.08));
  assert.equal(dt,1/60);
  assert.ok(indices.length>60);
  // Compare the actual skinned club, grip, crown and planted soles through
  // every phase. Running the presentation twice must leave the lock intact.
  for(const yaw of [0,Math.PI/4,-Math.PI/2,Math.PI]){
    for(const [windup,recovery] of [[undefined,undefined],[.25,.25],[.86,1.32]]){
      e.windup=windup;e.recovery=recovery;
      reset(1.7,yaw);tick(10);
      const upright=e.box.max.y;
      until('gather');
      const locked=e.mind.target.clone();
      place(-1.5,2);
      assert.ok(e.mind.locked&&e.signal.visible);
      const n=until('swipe');
      assert.equal(n,windup===.86?52:38);
      assert.ok(upright-e.box.max.y>.26&&feet.every(f=>f.down));
      const live=[];
      for(let i=1;i<=24;i++){
        tick();
        assert.ok(e.mind.target.equals(locked)&&Math.abs(group.rotation.y-yaw)<1e-6);
        const active=i>=8&&i<=16;
        assert.equal(e.mind.sweeping,active);
        assert.equal(e.signal.visible,i<=16);
        assert.equal(!!e.attackBox&&!e.attackBox.isEmpty(),active);
        assert.ok(feet.some(f=>f.down));
        group.updateMatrixWorld(true);
        if(!yaw){
          shape.setFromObject(mesh,true);
          assert.ok(Math.abs(shape.max.y-e.box.max.y)<1e-5&&Math.abs(shape.min.y)<1e-5);
        }
        if(!active)continue;
        live.push(i);
        const box=e.attackBox.clone();
        assert.ok(box.getCenter(at).distanceTo(tip)<1e-6&&box.min.y>.15&&box.max.y<.8);
        assert.ok(Math.abs(tip.dot(cross))<=HUNTER.halfWidth-HUNTER.radius+1e-6);
        assert.ok(Math.abs(j.RightHand.getWorldPosition(at).distanceTo(tip)-.72)<1e-6);
        stats.reach=Math.max(stats.reach,tip.dot(dir)+HUNTER.radius);
        for(const id of indices){
          mesh.getVertexPosition(id,at).applyMatrix4(mesh.matrixWorld);
          stats.contact=Math.max(stats.contact,at.distanceTo(tip)-HUNTER.radius);
        }
        // A point just inside the visible surface must connect. Empty
        // corners of its axis-aligned box cannot catch a diagonal dodge.
        shape.setFromCenterAndSize(at.copy(tip).addScaledVector(cross,.264),size.setScalar(.001));
        assert.ok(enemyAttackHits(e,shape,0,origin,level)&&origin.distanceTo(tip)<1e-6);
        at.copy(tip);at.x+=.2;at.z+=.2;
        assert.ok(!enemyAttackHits(e,shape.setFromCenterAndSize(at,size)));
        level.updateEnemies(0);
        assert.ok(e.attackBox.equals(box));
      }
      assert.deepEqual(live,[8,9,10,11,12,13,14,15,16]);
      assert.equal(e.state,'recover');
      assert.equal(until('return'),!recovery?56:recovery===.25?35:80);
      until('watch');assert.ok(group.position.distanceTo(home)<1e-6&&Math.cos(group.rotation.y-yaw)>.99999);
    }
  }
  assert.ok(stats.contact<1e-6&&stats.tipStep<.38&&stats.release<.05,JSON.stringify(stats));
  assert.ok(Math.abs(stats.reach-HUNTER.reach-HUNTER.step)<1e-6);
  e.windup=e.recovery=undefined;

  // Watch and chase never see through cover. Investigate only the last
  // visible sample, then retrace the route without seeking the hidden player.
  reset(6);level.walls.push(wall(-6,6,2));tick(60);
  assert.equal(e.state,'watch');level.walls.pop();
  until('chase');tick(14);
  const memory=e.mind.target.clone();
  level.walls.push(wall(-6,6,2));place(5,-3);tick(38);
  assert.ok(e.mind.target.equals(memory)&&group.position.z<1.43&&group.position.x===0);
  tick();assert.equal(e.state,'return');level.walls.pop();
  until('watch');assert.ok(group.position.distanceTo(home)<1e-6);
  for(const crate of [false,true]){
    reset(7);
    const obstacle=crate?wall(.05,1,1.8):wall(-1,-.05,1.8);
    if(crate)level.crates.push({box:obstacle,alive:true});
    else level.walls.push(obstacle);
    let passed=false;
    for(let i=0;i<640;i++){
      tick();assert.ok(!e.box.intersectsBox(obstacle));
      if(group.position.z>2.5)passed=true;
      if(e.state==='watch')break;
    }
    assert.ok(passed&&e.state==='watch'&&group.position.distanceTo(home)<1e-6);
    if(crate)level.crates.pop();else level.walls.pop();
  }
  reset(7);
  const floor=level.nearbyFloorY;
  level.nearbyFloorY=(x,z)=>z>=3?null:0;
  until('return');
  assert.ok(group.position.z>2&&group.position.z<2.5);
  until('watch');
  level.nearbyFloorY=floor;
  reset(4);e.x0=-2;e.x1=2;until('swipe');tick(12);
  assert.ok(group.position.z<=2&&group.position.z>1.5);
  until('return');level.walls.push(wall(-1,1,.9));tick(80);
  assert.ok(e.state==='return'&&group.position.z>1.47);
  level.walls.pop();until('watch');assert.ok(group.position.distanceTo(home)<1e-6);
  e.x0=-7;e.x1=7;
  reset();until('gather');level.walls.push(wall(-1,1,.9));until('swipe');tick(12);
  assert.ok(!e.mind.sweeping&&e.attackBox.isEmpty()&&group.position.equals(home));
  level.walls.pop();
  reset();until('swipe');tick(12);
  level.walls.push(wall(-1,1,tip.z+.31));
  shape.setFromCenterAndSize(at.copy(tip).addScaledVector(dir,.56),size.setScalar(.8));
  assert.ok(enemyAttackHits(e,shape)&&!enemyAttackHits(e,shape,0,origin,level));
  level.walls.pop();
  p.respawn(level,false);
  assert.ok(e.alive&&!e.signal.visible&&!e.mind.sweeping&&e.attackBox.isEmpty()&&e.mind.previousBox.isEmpty());

  // Twelve ticks of reaction time after lock. Use normal player inputs,
  // including the slow acceleration from standstill, at the shortest tell.
  for(const yaw of [0,Math.PI/4])for(const action of ['stand','jump',-1,1]){
    e.windup=.25;reset(1.7,yaw);
    const input=makeInput();
    for(let i=0;i<60&&!e.mind.locked;i++)step(input);
    assert.ok(e.mind.locked);
    for(let i=0;i<58&&p.state!=='dead';i++){
      const side=typeof action==='number'?action:0;
      if(i===12&&side){input.moveX=side*cross.x;input.moveY=-side*cross.z;}
      if(i===32&&action==='jump')input.jumpPressed=input.jumpHeld=true;
      if(i===35&&action==='jump'){input.jumpHeld=false;input.jumpReleased=true;}
      step(input);
      if(e.mind.sweeping&&side){
        v.getAttackPosition(tip);
        const margin=side*at.subVectors(p.pos,tip).dot(cross)-.4*(Math.abs(cross.x)+Math.abs(cross.z))-HUNTER.radius;
        stats.dodge=Math.min(stats.dodge,margin);
      }
    }
    assert.equal(p.state==='dead',action==='stand',JSON.stringify({action,yaw,stats}));
  }
  assert.ok(stats.dodge>.08&&Number.isFinite(stats.dodge),JSON.stringify(stats));
  e.windup=undefined;e.x0=-5.5;e.x1=5.5;
  reset(12);
  const run=makeInput({moveY:1});
  for(let i=0;i<140&&p.state!=='dead';i++)step(run);
  assert.equal(p.state,'dead','head-on run reaches the live club');
  for(const action of ['spin','stomp','slide']){
    reset();until('swipe');tick(12);place(group.position.z+.75);
    if(action==='spin'){p.spinTimer=.2;p.debrisSpinToken={};}
    if(action==='slide')p.slideTimer=.2;
    if(action==='stomp'){
      p.state='air';p.grounded=false;p.vVel=-12;p.airJumpUsed=true;
      p.prevPos.y=e.mind.previousBox.max.y+.08;p.pos.y=e.box.max.y-.12;
    }
    p.collide(level);
    assert.ok(!e.alive&&p.state!=='dead',action);
    if(action==='stomp')assert.ok(p.vVel>0&&!p.airJumpUsed);
  }
  assert.ok(stats.slip<1e-6&&stats.speed<=3.61,JSON.stringify(stats));
  console.log('PASS hunter',stats);
},{levelEntry,vitePlugins});
