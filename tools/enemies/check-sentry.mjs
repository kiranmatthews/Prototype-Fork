// node tools/enemies/check-sentry.mjs
import assert from 'node:assert/strict';
import { makeInput, withSkateRuntime } from '../jungle-cup-harness.mjs';

const data={v:1,name:'Direct fire',spawn:[0,.1,10],killY:-12,components:[
  {t:'platform',p:[0,-.5,-37],s:[160,1,166]},
  {t:'enemy',foe:'sentry',p:[0,0,0]},
  {t:'platform',p:[0,1.9,-80],s:[2,3.8,2]},
  {t:'enemy',foe:'sentry',p:[0,3.8,-80],yaw:90},
  {t:'enemy',foe:'sentry',p:[50,0,0],yaw:180,omni:true},
  {t:'enemy',foe:'sentry',p:[-50,0,0],yaw:270},
  {t:'gate',p:[0,0,-111]},
]};

await withSkateRuntime(async({level,player:p,step,CONST,TUNING,THREE:T,server})=>{
  const [gun,high,omni,west]=level.enemies, dt=CONST.fixedStep, j=gun.visual.joints;
  const {GUN}=await server.ssrLoadModule('/src/enemies/ranges.ts');
  const proxy=gun.group.getObjectByName('Proxy'), triangles=proxy.geometry.index.count/3;
  const pt=new T.Vector3(), dir=new T.Vector3(), bounds=new T.Box3();
  const near=(a,b,label='')=>assert.ok(Math.abs(a-b)<1e-6,label+' '+a+' vs '+b);
  const reset=(x=0,y=0,z=10)=>{
    p.respawn(level,true);
    level.enemyTargetLive=true;
    level.playerPos.set(x,y,z);
    assert.equal(level.projectiles.length,0);
    assert.ok(gun.alive&&gun.state==='track'&&!gun.mind.locked&&!gun.mind.warning&&!gun.mind.volley);
  };
  const tick=(n=1)=>{
    for(let i=0;i<n;i++){
      level.time+=dt;
      level.updateEnemies(dt);
      level.updateProjectiles(dt);
    }
  };
  const wall=z=>new T.Box3(new T.Vector3(-1,0,z),new T.Vector3(1,3,z+.01));
  function checkSocket(e,shot,line){
    assert.ok(shot.owner===e,'shot owner');
    near(shot.vel.length(),10.5,'fireball speed');
    near(shot.previous.distanceTo(e.visual.joints.Muzzle.getWorldPosition(pt)),0,'socket');
    near(shot.vel.distanceTo(dir.copy(line).multiplyScalar(10.5)),0,'lock');
    near(e.visual.joints.Muzzle.getWorldDirection(dir).distanceTo(line),0,'bore');
    near(shot.mesh.position.distanceTo(shot.previous),10.5*dt,'release tick');
  }
  assert.ok(triangles<30000);
  near(gun.visual.joints.Pad.getWorldPosition(pt).y,gun.box.max.y);

  // Follow the actual controller through its warning, planted stroke and
  // complete recoil. A spin through the shot is just as dangerous as idling.
  for(const route of ['idle','spin','left','right','jump']){
    reset();
    const input=makeInput();
    let line,locked,first,death;
    for(let n=1;n<=181;n++){
      input.moveX=n>104?(route==='left'?-1:route==='right'?1:0):0;
      input.spinPressed=input.spinHeld=route==='spin'&&n===152;
      input.jumpPressed=input.jumpHeld=route==='jump'&&n===146;
      input.jumpReleased=route==='jump'&&n===147;
      step(input);
      if(p.state==='dead'){death=n;break;}
      if(route!=='idle')continue;
      assert.ok(gun.spinKill&&gun.stompKill&&gun.meleeKill&&gun.slamKill&&gun.touchHurt&&!gun.spinRecoil);
      gun.group.updateMatrixWorld(true);
      bounds.setFromObject(proxy,true);
      near(bounds.min.y,0,'planted');near(bounds.max.y,gun.box.max.y,'landing pad');
      if(n<78)assert.equal(gun.state,'track');
      if(n>=78&&n<112){
        assert.equal(gun.state,'charge');
        assert.equal(gun.mind.locked,n>=98);
        assert.ok(gun.signal.visible);
      }
      if(n===98){
        line=gun.mind.velocity.clone();
        locked=gun.mind.target.clone();
        near(j.Collar.rotation.z,0,'focus');
        first=j.Muzzle.getWorldPosition(pt).z;
      }
      if(n>=98&&n<=112)assert.ok(locked.equals(gun.mind.target));
      if(n===111){
        const at=j.Muzzle.getWorldPosition(pt).clone(), warn=gun.mind.warning;
        level.updateEnemies(0);
        near(warn,gun.mind.warning,'pause');near(j.Muzzle.getWorldPosition(pt).distanceTo(at),0);
      }
      if(n<112)assert.equal(level.projectiles.length,0);
      if(n===112){
        const [shot]=level.projectiles;
        assert.ok(gun.state==='fire'&&!gun.signal.visible&&gun.mind.volley===1);
        checkSocket(gun,shot,line);
        assert.ok(shot.previous.z>first+.3,'missing forward stroke');
      }
      if(n===114)assert.ok(j.Barrel.scale.z<1,'no compression');
      if(n===118)assert.ok(j.Barrel.scale.z>1,'no rebound');
      if(n===122){near(j.Barrel.scale.z,1);near(j.LeftYoke.scale.z,1);}
    }
    assert.equal(!!death,route==='idle'||route==='spin',route);
    if(death)assert.ok(death>=159&&death<=163,'unexpected contact at '+death);
  }

  // Run or ride from the edge of sight. Also enter a sleeping gun's
  // short wake at speed with just four spare ticks before cancellation.
  for(const e of [gun,omni])for(const mode of ['run','ride','wake'])for(const dodge of [false,true]){
    const mounted=mode==='ride',late=mode==='wake';
    if(late)e.wake=GUN.inner+TUNING.walkSpeed*(GUN.charge+4*dt);
    const position=e.homePosition.clone().add(new T.Vector3(0,.1,GUN.gun+(late?GUN.inner:0)));
    const heading=new T.Vector3(0,0,-1);
    p.respawn(level,true,false,{position,heading});
    if(mounted){p.resetPosition(level,p.pos,heading);p.invulnTimer=0;}
    const input=makeInput({moveY:1});
    let start,lock,fire;
    for(let n=1;n<=240&&p.state!=='dead'&&p.pos.z>0;n++){
      input.moveX=dodge&&lock&&(n-lock)*dt>=.2&&p.pos.x<position.x+2?1:0;
      step(input);
      if(n===1)assert.equal(p.boardCombat,mounted);
      if(e.state==='charge')start??=n;
      if(e.mind.locked)lock??=n;
      if(e.state==='fire')fire??=n;
    }
    assert.ok(start&&lock&&fire,'cold approach should draw a shot');
    near((lock-start)*dt,GUN.lock,'closing track');
    near((fire-start)*dt,GUN.charge,'closing charge');
    if(dodge)assert.ok(p.state!=='dead'&&p.pos.z<=0,'sidestep after lock');
    else assert.ok(p.state==='dead'&&p.pos.z>e.box.max.z+1,'shot before post');
    if(late)e.wake=undefined;
  }

  // A crossing outside the cancellation zone is no reason to rush a
  // fresh post, even if the player is moving at a full run.
  reset(-5,0,GUN.inner+1);
  for(let n=1;n<Math.round(GUN.tracking/dt);n++){
    level.playerPos.x+=TUNING.walkSpeed*dt;
    tick();
    assert.equal(gun.state,'track','tangential pass');
  }

  // A forward mount cannot swivel into its blind half. An all-around
  // mount follows the same release and lock rules from every quadrant.
  for(const [e,x,z] of [[gun,0,-10],[high,-10,-80],[west,-40,0]]){
    reset(x,0,z);tick(165);
    assert.ok(e.state==='track'&&!e.signal.visible&&!level.projectiles.length);
    near(e.body.rotation.y,0,'parked at authored heading');
  }
  assert.ok(omni.omni&&!gun.omni);
  assert.ok(omni.visual.joints.Azimuth.scale.x>j.Azimuth.scale.x);
  for(const [e,x,y,z] of [[gun,-4,3,10],[gun,7,1,9],[high,10,0,-82],[west,-60,0,2],
      [omni,50,0,10],[omni,40,0,-6],[omni,58,2,-4],[omni,60,0,4]]){
    reset(x,y,z);tick(98);
    const aim=e.mind.target.clone(), bearing=e.mind.velocity.clone();
    assert.ok(e.mind.locked);
    level.playerPos.add(new T.Vector3(2.2,2,1));
    tick(14);
    assert.ok(e.mind.target.equals(aim));
    checkSocket(e,level.projectiles[0],bearing);
  }

  // A high ladder is reachable. Looking almost straight up used to
  // put the drawn lens inside the landing pad and fire through its top.
  reset(0,8,.1);tick(130);
  assert.ok(gun.state==='track'&&!gun.signal.visible&&!level.projectiles.length);
  reset(6,0,-80);tick(130);
  assert.ok(high.state==='track'&&!high.signal.visible&&!level.projectiles.length,'plinth blocks steep decline');
  reset(0,11.2,6);tick(98);
  assert.ok(gun.mind.locked);
  gun.group.updateMatrixWorld(true);
  const pad=proxy.skeleton.bones.indexOf(j.Pad),lens=proxy.skeleton.bones.indexOf(j.Lens);
  const skins=proxy.geometry.attributes.skinIndex;
  const up=new T.Vector3(0,gun.mind.velocity.z,-gun.mind.velocity.y);
  let underside=Infinity,edgeOfLens=-Infinity;
  for(let i=0;i<skins.count;i++){
    const joint=skins.getX(i);
    if(joint!==pad&&joint!==lens)continue;
    proxy.getVertexPosition(i,pt).applyMatrix4(proxy.matrixWorld);
    const offset=pt.sub(gun.mind.origin).dot(up);
    if(joint===pad)underside=Math.min(underside,offset);
    else edgeOfLens=Math.max(edgeOfLens,offset);
  }
  assert.ok(Number.isFinite(underside)&&underside>edgeOfLens&&edgeOfLens>0,'pad clears high sight');
  near(j.Pad.getWorldPosition(pt).y,gun.box.max.y,'stomp height');
  tick(14);checkSocket(gun,level.projectiles[0],gun.mind.velocity);
  tick(50);near(j.Pad.scale.z,1,'lid restored after the shot');

  // An actual rear approach costs a life if the player ignores the tell.
  reset(50,0,10);
  p.pos.copy(level.playerPos);p.prevPos.copy(p.pos);
  const rear=makeInput();
  for(let n=0;n<175&&p.state!=='dead';n++)step(rear);
  assert.equal(p.state,'dead','360 degree rear hit');

  // Insert thin cover on either side of the release socket, before the
  // charge, after commitment, and in front of a live projectile.
  for(const z of [.3,4]){
    reset();level.walls.push(wall(z));tick(140);
    assert.equal(gun.state,'track');level.walls.pop();
    tick(29);assert.ok(gun.mind.locked);
    level.walls.push(wall(z));tick(12);level.walls.pop();
    assert.ok(!gun.mind.locked&&!gun.signal.visible&&!gun.mind.volley&&!level.projectiles.length);
    tick(18);near(j.Barrel.scale.z,1,'abort settle');
  }
  // Grazing cover can interrupt the tell or the locked hold. Removing
  // it immediately must not revive a shot whose warning disappeared.
  const edge=wall(4);edge.min.x=.2;
  reset();level.walls.push(edge);tick(130);level.walls.pop();
  assert.ok(gun.state==='track'&&!gun.signal.visible&&!level.projectiles.length);
  for(const n of [84,104]){
    reset();tick(n);assert.ok(gun.signal.visible);
    level.walls.push(edge);tick();level.walls.pop();tick(112-n);
    assert.ok(!gun.signal.visible&&!gun.mind.locked&&!gun.mind.volley&&!level.projectiles.length);
  }
  reset();tick(112);
  const [blocked]=level.projectiles;
  level.walls.push(wall(3));tick(15);level.walls.pop();
  assert.ok(!level.projectiles.length&&!blocked.mesh.parent&&blocked.mesh.position.z<3);
  for(const z of [-10,0,4.8]){
    reset();tick(98);level.playerPos.z=z;tick(15);
    assert.ok(!gun.mind.locked&&!level.projectiles.length&&!gun.mind.volley,'unfair release '+z);
  }
  reset();level.enemyTargetLive=false;tick(150);assert.equal(gun.state,'track');
  level.enemyTargetLive=true;tick(22);level.enemyTargetLive=false;tick(15);
  assert.ok(!level.projectiles.length&&!gun.mind.locked);
  // Measure the shot from its pivot, including the actual barrel extension.
  // A custom long post still covers both holes in the side-on exercise.
  for(const reach of [18,12,32]){
    gun.fireRange=reach===18?undefined:reach;
    reset(0,0,reach+.01);tick(156);
    assert.equal(gun.state,'track');
    level.playerPos.z=reach-.05;tick(35);
    assert.equal(gun.state,'fire');
    const [shot]=level.projectiles;
    const pivot=j.Trunnion.getWorldPosition(pt).clone();
    assert.ok(shot);
    while(shot.life>dt+1e-6){
      tick();
      assert.ok(level.projectiles.includes(shot),'expired early');
    }
    tick();
    near(shot.mesh.position.distanceTo(pivot),reach,'authored reach');
    assert.ok(!shot.mesh.parent);
  }
  gun.fireRange=undefined;
  reset();tick(112);
  const [first]=level.projectiles;
  tick(163);assert.equal(level.projectiles.length,0);
  tick();assert.equal(level.projectiles.length,1,'default cycle');
  assert.ok(!first.mesh.parent);
  const [second]=level.projectiles;
  level.killEnemy(gun);
  assert.ok(!level.projectiles.length&&!second.mesh.parent);
  reset();tick(111);reset();tick(111);assert.equal(level.projectiles.length,0,'stale lock');

  // Travel along +X needs a west-facing post. Test published components
  // after the level builders have finished assembling each course.
  const source=name=>server.ssrLoadModule('/src/levels/'+name+'.ts');
  const {SIDE_PLATFORM_LAB_LEVEL:side}=await source('side-platform-lab');
  const {PUZZLE_LEVELS:puzzles}=await source('puzzle-trilogy');
  const {CINDER_SANCTUM_LEVEL:cinder}=await source('cinder-sanctum');
  const {ENEMY_LAB_LEVEL:lab}=await source('enemy-lab');
  const {enemyFacingLabel}=await server.ssrLoadModule('/src/enemies/direction.ts');
  const sentry=data=>data.components.find(c=>c.foe==='sentry'&&!c.omni);
  for(const course of [side,puzzles.find(p=>p.id==='clockwork-gauntlet').data,cinder]){
    assert.ok(sentry(course),course.name);
    assert.equal(enemyFacingLabel('sentry',sentry(course).yaw),'-X',course.name);
  }
  assert.equal(enemyFacingLabel('sentry',sentry(lab).yaw),'+Z');
  assert.equal(sentry(side).fireRange,32,'steel cover and two recesses need the long shot');

  // Use the actual campaign clocks. No elapsed time before wake, and
  // phase is consumed once regardless of the previous respawn location.
  const {PIER_PRESSURE_LEVEL}=await server.ssrLoadModule('/src/levels/pier-pressure.ts');
  const parts=PIER_PRESSURE_LEVEL.components.filter(c=>c.foe==='sentry');
  assert.equal(parts.length,2);
  for(const [i,{wake,phase,cycle,yaw}] of parts.entries()){
    assert.equal(yaw,i?270:90);
    gun.axis='z';gun.attackSign=i?-1:1;
    gun.wake=wake;gun.headStart=phase;gun.cycle=cycle;
    const first=i?112:130, next=i?112:154;
    for(const z of [20,-20]){
      reset(0,0,z);tick(120);
      assert.ok(gun.asleep&&!level.projectiles.length);
      near(gun.roundT,phase??0);
      level.playerPos.set(6.2*gun.attackSign,0,0);
      tick(first-1);assert.ok(!gun.asleep&&gun.mind.locked&&!level.projectiles.length);
      tick();assert.equal(gun.state,'fire');
      const shot=level.projectiles[0];assert.ok(shot);
      tick(next-1);assert.equal(level.projectiles.length,0,'expired before the next attack');
      tick();assert.equal(level.projectiles.length,1);
      assert.notEqual(level.projectiles[0],shot);
    }
  }
  console.log('PASS direct fire, ticks 78 / 98 / 112, repeat 164, Pier Pressure 130+154 and 112+112, '+
    triangles+' triangles, forward and 360 degree aim, spin, jump, sidesteps, cover, expiry, cancellation and reset');
},{levelEntry:{id:'check-sentry',name:data.name,data}});
