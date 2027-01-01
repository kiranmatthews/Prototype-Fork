// node tools/enemies/check-burst.mjs
import assert from 'node:assert/strict';
import { makeInput, withSkateRuntime } from '../jungle-cup-harness.mjs';

const data={v:1,name:'Laser beam',spawn:[0,.1,10],killY:-12,components:[
  {t:'platform',p:[0,-.5,0],s:[160,1,96]},
  {t:'enemy',foe:'burst',p:[0,0,0]},
  {t:'enemy',foe:'burst',p:[50,0,0],yaw:180,omni:true},
  {t:'platform',p:[-50,1.9,0],s:[2,3.8,2]},
  {t:'enemy',foe:'burst',p:[-50,3.8,0],yaw:90},
  {t:'gate',p:[0,0,-42]},
]};
await withSkateRuntime(async({level,player:p,step,CONST,TUNING,THREE:T,server})=>{
  const {enemyAttackHits}=await server.ssrLoadModule('/src/enemies/combat.ts');
  const {GUN}=await server.ssrLoadModule('/src/enemies/ranges.ts');
  const [post,omni,high]=level.enemies, j=post.visual.joints, dt=CONST.fixedStep;
  const mesh=post.group.getObjectByName('Proxy'), triangles=mesh.geometry.index.count/3;
  const at=new T.Vector3(), forward=new T.Vector3(), right=new T.Vector3(), size=new T.Vector3();
  const bounds=new T.Box3(), origin=new T.Vector3();
  const near=(a,b,label='')=>assert.ok(Math.abs(a-b)<1e-5,label+' '+a+' vs '+b);
  const tick=(n=1)=>{
    for(let i=0;i<n;i++){
      level.time+=dt;level.updateEnemies(dt);level.updateProjectiles(dt);
      assert.equal(level.projectiles.length,0,'a laser cannot spawn a shot');
    }
  };
  const reset=(x=0,y=0,z=10,hard=true)=>{
    p.rawInput=makeInput();p.respawn(level,hard);level.enemyTargetLive=true;
    level.playerPos.set(x,y,z);
    for(const e of level.enemies){
      assert.ok(e.alive&&e.state==='track'&&!e.mind.locked&&!e.mind.volley&&!e.mind.pathPhase);
      assert.ok(!e.signal.visible&&(!e.attackBox||e.attackBox.isEmpty()));
    }
  };
  const wall=z=>new T.Box3(new T.Vector3(-1,0,z),new T.Vector3(1,2,z+.012));
  function probe(e,depth,offset=0,up=0,half=.0001){
    const m=e.mind,d=m.velocity;
    right.set(d.z,0,-d.x).normalize();
    at.copy(m.origin).addScaledVector(d,depth).addScaledVector(right,offset);
    at.y+=up;
    bounds.setFromCenterAndSize(at,size.setScalar(2*half));
    return enemyAttackHits(e,bounds,0,origin,level);
  }
  // Inspect the actual uploaded triangles through the whole wrist stroke.
  // The warning, contact and illuminated core span the same pitched line.
  function checkLine(e){
    const m=e.mind, socket=e.visual.joints.Muzzle;
    near(socket.getWorldPosition(at).distanceTo(m.origin),0,'socket');
    near(socket.getWorldDirection(forward).distanceTo(m.velocity),0,'bearing');
    const signal=e.signal.mesh,{attributes:{position},drawRange}=signal.geometry;
    near(signal.position.distanceTo(m.origin),0,'light starts at socket');
    assert.ok(drawRange.count>0&&drawRange.count<=position.count);
    let start=Infinity,end=-Infinity;
    for(let i=0;i<drawRange.count;i++){
      const z=at.fromBufferAttribute(position,i).dot(forward);
      start=Math.min(start,z);end=Math.max(end,z);
      assert.ok(at.length()<=signal.geometry.boundingSphere.radius);
    }
    near(start,0,'first vertex');near(end,m.origin.distanceTo(m.target),'last vertex');
  }
  assert.ok(triangles<30000);
  reset();
  let ray,mark;
  for(let n=1;n<=244;n++){
    tick();
    post.group.updateMatrixWorld(true);
    bounds.setFromObject(mesh,true);
    near(bounds.min.y,0,'planted');near(bounds.max.y,post.box.max.y,'stomp plane');
    assert.ok(post.spinKill&&post.stompKill&&post.meleeKill&&post.slamKill&&post.touchHurt);
    const live=n>=134&&n<170;
    assert.equal(post.state,n<78||n===244?'track':n<134?'charge':live?'fire':'cooldown','tick '+n);
    assert.equal(post.signal.visible,n>=78&&n<170);
    assert.equal(post.mind.locked,n>=98&&n<170);
    if(n===98){
      ray=post.mind.velocity.clone();mark=post.mind.target.clone();
      assert.ok(j.Leaf0.position.y<.19,'iris failed to close');
    }
    if(post.signal.visible)checkLine(post);
    if(post.mind.locked){
      assert.ok(post.mind.target.equals(mark)&&post.mind.velocity.equals(ray));
      near(post.mind.pathPhase,20,'reach');
    }
    assert.equal(probe(post,9),live,'continuous damage on tick '+n);
    if(live){
      assert.ok(j.Leaf0.position.y>.30,'iris obstructs lens');
      assert.ok(probe(post,9,.139)&&!probe(post,9,.141));
      assert.ok(probe(post,9,0,.139)&&!probe(post,9,0,.141));
      assert.ok(!probe(post,9,.12,.12),'square corner');
      assert.ok(!probe(post,-.01)&&!probe(post,post.mind.origin.distanceTo(mark)+.01),'beyond end caps');
      assert.ok(probe(post,9,.539,0,.4)&&!probe(post,9,.541,0,.4),'player edge');
    }
    if([90,98,133,134,137,169,170].includes(n)){
      const before=j.Muzzle.getWorldPosition(at).clone(), warning=post.mind.warning;
      level.updateEnemies(0);
      near(j.Muzzle.getWorldPosition(at).distanceTo(before),0,'paused socket');
      near(post.mind.warning,warning,'paused warning');
      assert.equal(probe(post,9),live);
    }
    if(n===134)near(j.Barrel.scale.z,.735/.62);
    if(n===137)assert.ok(j.Barrel.scale.z<1.10,'missing compression');
    if(n===142)assert.ok(j.Barrel.scale.z>1.20,'missing rebound');
  }
  near(j.Barrel.scale.z,1);near(j.LeftBrace.scale.x,1);
  tick(134);assert.equal(post.state,'fire','default repeat');

  for(const reach of [20,12,32]){
    post.fireRange=reach===20?undefined:reach;
    reset(0,0,reach+.01);tick(170);
    assert.equal(post.state,'track','beyond the post');
    level.playerPos.z=reach-.1;tick(57);
    assert.equal(post.state,'fire');
    near(post.mind.pathPhase,reach);
    checkLine(post);
  }
  post.fireRange=undefined;

  // The standard post cannot swivel into its blind half. The side post
  // still pitches down from its plinth and the all-around post can face
  // directly away from its authored heading.
  for(const [e,x,z] of [[post,0,-10],[high,-60,0]]){
    reset(x,0,z);tick(170);
    assert.ok(e.state==='track'&&!e.signal.visible);
  }
  assert.ok(omni.omni&&!post.omni&&omni.visual.joints.Azimuth.scale.x>j.Azimuth.scale.x);
  for(const [e,x,y,z] of [[post,9,2,9],[high,-39,0,1],[omni,50,0,12],[omni,42,1,-8],[omni,58,2,-5],[omni,59,0,5]]){
    reset(x,y,z);tick(98);
    assert.ok(e.mind.locked);
    const {mind:m}=e,line=m.velocity.clone(), end=m.target.clone();
    level.playerPos.add(new T.Vector3(1.8,1.4,-1.5));tick(36);
    assert.equal(e.state,'fire');checkLine(e);
    assert.ok(line.equals(m.velocity)&&end.equals(m.target));
    assert.ok(probe(e,7,.13)&&!probe(e,7,.16),'oblique edge');
    assert.ok(probe(e,7)&&origin.distanceTo(at)<.001,'contact location');
    if(e===high)assert.ok(m.target.y>0&&m.target.y<.15,'deck clips downward shot');
  }
  reset(0,8,.1);tick(150);
  assert.ok(post.state==='track'&&!post.signal.visible,'no shot through the roof of the post');
  reset(-44,0,0);tick(150);
  assert.ok(high.state==='track'&&!high.signal.visible,'plinth blocks steep decline');
  reset(0,11.2,6);tick(98);
  assert.ok(post.mind.locked&&j.Pad.scale.z<1,'clear the lens at a steep pitch');
  near(j.Pad.getWorldPosition(at).y,post.box.max.y,'stomp height');
  tick(36);assert.equal(post.state,'fire');checkLine(post);
  tick(90);near(j.Pad.scale.z,1,'lid restored after the shot');

  // Cover tests the entire profile. Walls can appear before lock, during
  // the hold, at ignition, inside the muzzle or mid-beam. A broken wall
  // cannot expose an unmarked part of the line on the next tick.
  const {sfx}=await server.ssrLoadModule('/src/audio.ts'),play=sfx.play;
  let sounds=0;
  sfx.play=name=>{if(name==='enemySentryFire')sounds++;};
  try{
    reset();tick(170);assert.equal(sounds,1);
    // The centre can miss by a hand's breadth and the outer rim still
    // touch. Neither an invisible charge nor a last-tick reacquisition.
    const edge=wall(4);edge.min.x=.1;
    reset();sounds=0;level.walls.push(edge);tick(145);level.walls.pop();
    assert.ok(post.state==='track'&&!post.signal.visible&&!sounds);
    reset();tick(85);assert.ok(post.signal.visible);
    level.walls.push(edge);tick();level.walls.pop();tick(50);
    assert.ok(!post.signal.visible&&!post.mind.locked&&!sounds);
    for(const z of [.4,4]){
      reset();sounds=0;level.walls.push(wall(z));tick(150);
      assert.equal(post.state,'track');level.walls.pop();
      tick(8);assert.equal(post.state,'charge');
      level.walls.push(wall(z));tick(25);level.walls.pop();
      assert.equal(post.state,'cooldown');assert.equal(sounds,0);
      tick(26);near(j.Barrel.scale.z,1,'aborted charge settled');
    }
    reset();sounds=0;tick(133);
    level.walls.push(wall(.4));tick();level.walls.pop();
    assert.ok(!post.signal.visible&&!post.mind.locked&&!sounds);
    for(const n of [99,133,147]){
      reset();tick(n);
      level.walls.push(wall(4));tick();
      assert.ok(post.signal.visible);checkLine(post);
      assert.ok(post.mind.target.z<=4&&post.mind.target.z>3.99);
      level.walls.pop();tick(Math.max(1,149-n));
      assert.ok(probe(post,2)&&!probe(post,4));
      assert.ok(post.mind.target.z<=4);
      level.walls.push(wall(.3));tick();level.walls.pop();
      assert.ok(!post.signal.visible&&post.attackBox.isEmpty());
    }
  }finally{sfx.play=play;}
  reset(8,0,8);tick(140);
  const screen=wall(4);screen.min.x=3;screen.max.x=5;level.walls.push(screen);
  level.refreshJetCover(post);
  near(post.mind.target.z+.14*Math.SQRT1_2,4,'angled face contact');
  assert.ok(probe(post,2)&&!probe(post,6));
  checkLine(post);level.walls.pop();
  reset();tick(140);
  const face=new T.Mesh(new T.BoxGeometry(1,1.5,.2),new T.MeshBasicMaterial());
  face.position.set(0,.75,3);face.updateMatrixWorld();
  level.groundMeshes.push(face);tick();level.groundMeshes.pop();
  assert.ok(post.mind.target.z>2.89&&post.mind.target.z<=2.90);checkLine(post);
  face.geometry.dispose();face.material.dispose();

  // A falling crate settles after the enemy step. Its near side trims
  // the very same frame of light and contact before the next player step.
  reset();tick(140);
  const crate={alive:true,box:new T.Box3(),mesh:new T.Group(),fallVel:6};
  crate.mesh.userData.groundBaseY=0;crate.mesh.position.set(0,1.51,3);
  crate.box.setFromCenterAndSize(crate.mesh.position,size.setScalar(.96));
  level.crates.push(crate);level.update(dt);
  assert.ok(post.mind.target.z>2.51&&post.mind.target.z<2.53,'falling crate');
  assert.ok(probe(post,1)&&!probe(post,3));checkLine(post);
  level.crates.pop();
  reset();tick(140);reset(0,0,10,false);tick(110);
  assert.ok(!probe(post,9),'soft reset');
  level.playerPos.z=4.5;tick();
  assert.ok(!post.signal.visible&&post.state==='cooldown','close before release');

  // Exercise actual movement, rear hits and a late crossing. A spin can
  // defeat the post, but cannot parry its light in the middle of the lane.
  for(const action of ['idle','spin','rear','left','right']){
    const x=action==='rear'?50:0;
    reset(x);p.pos.x=p.prevPos.x=x;
    const input=makeInput();
    let death=0;
    for(let n=1;n<=180;n++){
      input.moveX=n>105&&n<134?(action==='left'?-1:action==='right'?1:0):0;
      input.spinPressed=input.spinHeld=action==='spin'&&n===130;
      step(input);
      if(p.state==='dead'){death=n;break;}
    }
    assert.equal(death,action==='left'||action==='right'?0:135,'controller '+action);
  }
  // A cold start, a board and an already running approach to a sleeping
  // lens all get a full warning, even when the post must turn around.
  for(const e of [post,omni])for(const mode of ['run','ride','wake'])for(const dodge of [false,true]){
    const mounted=mode==='ride',late=mode==='wake';
    if(late)e.wake=GUN.inner+TUNING.walkSpeed*(GUN.laserCharge+4*dt);
    const position=e.homePosition.clone().add(new T.Vector3(0,.1,GUN.beam+(late?GUN.inner:0)));
    const heading=new T.Vector3(0,0,-1);
    p.respawn(level,true,false,{position,heading});
    if(mounted){p.resetPosition(level,p.pos,heading);p.invulnTimer=0;}
    const input=makeInput({moveY:1});
    let start,lock,fire,hit;
    for(let n=1;n<=240&&p.pos.z>0;n++){
      input.moveX=dodge&&lock&&(n-lock)*dt>=.2&&p.pos.x>position.x-2?-1:0;
      step(input);
      if(n===1)assert.equal(p.boardCombat,mounted);
      if(e.state==='charge')start??=n;
      if(e.mind.locked)lock??=n;
      if(e.state==='fire')fire??=n;
      if(p.state==='dead'){hit=n;break;}
    }
    assert.ok(start&&lock&&fire,'cold approach should draw a beam');
    near((lock-start)*dt,GUN.lock,'closing track');
    near((fire-start)*dt,GUN.laserCharge,'closing charge');
    if(dodge)assert.ok(!hit&&p.pos.z<=0,'sidestep after lock');
    else assert.equal(hit,fire+1,'first contact on ignition');
    if(late)e.wake=undefined;
  }
  for(const n of [154,169,170]){
    reset();tick(120);level.playerPos.x=2;tick(n-120);
    p.pos.set(0,0,10);p.prevPos.copy(p.pos);p.collide(level);
    assert.equal(p.state==='dead',n<170,'cross back '+n);
  }
  reset();tick(140);
  p.pos.set(0,0,1.4);p.prevPos.copy(p.pos);p.spinTimer=.2;p.collide(level);
  assert.ok(!post.alive&&post.attackBox.isEmpty()&&!post.signal.visible&&p.points===CONST.ptsEnemy,'body counter');

  // Mirror both wharf lessons including their actual start, wake, post,
  // heading and cover. An uninterrupted run down the middle is caught.
  const {ENEMY_LAB_LEVEL:lab,LAB_APPROACHES}=await server.ssrLoadModule('/src/levels/enemy-lab.ts');
  const {CRATE_SIZE:r}=await server.ssrLoadModule('/src/crateDimensions.ts');
  for(const [e,lesson] of [[post,'burst'],[omni,'laser360']]){
    const gun=lab.components.find(c=>c.foe==='burst'&&!!c.omni===!!e.omni);
    const cover=lab.components.find(c=>c.t==='crate'&&c.grp===gun.grp);
    const start=LAB_APPROACHES.find(a=>a.kind===lesson);
    const box=new T.Box3().setFromCenterAndSize(new T.Vector3(cover.p[0],r/2,cover.p[2]-gun.p[2]),size.setScalar(r));
    assert.equal(gun.yaw??0,e.omni?180:0);
    e.headStart=gun.phase;e.wake=gun.wake;e.homePosition.x=gun.p[0];
    for(const x of [start.x,-3,cover.p[0]]){
      reset();let hit=0,fire=0;
      level.crates.push({alive:true,box});
      try{
        for(let n=1;n<=110;n++){
          const z=-start.distance-gun.p[2]-n*9*dt;
          level.playerPos.set(x,0,z);tick();
          if(!fire&&e.state==='fire')fire=n;
          bounds.min.set(x-.4,.06,z-.4);bounds.max.set(x+.4,.86,z+.4);
          if(!hit&&enemyAttackHits(e,bounds,0,origin,level))hit=n;
        }
      }finally{level.crates.pop();}
      if(x===start.x)assert.ok(fire>0&&hit===fire,lesson+' centre '+[fire,hit]);
      else if(x===cover.p[0])assert.equal(fire,0,lesson+' cover');
      else assert.ok(!hit&&fire,lesson+' outside');
    }
    e.homePosition.x=e===post?0:50;e.wake=e.headStart=undefined;
  }
  console.log('PASS laser beam, '+triangles+' triangles, 36 live frames, no projectiles, pitched contact, '+
    'cover, spin, both wharf lessons, rear hits, sidesteps, late crossing and reset');
},{levelEntry:{id:'check-burst',name:data.name,data}});
