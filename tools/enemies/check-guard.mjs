// node tools/enemies/check-guard.mjs
import assert from 'node:assert/strict';
import { makeInput, withSkateRuntime } from '../jungle-cup-harness.mjs';

const levelEntry={id:'guard-test',name:'Guard',data:{
  v:1,name:'Guard',spawn:[0,.1,1.6],killY:-12,components:[
    {t:'platform',p:[0,-.5,-8],s:[24,1,46]},
    {t:'enemy',foe:'guard',p:[0,0,0]},{t:'gate',p:[0,0,-28]},
  ]}};
const vitePlugins=[{name:'no-hmr',config:()=>({server:{hmr:false,ws:false}})}];
await withSkateRuntime(async ({THREE:T,level,player:p,CONST,step,server})=>{
  const {enemyAttackHits}=await server.ssrLoadModule('/src/enemies/combat.ts');
  const {GUARD}=await server.ssrLoadModule('/src/enemies/guard.ts');
  const dt=CONST.fixedStep,[e]=level.enemies,{group,visual:v}=e,j=v.joints;
  const mesh=group.getObjectByName('Proxy'),skin=mesh.geometry.attributes.skinIndex;
  const axes=['Left','Right'].map(side=>{
    const id=mesh.skeleton.bones.indexOf(j[side+'Hand']);
    const indices=Array.from({length:skin.count},(_,i)=>i).filter(i=>skin.getX(i)===id);
    return {side,indices,ankle:side+'Ankle',foot:new T.Vector3(),hand:new T.Vector3()};
  });
  const dir=new T.Vector3(),cross=new T.Vector3(),tip=new T.Vector3(),at=new T.Vector3();
  const shape=new T.Box3(),body=new T.Box3(),size=new T.Vector3(),origin=new T.Vector3();
  const stats={poses:0,slip:0,handStep:0,releaseStep:0,crownError:0,plateError:0,
    reach:0,gap:Infinity,dodge:Infinity,diagonal:Infinity};
  function place(z,x=0){
    p.pos.copy(group.position).addScaledVector(dir,z).addScaledVector(cross,x);
    p.prevPos.copy(p.pos);
    level.playerPos.copy(p.pos);
  }
  function tick(n=1){
    for(let i=0;i<n;i++){level.time+=dt;level.updateEnemies(dt);}
  }
  function reset(z=1.6,yaw=0){
    level.time=0;p.rawInput=makeInput();p.respawn(level,true);
    p.state='ride';p.grounded=true;
    p.vVel=p.invulnTimer=p.uberTimer=p.spinTimer=p.slideTimer=p.spinCd=p.slideCd=0;
    dir.set(Math.sin(yaw),0,Math.cos(yaw));cross.set(dir.z,0,-dir.x);
    group.rotation.y=yaw;v.reset();place(z);level.updateEnemies(0);
    assert.ok(e.alive&&e.state==='watch'&&!e.touchHurt&&!e.signal.visible);
    assert.ok(!e.mind.locked&&!e.mind.recoil&&!e.mind.blockedSlide&&!e.mind.blockedSpin);
    assert.ok(!e.mind.sweeping&&(!e.attackBox||e.attackBox.isEmpty())&&e.mind.otherHand.isEmpty());
  }
  function hit(x,z,y=.46){
    at.copy(group.position).addScaledVector(cross,x).addScaledVector(dir,z).setY(y);
    return enemyAttackHits(e,body.setFromCenterAndSize(at,size.setScalar(.8)),0,origin,level);
  }
  assert.equal(dt,1/60);
  for(const yaw of [0,Math.PI/4,-Math.PI/2,Math.PI])for(const [windup,recovery] of
    [[undefined,undefined],[.25,.25],[.9,1.4]]){
    e.windup=windup;e.recovery=recovery;
    reset(1.6,yaw);
    for(const {side,ankle,foot,hand} of axes){
      j[ankle].getWorldPosition(foot);
      v.getAttackPosition(hand,side);
    }
    tick();
    assert.equal(e.state,'brace');
    const count={brace:0,strike:0,recover:0},liveTicks=[];
    let lock;
    while(e.state!=='watch'){
      assert.ok(count[e.state]++<180);
      if(e.mind.locked){
        lock??=e.mind.target.clone();
        assert.ok(lock.equals(e.mind.target)&&Math.abs(group.rotation.y-yaw)<1e-6);
        place(-1.5,count[e.state]%2?1:-1);
      }
      tick();
      const live=e.state==='strike'&&count.strike>=4&&count.strike<=15;
      if(live)liveTicks.push(count.strike);
      assert.equal(e.mind.sweeping,live);
      assert.ok(e.stompKill&&!e.touchHurt);
      if(e.state==='recover')assert.ok(e.spinKill&&e.meleeKill&&e.slamKill);
      group.updateMatrixWorld(true);
      stats.poses++;
      if(!yaw){
        shape.setFromObject(mesh,true);
        stats.crownError=Math.max(stats.crownError,Math.abs(shape.max.y-e.box.max.y),Math.abs(shape.min.y));
      }
      for(const {side,foot,hand,ankle,indices} of axes){
        const sign=side==='Left'?1:-1,box=sign===1?e.mind.otherHand:e.attackBox;
        assert.equal(!!box&&!box.isEmpty(),live);
        assert.ok(v.planted[ankle]);
        stats.slip=Math.max(stats.slip,j[ankle].getWorldPosition(at).distanceTo(foot));
        assert.ok(v.getAttackPosition(tip,side));
        stats.handStep=Math.max(stats.handStep,hand.distanceTo(tip));
        if(e.state==='recover'&&!count.recover){
          stats.releaseStep=Math.max(stats.releaseStep,hand.distanceTo(tip));
          for(const i of indices){
            mesh.getVertexPosition(i,at).applyMatrix4(mesh.matrixWorld);
            stats.gap=Math.min(stats.gap,2*sign*at.dot(cross));
          }
        }
        hand.copy(tip);
        if(e.state==='brace'&&e.mind.locked)assert.ok(Math.abs(2*sign*tip.dot(cross)-GUARD.halfWidth)<1e-6);
        if(!live)continue;
        // Compare the actual skinned vertices against the two combat boxes.
        shape.makeEmpty();
        for(const i of indices)shape.expandByPoint(mesh.getVertexPosition(i,at).applyMatrix4(mesh.matrixWorld));
        stats.plateError=Math.max(stats.plateError,shape.min.distanceTo(box.min),shape.max.distanceTo(box.max));
        const z=tip.dot(dir),margin=.4*(Math.abs(dir.x)+Math.abs(dir.z));
        stats.reach=Math.max(stats.reach,z+.12);
        assert.ok(hit(sign*(GUARD.halfWidth+margin-.002),z)&&origin.distanceTo(tip)<1e-6);
        assert.ok(!hit(sign*(GUARD.halfWidth+margin+.002),z));
        assert.ok(hit(sign*GUARD.halfWidth/2,z+.12+margin-.002));
        assert.ok(!hit(sign*GUARD.halfWidth/2,z+.12+margin+.002));
        assert.ok(!hit(0,-.12));
      }
      if(live){
        const a=e.attackBox.clone(),b=e.mind.otherHand.clone();
        level.updateEnemies(0);
        assert.ok(a.equals(e.attackBox)&&b.equals(e.mind.otherHand));
      }
    }
    assert.deepEqual(liveTicks,[4,5,6,7,8,9,10,11,12,13,14,15]);
    if(!windup)assert.deepEqual(count,{brace:48,strike:21,recover:74});
    if(windup===.25)assert.equal(count.brace,48,'minimum readable lock');
    if(windup===.9)assert.equal(count.brace,54,'longer custom windup');
  }
  assert.ok(stats.slip<1e-6&&stats.crownError<1e-5&&stats.plateError<1e-5,JSON.stringify(stats));
  assert.ok(Math.abs(stats.reach-GUARD.reach)<1e-6&&stats.handStep<.15&&stats.releaseStep<.065&&stats.gap>.36,
    JSON.stringify(stats));
  e.windup=e.recovery=undefined;

  // Lock on frame 11 of the default brace. A direction reversal after
  // lock cannot pivot the feet, the target or the shield.
  reset();tick();place(0,1.7);tick(10);
  assert.ok(!e.mind.locked&&Math.abs(group.rotation.y-10*4.8*dt)<1e-6);
  tick();
  const bearing=group.rotation.y,locked=e.mind.target.clone();
  assert.ok(e.mind.locked&&e.signal.visible);
  place(0,-1.7);tick(48);
  assert.ok(e.mind.sweeping&&e.mind.target.equals(locked)&&bearing===group.rotation.y);
  assert.ok(e.spinKill&&e.meleeKill&&!e.spinRecoil);
  p.respawn(level,false);
  assert.ok(!e.mind.sweeping&&!e.signal.visible&&!e.mind.locked&&e.mind.previousBox.isEmpty());

  // An obstruction covering one hand must leave the other one live.
  for(const sign of [-1,1]){
    reset();tick(58);
    level.walls.push(new T.Box3(new T.Vector3(sign<0?-1:.035,0,.42),new T.Vector3(sign<0?-.035:1,2,.45)));
    tick();
    assert.equal(e.attackBox.isEmpty(),sign<0);
    assert.equal(e.mind.otherHand.isEmpty(),sign>0);
    assert.ok(!hit(sign*.61,1.15)&&hit(-sign*.61,1.15));
    level.walls.pop();
  }
  // Classify the actual contact, including the step that crosses the
  // edge of the shield before the next simulation update.
  for(const facing of [.249,.251]){
    reset();tick(22);place(facing,Math.sqrt(1-facing*facing));
    p.spinTimer=.2;p.debrisSpinToken={};p.collide(level);
    assert.equal(e.alive,facing>.25);
  }
  for(const move of ['spin','slide']){
    reset(.9);tick(22);
    if(move==='spin'){p.spinTimer=.2;p.debrisSpinToken={};}
    else p.slideTimer=.2;
    for(const z of [.9,.4,0,-.4,-.9]){
      place(z);p.collide(level);tick();
      assert.ok(e.alive&&p.state!=='dead');
    }
    if(move==='spin'){
      assert.equal(e.mind.blockedSpin,p.debrisSpinToken);
      p.debrisSpinToken={};
    }else{p.slideTimer=0;p.collide(level);p.slideTimer=.2;}
    p.collide(level);
    assert.ok(!e.alive&&p.state!=='dead');
  }
  reset(1.76);tick(68);p.spinTimer=.2;p.debrisSpinToken={};p.collide(level);
  assert.equal(e.mind.blockedSpin,p.debrisSpinToken);
  tick(2);p.collide(level);
  assert.ok(e.alive&&e.state==='recover');
  p.debrisSpinToken={};p.collide(level);assert.ok(!e.alive);
  for(const n of [1,49,52,53,64,65,69,70,143,144])for(const move of ['touch','spin','slide','stomp']){
    reset(1.16);tick(n);
    const live=n>=53&&n<=64,open=n>=70&&n<=143;
    if(move==='spin'){p.spinTimer=.2;p.debrisSpinToken={};}
    if(move==='slide')p.slideTimer=.2;
    if(move==='stomp'){
      place(.43);p.spinTimer=.2;p.state='air';p.grounded=false;p.vVel=-12;p.airJumpUsed=true;
      p.prevPos.y=e.mind.previousBox.max.y+.08;p.pos.y=e.box.max.y-.12;
    }
    p.collide(level);
    assert.equal(!e.alive,move==='stomp'||move!=='touch'&&open,n+' '+move);
    assert.equal(p.state==='dead',live&&move!=='stomp',n+' '+move);
    if(move==='stomp')assert.ok(p.vVel>0&&!p.airJumpUsed);
  }
  // The lock is a usable cue. From rest at close range, a sidestep on
  // either side must clear the first live plate even with six ticks of delay.
  for(const yaw of [0,Math.PI/4])for(const sign of [0,-1,1]){
    e.windup=yaw?.25:undefined;
    reset(1.16,yaw);
    const input=makeInput();
    for(let i=0;i<12;i++)step(input);
    assert.ok(e.mind.locked);
    for(let i=0;i<6;i++)step(input);
    input.moveX=sign*cross.x;input.moveY=-sign*cross.z;
    for(let i=0;i<42&&p.state!=='dead';i++){
      step(input);
      if(sign&&e.mind.sweeping){
        const clearance=sign*p.pos.dot(cross)-.4*(Math.abs(cross.x)+Math.abs(cross.z))-GUARD.halfWidth;
        const key=yaw?'diagonal':'dodge';
        stats[key]=Math.min(stats[key],clearance);
      }
    }
    assert.equal(p.state==='dead',!sign,JSON.stringify({yaw,sign,stats}));
  }
  e.windup=undefined;
  assert.ok(stats.dodge>.25&&stats.diagonal>.09&&Number.isFinite(stats.dodge+stats.diagonal),JSON.stringify(stats));
  // Drive a complete front-to-back slide using the normal input and physics.
  reset(2.2);const input=makeInput({moveY:1,grabPressed:true});
  let blocked=false;
  for(let i=0;i<24;i++){step(input);blocked||=e.mind.blockedSlide;}
  assert.ok(blocked&&e.alive&&p.pos.z<-1.35&&p.state!=='dead');
  console.log('PASS guard',stats);
},{levelEntry,vitePlugins});
