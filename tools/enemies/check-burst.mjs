// node tools/enemies/check-burst.mjs
import assert from 'node:assert/strict';
import { makeInput, withSkateRuntime } from '../jungle-cup-harness.mjs';

const data={v:1,name:'Burst fire',spawn:[0,.1,10],killY:-12,components:[
  {t:'platform',p:[0,-.5,0],s:[50,1,64]},
  {t:'enemy',foe:'burst',p:[0,0,0]},
  {t:'gate',p:[0,0,-28]},
]};
await withSkateRuntime(async({level,player:p,step,CONST,THREE:T,server})=>{
  const [e]=level.enemies, j=e.visual.joints, dt=CONST.fixedStep;
  const mesh=e.group.getObjectByName('Proxy'), triangles=mesh.geometry.index.count/3;
  const at=new T.Vector3(), forward=new T.Vector3(), bounds=new T.Box3();
  const near=(a,b,label='')=>assert.ok(Math.abs(a-b)<1e-6,label+' '+a+' vs '+b);
  const tick=(n=1)=>{
    for(let i=0;i<n;i++){
      level.time+=dt;
      level.updateEnemies(dt);level.updateProjectiles(dt);
    }
  };
  const reset=(x=0,y=0,z=10,hard=true)=>{
    p.respawn(level,hard);level.enemyTargetLive=true;
    level.playerPos.set(x,y,z);
    assert.ok(e.alive&&e.state==='track'&&!e.mind.locked&&!e.mind.volley&&!e.mind.pathPhase);
    assert.ok(!level.projectiles.length&&!e.signal.visible);
  };
  const origin=()=>j.Muzzle.getWorldPosition(new T.Vector3());
  const wall=z=>new T.Box3(new T.Vector3(-1,0,z),new T.Vector3(1,2,z+.012));
  assert.ok(triangles<30000);

  // Count actual exposed crowns against the skinned sleeve faces, including
  // any inherited drum rotation, axial stroke or non-uniform scale.
  const ids=mesh.geometry.attributes.skinIndex, bones=mesh.skeleton.bones;
  function rounds(){
    e.group.updateMatrixWorld(true);
    j.Muzzle.getWorldDirection(forward);
    const depth=new Array(bones.length).fill(-Infinity);
    for(let i=0;i<ids.count;i++){
      const id=ids.getX(i);
      const z=mesh.getVertexPosition(i,at).applyMatrix4(mesh.matrixWorld).dot(forward);
      depth[id]=Math.max(depth[id],z);
    }
    const front=name=>depth[bones.indexOf(j[name])];
    return [1,2,3].map(i=>front('Round'+i)>front('Chamber'+i)).map(Number).join('');
  }
  reset();
  assert.equal(rounds(),'111');
  let line,aim,socket;
  for(let n=1;n<=226;n++){
    tick();
    e.group.updateMatrixWorld(true);
    bounds.setFromObject(mesh,true);
    near(bounds.min.y,0,'planted');near(bounds.max.y,e.box.max.y,'stomp plane');
    assert.ok(e.spinKill&&e.stompKill&&e.meleeKill&&e.slamKill&&e.touchHurt&&!e.spinRecoil);
    assert.equal(e.signal.visible,n>=78&&n<142);
    if(n===98){
      line=e.mind.velocity.clone();aim=e.mind.target.clone();
      assert.ok(e.mind.locked&&origin().z<.63);near(j.Drum.rotation.z,0,'chamber aligned');
    }
    if(n>=98&&n<152)assert.ok(e.mind.locked&&e.mind.target.equals(aim));
    if(n>=112&&n<152){
      const i=Math.floor((n-112)/15), age=(n-112)%15;
      assert.equal(e.mind.pathPhase,i+1);
      assert.equal(level.projectiles.length,i+1);
      if(!age){
        const shot=level.projectiles[i];
        socket??=origin();
        near(shot.previous.distanceTo(socket),0,'launch from fixed socket');
        near(shot.vel.distanceTo(line.clone().multiplyScalar(10.5)),0,'fixed velocity');
        near(j.Muzzle.getWorldDirection(forward).distanceTo(line),0,'barrel');
        near(j.Drum.rotation.z,-i*2*Math.PI/3,'next chamber');
        near(j.Flash.scale.x,1,'release flash');
      }
      if(age===2)assert.ok(origin().z<socket.z-.11,'missing kick');
      if(age===6){
        assert.ok(origin().z>socket.z+.05,'missing return');
        assert.equal(rounds(),['011','001','000'][i]);
      }
      if(age===10)near(origin().distanceTo(socket),0,'settle before next shot');
    }
    if([111,112,126,127,142,153].includes(n)){
      const before=origin(), loaded=rounds(), count=level.projectiles.length;
      level.updateEnemies(0);
      near(origin().distanceTo(before),0,'paused socket');
      assert.equal(rounds(),loaded);assert.equal(level.projectiles.length,count);
    }
    if(n===152)assert.equal(rounds(),'000');
    if(n===179)assert.equal(rounds(),'100');
    if(n===190)assert.equal(rounds(),'110');
    if(n===201)assert.equal(rounds(),'111');
  }
  assert.equal(e.state,'track');near(j.Barrel.scale.z,1);

  // The target can change height and cross the lane after commitment.
  for(const [x,y,z] of [[-6,2,-10],[9,1,3],[7,0,-9]]){
    reset(x,y,z);tick(98);
    const mark=e.mind.target.clone(), ray=e.mind.velocity.clone();
    level.playerPos.add(new T.Vector3(1.7,1,-1.8));
    let first;
    for(const gap of [14,15,15]){
      tick(gap);
      const shot=level.projectiles.at(-1);
      first??=origin();
      assert.ok(e.mind.target.equals(mark));
      near(shot.previous.distanceTo(first),0,'oblique socket');
      near(shot.vel.clone().normalize().distanceTo(ray),0,'oblique bearing');
      near(j.Muzzle.getWorldDirection(forward).distanceTo(ray),0,'oblique bore');
    }
    assert.equal(level.projectiles.length,3);
  }

  // Cover consumes its slot without recoil, flash, sound or a deferred shot.
  const {sfx}=await server.ssrLoadModule('/src/audio.ts'), play=sfx.play;
  let sounds=0;
  sfx.play=name=>{if(name==='enemySentryFire')sounds++;};
  try{
    for(const z of [.4,1.8]){
      reset();sounds=0;tick(126);
      level.walls.push(wall(z));tick();level.walls.pop();
      assert.equal(e.mind.pathPhase,2);assert.equal(e.mind.volley,1);
      for(let n=127;n<142;n++){
        near(origin().distanceTo(socket),0,'phantom recoil');
        assert.ok(j.Flash.scale.x<.5);
        assert.equal(level.projectiles.length,1);assert.equal(sounds,1);
        if(n===134)assert.equal(rounds(),'001');
        tick();
      }
      assert.equal(sounds,2);assert.equal(level.projectiles.length,2);
      near(level.projectiles[1].previous.distanceTo(socket),0);
      tick(2);assert.ok(origin().z<socket.z-.11);
    }
    reset();sounds=0;tick(111);level.walls.push(wall(2));tick();level.walls.pop();
    assert.equal(e.state,'cooldown');assert.equal(sounds,0);
    tick(30);assert.equal(rounds(),'111');near(j.Barrel.scale.z,1);
    for(const z of [-7,4]){
      reset();sounds=0;tick(112);level.playerPos.z=z;tick();level.playerPos.z=10;tick(39);
      assert.equal(sounds,1);assert.equal(level.projectiles.length,1);
      assert.equal(e.state,'cooldown');assert.equal(rounds(),'000');
    }
  }finally{sfx.play=play;}

  // From rest on the centreline, a 24-tick sidestep stops just inside
  // the .72 m edge. One tick longer clears all three. Spin cannot parry.
  for(const [side,held] of [[-1,24],[-1,25],[1,25],[0,0]]){
    reset();const input=makeInput();
    for(let n=1;n<=202;n++){
      input.moveX=n>102&&n<=102+held?side:0;
      input.spinPressed=input.spinHeld=!side&&n===154;
      step(input);
      if(p.state==='dead')break;
    }
    assert.equal(p.state==='dead',held<25,'controller '+side+' '+held+' at '+p.pos.toArray());
  }
  reset();tick(130);const old=level.projectiles.slice();
  reset(0,0,10,false);assert.ok(old.every(pr=>!pr.mesh.parent));
  tick(111);assert.ok(!level.projectiles.length);tick(16);
  p.pos.set(0,0,1.4);p.prevPos.copy(p.pos);p.spinTimer=.2;p.collide(level);
  assert.ok(!e.alive&&!level.projectiles.length&&p.points===CONST.ptsEnemy,'body counter');

  // Reproduce the wharf sight lines on this flat deck using source placements.
  const {ENEMY_LAB_LEVEL:lab,LAB_APPROACHES}=await server.ssrLoadModule('/src/levels/enemy-lab.ts');
  const {CRATE_SIZE:size}=await server.ssrLoadModule('/src/crateDimensions.ts');
  const {enemyProjectileHits}=await server.ssrLoadModule('/src/enemies/combat.ts');
  const gun=lab.components.find(c=>c.foe==='burst');
  const cover=lab.components.find(c=>c.t==='crate'&&c.grp===gun.grp);
  const start=LAB_APPROACHES.find(a=>a.kind==='burst');
  const box=new T.Box3().setFromCenterAndSize(new T.Vector3(cover.p[0],size/2,cover.p[2]-gun.p[2]),
    new T.Vector3(size,size,size));
  e.headStart=gun.phase;e.wake=gun.wake;e.homePosition.x=gun.p[0];
  for(const x of [start.x,-3,cover.p[0]]){
    reset();const shots=[];let hit=0;
    level.crates.push({alive:true,box});
    try{
      for(let n=1;n<=110;n++){
        const z=-start.distance-gun.p[2]-n*9*dt;
        level.playerPos.set(x,0,z);tick();
        if(e.mind.volley>shots.length)shots.push(n);
        bounds.min.set(x-.4,.06,z-.4);bounds.max.set(x+.4,.86,z+.4);
        if(!hit&&level.projectiles.some(ball=>enemyProjectileHits(bounds,ball)))hit=n;
      }
    }finally{level.crates.pop();}
    if(x===start.x){assert.deepEqual(shots,[38,53,68]);assert.equal(hit,66);}
    else if(x===cover.p[0])assert.deepEqual(shots,[]);
    else assert.ok(!hit&&shots.length===3,'outside lane');
  }
  console.log('PASS burst, '+triangles+' triangles, ticks 112/127/142, dry slots, locked ray, '+
    'recoil, reload, spin, sidesteps, soft reset, 9 m/s wharf centre, cover and bypass');
},{levelEntry:{id:'check-burst',name:data.name,data}});
