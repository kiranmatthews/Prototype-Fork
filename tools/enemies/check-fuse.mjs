// node tools/enemies/check-fuse.mjs
import assert from 'node:assert/strict';
import { makeInput, withSkateRuntime } from '../jungle-cup-harness.mjs';

const data={v:1,name:'Proximity fuse',spawn:[0,.1,18],killY:-12,components:[
  {t:'platform',p:[0,-.5,0],s:[24,1,44]},
  {t:'platform',p:[0,2.5,-38],s:[24,1,22]},
  {t:'enemy',foe:'fuse',p:[0,0,0],wake:17},
  {t:'enemy',foe:'fuse',p:[0,3,-38],yaw:90,wake:17},
  {t:'enemy',foe:'grunt',p:[0,0,-5],range:0,speed:0},
  {t:'gate',p:[0,3,-47]},
]};
const vitePlugins=[{name:'no-hmr',config:()=>({publicDir:false,server:{hmr:false,ws:false},optimizeDeps:{noDiscovery:true}})}];
await withSkateRuntime(async ({THREE:T,level,player:p,CONST,step,server})=>{
  const [actor,side,target]=level.enemies, dt=CONST.fixedStep;
  const {FUSE}=await server.ssrLoadModule('/src/enemies/fuse.ts');
  const {enemyAttackHits}=await server.ssrLoadModule('/src/enemies/combat.ts');
  const {ENEMY_ROSTER:{fuse:{size:[w,h]}}}=await server.ssrLoadModule('/src/enemies/catalog.ts');
  const point=new T.Vector3(), size=new T.Vector3(), bounds=new T.Box3();
  const close=(a,b,name='value')=>assert.ok(Math.abs(a-b)<1e-5,name+' '+a+' vs '+b);
  const triangles=actor.group.getObjectByName('Proxy').geometry.index.count/3;
  assert.ok(triangles<=30000);
  assert.equal(dt,1/60);close(FUSE.wind/dt,54);
  let frames=0,slip=0,miss=0;
  function reset(hard=true){
    p.respawn(level,hard);
    p.rawInput=makeInput();p.invulnTimer=0;
    for(const e of [actor,side]){
      assert.ok(e.alive&&e.group.visible&&e.asleep&&e.state==='patrol'&&!e.flungVel&&!e.mind.bowling);
      assert.ok(!e.signal.visible&&!e.mind.locked&&!e.mind.radius&&!e.mind.warning);
      assert.ok(e.group.position.equals(e.homePosition)&&e.mind.previousBox.isEmpty());
      assert.ok(!e.attackBox||e.attackBox.isEmpty());
      close(e.visual.joints.Wick.scale.z,1);
      close(e.box.max.y,e.baseY+h);
    }
  }
  function tick(count=1){
    for(let i=0;i<count;i++){level.time+=dt;level.updateEnemies(dt);frames++;}
  }
  function mark(e,d=0){
    level.playerPos.copy(e.group.position)[e.axis==='x'?'z':'x']+=d;
  }
  function ignite(e=actor,age=0){
    mark(e,2);tick(1+age);
    assert.equal(e.state,age<54?'charge':'burst');
  }
  function collide(mode='touch',offset=0,y=0){
    p.pos.copy(actor.group.position);p.pos.z+=offset;p.pos.y+=y;
    p.prevPos.copy(p.pos);
    if(mode==='spin')p.spinTimer=.2;
    if(mode==='slide')p.slideTimer=.2;
    if(mode==='stomp'||mode==='slam'){
      p.state='air';p.grounded=false;p.vVel=-10;p.airJumpUsed=true;
      p.slamActive=mode==='slam';
      p.prevPos.y=actor.baseY+h+.12;
      p.pos.y=actor.baseY+h-.24;
    }
    p.collide(level);
  }
  function signal(e){
    const {geometry,position}=e.signal.mesh;
    assert.ok(e.signal.visible);close(position.x,e.group.position.x);close(position.z,e.group.position.z);
    let outer=0;
    for(let i=0;i<geometry.drawRange.count;i++){
      const v=geometry.attributes.position;
      outer=Math.max(outer,Math.hypot(v.getX(i),v.getZ(i)));
    }
    close(outer,FUSE.radius,'danger rim');
  }
  for(const e of [actor,side]){
    const g=e.group,j=e.visual.joints,k=e.axis,mesh=g.getObjectByName('Proxy');
    const feet=Object.keys(e.visual.planted).map(name=>({name,down:false,at:new T.Vector3(),toe:new T.Vector3()}));
    assert.equal(feet.length,4);
    function checkPose(){
      g.updateMatrixWorld(true);
      bounds.setFromObject(mesh,true);
      miss=Math.max(miss,Math.abs(bounds.max.y-e.box.max.y),Math.abs(bounds.min.y-e.box.min.y));
      assert.ok(miss<1e-5,'landing or sole missed by '+miss);
      assert.ok(e.spinKill&&e.slamKill&&e.meleeKill&&e.stompKill&&!e.touchHurt);
      assert.ok(!e.attackBox||e.attackBox.isEmpty());
      for(const foot of feet){
        const down=e.visual.planted[foot.name];
        j[foot.name].getWorldPosition(point);
        if(down)close(point.y,e.baseY+.06*h,'planted sole');
        if(foot.down&&down)slip=Math.max(slip,foot.at.distanceTo(point));
        foot.at.copy(point);
        j[foot.name.replace('Ankle','Toe')].getWorldPosition(point);
        if(foot.down&&down)slip=Math.max(slip,foot.toe.distanceTo(point));
        foot.toe.copy(point);foot.down=down;
      }
      assert.ok(slip<1e-5,'foot slip '+slip);
    }
    reset();mark(e,17);tick(10);assert.ok(e.asleep);
    mark(e,8);
    let lo=Infinity,hi=-Infinity;
    for(let i=0;i<345;i++){
      const before=g.position[k];
      tick();checkPose();
      assert.equal(e.state,'patrol');
      assert.ok(Math.abs(before-g.position[k])<=e.speed*dt+1e-6);
      lo=Math.min(lo,g.position[k]);hi=Math.max(hi,g.position[k]);
    }
    close(lo,e.x0);close(hi,e.x1);
    const at=g.position.clone();
    ignite(e);
    for(let age=0;age<54;age++){
      mark(e,age%2?-8:2);
      assert.equal(e.state,'charge');assert.ok(g.position.equals(at)&&e.mind.locked);
      checkPose();signal(e);
      close(e.mind.warning,age/54);
      close(j.Wick.scale.z,1-age/54);
      close(j.Ember.position.z,-j.Wick.scale.z*.68*w);
      if(age>=16)assert.ok(feet.every(foot=>foot.down));
      if(age===53)assert.ok(e.box.max.y<e.baseY+h-.14);
      const previous=e.box.clone();
      level.updateEnemies(0);
      assert.ok(e.box.equals(previous));
      tick();
    }
    assert.ok(e.state==='burst'&&e.alive&&!g.visible&&e.mind.radius===FUSE.radius);
    signal(e);
    level.updateEnemies(0);
    for(const [x,z,y,hit] of [[0,0,0,true],[2.25,2.25,0,false],[2.99,0,0,true],
      [3.01,0,0,false],[0,0,1.31,false],[0,0,1.29,true],[0,0,-1,false]]){
      point.copy(g.position);point.x+=x;point.z+=z;point.y+=y+.4;
      bounds.setFromCenterAndSize(point,size.setScalar(.8));
      assert.equal(enemyAttackHits(e,bounds,0,undefined,level),hit,'rim '+[x,z,y]);
    }
    for(let i=1;i<=15;i++){
      tick();
      assert.ok(e.attackBox.isEmpty()&&!e.mind.radius&&!e.touchHurt&&!e.slamKill);
      assert.ok(e.box.isEmpty()&&e.mind.targetBox.isEmpty()&&e.mind.previousBox.isEmpty());
      assert.equal(e.alive,i<15);
      assert.equal(e.signal.visible,i<15);
    }
  }

  // One unsupported front paw or a thin obstruction stops the patrol
  // well before its authored endpoint. It must still turn and walk back.
  const post=new T.Box3(new T.Vector3(1.97,0,.39),new T.Vector3(2,2,.42));
  for(const obstacle of ['wall','crate','edge']){
    reset();mark(actor,8);
    const floor=level.nearbyFloorY;
    if(obstacle==='wall')level.walls.push(post);
    if(obstacle==='crate')level.crates.push({alive:true,box:post});
    if(obstacle==='edge')level.nearbyFloorY=(x,z,y)=>x>=1.97&&z>.3?null:floor.call(level,x,z,y);
    let peak=0;
    for(let i=0;i<170;i++){tick();peak=Math.max(peak,actor.group.position.x);}
    assert.ok(peak>.85&&peak<1.4&&actor.group.position.x<0,obstacle+' peak '+peak);
    level.nearbyFloorY=floor;
    if(obstacle==='wall')level.walls.pop();
    if(obstacle==='crate')level.crates.pop();
  }
  // Cover must stop acquisition even if the actor is close enough. After
  // ignition, shielding is decided against the final player and crate pose.
  const wall=new T.Box3(new T.Vector3(-4,0,.94),new T.Vector3(4,2,1.08));
  reset();level.walls.push(wall);mark(actor,2);tick(65);
  assert.equal(actor.state,'patrol');level.walls.pop();tick(8);assert.equal(actor.state,'charge');
  reset();mark(actor);level.playerPos.y=4;tick(30);
  level.enemyTargetLive=false;mark(actor);tick(30);assert.equal(actor.state,'patrol');
  for(const cover of ['wall','crate','none']){
    reset();ignite(actor,54);
    if(cover==='wall')level.walls.push(wall);
    if(cover==='crate')level.crates.push({alive:true,box:wall});
    collide('touch',1.9);
    if(cover==='wall')level.walls.pop();
    if(cover==='crate')level.crates.pop();
    assert.equal(p.state==='dead',cover==='none','cover '+cover);
  }

  // A hit one tick before expiry pays exactly once. The flash has no
  // hidden body to stomp, spin, slide or smash, even during its fade.
  for(const mode of ['spin','slide','stomp','slam'])for(const age of [-1,0,53,54,55,68]){
    reset();
    if(age<0){mark(actor,6);tick();}else ignite(actor,age);
    const score=p.points+p.comboPoints;
    collide(mode,mode==='spin'?.9:0);
    const win=age<54;
    assert.equal(p.state==='dead',age===54,mode+' at '+age);
    assert.equal(!actor.alive,win,mode+' at '+age);
    if(win){
      assert.ok(!actor.signal.visible&&!actor.mind.warning&&!actor.mind.radius);
      assert.ok(actor.visual.joints.Ember.scale.x<.01);
      if(mode==='stomp')assert.ok(p.vVel>0&&!p.airJumpUsed);
      if(mode==='spin')assert.ok(actor.flungVel&&actor.mind.bowling);
    }
    if(age!==54)p.collide(level);
    tick(75);
    assert.equal(p.points+p.comboPoints-score,win?CONST.ptsEnemy:0,'score '+[mode,age]);
    assert.ok(!actor.alive&&!actor.signal.visible&&(!actor.attackBox||actor.attackBox.isEmpty()));
  }
  for(const blocked of [false,true]){
    reset();ignite(actor,53);collide('spin',.9);
    if(blocked)level.walls.push(wall.clone().translate(point.set(0,0,-3)));
    for(let i=0;i<15;i++)level.update(dt);
    if(blocked)level.walls.pop();
    assert.equal(target.alive,blocked);
    assert.equal(level.consumeBowlingHits(),blocked?0:1);
    assert.equal(level.consumeBowlingHits(),0);
  }
  for(const age of [20,54,68]){
    reset();ignite(actor,age);
    level.activateBonusCheckpoint(point.set(0,.1,9),0,0,0);
    reset(false);tick(5);
    assert.equal(actor.state,'patrol');
  }
  // Full player controller, including the normal order of the two ticks.
  // Hold forward through the whole crossing, or react from a standing start.
  let clearance=0;
  for(const action of ['run','wait','dodge','late','jump','spin']){
    const position=action==='run'?point.set(actor.x1,.1,18):point.set(0,.1,1);
    p.respawn(level,true,false,{position,heading:size.set(0,0,-1)});
    p.invulnTimer=0;
    const input=makeInput();
    let age=-1;
    for(let i=0;i<230;i++){
      const reverse=action==='dodge'&&age>=13||action==='late'&&age>=14;
      input.moveY=action==='run'?1:reverse?-1:0;
      input.jumpPressed=action==='jump'&&age===38;
      input.jumpHeld=action==='jump'&&age>=38&&age<40;
      input.jumpReleased=action==='jump'&&age===40;
      input.spinPressed=action==='spin'&&age===53;
      step(input);
      if(actor.state==='charge'||age>=0)age++;
      if(actor.state==='burst'&&actor.mind.radius){
        if(action==='run')clearance=p.pos.distanceTo(actor.group.position)-FUSE.radius;
        if(action==='jump')assert.ok(p.pos.y>FUSE.height);
      }
      if(p.state==='dead'||!actor.alive)break;
    }
    const lost=action==='wait'||action==='late';
    assert.equal(p.state==='dead',lost,action);
    if(!lost)assert.equal(actor.state,action==='spin'?'removed':'spent',action);
    assert.equal(p.points,action==='spin'?CONST.ptsEnemy:0,action);
  }
  assert.ok(clearance>1,'running clearance '+clearance);
  console.log('PASS proximity fuse',frames,'ticks, 54 warning / 1 hit / 14 safe fade, both axes, cover, spin launch, checkpoint,',
    triangles,'triangles, slip',slip,'landing error',miss,'running clearance',clearance);
},{levelEntry:{id:'fuse-test',name:data.name,data},vitePlugins});
