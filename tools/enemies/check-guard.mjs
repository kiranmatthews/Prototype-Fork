// node tools/enemies/check-guard.mjs
import assert from 'node:assert/strict';
import { makeInput, withSkateRuntime } from '../jungle-cup-harness.mjs';
import { checkRig } from '../test-enemy-runtime.mjs';

// Independent lanes. A blade sits beyond the +X shield and the -X shield
// faces the edge of the deck. Neither danger overlaps the initial shove.
const headings=[[0,1],[1,0],[0,-1],[-1,0]];
const levelEntry={id:'guard-test',name:'Guard',data:{
  v:1,name:'Guard',spawn:[0,.1,7],killY:-6,components:[
    {t:'platform',p:[2,-.5,-48],s:[20,1,124]},
    ...[12,0,-106].map(z=>({t:'camnode',p:[0,0,z],radius:0})),
    ...[0,90,180,-90].map((yaw,i)=>({t:'enemy',foe:'guard',p:[i>1?-6:0,0,-30*i],yaw,wake:16})),
    {t:'pendulum',p:[3.1,3,-30],len:2,amp:.2,speed:1},
    {t:'gate',p:[0,0,-106]},
  ]}};
const vitePlugins=[{name:'headless',config:()=>({json:{stringify:true},publicDir:false,server:{hmr:false,ws:false},optimizeDeps:{noDiscovery:true}})}];
await withSkateRuntime(async ({THREE:T,level,player:p,CONST,TUNING,step,server})=>{
  const {enemyAttackHits}=await server.ssrLoadModule('/src/enemies/combat.ts');
  const {createEnemyVisual}=await server.ssrLoadModule('/src/enemies/runtime.ts');
  const {createRig}=await server.ssrLoadModule('/src/enemies/rig.ts');
  checkRig('guard',{T,createRig,createEnemyVisual});

  const dt=CONST.fixedStep,[e,blade,edge,drop]=level.enemies,{group,visual:v}=e;
  const at=new T.Vector3(),idle=makeInput(),run=makeInput({moveY:1});
  const spin=()=>makeInput({spinPressed:true,spinHeld:true});
  const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-5,a+' vs '+b);
  function blocking(actor=e){
    assert.equal(actor.state,'block');
    assert.ok(actor.alive&&actor.spinRecoil&&actor.meleeKill&&actor.stompKill);
    assert.ok(!actor.touchHurt&&!actor.spinKill&&!actor.slamKill&&!actor.signal?.visible);
    assert.ok(actor.mind.sweeping&&!actor.attackBox.isEmpty()&&!actor.mind.otherHand.isEmpty());
  }
  function reset(z=7,x=0,y=0){
    level.time=0;p.rawInput=makeInput();p.respawn(level,true);
    p.pos.set(x,y,z);p.prevPos.copy(p.pos);
    p.grounded=y===0;p.state=p.grounded?'ride':'air';
    p.invulnTimer=p.uberTimer=p.vVel=p.spinTimer=p.slideTimer=p.spinCd=p.slideCd=0;
    level.playerPos.copy(p.pos);
    assert.ok(!e.mind.guardContact&&!e.mind.blockedSpin&&!e.mind.recoil);
    return p.bumps;
  }
  function tick(n=1){
    for(let i=0;i<n;i++){level.time+=dt;level.updateEnemies(dt);}
  }
  function until(condition,input,limit=100){
    for(let i=0;i<limit&&!condition();i++)step(input);
    assert.ok(condition(),'timed out at '+p.pos.toArray()+' in '+p.state);
  }

  // Turn and shadow the runner on either side of every authored lane.
  // The body must also push while the plates still face the wrong way.
  for(const [i,[dx,dz]] of headings.entries()){
    const actor=level.enemies[i],{homePosition:home}=actor;
    reset(home.z+dz,home.x+dx);
    blocking(actor);
    near(actor.group.getWorldDirection(at).dot(new T.Vector3(dx,0,dz)),1);
    for(const sign of [1,-1]){
      level.playerPos.copy(home);
      level.playerPos.x+=sign*(4*dx+dz);
      level.playerPos.z+=sign*(4*dz-dx);
      for(let n=0;n<40;n++){tick();blocking(actor);}
      near(actor.group.position.x,home.x+sign*dz);
      near(actor.group.position.z,home.z-sign*dx);
      actor.group.getWorldDirection(at);
      near(at.x,sign*dx);near(at.z,sign*dz);
    }
    for(const attack of [false,true]){
      const range=attack?1.8:.95,before=reset(range*dz,range*dx);
      step(attack?spin():idle);
      assert.equal(p.bumps,before+1);
      near(p.walkVelocity.x,dx*TUNING.walkSpeed);near(p.walkVelocity.z,dz*TUNING.walkSpeed);
      if(attack)assert.equal(e.mind.blockedSpin,p.debrisSpinToken);
      blocking();
    }
  }

  // Compare the skinned armour to both live boxes, throughout a reversal,
  // a turn and the recoil. At least one boot must be fixed in world space.
  const mesh=group.getObjectByName('Proxy'),skin=mesh.geometry.attributes.skinIndex;
  const sides=['Right','Left'].map(side=>{
    const id=mesh.skeleton.bones.indexOf(v.joints[side+'Hand']);
    const indices=Array.from({length:skin.count},(_,i)=>i).filter(i=>skin.getX(i)===id);
    assert.ok(indices.length);
    return {side,indices,ankle:v.joints[side+'Ankle'],foot:new T.Vector3(),down:false};
  });
  const shape=new T.Box3(),local=new T.Box3(),toLocal=new T.Matrix4(),tip=new T.Vector3(),origin=new T.Vector3();
  const stats={poses:0,slip:0,plateError:0,crownError:0,drive:0};
  function sample(){
    blocking();
    group.updateMatrixWorld(true);
    toLocal.copy(group.matrixWorld).invert();
    if(stats.poses++%8===0){
      shape.setFromObject(mesh,true);
      stats.crownError=Math.max(stats.crownError,Math.abs(shape.max.y-e.box.max.y));
      near(shape.min.y,e.box.min.y);
    }
    for(const leg of sides){
      const {side,indices,ankle,foot}=leg,box=side==='Right'?e.attackBox:e.mind.otherHand;
      ankle.getWorldPosition(at);
      if(leg.down&&v.planted[ankle.name])stats.slip=Math.max(stats.slip,foot.distanceTo(at));
      leg.down=v.planted[ankle.name];foot.copy(at);
      shape.makeEmpty();local.makeEmpty();
      for(const i of indices){
        mesh.getVertexPosition(i,at).applyMatrix4(mesh.matrixWorld);
        shape.expandByPoint(at);
        local.expandByPoint(at.applyMatrix4(toLocal));
      }
      stats.plateError=Math.max(stats.plateError,shape.min.distanceTo(box.min),shape.max.distanceTo(box.max));
      near(side==='Right'?local.max.x:local.min.x,0);
      assert.ok(v.getAttackPosition(tip,side));
      near(box.getCenter(at).distanceTo(tip),0);
    }
    assert.ok(sides.some(leg=>leg.down),'lost both planted boots');
    assert.ok(sides[0].foot.distanceTo(sides[1].foot)>.4,'boots crossed');
  }
  function hit(x,z){
    at.set(x,.46,z);group.localToWorld(at);
    shape.setFromCenterAndSize(at,new T.Vector3(.8,.8,.8));
    return enemyAttackHits(e,shape,0,origin,level);
  }
  // The square enclosing a diagonal plate must not catch a near miss.
  function corners(){
    const yaw=group.rotation.y,margin=.4*(Math.abs(Math.cos(yaw))+Math.abs(Math.sin(yaw)));
    for(const {side} of sides){
      v.getAttackPosition(tip,side);
      const {x,z}=group.worldToLocal(at.copy(tip)),sign=Math.sign(x);
      // Probe each outer edge so the other plate cannot claim the hit.
      assert.ok(hit(2*x,z+.12+margin-.002)&&origin.distanceTo(tip)<1e-5);
      assert.ok(!hit(2*x,z+.12+margin+.002));
      assert.ok(hit(2*x+sign*(margin-.002),z));
      assert.ok(!hit(2*x+sign*(margin+.002),z));
    }
  }
  reset(1.04);sample();corners();
  const rest=e.attackBox.max.z;
  step(idle);
  assert.ok(e.mind.recoil>0);
  for(const [x,z] of [[0,2],[-1,-4],[e.x1+4,4]]){
    level.playerPos.set(x,0,z);
    for(let i=0;i<64;i++){
      tick();sample();
      if(!x){
        assert.ok(e.attackBox.max.z>=rest-1e-6,'shield withdrew behind its guard line');
        stats.drive=Math.max(stats.drive,e.attackBox.max.z-rest);
      }
    }
    if(!x){assert.ok(stats.drive>0);near(e.attackBox.max.z,rest);}
  }
  near(group.position.x,e.x1);
  near(group.getWorldDirection(at).x,Math.SQRT1_2);corners();
  assert.ok(stats.slip<1e-5&&stats.plateError<1e-5&&stats.crownError<1e-5,JSON.stringify(stats));

  // The outside foot must stop at the edge, a low wall or a live crate.
  reset(-56,-10);tick(60);
  assert.ok(edge.box.min.x>=-8&&edge.box.min.x<-7.85);
  const boots=Array.from({length:skin.count},(_,i)=>i)
    .filter(i=>/(Ankle|Toe)$/.test(mesh.skeleton.bones[skin.getX(i)].name));
  assert.ok(boots.length);
  for(const crate of [false,true])for(const height of [.5,2]){
    reset(6,2);
    const box=new T.Box3(new T.Vector3(1.45,0,-.4),new T.Vector3(1.7,height,.4));
    if(crate)level.crates.push({alive:true,box});else level.walls.push(box);
    // The far corner can swing into even the low wall as the guard
    // pivots on the planted boot. Include the full shuffle and turn.
    for(let i=0;i<52;i++){
      if(i===40)level.playerPos.z=1.1;
      tick();
      blocking();
      group.updateMatrixWorld(true);
      for(const index of boots){
        mesh.getVertexPosition(index,at).applyMatrix4(mesh.matrixWorld);
        assert.ok(!box.containsPoint(at),'boot penetrated the corner');
      }
      assert.ok(Math.max(e.attackBox.max.x,e.mind.otherHand.max.x)<=box.min.x,'shield penetrated the corner');
    }
    assert.ok(group.position.x>0&&group.rotation.y>.6);
    level.playerPos.set(-1,0,6);tick(36);
    near(group.position.x,-1);
    if(crate)level.crates.pop();else level.walls.pop();
  }

  // A wall can cover either hand independently.
  for(const sign of [-1,1]){
    reset();
    level.walls.push(new T.Box3(new T.Vector3(sign<0?-1:.035,0,.42),new T.Vector3(sign<0?-.035:1,2,.45)));
    tick();
    assert.ok(!hit(sign*.61,1.15)&&hit(-sign*.61,1.15));
    level.walls.pop();
  }
  // Respawn against cover. Player collision runs before the first enemy
  // update, so a wall must clip both plates as soon as the round starts.
  level.walls.push(new T.Box3(new T.Vector3(-1,0,.48),new T.Vector3(1,2,.53)));
  for(const input of [idle,spin(),makeInput({moveY:1,grabPressed:true})]){
    const before=reset(input===idle?1.06:1.3);
    assert.ok(e.attackBox.isEmpty()&&e.mind.otherHand.isEmpty());
    step(input);
    assert.ok(e.alive&&p.bumps===before&&p.grounded);
    if(input!==idle)assert.ok(p.spinning||p.sliding);
    assert.ok((p.spinning?p.spinBox:p.feetBox).intersectsBox(e.mind.targetBox));
  }
  level.walls.pop();

  // Real full-speed approaches. Repeatedly holding forward cannot bait a
  // recovery. Releasing the stick leaves a short, fast shove on foot.
  for(const x of [-2.3,0,2.3]){
    const before=reset(7,x),life=[p.lives,p.totalDeaths,p.invulnTimer];
    until(()=>p.bumps>before,run);
    near(group.position.x,x);
    assert.ok(p.state==='air'&&p.walkVelocity.z>=8&&p.vVel>0&&p.pos.z>0);
    const start=p.pos.z;
    for(let i=0;i<100;i++){
      step(x?idle:run);
      blocking();
      assert.ok(!p.freeSkate&&!p.isBailing&&p.pos.z>0);
      assert.deepEqual([p.lives,p.totalDeaths,p.invulnTimer],life);
    }
    if(x)assert.ok(p.grounded&&p.pos.z-start>2&&p.pos.z-start<4&&p.bumps===before+1);
    else assert.ok(p.bumps>=before+3);
  }
  // Coast diagonally through the defended strip, graze either end of
  // the shield, or pass outside. The board and the camera lane have
  // opposite lateral axes. The hop must follow the actual world push.
  for(const sign of [-1,1])for(const path of ['cross','graze','pass']){
    const angle=path==='cross'?sign*Math.PI/6:0;
    const x=path==='cross'?e.x1*.66:e.x1+(path==='graze'?.65:1.8);
    const before=reset(12,sign*x-12*Math.tan(angle));
    p.freeSkate=true;
    p.speed=path==='graze'?TUNING.cruiseSpeed:TUNING.maxSpeed;
    p.axisF.set(Math.sin(angle),0,-Math.cos(angle));
    p.axisL.set(p.axisF.z,0,-p.axisF.x);
    until(()=>p.bumps>before||p.pos.z<-1.5,idle);
    blocking();
    if(path==='pass'){
      assert.ok(p.bumps===before&&p.freeSkate);
      continue;
    }
    const start=p.pos.clone(),launch=p.walkVelocity.clone().normalize();
    assert.ok(start.z>0&&p.state==='air'&&!p.freeSkate&&!p.isBailing);
    if(path==='graze')assert.ok(sign*launch.x>.3);
    until(()=>p.grounded,idle);
    assert.ok(at.subVectors(p.pos,start).setY(0).normalize().dot(launch)>.99);
    assert.ok(p.bumps===before+1&&e.alive&&!p.freeSkate);
  }
  // A fast wheel clip from behind crosses the post within a tick.
  // It still knocks the rider back to the side they came from.
  const crossed=reset(-.75,.91);
  p.freeSkate=true;p.pos.z=.04;
  p.collide(level);
  assert.ok(p.bumps===crossed+1&&p.walkVelocity.z<0&&!p.freeSkate);
  // Re-enter before the first recoil animation finishes.
  const first=reset(1.04);
  step(idle);
  until(()=>!e.mind.guardContact,idle,6);
  assert.ok(e.mind.recoil>0&&p.bumps===first+1);
  p.pos.z=1.04;p.prevPos.copy(p.pos);
  p.collide(level);
  assert.equal(p.bumps,first+2);
  // A step away from the back clears the actual contact even while
  // the player is still close enough to attack. Re-entry must push.
  const behind=reset(-.95);
  p.collide(level);
  p.pos.z=(e.mind.contactBox.min.z+e.mind.targetBox.min.z)/2-p.hitboxHalf.z;
  p.collide(level);
  assert.ok(p.feetBox.intersectsBox(e.mind.targetBox)&&!e.mind.guardContact);
  p.pos.z=-.95;
  p.collide(level);
  assert.equal(p.bumps,behind+2);

  // Continuous contact against a wall is one impact. A new spin still
  // meets the shield immediately, even before the player separates.
  for(const [wall,input] of [[1.615,run],[1.92,idle]]){
    const before=reset(1.1);
    level.walls.push(new T.Box3(new T.Vector3(-2,0,wall),new T.Vector3(2,2,2.1)));
    for(let i=0;i<75;i++){
      step(input);
      assert.ok(p.pos.z>.99&&p.pos.z+p.hitboxHalf.z<wall);
      assert.equal(p.bumps,before+1);
    }
    assert.ok(p.grounded&&!p.freeSkate);
    step(spin());
    assert.equal(p.bumps,before+2);
    level.walls.pop();
  }

  // A live slide beats even an earlier spin contact. A canceled slide
  // grants no protection. Also test the back while the guard pivots.
  for(const mixed of [false,true])for(const sign of [1,-1]){
    const before=reset(sign*2.5);
    const input=makeInput({moveY:sign,grabPressed:true,spinHeld:mixed,spinPressed:mixed});
    until(()=>!e.alive,input,12);
    assert.ok(p.sliding&&p.spinning===mixed&&p.grounded&&p.bumps===before);
    assert.ok(e.attackBox.isEmpty()&&e.mind.otherHand.isEmpty()&&e.mind.contactBox.isEmpty());
  }
  const cancel=reset(5.27),kick=makeInput({moveY:1,grabPressed:true});
  for(let i=0;i<12;i++)step(kick);
  assert.ok(p.sliding&&p.slideTimer<=CONST.slideSpinCancel);
  step(makeInput({moveY:1,spinHeld:true,spinPressed:true}));
  assert.ok(e.alive&&!p.sliding&&p.spinning&&p.bumps===cancel+1);

  // Normal jump, then a spinning descent with only the toe over the lid.
  reset();until(()=>p.pos.z<=4.4,run);
  step(makeInput({moveY:1,jumpPressed:true,jumpHeld:true}));
  step(makeInput({moveY:1,jumpHeld:true}));
  step(makeInput({moveY:1,jumpReleased:true}));
  until(()=>!e.alive,run,45);
  assert.ok(e.state==='stomped'&&p.vVel===TUNING.crateBounce&&!p.airJumpUsed);
  for(const offset of [.419,.421]){
    const before=reset();
    p.pos.set(e.box.max.x+offset,e.box.max.y+.08,0);p.prevPos.copy(p.pos);
    p.state='air';p.grounded=false;p.vVel=-8;p.airJumpUsed=true;
    step(offset<.42?spin():idle);
    assert.equal(e.alive,offset>.42);
    if(!e.alive)assert.ok(p.spinning&&p.vVel===TUNING.crateBounce&&!p.airJumpUsed);
    assert.equal(p.bumps,before);
  }

  // A direct pancake slam is a shove, and nearby ground shock does nothing.
  for(const z of [.5,1.6]){
    const before=reset(z,0,2.7);
    step(makeInput({grabPressed:true,grabHeld:true}));
    assert.ok(p.slamActive&&z<TUNING.slamRadius);
    until(()=>p.grounded,idle);
    assert.equal(p.bumps-before,z<1?1:0);
    blocking();
  }
  reset(1.04);p.uberTimer=2;
  assert.ok(!level.killEnemy(e)&&!level.killEnemy(e,new T.Vector3(10,0,0),{}));
  step(idle);
  assert.ok(e.alive&&p.state==='air'&&p.invincible);

  // Only the subsequent environmental hit spends a Classic reserve.
  p.competitionMode=p.endlessDeaths=false;
  for(const actor of [blade,drop]){
    const before=reset(actor.homePosition.z,actor.homePosition.x+actor.attackSign*1.04);
    p.lives=1;
    step(idle);
    assert.ok(actor.alive&&p.bumps===before+1&&p.state==='air'&&!p.invulnTimer&&p.lives===1);
    until(()=>p.state==='dead',idle);
    if(actor===drop)assert.ok(p.pos.y<level.killY);
    else assert.ok(p.playerBox.intersectsBox(level.pendulums[0].box));
    assert.ok(actor.alive&&p.lives===0&&!p.gameOverPending);
  }
  console.log('PASS directional guard',stats);
},{levelEntry,vitePlugins});
