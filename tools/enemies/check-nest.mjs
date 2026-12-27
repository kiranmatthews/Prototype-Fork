// node tools/enemies/check-nest.mjs
import assert from 'node:assert/strict';
import { makeInput, withSkateRuntime } from '../jungle-cup-harness.mjs';

const data={v:1,name:'Drone launcher',spawn:[0,.1,11],killY:-12,components:[
  {t:'platform',p:[0,-.5,0],s:[50,1,58]},
  {t:'platform',p:[0,2.5,-50],s:[46,1,18]},
  {t:'enemy',foe:'nest',p:[0,0,0],phase:.5,wake:18},
  {t:'enemy',foe:'nest',p:[0,3,-50],yaw:90,wake:18},
  {t:'gate',p:[0,3,-54]},
]};
const vitePlugins=[{name:'no-hmr',config:()=>({server:{hmr:false,ws:false}})}];
await withSkateRuntime(async({level,player:p,step,CONST,THREE:T,server})=>{
  const [e,side]=level.enemies, dt=CONST.fixedStep, j=e.visual.joints, proxy=e.group.getObjectByName('Proxy');
  const {enemyAttackHits}=await server.ssrLoadModule('/src/enemies/combat.ts');
  const pt=new T.Vector3(), size=new T.Vector3(), before=new T.Vector3(), speed=new T.Vector3(), box=new T.Box3();
  const near=(a,b,why='')=>assert.ok(Math.abs(a-b)<1e-5,why+' '+a+' vs '+b);
  const triangles=proxy.geometry.index.count/3;
  assert.ok(triangles<30000&&proxy.boundingSphere.radius>=20.5);
  const post=[], pod=[], bones=proxy.skeleton.bones, weights=proxy.geometry.attributes.skinIndex;
  for(let i=0;i<weights.count;i++){
    const part=bones[weights.getX(i)].name;
    (part==='Root'||part==='Lift'||part.endsWith('Lid')?post:pod).push(i);
  }
  function reset(){
    p.respawn(level,true);p.invulnTimer=0;
    level.enemyTargetLive=true;level.playerPos.set(0,0,11);
    for(const actor of [e,side]){
      assert.ok(actor.alive&&actor.asleep&&actor.state==='idle'&&!actor.mind.locked&&!actor.mind.blockedSpin);
      assert.ok(!actor.flungVel&&!actor.signal.visible&&(!actor.attackBox||actor.attackBox.isEmpty()));
      near(actor.visual.joints.Drone.getWorldPosition(pt).distanceTo(actor.mind.origin),0,'parked');
      near(actor.visual.joints.Drone.rotation.y,actor===side?Math.PI/2:0,'rest yaw');
    }
  }
  function tick(n=1){
    for(let i=0;i<n;i++){level.time+=dt;level.updateEnemies(dt);}
  }
  function contact(x,y,z){
    p.pos.set(x,y,z);p.prevPos.copy(p.pos);p.spinTimer=.2;p.collide(level);
  }
  function checkPose(){
    e.group.updateMatrixWorld(true);
    assert.ok(e.group.position.equals(e.homePosition)&&e.spinKill&&e.meleeKill&&e.stompKill&&e.slamKill&&!e.touchHurt);
    assert.equal(level.projectiles.length,0);
    near(j.Drone.getWorldPosition(pt).distanceTo(e.mind.origin),0,'pod socket');
    near(j.Drone.rotation.y,e.mind.pathDirection,'bearing');
    box.makeEmpty();
    for(const i of post)box.expandByPoint(proxy.getVertexPosition(i,pt));
    near(box.min.y,0,'base');
    near(box.max.y,e.box.max.y,'stomp plane');
    for(const i of pod)assert.ok(proxy.getVertexPosition(i,pt).y>0,'rotor clipped floor');
    assert.equal(e.signal.visible,['orbit','lock','dive'].includes(e.state));
    if(e.state==='dive'){
      near(e.attackBox.getCenter(pt).distanceTo(e.mind.origin),0,'contact centre');
      near(e.attackBox.getSize(size).x,.68);
    }else assert.ok(!e.attackBox||e.attackBox.isEmpty());
  }

  // Real player input. The marked spot stays fixed on a dodge. A fresh
  // spin started on the very contact tick gets priority over damage.
  const events={};
  for(const path of ['idle','left','right','jump','spin','last','run']){
    reset();
    const input=makeInput(), mark=new T.Vector3();
    let cleared=false;
    for(let t=1;t<=214;t++){
      const lag=t-147;
      input.moveY=path==='run'?1:0;
      input.moveX=lag>=8?(path==='left'?-1:path==='right'?1:0):0;
      input.jumpPressed=input.jumpHeld=path==='jump'&&lag===23;
      input.jumpReleased=path==='jump'&&lag===24;
      input.spinPressed=input.spinHeld=path==='spin'&&lag===31||path==='last'&&lag===42;
      const prev=e.state;
      before.copy(e.mind.origin);speed.copy(e.mind.velocity);
      step(input);
      assert.ok(e.alive&&!p.points&&!p.comboPoints,'scored a pod');
      if(path==='idle'){
        events[e.state]??=t;
        checkPose();
        if(prev==='pursue'||prev==='orbit'){
          assert.ok(before.distanceTo(e.mind.origin)<=8.5*dt+1e-6);
          assert.ok(speed.distanceTo(e.mind.velocity)<=38*dt+1e-6);
        }
        if(t===108)assert.ok(e.mind.origin.x>.8);
        if(t===147)assert.ok(e.mind.origin.x< -1.4);
        if(t===180){
          const at=e.mind.origin.clone(), warning=e.mind.warning;
          level.updateEnemies(0);checkPose();
          near(warning,e.mind.warning);near(at.distanceTo(e.mind.origin),0);
          for(const [x,hit] of [[.32,true],[.33,false]]){
            box.setFromCenterAndSize(pt.copy(at).add(size.set(x,0,.1)),size.setScalar(.001));
            assert.equal(enemyAttackHits(e,box),hit,'rounded pod');
          }
        }
      }
      if(t===147)mark.copy(e.mind.target);
      if(e.mind.locked)assert.ok(mark.equals(e.mind.target),'reacquired after lock');
      if(path==='spin'||path==='last'){
        if(e.state==='recover'){
          assert.equal(t,path==='spin'?186:189);
          assert.ok(!e.signal.visible&&e.attackBox.isEmpty()&&e.mind.blockedSpin===p.debrisSpinToken);
          contact(0,0,1.4);
          assert.ok(e.alive&&!p.points,'lingering swing defeated launcher');
          p.debrisSpinToken={};contact(0,0,1.4);
          assert.ok(!e.alive&&p.points===CONST.ptsEnemy);
          cleared=true;
          break;
        }
      }
      if(p.state==='dead'){assert.equal(t,189);break;}
    }
    assert.equal(p.state==='dead',path==='idle',path);
    assert.equal(cleared,path==='spin'||path==='last');
  }
  assert.deepEqual(events,{hatch:1,pursue:31,orbit:108,lock:147,dive:170,recover:189});

  // Exercise a complete reload, alternate banks, moving aim and a raised side lane.
  reset();tick(194);checkPose();near(e.mind.origin.y,.44);
  tick(84);assert.equal(e.state,'recover');checkPose();
  tick(2);assert.equal(e.state,'hatch');tick(146);assert.ok(e.mind.locked&&e.mind.origin.x>1.4);
  reset();level.playerPos.set(11,3,-50);tick(170);
  assert.equal(side.state,'dive');near(side.mind.target.y,3);
  near(side.visual.joints.Drone.getWorldPosition(pt).distanceTo(side.mind.origin),0);
  reset();tick(64);level.playerPos.x=3;tick(64);
  assert.ok(e.mind.origin.x>3&&e.mind.target.x===3,'failed to turn in pursuit');
  level.enemyTargetLive=false;tick(100);assert.equal(e.state,'idle');
  for(const pace of [9,12,23]){
    reset();
    for(let i=0;i<220;i++){
      level.playerPos.z=17.9-pace*i*dt;tick();
      assert.ok(!e.attackBox||e.attackBox.isEmpty(),'late hit at '+pace);
    }
    assert.equal(e.state,'idle');
  }
  reset();level.playerPos.z=-8;tick(220);assert.equal(e.state,'idle');
  level.playerPos.z=11;tick(70);level.playerPos.z=20;tick();assert.equal(e.state,'recover');

  // Solid at acquisition, in pursuit, newly across a lock and mid-dive.
  const wall=z=>new T.Box3(new T.Vector3(-5,0,z),new T.Vector3(5,4,z+.02));
  for(const t of [0,55,149,180]){
    reset();tick(t);level.walls.push(wall(t<100?6:10.5));tick(t===0?125:t===55?40:1);
    level.walls.pop();
    assert.equal(e.state,t?'recover':'idle');
    assert.ok(!e.signal.visible&&e.attackBox.isEmpty());
  }
  // The forward path is clear but a rotor tip would enter the wall.
  reset();tick(68);
  const wing=e.mind.origin;
  level.walls.push(new T.Box3(new T.Vector3(wing.x+.68,1,wing.z),new T.Vector3(wing.x+.9,3,wing.z+.26)));
  tick();level.walls.pop();assert.equal(e.state,'recover');
  assert.ok(j.LeftRotor.scale.x>.95,'snapped shut on impact');
  tick(8);assert.ok(j.LeftRotor.scale.x<.25,'failed to fold');
  reset();tick(170);
  const raised=new T.Mesh(new T.BoxGeometry(5,3,.1),new T.MeshBasicMaterial());
  raised.position.set(0,1.5,10);raised.updateMatrixWorld(true);
  level.groundMeshes.push(raised);tick();level.groundMeshes.pop();
  raised.geometry.dispose();raised.material.dispose();
  assert.ok(e.state==='recover'&&e.attackBox.isEmpty(),'raised deck between lock and impact');
  reset();tick(175);
  const crate={alive:true,box:new T.Box3(),mesh:new T.Group(),fallVel:10};
  crate.mesh.userData.groundBaseY=0;
  crate.mesh.position.copy(e.mind.origin).y+=.84;
  crate.box.setFromCenterAndSize(crate.mesh.position,size.setScalar(.96));
  level.crates.push(crate);level.update(dt);level.crates.pop();
  assert.ok(e.state==='recover'&&e.attackBox.isEmpty()&&!e.signal.visible,'settling cover');

  reset();tick(70);
  const at=e.mind.origin.clone();
  level.walls.push(wall(at.z+.5));contact(at.x,at.y-.4,at.z+1);
  assert.equal(e.state,'pursue','through-wall spin');level.walls.pop();
  contact(at.x,at.y-.4,at.z+1);
  assert.ok(e.alive&&e.state==='recover'&&!p.points,'air spin');
  reset();tick(175);contact(0,0,1.4);
  assert.ok(!e.alive&&e.flungVel&&e.attackBox.isEmpty()&&!e.signal.visible&&p.points===CONST.ptsEnemy);
  near(j.Drone.position.y,.77,'flung with live drone');
  reset();tick(150);p.pos.set(0,e.box.max.y-.02,0);p.prevPos.copy(p.pos).y+=.13;
  p.vVel=-6;p.state='air';p.grounded=false;p.collide(level);
  assert.ok(!e.alive&&p.vVel>0&&p.comboPoints===CONST.ptsEnemy&&!e.signal.visible,'stomp during lock');
  reset();
  console.log('PASS drone launcher, ticks 108 orbit / 147 lock / 170 dive / 189 contact, both sidesteps, jump, spin, run, cover, reset, '+triangles+' triangles');
},{levelEntry:{id:'check-nest',name:data.name,data},vitePlugins});
