// node tools/enemies/check-heavy.mjs
import assert from 'node:assert/strict';
import { makeInput, withSkateRuntime } from '../jungle-cup-harness.mjs';

const levelEntry={id:'heavy-test',name:'Two-stage heavy',data:{
  v:1,name:'Two-stage heavy',spawn:[0,.1,12],killY:-12,components:[
    {t:'platform',p:[0,-.5,0],s:[26,1,52]},
    {t:'enemy',foe:'heavy',p:[0,0,0]},
    {t:'gate',p:[0,0,-24]},
  ]}};
const vitePlugins=[{name:'no-hmr',config:()=>({server:{hmr:false,ws:false},optimizeDeps:{noDiscovery:true}})}];
await withSkateRuntime(async({THREE:T,level,server,step,CONST,TUNING,player:p})=>{
  const {ENEMY_ROSTER:{heavy:{size:[w,h]}}}=await server.ssrLoadModule('/src/enemies/catalog.ts');
  const {enemyAttackHits,enemyHurtBox}=await server.ssrLoadModule('/src/enemies/combat.ts');
  const {HEAVY}=await server.ssrLoadModule('/src/enemies/heavy.ts');
  const [e]=level.enemies,{group,visual:v}=e,j=v.joints,dt=CONST.fixedStep;
  const mesh=group.getObjectByName('Proxy'),at=new T.Vector3(),bounds=new T.Box3();
  const forward=new T.Vector3(),lateral=new T.Vector3(),hurt=new T.Box3();
  assert.equal(dt,1/60);
  function place(z,x=0){
    p.pos.copy(group.position).addScaledVector(forward,z).addScaledVector(lateral,x);
    p.prevPos.copy(p.pos);
    level.playerPos.copy(p.pos);
  }
  function tick(n=1){
    for(let i=0;i<n;i++){level.time+=dt;level.updateEnemies(dt);}
  }
  function reset(z=1.5,yaw=0,x=0){
    level.time=0;p.rawInput=makeInput();p.respawn(level,true);
    p.state='ride';p.grounded=true;
    p.invulnTimer=p.uberTimer=p.spinTimer=p.spinCd=p.slideTimer=p.vVel=p.speed=0;
    forward.set(Math.sin(yaw),0,Math.cos(yaw));
    lateral.set(forward.z,0,-forward.x);
    place(z,x);
    assert.ok(e.alive&&e.touchHurt&&e.stompKill&&!e.spinKill&&!e.meleeKill&&!e.slamKill);
    assert.ok(e.state==='watch'&&!e.mind.volley&&!e.mind.blockedSpin&&!e.mind.sweeping&&!e.mind.locked);
    assert.ok(e.mind.previousBox.isEmpty()&&!e.signal.visible&&(!e.attackBox||e.attackBox.isEmpty()));
  }

  const sides=['Left','Right'],ankles=sides.map(side=>({joint:j[side+'Ankle'],last:new T.Vector3(),planted:false}));
  let poses=0,slip=0,socket=0,deck=0,crown=0,motion=0;
  const box=new T.Box3(),roof=new T.Box3(),point=new T.Vector3(),last=[new T.Vector3(),new T.Vector3()];
  function sample(first=false){
    poses++;
    group.updateMatrixWorld(true);
    let planted=0;
    for(const foot of ankles){
      const down=v.planted[foot.joint.name];
      if(down){
        planted++;
        foot.joint.getWorldPosition(at);
        slip=Math.max(slip,Math.abs(at.y-h*.06),!first&&foot.planted?at.distanceTo(foot.last):0);
        foot.last.copy(at);
      }
      foot.planted=down;
    }
    assert.ok(planted>0);
    for(const [k,side] of sides.entries()){
      v.getAttackPosition(at,side);
      if(!first)motion=Math.max(motion,at.distanceTo(last[k]));
      last[k].copy(at);
      const volume=k?e.attackBox:e.mind.otherHand;
      if(!volume||volume.isEmpty())continue;
      assert.equal(planted,2);
      const mark=k?e.mind.target:e.mind.origin;
      socket=Math.max(socket,at.distanceTo(volume.getCenter(point)),
        at.distanceTo(point.copy(mark).setY(HEAVY.halfHeight)),Math.abs(volume.min.y));
    }
    // Read the weighted vertices themselves. An ankle can be planted
    // correctly while a bent shin clips the ground.
    roof.makeEmpty();bounds.makeEmpty();
    for(let i=0;i<mesh.geometry.attributes.position.count;i++){
      mesh.getVertexPosition(i,at).applyMatrix4(mesh.matrixWorld);
      bounds.expandByPoint(at);
      if(Math.abs(at.y-h)<1e-5)roof.expandByPoint(at);
    }
    deck=Math.max(deck,Math.abs(bounds.min.y));
    if(e.stompKill)crown=Math.max(crown,Math.abs(bounds.max.y-h),roof.max.distanceTo(e.box.max),
      Math.abs(roof.min.x+w/2),Math.abs(roof.min.z+w/2));
    if(e.spinKill){
      j.Core.getWorldPosition(point);
      assert.ok(e.mind.targetBox.getCenter(at).distanceTo(point)<1e-6&&e.mind.targetBox.max.y<1.03);
    }
  }
  function descend(z=0){
    place(z);
    p.state='air';p.grounded=false;p.vVel=-14;p.airJumpUsed=true;
    p.prevPos.y=e.box.max.y+.1;
    p.pos.y=e.box.max.y-.13;
    p.collide(level);
  }
  function stomp(z=0){
    const score=p.points,bank=p.comboPoints;
    p.spinTimer=.2;p.debrisSpinToken={};descend(z);
    assert.ok(e.alive&&e.state==='crack'&&e.mind.volley===1);
    assert.ok(!e.stompKill&&!e.spinKill&&!e.touchHurt&&!e.signal.visible&&!e.mind.sweeping);
    assert.ok(e.mind.otherHand.isEmpty()&&(!e.attackBox||e.attackBox.isEmpty()));
    assert.ok(p.state==='air'&&!p.airJumpUsed&&p.vVel===TUNING.crateBounce&&p.pos.y===h+.02);
    assert.equal(p.points,score);assert.equal(p.comboPoints,bank);
    assert.equal(e.mind.blockedSpin,p.debrisSpinToken);
  }
  function begin(broken){
    for(let k=0;e.state!=='hoist';k++){
      assert.ok(k<220,'failed to hoist from '+e.state);
      tick();sample(k===0);
    }
    for(let k=0;k<12;k++){tick();sample();}
    assert.ok(e.mind.locked&&e.signal.visible);
    assert.equal(!!e.mind.volley,broken);
  }
  // Turn on both feet, lock and miss after the player cuts behind.
  // Check each live beat and each marker, including a stationary sample.
  for(const [yaw,windup,recovery] of [[0,undefined,undefined],[Math.PI/4,.25,.25],[-Math.PI/2,1.2,1.8],[Math.PI,.9,1.4]]){
    e.windup=windup;e.recovery=recovery;reset(1.5,yaw);
    for(const broken of [false,true]){
      begin(broken);
      const m=e.mind,bearing=group.rotation.y,marks=[m.origin.clone(),m.target.clone()];
      place(-2,1);
      const start=Math.round(Math.max(.8,windup??0)*60)-12;
      const late=broken?18:0;
      for(let k=1;k<=start+30+late;k++){
        tick();sample();
        const n=k-start,left=n>=12&&n<=21,right=n>=12+late&&n<=21+late;
        assert.ok(m.origin.equals(marks[0])&&m.target.equals(marks[1])&&group.rotation.y===bearing);
        assert.equal(m.sweeping,left||right);
        assert.equal(!m.otherHand.isEmpty(),left);
        assert.equal(!!e.attackBox&&!e.attackBox.isEmpty(),right);
        assert.equal(e.signal.visible,n<=21+late);
        if(e.signal.visible){
          const {geometry:g,position:p}=e.signal.mesh;
          const signal=g.attributes.position;
          assert.ok(g.drawRange.count<=signal.count);
          let used=[false,false];
          for(let i=0;i<g.drawRange.count;i+=6){
            at.fromBufferAttribute(signal,i).add(p).setY(0);
            const which=Number(at.distanceTo(marks[1])<at.distanceTo(marks[0]));
            assert.ok(at.distanceTo(marks[which])<=HEAVY.radius+1e-5);
            used[which]=true;
          }
          assert.deepEqual(used,[n<=21,n<=21+late]);
        }
        if(left||right){
          const mark=marks[left?0:1];
          hurt.setFromCenterAndSize(at.copy(mark).setY(.46),point.setScalar(.8));
          assert.ok(enemyAttackHits(e,hurt,2.25,point,level));
          hurt.translate(at.set(0,.56,0));
          assert.ok(!enemyAttackHits(e,hurt,2.25,point,level),'caught a clean jump');
          box.copy(left?m.otherHand:e.attackBox);level.updateEnemies(0);
          assert.ok(box.equals(left?m.otherHand:e.attackBox),'stopped clock changed a planted hand');
        }
      }
      assert.equal(e.state,'recover');
      const rest=Math.ceil(Math.max(.62,recovery??1.15)*60-1e-6);
      for(let k=1;k<rest;k++){tick();sample();assert.equal(e.state,'recover');}
      tick();assert.equal(e.state,'watch');
      if(!broken){stomp();place(1.5);}
    }
  }
  e.windup=e.recovery=undefined;
  assert.ok(slip<1e-6&&deck<1e-5&&socket<1e-6&&crown<1e-5&&motion<.28,
    JSON.stringify({slip,deck,socket,crown,motion}));

  // A valid landing interrupts even the live hands. Front, rear and
  // high spins must hit the exposed hub with a genuinely fresh token.
  for(const interruption of [0,15,49,55,61,70,88,140]){
    reset();tick(interruption);
    place(1.3);
    const live=e.mind.sweeping;
    p.debrisSpinToken={};p.spinTimer=.2;p.collide(level);
    assert.ok(e.alive&&e.mind.blockedSpin===p.debrisSpinToken);
    assert.equal(p.state==='dead',live);
    if(live){reset();tick(interruption);}
    sample(true);stomp(w/2+.419);
    const stale=p.debrisSpinToken;
    place(1.25);p.state='ride';p.grounded=true;
    for(let k=1;k<=37;k++){
      tick();sample();
      assert.equal(e.spinKill,k>=30);
      assert.equal(e.state,k>=30?'expose':'crack');
      p.collide(level);
      assert.ok(e.alive&&p.state!=='dead'&&!p.points&&!p.comboPoints);
      assert.equal(e.mind.blockedSpin,stale);
    }
    assert.ok(!level.killEnemy(e)&&!level.killEnemy(e,undefined,stale));
    assert.ok(!level.killEnemy(e,undefined,{},{}));
    p.spinTimer=0;
    descend();assert.ok(e.alive&&p.vVel<0&&p.airJumpUsed,'accepted a second stomp');
    p.state='ride';p.grounded=true;
    for(const mode of ['slide','invincible','high']){
      place(.8);
      p.slideTimer=mode==='slide'?.2:0;
      p.uberTimer=mode==='invincible'?1:0;
      p.spinTimer=mode==='high'?.2:0;
      p.debrisSpinToken={};
      if(mode==='high'){p.state='air';p.grounded=false;p.pos.y=1.25;p.prevPos.copy(p.pos);}
      p.collide(level);
      assert.ok(e.alive&&p.state!=='dead'&&!p.points&&!p.comboPoints,mode);
    }
    p.state='ride';p.grounded=true;p.vVel=0;
    place(interruption%2?1.4:-1.4);
    p.debrisSpinToken={};p.spinTimer=.2;p.collide(level);
    assert.ok(!e.alive&&e.flungVel&&!e.signal.visible&&e.mind.targetBox.isEmpty());
    p.collide(level);assert.equal(p.points,CONST.ptsEnemy);
  }
  reset();descend(w/2+.421);assert.equal(e.state,'watch');
  reset();place(.75);p.collide(level);assert.equal(p.state,'dead');
  reset();tick(60);
  assert.equal(e.state,'pound');
  // Keep one weight clear, put cover on the other's approach.
  level.walls.push(new T.Box3(new T.Vector3(.08,0,.72),new T.Vector3(.48,1.4,.74)));
  tick();
  assert.ok(e.attackBox&&!e.attackBox.isEmpty()&&e.mind.otherHand.isEmpty());
  for(const sign of [-1,1]){
    place(HEAVY.reach,sign*.80);
    enemyHurtBox(hurt,box.setFromCenterAndSize(at.copy(p.pos).setY(.46),point.set(1,.92,1)));
    assert.equal(enemyAttackHits(e,hurt,2.25,undefined,level),sign<0);
  }
  level.walls.pop();
  // Cover beyond the centre of the unblocked hand. The attack cannot
  // reach around a wall with the last few centimetres of its radius.
  level.walls.push(new T.Box3(new T.Vector3(-1.1,0,1.77),new T.Vector3(0,1.5,1.78)));
  place(2,-.46);enemyHurtBox(hurt,box.setFromCenterAndSize(at.copy(p.pos).setY(.46),point.set(1,.92,1)));
  assert.ok(enemyAttackHits(e,hurt)&&!enemyAttackHits(e,hurt,2.25,undefined,level));
  level.walls.pop();
  p.respawn(level,false);
  assert.ok(e.stompKill&&!e.mind.sweeping&&!e.mind.volley&&e.mind.previousBox.isEmpty()&&!e.signal.visible);
  reset();stomp();tick(30+99+1+48+30);
  assert.ok(e.mind.sweeping&&e.signal.visible&&e.mind.otherHand.isEmpty()&&!e.attackBox.isEmpty());
  p.respawn(level,false);
  assert.ok(e.stompKill&&!e.mind.volley&&!e.mind.blockedSpin&&!e.signal.visible&&e.attackBox.isEmpty());

  // Continuous on-foot input from rest. Sweep the press in one-tick
  // steps. A short tap must buy a landing, a safe return and time to
  // spin on foot. Holding a previous attack never pays for both hits.
  let windows=0,apex=0;
  for(let press=70;press<=82;press++){
    reset(12);
    const input=makeInput({moveY:1});
    let landed=-1;
    for(let k=0;k<180&&e.alive;k++){
      input.jumpPressed=k===press;
      input.jumpHeld=k>=press&&k<press+2;
      input.jumpReleased=k===press+2;
      if(landed>=0){
        input.moveY=p.pos.z<-.25?-1:p.pos.z>.25?1:0;
        input.spinHeld=input.spinPressed=k===landed+60;
      }
      step(input);
      if(!e.mind.volley)apex=Math.max(apex,p.pos.y);
      if(e.mind.volley&&landed<0){
        landed=k;
        assert.equal(p.vVel,TUNING.crateBounce);
        assert.ok(!p.points&&!p.comboPoints&&e.alive);
      }
      assert.notEqual(p.state,'dead','failed jump at '+press);
    }
    assert.ok(landed>=0&&!e.alive&&p.grounded&&p.points===CONST.ptsEnemy,'failed exchange at '+press);
    windows++;
  }
  for(const x of [-3,3]){
    reset(12,0,x);
    const input=makeInput({moveY:1});
    for(let k=0;k<165&&p.pos.z>-6;k++)step(input);
    assert.ok(e.alive&&e.stompKill&&!p.points&&p.pos.z<-6&&p.state!=='dead');
  }
  const triangles=mesh.geometry.index.count/3;
  assert.ok(triangles<30000&&apex>h&&apex<2.2);
  console.log('PASS heavy',{triangles,poses,slip,deck,crown,socket,motion,windows,apex});
},{levelEntry,vitePlugins});
