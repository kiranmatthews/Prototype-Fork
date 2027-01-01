// node tools/enemies/check-shover.mjs
import assert from 'node:assert/strict';
import {makeInput,withSkateRuntime} from '../jungle-cup-harness.mjs';

const levelEntry={id:'shover-test',name:'Push',data:{
  v:1,name:'Push',spawn:[0,.1,1.25],killY:-12,components:[
    {t:'platform',p:[0,-.5,0],s:[44,1,84]},
    {t:'enemy',foe:'shover',p:[0,0,0]},{t:'gate',p:[0,0,-28]},
  ]}};
const vitePlugins=[{name:'no-hmr',config:()=>({server:{hmr:false,ws:false}})}];
await withSkateRuntime(async({THREE:T,level,player:p,CONST,TUNING,step,server})=>{
  const {enemyAttackHits}=await server.ssrLoadModule('/src/enemies/combat.ts');
  const {SHOVER}=await server.ssrLoadModule('/src/enemies/shover.ts');
  const {reach:{shover:beat}}=await server.ssrLoadModule('/src/enemies/tactics.ts');
  const dt=CONST.fixedStep,[e]=level.enemies,{group,visual:v}=e,j=v.joints;
  const mesh=group.getObjectByName('Proxy'),skin=mesh.geometry.attributes.skinIndex;
  const axes=['Right','Left'].map(side=>{
    const ids=['Hand','Thumb','Fingers'].map(k=>mesh.skeleton.bones.indexOf(j[side+k]));
    assert.ok(!ids.includes(-1));
    const vertices=Array.from({length:skin.count},(_,i)=>i).filter(i=>ids.includes(skin.getX(i)));
    return {side,vertices,ankle:side+'Ankle',foot:new T.Vector3(),hand:new T.Vector3()};
  });
  const dir=new T.Vector3(),cross=new T.Vector3(),at=new T.Vector3(),tip=new T.Vector3();
  const shape=new T.Box3(),core=new T.Box3(),size=new T.Vector3(),origin=new T.Vector3();
  const stats={frames:0,slip:0,handStep:0,releaseStep:0,palmError:0,reach:0,
    clearance:Infinity,delayed:Infinity,shift:0,runContact:0,cruiseWarning:Infinity};
  const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' vs '+b);
  const pose=()=>v.skeleton.bones.flatMap(b=>[...b.position,...b.quaternion,...b.scale]);
  function place(z,x=0){
    p.pos.copy(group.position).addScaledVector(dir,z).addScaledVector(cross,x);
    p.prevPos.copy(p.pos);
    level.playerPos.copy(p.pos);
  }
  function reset(z=1.25,yaw=0){
    level.time=0;p.rawInput=makeInput();p.respawn(level,true);
    p.state='ride';p.grounded=true;
    p.vVel=p.invulnTimer=p.uberTimer=p.spinTimer=p.slideTimer=p.spinCd=p.slideCd=0;
    dir.set(Math.sin(yaw),0,Math.cos(yaw));cross.set(dir.z,0,-dir.x);
    group.rotation.y=yaw;v.reset();place(z);level.updateEnemies(0);
    assert.ok(e.alive&&e.state==='watch'&&!e.touchHurt&&!e.signal.visible);
    assert.ok(!e.mind.locked&&!e.mind.spent&&!e.mind.sweeping);
    assert.ok((!e.attackBox||e.attackBox.isEmpty())&&e.mind.otherHand.isEmpty());
  }
  function tick(n=1){
    for(let i=0;i<n;i++){level.time+=dt;level.updateEnemies(dt);}
  }
  function until(condition){
    for(let i=0;i<220;i++){if(condition())return;tick();}
    assert.fail(e.state+' '+e.stateT);
  }
  const extended=()=>e.state==='strike'&&e.stateT>=.17;
  function hit(x,z){
    at.copy(group.position).addScaledVector(cross,x).addScaledVector(dir,z).setY(.46);
    return enemyAttackHits(e,core.setFromCenterAndSize(at,size.setScalar(.8)),0,origin,level);
  }
  assert.equal(dt,1/60);
  for(const yaw of [0,Math.PI/4,-Math.PI/2])for(const [wind,recovery] of
    [[undefined,undefined],[.25,.25],[1.2,1.4]]){
    e.windup=wind;e.recovery=recovery;
    reset(1.25,yaw);
    for(const {ankle,side,foot,hand} of axes){j[ankle].getWorldPosition(foot);v.getAttackPosition(hand,side);}
    tick();
    assert.equal(e.state,'brace');
    const liveTicks=[];
    let bearing,clock=0,lock=-1,coil=1,stretch=1;
    while(e.state!=='watch'){
      assert.ok(clock++<220);
      if(e.mind.locked){
        if(!bearing){bearing=e.mind.target.clone();lock=clock;}
        assert.ok(bearing.equals(e.mind.target));
        near(group.rotation.y,yaw);
        place(-1.5,clock%2?1:-1);
      }
      tick();stats.frames++;
      const strike=e.state==='strike'?Math.round(e.stateT/dt):0,live=strike>=4&&strike<=15;
      if(live)liveTicks.push(strike);
      if(e.state==='strike'&&!strike)assert.ok((clock+1-lock)*dt>=.5-1e-6);
      assert.equal(e.mind.sweeping,live);
      assert.ok(!e.touchHurt&&e.spinKill&&e.stompKill&&e.meleeKill&&e.slamKill);
      if(e.state==='brace')coil=Math.min(coil,j.Spine.scale.y);
      if(live)stretch=Math.max(stretch,j.Spine.scale.y);
      near(j.Root.scale.y,1);
      group.updateMatrixWorld(true);
      if(!yaw){
        shape.setFromObject(mesh,true);
        near(shape.max.y,e.box.max.y);near(shape.min.y,0);
      }
      for(const {side,foot,hand,ankle,vertices} of axes){
        const sign=side==='Left'?1:-1,box=sign===1?e.mind.otherHand:e.attackBox;
        assert.equal(!!box&&!box.isEmpty(),live);
        assert.ok(v.planted[ankle]);
        stats.slip=Math.max(stats.slip,j[ankle].getWorldPosition(at).distanceTo(foot));
        assert.ok(v.getAttackPosition(tip,side));
        const delta=hand.distanceTo(tip);
        stats.handStep=Math.max(stats.handStep,delta);
        if(e.state==='recover'&&!e.stateT)stats.releaseStep=Math.max(stats.releaseStep,delta);
        hand.copy(tip);
        if(!live)continue;
        // Compare the skinned palm, thumb and fingertips in the locked frame.
        shape.makeEmpty();
        for(const i of vertices)shape.expandByPoint(mesh.getVertexPosition(i,at));
        near(sign===1?shape.max.x:-shape.min.x,SHOVER.halfWidth);
        stats.reach=Math.max(stats.reach,shape.max.z);
        shape.applyMatrix4(mesh.matrixWorld);
        stats.palmError=Math.max(stats.palmError,shape.min.distanceTo(box.min),shape.max.distanceTo(box.max));
        const z=tip.dot(dir),margin=.4*(Math.abs(dir.x)+Math.abs(dir.z));
        assert.ok(hit(sign*(SHOVER.halfWidth+margin-.002),z)&&origin.distanceTo(tip)<1e-6);
        assert.ok(!hit(sign*(SHOVER.halfWidth+margin+.002),z)&&!hit(0,-.15));
      }
      if(live){
        const before=pose();
        level.updateEnemies(0);
        assert.deepEqual(pose(),before);
      }
    }
    assert.deepEqual(liveTicks,[4,5,6,7,8,9,10,11,12,13,14,15]);
    assert.ok(coil<.96&&stretch>1.04,JSON.stringify({coil,stretch}));
  }
  assert.ok(stats.slip<1e-6&&stats.palmError<1e-5&&stats.handStep<.15&&stats.releaseStep<.055,JSON.stringify(stats));
  near(stats.reach,SHOVER.reach);
  e.windup=e.recovery=undefined;

  // Turn into the first sidestep, then freeze on the cue. Crossing to
  // the other side after that cue must leave both hands behind.
  for(const sign of [-1,1]){
    reset();tick();place(1.25,sign);
    until(()=>e.mind.locked);
    const yaw=Math.atan2(sign,1.25);
    near(group.rotation.y,yaw);
    place(1.25,-sign);until(extended);
    near(group.rotation.y,yaw);
    assert.ok(v.planted.LeftAnkle&&v.planted.RightAnkle&&!hit(-sign,1.25));
    assert.ok(e.signal.visible&&!e.mind.spent);
  }

  // Cover the line from the chest to either palm, then obstruct only
  // its last few centimetres to the player. The free hand can still push.
  for(const sign of [-1,1])for(const z of [.43,1.66]){
    reset();until(extended);
    level.walls.push(new T.Box3(new T.Vector3(sign<0?-1:.035,0,z),new T.Vector3(sign<0?-.035:1,2,z+.02)));
    tick();
    assert.equal(e.attackBox.isEmpty(),sign<0&&z<1);
    assert.equal(e.mind.otherHand.isEmpty(),sign>0&&z<1);
    assert.ok(!hit(sign*.61,1.8)&&hit(-sign*.61,1.8));
    assert.ok(!e.mind.spent);
    level.walls.pop();
  }

  // Start from a dead stop only AFTER the signal commits. Without input
  // the identical approach must be caught by the first open palms.
  for(const [moveX,delay] of [[-1,0],[1,0],[-1,9],[1,9],[0,0]]){
    reset();until(()=>e.mind.locked);
    assert.ok(e.signal.visible&&!p.walkVelocity.lengthSq());
    const before=p.bumps,input=makeInput({moveX}),wait=makeInput();
    const metric=delay?'delayed':'clearance';
    for(let n=0;n<80&&e.state!=='recover';n++){
      step(n<delay?wait:input);
      if(moveX&&e.mind.sweeping)stats[metric]=Math.min(stats[metric],Math.abs(p.pos.x)-.4-SHOVER.halfWidth);
    }
    assert.equal(p.bumps-before,moveX?0:1);
  }
  assert.ok(Number.isFinite(stats.clearance+stats.delayed)&&stats.clearance>.20&&stats.delayed>.04,JSON.stringify(stats));

  // Start facing away. A straight approach from either side should
  // turn the palms towards the player before the signal fixes the yaw.
  // Vary the fraction of a tick at which the player enters range.
  for(const yaw of [0,Math.PI/2,Math.PI,-Math.PI/4])for(const pace of [TUNING.walkSpeed,TUNING.cruiseSpeed]){
    for(const phase of [0,.33,.67]){
      const start=beat.look+1+phase*pace*dt;
      reset(start,yaw);
      group.rotation.y=yaw+Math.PI;
      level.enemyTargetBoard=pace===TUNING.cruiseSpeed;
      if(level.enemyTargetBoard)level.enemyBoardVelocity.copy(dir).multiplyScalar(-pace);
      let lock,contact;
      for(let i=0;i*pace*dt<start;i++){
        const distance=start-i*pace*dt;
        place(distance);
        tick();
        if(e.mind.locked){
          lock??=i;
          near(Math.cos(group.rotation.y-yaw),1);
        }
        if(hit(0,distance))contact??=i;
      }
      assert.ok((contact-lock)*dt>=.5,'missing warning or shove '+JSON.stringify({yaw,pace,phase,lock,contact}));
    }
  }

  // A rider moving away, passing in a parallel lane or already too close
  // for the windup must not draw a late shove, even near the post.
  for(const [start,speed,lane] of [[1.3,-12,0],[18,12,3],[7,12,0],[18,23,0]]){
    reset(start);
    level.enemyTargetBoard=true;
    level.enemyBoardVelocity.set(0,0,-speed);
    for(let i=0;i<115;i++){
      place(start-speed*i*dt,lane);
      tick();
      assert.equal(e.state,'watch','unreachable board '+JSON.stringify({start,speed,lane}));
    }
  }
  // The early trigger leaves time for an incoming runner. It must not
  // make a stationary target beyond the fingertips, or a parallel lane
  // inside the trigger circle, look reachable.
  const outside=SHOVER.reach+.4+.06;
  for(const pace of [0,TUNING.walkSpeed,TUNING.cruiseSpeed]){
    reset(pace?18:outside);
    level.enemyTargetBoard=pace===TUNING.cruiseSpeed;
    level.enemyBoardVelocity.set(0,0,-pace);
    for(let i=0;i<165;i++){
      if(pace)place(18-i*pace*dt,outside);
      tick();
      assert.equal(e.state,'watch','palms cannot reach this lane at '+pace);
    }
  }
  // A short wake from the rear leaves too little time to pivot before
  // the rider passes. A late sight of a running player must not treat
  // him as just starting to move. A stationary target gives time to turn.
  for(const [start,speed] of [[-10,-TUNING.cruiseSpeed],[8,TUNING.walkSpeed]]){
    reset(start);
    level.enemyTargetBoard=speed<0;
    level.enemyBoardVelocity.set(0,0,-speed);
    for(let i=0;i<110;i++){
      place(start-i*speed*dt);
      tick();
      assert.equal(e.state,'watch','late shove from '+start);
    }
  }
  reset(-1.3);
  level.enemyTargetBoard=false;
  level.enemyBoardVelocity.setScalar(0);
  until(()=>e.mind.locked);
  near(Math.cos(group.rotation.y),-1);
  until(extended);
  assert.ok(hit(0,-1.3),'stationary rear target');
  // Opening cover after the rider has passed the last useful approach
  // point must not release a queued strike.
  reset(16);
  level.enemyTargetBoard=true;
  level.enemyBoardVelocity.set(0,0,-TUNING.cruiseSpeed);
  level.walls.push(new T.Box3(new T.Vector3(-2,0,3),new T.Vector3(2,3,3.1)));
  for(let i=0;i<100;i++){
    if(i===45)level.walls.pop();
    place(16-i*TUNING.cruiseSpeed*dt);
    tick();
    assert.equal(e.state,'watch');
  }

  // Running straight into the tell at full foot speed earns one push.
  // Keep running on the same input to pass cleanly on the next attempt.
  for(const spawn of [12,20]){
    reset(spawn);
    const run=makeInput({moveY:1}),bumps=p.bumps;
    let pace=0;
    for(let n=0;n<210&&p.pos.z>-2;n++){
      const before=p.bumps;
      step(run);
      if(spawn>12&&p.prevPos.z>12&&p.pos.z<=12)near(pace,9);
      if(p.bumps!==before){
        if(spawn===12)stats.runContact=p.pos.z;
        near(pace,9);
        assert.ok(e.mind.spent&&e.state==='strike'&&p.pos.z>0);
      }
      pace=p.walkVelocity.length();
    }
    assert.ok(p.pos.z<=-2&&e.alive&&p.bumps===bumps+1,JSON.stringify(stats));
  }

  // Use actual inputs, including the board's acceleration from rest.
  // Wait a quarter second after lock before steering in either direction.
  // A full charge should already be past the post by the time it could hit.
  for(const [start,mode,side=0] of [[12,'cruise'],[16,'cruise'],[25,'cruise'],[36,'charge'],
      [25,'cruise',-1],[25,'cruise',1],[25,'run',-1],[25,'run',1]]){
    reset(start);
    if(mode!=='run'){
      p.resetPosition(level,p.pos,new T.Vector3(0,0,-1));
      p.invulnTimer=0;
    }
    const charge=mode==='charge',before=p.bumps,lives=p.lives;
    let lock,contact,peak=0;
    for(let i=0;i<320&&p.pos.z>-2;i++){
      const steer=lock!==undefined&&(i-lock)*dt>.25&&Math.abs(p.pos.x)<3;
      step(makeInput({moveY:1,moveX:steer?side:0,
        jumpPressed:charge&&i===10,jumpHeld:charge&&i>=10}));
      peak=Math.max(peak,p.speed);
      if(e.mind.locked&&lock===undefined){
        lock=i;
        assert.ok(e.signal.visible);
      }
      if(e.mind.spent)contact??=i;
    }
    const label=JSON.stringify({start,mode,side,lock,contact,peak});
    assert.ok(p.pos.z<=-2&&e.alive&&p.lives===lives,label);
    assert.equal(p.bumps-before,charge||side?0:1,label);
    if(charge)assert.ok(peak>=TUNING.maxSpeed-.1&&lock===undefined,label);
    else if(side)assert.ok(lock!==undefined&&p.pos.x*side>1,label);
    else{
      stats.cruiseWarning=Math.min(stats.cruiseWarning,(contact-lock)*dt);
      assert.ok(peak>=TUNING.cruiseSpeed-.1&&stats.cruiseWarning>=.5,label);
    }
  }

  // A glancing and a two-palm touch both send the player down the
  // announced line. An adjacent wall leaves room for a shorter impulse.
  for(const yaw of [0,Math.PI/4,-Math.PI/2])for(const room of [Infinity,.38,.015]){
    reset(1.34,yaw);until(extended);
    const glancing=room===Infinity?.65:0;
    place(1.34,glancing);
    const axis=yaw<0?'x':'z',sign=yaw<0?-1:1;
    const limit=sign*p.pos[axis]+.5+room;
    if(Number.isFinite(room)){
      const wall=new T.Box3(new T.Vector3(-6,0,-6),new T.Vector3(6,3,6));
      (sign>0?wall.min:wall.max)[axis]=sign*limit;level.walls.push(wall);
    }
    const before=p.bumps,life=[p.lives,p.totalDeaths,p.invulnTimer],start=p.pos.clone();
    p.airJumpUsed=glancing!==0;
    const neutral=makeInput();
    p.collide(level);
    assert.ok(e.mind.spent&&!e.mind.sweeping&&e.attackBox.isEmpty()&&e.mind.otherHand.isEmpty());
    assert.ok(!e.signal.visible&&p.state==='air'&&p.vVel===SHOVER.lift&&p.airJumpUsed===(glancing!==0));
    assert.deepEqual([p.lives,p.totalDeaths,p.invulnTimer],life);
    p.collide(level);
    for(let i=0;i<180;i++){
      step(neutral);
      assert.ok(sign*p.pos[axis]+.5<limit);
      assert.equal(p.bumps,before+1);
    }
    assert.ok(p.grounded&&p.state==='ride'&&e.alive);
    at.subVectors(p.pos,start);
    near(at.dot(cross),0);
    if(Number.isFinite(room)){
      level.walls.pop();
      assert.ok(e.state==='watch'&&e.mind.spent);
      if(room>.1)assert.ok(at.dot(dir)>.05);
      place(beat.range+.5);tick();
      assert.ok(!e.mind.spent);
      place(1.25);until(extended);p.collide(level);
      assert.equal(p.bumps,before+2);
    }else{
      stats.shift=Math.max(stats.shift,at.dot(dir));
      assert.ok(at.dot(dir)>1&&at.dot(dir)<2.1,JSON.stringify(stats));
    }
    p.respawn(level,false);
    assert.ok(!e.mind.spent&&!e.mind.locked&&!e.signal.visible&&e.attackBox.isEmpty()&&e.mind.otherHand.isEmpty());
  }
  for(const moveX of [-1,1]){
    reset();until(extended);
    const input=makeInput({moveX}),bumps=p.bumps;
    p.collide(level);
    for(let i=0;i<48;i++)step(input);
    assert.ok(moveX*p.pos.x>.7&&p.bumps===bumps+1&&p.grounded);
  }
  // Either ordinary close attack interrupts the brace.
  for(const input of [{spinPressed:true,spinHeld:true},{moveY:1,grabPressed:true}]){
    reset(1.02);until(()=>e.mind.locked);
    const move=makeInput(input),before=p.bumps;
    for(let i=0;i<15&&e.alive;i++)step(move);
    assert.ok(!e.alive&&p.bumps===before);
  }
  console.log('PASS shover',stats);
},{levelEntry,vitePlugins});
