// node tools/enemies/check-antiAir.mjs
import assert from 'node:assert/strict';
import {makeInput,withSkateRuntime} from '../jungle-cup-harness.mjs';

const lane=(x,y,options={})=>({t:'enemy',foe:'antiAir',p:[x,y,0],...options});
const data={v:1,name:'Jump interceptor',spawn:[0,.1,10],killY:-12,components:[
  {t:'platform',p:[0,-.5,0],s:[44,1,48]},
  lane(0,0),lane(14,0,{yaw:90}),lane(-14,3.8,{aloft:true,wake:6,phase:.75}),
  {t:'gate',p:[0,0,-19]},
]};
const vitePlugins=[{name:'no-hmr',config:()=>({server:{hmr:false,ws:false}})}];
await withSkateRuntime(async({THREE:T,level,server,player:p,step,CONST,TUNING})=>{
  const {crossesEnemyTop,enemyBodyHits,enemyHurtBox}=await server.ssrLoadModule('/src/enemies/combat.ts');
  const {SKY_SIGHT,SKY_BOARD_SIGHT}=await server.ssrLoadModule('/src/enemies/antiAir.ts');
  const [cross,side,asleep]=level.enemies,dt=CONST.fixedStep,feet=level.playerPos;
  const mesh=cross.group.getObjectByName('Proxy'),triangles=mesh.geometry.index.count/3;
  const j=cross.visual.joints;
  const near=(a,b,label)=>assert.ok(Math.abs(a-b)<1e-6,label+' '+a+' vs '+b);
  assert.equal(dt,1/60);
  assert.equal(cross.axis,'x');assert.equal(side.axis,'z');
  assert.ok(triangles<=30000&&j.LeftWrist.parent===j.LeftElbow&&j.RightFin.parent===j.RightWrist);
  assert.ok(mesh.isSkinnedMesh&&j.Root.scale.equals(new T.Vector3(1,1,1)));
  const {skinWeight,skinIndex}=mesh.geometry.attributes;
  for(let i=0;i<skinWeight.count;i++){
    assert.equal(skinWeight.getX(i),1);
    assert.ok(skinIndex.getX(i)<mesh.skeleton.bones.length);
  }
  function reset(e=cross){
    level.enemyTargetLive=true;
    feet.copy(e.homePosition);
    level.reset(true);
    assert.equal(e.state,'perch');
    assert.ok(e.alive&&!e.touchHurt&&!e.mind.locked&&e.mind.previousBox.isEmpty());
  }
  function tick(n=1){
    for(let i=0;i<n;i++){level.time+=dt;level.updateEnemies(dt);}
  }
  function rise(e=cross){
    feet.copy(e.homePosition).setY(0);
    tick();
    for(let i=0;i<4;i++){feet.y+=.18;tick();}
    assert.equal(e.state,'lock');
  }
  const pose=e=>[...e.group.position,...e.group.quaternion,
    ...e.visual.skeleton.bones.flatMap(b=>[...b.position,...b.quaternion,...b.scale])];
  const height=cross.box.min.y,top=cross.box.max.y;
  near(height,3.1,'default height');
  near(asleep.group.position.y,3.8,'authored height');
  near(asleep.stateT,.75,'authored phase');
  const snooze=pose(asleep);
  tick(50);
  assert.ok(asleep.asleep);
  assert.deepEqual(pose(asleep),snooze);
  feet.copy(asleep.homePosition);level.enemyTargetLive=false;
  tick(3);assert.ok(asleep.asleep);
  level.enemyTargetLive=true;tick();
  assert.ok(!asleep.asleep&&!asleep.touchHurt);

  // Check both directions and both axes at every pose, including a hard
  // reversal by the target. No secondary attack on the braking half-turn.
  const point=new T.Vector3(),bounds=new T.Box3(),hurt=new T.Box3();
  const half=CONST.playerHalf,size=new T.Vector3(2*half.x,2*half.y,2*half.z);
  function hits(e,at){
    hurt.setFromCenterAndSize(point.copy(at).setY(at.y+half.y),size);
    return enemyBodyHits(e,enemyHurtBox(hurt,hurt));
  }
  let stretch=1,squash=1,span=0,fold=Infinity,arc=0,cuts=0;
  for(const e of [cross,side]){
    const k=e.axis,c=k==='x'?'z':'x',g=e.group,r=e.visual.joints;
    reset(e);
    for(const direction of [1,-1]){
      rise(e);
      const m=e.mind,origin=m.origin.clone(),target=m.target.clone(),steps=[];
      assert.equal(e.dir,direction);
      feet[k]=e.x1+1.55;feet.y=2.77;
      for(let n=0;n<150;n++){
        const state=e.state,last=g.position.clone();
        const old=e.visual.skeleton.bones.map(b=>b.quaternion.clone());
        tick();
        if(e.state!==state)steps.push([n+1,e.state]);
        assert.ok(m.origin.equals(origin)&&m.target.equals(target),'retargeted');
        assert.equal(e.touchHurt,e.state==='cut');
        assert.ok(e.spinKill&&e.stompKill&&!e.meleeKill&&!e.slamKill);
        assert.ok(!hits(e,feet),'bypass clipped');
        assert.ok(!hits(e,g.position.clone().setY(0)),'deck clipped');
        assert.ok(g.position.distanceTo(last)<=e.speed*dt+1e-6,'skipped ahead');
        assert.ok((g.position[k]-last[k])*direction>=-1e-6,'turned back');
        near(g.position[c],e.cross,'lane drift');
        e.visual.skeleton.bones.forEach((b,i)=>arc=Math.max(arc,b.quaternion.angleTo(old[i])));
        g.updateMatrixWorld(true);
        bounds.setFromObject(g.getObjectByName('Proxy'),true);
        near(bounds.min.y,height,'underwing');
        near(bounds.max.y,top,'landing plate');
        assert.ok(m.targetBox.containsBox(bounds),'unreachable wing tip');
        near(r.Back.getWorldQuaternion(new T.Quaternion()).angleTo(new T.Quaternion()),0,'pad rotated');
        assert.ok(r.Root.scale.equals(g.scale)&&g.scale.y===1);
        stretch=Math.max(stretch,r.Core.scale.z);squash=Math.min(squash,r.Core.scale.z);
        span=Math.max(span,bounds.max[c]-bounds.min[c]);fold=Math.min(fold,bounds.max[c]-bounds.min[c]);
        if(e.state==='cut'){
          cuts++;
          const at=g.position.clone().setY(2.6);
          at[c]=m.contactBox.max[c]+half.x-.101;
          assert.ok(hits(e,at),'lost side graze');
          at[c]+=.002;
          assert.ok(!hits(e,at),'hit with harmless vane');
          // The keel is round. Preserve a shallow miss in the corner
          // under the plate even though the enclosing boxes overlap.
          const corner=g.position.clone().setY(m.contactBox.min.y-2*half.y+.1);
          for(const axis of [k,c])corner[axis]=m.contactBox.max[axis]+half.x-.12;
          assert.ok(!hits(e,corner)&&hurt.intersectsBox(m.contactBox),'empty underside corner');
          const a=last.setY(top+.1),b=g.position.clone().setY(top-.25);
          a[c]=b[c]=e.box.max[c]+.419;
          assert.ok(crossesEnemyTop(e,a,b)&&!crossesEnemyTop(e,b,a));
          a[c]+=.002;b[c]+=.002;
          assert.ok(!crossesEnemyTop(e,a,b),'missed stomp accepted');
        }
        if(e.state==='perch')break;
      }
      assert.deepEqual(steps.map(s=>s[1]),['cut','brake','perch']);
      assert.equal(steps[0][0],19);
      assert.ok(g.position.equals(target));
      near(r.Core.scale.z,1,'unsettled spring');
      tick(40);assert.equal(e.state,'perch');
    }
  }
  assert.ok(stretch>1.1&&squash<.9&&span>2.4&&fold<1.9&&arc<.35,'stroke '+[stretch,squash,span,fold,arc]);

  reset();rise();tick(24);
  const paused=pose(cross);
  level.updateEnemies(0);
  assert.deepEqual(pose(cross),paused);
  reset();rise();tick(24);
  assert.deepEqual(pose(cross),paused,'checkpoint replay');
  level.enemyTargetLive=false;tick();
  assert.ok(!cross.touchHurt&&!cross.mind.locked);
  reset();level.enemyTargetLive=false;
  for(let i=0;i<16;i++){feet.y+=.15;tick();}
  assert.equal(cross.state,'perch');
  level.enemyTargetLive=true;tick(60);
  assert.equal(cross.state,'perch','attacked a stationary elevated observer');
  // A player already at jump height can enter the lane. The first attack
  // consumes this jump even if they turn back through the field of view.
  reset();feet.set(0,2.35,7);
  for(let i=0;i<20;i++){feet.z-=.15;tick();}
  assert.equal(cross.state,'lock');
  tick(110);
  for(let i=0;i<20;i++){feet.z-=.15;tick();}
  assert.equal(cross.state,'perch');
  // A low screen occludes the player but leaves the flight path clear.
  const screen=new T.Box3(new T.Vector3(-.55,0,-1),new T.Vector3(-.5,3,1));
  reset();level.walls.push(screen);
  for(let i=0;i<7;i++){feet.y+=.15;tick();}
  assert.equal(cross.state,'perch','saw a jump through cover');
  level.walls.pop();
  const post=new T.Box3(new T.Vector3(1.9,3.24,.4),new T.Vector3(1.95,3.4,.45));
  reset();level.walls.push(post);
  for(let i=0;i<14;i++){feet.y+=.17;tick();}
  assert.equal(cross.state,'perch','did not see a thin post on the route');
  level.walls.pop();
  for(const phase of [8,21]){
    reset();rise();tick(phase);
    level.crates.push({alive:true,box:post});
    for(let i=0;i<130;i++){
      tick();
      assert.ok(!post.intersectsBox(cross.box));
    }
    level.crates.pop();
    assert.equal(cross.state,'perch');
  }
  cross.windup=.7;cross.recovery=1.2;
  reset();rise();tick(41);assert.equal(cross.state,'lock');
  tick();assert.equal(cross.state,'cut');
  tick(36);assert.equal(cross.state,'brake');
  tick(71);assert.equal(cross.state,'brake');
  tick();assert.equal(cross.state,'perch');
  cross.windup=cross.recovery=undefined;

  // Flight height can be authored independently of the support. A floor
  // at 0 m should rearm the same 2.6 m perch on consecutive landings.
  const oldBase=asleep.homePosition.y;
  asleep.homePosition.y=2.6;
  reset(asleep);
  feet.set(-14,0,0);level.enemyTargetGrounded=true;
  tick();
  for(let i=0;i<2;i++){
    assert.equal(asleep.state,'perch');
    assert.ok(!asleep.mind.spent);
    level.enemyTargetGrounded=false;
    for(let n=0;n<8;n++){feet.y+=.16;tick();}
    assert.equal(asleep.state,'lock');
    feet.y=0;level.enemyTargetGrounded=true;
    tick(145);
  }
  asleep.homePosition.y=1.3;
  reset(asleep);
  feet.set(-14,0,6);
  for(let n=0;n<35;n++){feet.z-=.15;tick();}
  assert.equal(asleep.state,'perch','a high floor triggered a low authored lane');
  asleep.homePosition.y=oldBase;
  level.enemyTargetGrounded=undefined;

  // Real controller timing, including the one-tick delay between publishing
  // a new enemy pose and the next player contact pass.
  function start(x,z){
    p.rawInput=makeInput();
    p.respawn(level,true,false,{position:new T.Vector3(x,.1,z),heading:new T.Vector3(0,0,-1)});
    p.invulnTimer=0;
  }
  start(-2.58,5);
  let head=0;
  for(let n=0;n<94;n++){
    step(makeInput({moveY:1}));
    assert.equal(cross.state,'perch');
    assert.ok(p.grounded&&cross.alive);
    p.group.updateMatrixWorld(true);
    p.riderG.traverseVisible(o=>{
      if(!o.isMesh||o.material.opacity===0)return;
      for(let i=0;i<o.geometry.attributes.position.count;i++)
        head=Math.max(head,o.getVertexPosition(i,point).applyMatrix4(o.matrixWorld).y);
    });
  }
  assert.ok(head>2.5&&height-head>.1&&p.pos.z< -2,'running headroom '+head);
  function jump(e,{hold=25,spin=-1,dx=0,depth=0,run=false,crouch=false}={}){
    const across=e.axis==='x';
    start(e.homePosition.x+(across?dx:depth),across?depth:dx);
    let lock=-1,cut=-1,apex=0;
    for(let i=0;i<hold+64;i++){
      const t=i-hold;
      step(makeInput({moveY:run&&across?1:0,moveX:run&&!across?-1:0,
        grabHeld:crouch&&i<hold,jumpPressed:i===0,jumpHeld:t<0,jumpReleased:t===0,
        spinPressed:spin>=0&&t===spin,spinHeld:spin>=0&&t>=spin&&t<spin+3}));
      if(e.state==='lock'&&lock<0)lock=t;
      if(e.state==='cut'&&cut<0)cut=t;
      apex=Math.max(apex,p.pos.y);
      if(!e.alive||p.state==='dead'){
        const result=e.alive?'hit':e.mind.bowling?'spin':'stomp';
        if(result==='stomp')assert.ok(!p.airJumpUsed&&p.vVel===TUNING.crateBounce);
        return {result,lock,cut,t,apex};
      }
    }
    return {result:'safe',lock,cut,apex};
  }
  for(const e of [cross,side]){
    const full=jump(e),tap=jump(e,{hold:1});
    assert.equal(full.result,'hit');
    assert.ok(full.lock>0&&full.cut-full.lock===19&&full.t-full.lock>=21);
    assert.ok(tap.result==='safe'&&tap.cut>0);
    assert.equal(jump(e,{hold:1,spin:12}).result,'spin');
    assert.equal(jump(e,{spin:full.t}).result,'spin','lost last-frame counter');
    assert.equal(jump(e,{dx:1.65,crouch:true}).result,'stomp','charged crouch jump');
    assert.equal(jump(e,{dx:4.75}).lock,-1,'targeted safe line');
    // Mirror the same run one body width either side of centre. On
    // the far side, the old slow draw missed the entire high arc.
    for(const dx of [-1,1]){
      const far=jump(e,{dx,run:true,depth:4});
      assert.ok(far.result==='hit'&&far.t-far.lock>=19,'high approach '+[e.axis,dx,far.result]);
      assert.equal(jump(e,{dx,run:true,depth:4,spin:far.t}).result,'spin');
    }
  }
  assert.equal(jump(cross,{crouch:true,hold:6}).result,'stomp','centre stomp');
  const running=jump(cross,{run:true,depth:4}),early=jump(cross,{run:true,depth:6});
  assert.ok(running.result==='hit'&&early.result==='safe'&&early.cut>0&&p.pos.z< -2);
  // Sweep a fresh three-tick press from release to the actual contact.
  let starts=0,interrupts=0;
  for(let spin=1;spin<=running.t;spin++){
    const attempt=jump(cross,{spin});
    assert.equal(attempt.result,'spin','spin at '+spin);
    if(attempt.cut<0)interrupts++;
    starts++;
  }
  assert.ok(starts>=24&&interrupts>=16);

  // Charging an ollie also accelerates the board. The cutter reads
  // that motion, then keeps its height and bearing even if the rider
  // takes the second jump. The ordinary ollie passes harmlessly below.
  function ride(speed,startZ,double,spin=-1){
    start(0,startZ);
    for(let i=0;i<12;i++)step(makeInput());
    p.startMounted(false);p.speed=speed;
    const charge=Math.round(TUNING.jumpChargeTime/dt);
    let lock,cut,distance,apex=0;
    for(let i=0;i<140&&p.pos.z>-3;i++){
      const t=i-charge;
      step(makeInput({moveY:1,
        jumpPressed:i===0||double&&t===18,jumpHeld:t<0||double&&t===18,
        jumpReleased:t===0||double&&t===19,spinPressed:i===spin,spinHeld:i===spin}));
      if(cross.state==='lock'&&lock===undefined){lock=i;distance=p.pos.z;}
      if(cross.state==='cut')cut??=i;
      apex=Math.max(apex,p.pos.y);
      if(!cross.alive||p.state==='dead')return {lock,cut,distance,apex,t:i,result:cross.alive?'hit':'spin'};
      assert.ok(p.boardCombat&&!p.isBailing,'lost the board during the pass');
    }
    assert.ok(p.pos.z<0);
    return {lock,cut,distance,apex,result:'safe'};
  }
  const warnings=[];
  for(const [speed,depth] of [[TUNING.cruiseSpeed,14],[TUNING.maxSpeed,22]]){
    const low=ride(speed,depth,false),high=ride(speed,depth,true);
    assert.ok(low.result==='safe'&&low.cut>low.lock&&low.apex+2*half.y<height,'single ollie hit');
    assert.ok(high.result==='hit'&&high.cut-high.lock===19&&high.t-high.lock>=21,'high ollie missed');
    assert.ok(high.distance>SKY_SIGHT&&high.distance<=SKY_BOARD_SIGHT,'mounted sight at '+high.distance);
    assert.equal(ride(speed,depth,true,high.t).result,'spin','lost last-frame board spin');
    warnings.push(high.t-high.lock);
  }
  console.log('PASS antiAir',triangles,'triangles,',cuts,'active frames,',(height-head).toFixed(3),'m headroom,',
    starts,'spin starts,',interrupts,'before release,',running.t-running.lock,'ticks from lock to contact,',
    warnings.join('/'),'mounted');
},{levelEntry:{id:'antiAir-test',name:data.name,data},vitePlugins,animationScheme:'D'});
