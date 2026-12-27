// node tools/enemies/check-leaper.mjs
import assert from 'node:assert/strict';
import {makeInput,withSkateRuntime} from '../jungle-cup-harness.mjs';

const levelEntry={id:'breach-test',name:'Breach',data:{
  v:1,name:'Breach',spawn:[0,.1,5],killY:-24,components:[
    {t:'platform',p:[0,-.5,0],s:[12,1,48]},
    {t:'enemy',foe:'leaper',p:[0,1.32,0],amp:4.42,range:8.6,cycle:2.7},
    {t:'enemy',foe:'leaper',p:[16,2.2,-8],amp:11,range:.2,yaw:90},
    {t:'enemy',foe:'leaper',p:[-16,2.2,-8],amp:11,range:0,wake:6,phase:1},
    {t:'gate',p:[0,0,-22]},
  ]}};
await withSkateRuntime(async({THREE:T,server,level,player:p,CONST,TUNING,step})=>{
  const {LEAPER}=await server.ssrLoadModule('/src/enemies/leaper.ts');
  const {crossesEnemyTop,enemyBodyHits}=await server.ssrLoadModule('/src/enemies/combat.ts');
  const dt=CONST.fixedStep,[pier,deep,waiting]=level.enemies;
  const mesh=pier.group.getObjectByName('Proxy'),triangles=mesh.geometry.index.count/3;
  assert.equal(dt,1/60);
  assert.ok(triangles<=30000);
  const warn=Math.round(LEAPER.warn/dt),air=Math.round(LEAPER.air/dt);
  function tick(n=1){
    for(let i=0;i<n;i++){level.time+=dt;level.updateEnemies(dt);}
  }
  function reset(){
    level.playerPos.set(0,.1,5);
    level.reset(true);
    p.rawInput=makeInput();
    p.respawn(level,true);
    p.competitionMode=false;
    p.pos.set(0,.01,5);
    p.prevPos.copy(p.pos);
    p.grounded=true;p.state='ride';p.speed=TUNING.walkSpeed;
    p.vVel=p.spinTimer=p.slideTimer=p.uberTimer=p.invulnTimer=0;
    assert.equal(pier.dir,1);
    assert.ok(pier.mind.previousBox.isEmpty()&&!pier.fish.paid&&!pier.fish.rest);
  }
  const point=new T.Vector3(),plate=new T.Box3(),corner=new T.Box3();
  let poses=0,clearance=Infinity,plateError=0;
  function inspect(e){
    const j=e.visual.joints,m=e.mind,proxy=e.group.getObjectByName('Proxy');
    e.group.updateMatrixWorld(true);
    assert.ok(e.group.scale.equals(point.setScalar(1)));
    assert.ok(j.Root.scale.equals(point.setScalar(1)));
    for(const bone of e.visual.skeleton.bones)assert.ok(bone.matrixWorld.elements.every(Number.isFinite));
    if(e.state!=='leap'){
      assert.ok(!e.spinKill&&!e.stompKill&&!e.touchHurt);
      assert.ok(e.box.isEmpty()&&m.targetBox.isEmpty()&&m.contactBox.isEmpty());
      return;
    }
    poses++;
    assert.ok(e.touchHurt&&e.spinKill&&!e.meleeKill&&!e.slamKill);
    assert.ok(Math.abs(j.Centre.rotation.x+Math.atan2(e.vy,LEAPER.carry))<1e-6);
    let high=-Infinity;
    plate.makeEmpty();
    const index=e.visual.skeleton.bones.indexOf(j.Back),attrs=proxy.geometry.attributes;
    for(let i=0;i<attrs.position.count;i++){
      proxy.getVertexPosition(i,point).applyMatrix4(proxy.matrixWorld);
      assert.ok(m.targetBox.containsPoint(point),'spin missed a visible fin');
      high=Math.max(high,point.y);
      if(attrs.skinIndex.getX(i)===index)plate.expandByPoint(point);
      if(e===pier&&Math.abs(point.x)<=6)clearance=Math.min(clearance,point.y);
    }
    if(!e.stompKill)return;
    assert.ok(j.Bill.scale.z<.3);
    plateError=Math.max(plateError,Math.abs(high-e.box.max.y),plate.max.distanceTo(e.box.max),
      Math.abs(plate.min.x-e.box.min.x),Math.abs(plate.min.z-e.box.min.z));
    if(e.stateT<.45)return;
    const old=m.previousBox;
    const a=old.getCenter(new T.Vector3()),b=e.box.getCenter(new T.Vector3());
    const across=e.axis==='x'?'z':'x';
    a[across]=old.max[across]+.419;b[across]=e.box.max[across]+.419;
    a.y=old.max.y+.09;b.y=e.box.max.y-.69;
    assert.ok(crossesEnemyTop(e,a,b),'missed the moving lip');
    a[across]+=.002;b[across]+=.002;
    assert.ok(!crossesEnemyTop(e,a,b),'caught empty air');
    b.y=a.y;
    assert.ok(!crossesEnemyTop(e,a,b),'stationary feet bounced');
  }
  reset();
  const tell=[],arcs=[],turn=[];
  const idle=waiting.group.position.clone();
  for(let n=1;n<=330;n++){
    tick();
    assert.ok(waiting.asleep&&waiting.group.position.equals(idle)&&!waiting.signal.visible);
    assert.ok(waiting.box.isEmpty()&&waiting.mind.targetBox.isEmpty());
    for(const e of [pier,deep])inspect(e);
    if(pier.stateT===0){
      if(pier.state==='spout')tell.push(n);
      if(pier.state==='leap')arcs.push(n);
    }
    if(pier.state==='spout'){
      assert.ok(pier.signal.visible&&pier.mind.locked);
      assert.equal(pier.group.position.x,pier.mind.origin.x);
    }
    if(n>=warn&&n<warn+air){
      const u=(n-warn)/air;
      assert.ok(Math.abs(deep.group.position.z-(-8.2+.4*u))<1e-6);
      assert.ok(Math.abs(deep.group.position.y-(-8.8+44*u*(1-u)))<1e-6);
      if(deep.stompKill)turn.push(n-warn);
    }
    if(n===warn+30){
      assert.ok(Math.abs(pier.group.position.x)<1e-6);
      assert.ok(Math.abs(pier.group.position.y-1.32)<1e-6);
      const snapshot=pier.box.clone();
      level.updateEnemies(0);
      assert.ok(pier.box.equals(snapshot));
    }
    if(n===warn+12){
      const c=deep.mind.contactBox;
      corner.max.copy(c.max);corner.min.copy(c.max).addScalar(-.04);
      corner.min.z=c.min.z;corner.max.z=c.min.z+.04;
      assert.ok(c.intersectsBox(corner)&&!enemyBodyHits(deep,corner),'air beside rising bill hurts');
    }
  }
  assert.deepEqual(arcs,[28,190]);
  assert.equal(arcs[1]-tell[1],28);
  assert.equal(turn[0],24);
  assert.equal(turn.length,36);
  assert.ok(clearance>.3,'clipped the wharf');
  assert.ok(plateError<1e-5,'surface error '+plateError);
  level.playerPos.copy(waiting.homePosition);tick();
  assert.ok(!waiting.asleep);
  level.reset(false);
  assert.ok(waiting.asleep&&waiting.group.position.equals(idle));
  // No pose injection here. Approach at a run and vary a single tap
  // across the moving back, then jump too late and try a ground spin.
  const round=Math.round(pier.fish.cycle/dt);
  for(const jump of [29,30,31,32,33,48,0]){
    reset();
    let n=1;
    for(;n<70;n++){
      step(makeInput({moveY:1,jumpPressed:n===jump,jumpHeld:n===jump,jumpReleased:!!jump&&n===jump+1,
        spinHeld:!jump&&n>=48&&n<51,spinPressed:!jump&&n===48}));
      if(!pier.alive||pier.state==='bonk'||p.state==='dead')break;
    }
    if(jump===48){
      assert.ok(pier.alive&&p.state==='dead','an upward pass earned a landing');
      continue;
    }
    assert.notEqual(p.state,'dead');
    assert.ok(pier.fish.paid&&pier.mind.targetBox.isEmpty()&&!pier.touchHurt);
    if(jump){
      assert.equal(pier.state,'bonk');
      assert.equal(p.vVel,TUNING.crateBounce);
      assert.ok(!p.airJumpUsed&&pier.alive);
    }else{
      assert.ok(!pier.alive&&pier.flungVel);
    }
    if(jump===31||!jump){
      // The whole next pass is skipped. A spin costs an extra round.
      const expected=(jump?2:3)*round+warn;
      while(n<expected){
        tick();n++;
        if(n<expected)assert.notEqual(pier.state,'leap','early return after '+jump);
      }
      assert.ok(pier.alive&&pier.state==='leap'&&pier.fish.paid);
      assert.ok(pier.group.visible&&pier.group.rotation.x===0);
      tick(30);
      assert.ok(!level.killEnemy(pier,undefined,undefined,undefined,'stomp'),'returned pass paid twice');
    }
  }
  console.log('PASS '+poses+' breach poses, '+clearance.toFixed(3)+' m wharf clearance, '+
    plateError.toExponential(2)+' m plate error, '+triangles+' triangles, five running jumps, spin and returns');
},{levelEntry});
