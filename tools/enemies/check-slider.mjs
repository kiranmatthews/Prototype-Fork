// node tools/enemies/check-slider.mjs
import assert from 'node:assert/strict';
import { makeInput, withSkateRuntime } from '../jungle-cup-harness.mjs';

const levelEntry={id:'slider-test',name:'Slide',data:{
  v:1,name:'Slide',spawn:[0,.1,12],killY:-12,components:[
    {t:'platform',p:[0,-.5,0],s:[36,1,40]},
    {t:'enemy',foe:'slider',p:[0,0,0],range:2.8},
    {t:'enemy',foe:'slider',p:[-10,0,-10],range:2.8,yaw:90},
    {t:'gate',p:[0,0,-17]},
  ],
}};
const vitePlugins=[{name:'no-hmr',config:()=>({server:{hmr:false,ws:false}})}];
await withSkateRuntime(async ({THREE:T,server,level,player:p,CONST,TUNING,step})=>{
  const {sliderOpening,slideHitsSlider}=await server.ssrLoadModule('/src/enemies/slider.ts');
  const {ENEMY_ROSTER:{slider:{size:[w,h]}}}=await server.ssrLoadModule('/src/enemies/catalog.ts');
  const dt=CONST.fixedStep,[a,b]=level.enemies;
  assert.equal(dt,1/60);
  assert.equal(a.axis,'x');assert.equal(b.axis,'z');
  const u=new T.Vector3(),v=new T.Vector3(),box=new T.Box3(),sides=['Left','Right'];
  let poses=0,drift=0,error=0,contacts=0;
  function reset(){
    level.time=0;
    p.rawInput=makeInput();p.respawn(level,false);
    p.invulnTimer=p.uberTimer=0;
    assert.ok(!p.sliding&&!p.slideContactLatch&&!p.slideGraceHold);
    for(const e of level.enemies){
      assert.ok(e.alive&&e.mind.previousBox.isEmpty()&&e.touchHurt&&e.meleeKill);
      assert.ok(!e.spinKill&&!e.stompKill&&!e.slamKill&&!e.spinRecoil);
    }
  }
  function tick(){
    level.time+=dt;level.updateEnemies(dt);
  }
  const trace=()=>level.enemies.flatMap(e=>{
    e.group.updateMatrixWorld(true);
    return e.visual.skeleton.bones.flatMap(b=>b.matrixWorld.toArray());
  });

  // The roof and lower lip must stay level as the torso loads and turns.
  // Inspect the actual skinned vertices and independently check each palm.
  reset();
  const actors=level.enemies.map(e=>{
    const mesh=e.group.getObjectByName('Proxy'),{joints:j}=e.visual;
    const {skinIndex,position}=mesh.geometry.attributes,cap=[],lip=[];
    for(let i=0;i<position.count;i++){
      if(mesh.skeleton.bones[skinIndex.getX(i)]!==j.Guard)continue;
      if(Math.abs(position.getY(i)-h)<1e-6)cap.push(i);
      if(Math.abs(position.getY(i)-h*.49)<1e-6)lip.push(i);
    }
    assert.ok(cap.length&&lip.length&&mesh.geometry.index.count/3<=30000);
    return {e,mesh,cap,lip,j,feet:{},dir:1,turns:0,lag:0};
  });
  const replay=[];
  for(let n=0;n<390;n++){
    tick();
    for(const actor of actors){
      const {e,mesh,j,cap,lip,feet}=actor;
      if(actor.dir!==e.dir){actor.dir=e.dir;actor.turns++;}
      actor.lag=Math.max(actor.lag,Math.abs(j.Guard.rotation.y));
      e.group.updateMatrixWorld(true);
      const high=e.mind.contactBox.max.y,low=sliderOpening(e,box).max.y-.065;
      assert.ok(e.meleeKill&&e.touchHurt&&e.mind.targetBox.max.y>high);
      for(const part of [cap,lip])for(const i of part){
        mesh.getVertexPosition(i,u).applyMatrix4(mesh.matrixWorld);
        error=Math.max(error,Math.abs(u.y-(part===cap?high:low)));
      }
      for(const side of sides){
        const hand=j[side+'Hand'].getWorldPosition(u),grip=j[side+'Grip'].getWorldPosition(v);
        error=Math.max(error,hand.distanceTo(grip));
        const ankle=j[side+'Ankle'],foot=ankle.getWorldPosition(u);
        if(e.visual.planted[ankle.name]){
          drift=Math.max(drift,Math.abs(foot.y-e.group.position.y-.06*h));
          if(feet[side])drift=Math.max(drift,foot.distanceTo(feet[side]));
          feet[side]=foot.clone();
        }else feet[side]=null;
      }
      assert.ok(feet.Left||feet.Right);
      poses++;
    }
    if(n%17===0){
      const pose=trace();replay.push(pose);
      level.updateEnemies(0);
      assert.deepEqual(trace(),pose,'zero-time sample changed stance');
    }
  }
  assert.ok(error<1e-6&&drift<1e-6&&actors.every(r=>r.turns>=2&&r.lag>.18));
  reset();
  for(let n=0;n<390;n++){
    tick();
    if(n%17===0)assert.deepEqual(trace(),replay.shift(),'checkpoint changed stance');
  }

  const reach=w/2+.12+CONST.playerHalf.x,danger=w/2-.09+CONST.playerHalf.x-.1;
  // Both end samples miss. Only the mid-step tangent touches a shin.
  const size=new T.Vector3(1,.92,1);
  for(const e of level.enemies)for(const sign of [-1,1])for(const gap of [-.001,.001]){
    const old=e.mind.previousBox,at=e.group.position;
    const before=old.getCenter(u).setY(old.min.y),after=v.copy(at);
    const across=e.axis==='x'?'z':'x';
    before[e.axis]-=.21;after[e.axis]+=.21;
    before[across]+=sign*(reach+gap);after[across]+=sign*(reach+gap);
    box.setFromCenterAndSize(after.clone().setY(.46),size);
    assert.equal(slideHitsSlider(e,box,before,after,level),gap<0);
    before[e.axis]-=5;
    assert.ok(!slideHitsSlider(e,box,before,after,level),'swept a warp');
  }

  function trial(mode,expected,x=0,y=0,z=0){
    reset();
    p.pos.set(x,y,z);p.prevPos.copy(p.pos);
    if(mode==='slide'||mode==='board')p.slideTimer=.2;
    if(mode==='board')p.freeSkate=true;
    if(mode==='spin')p.spinTimer=.2;
    if(mode==='uber')p.uberTimer=1;
    if(mode==='immune')p.invulnTimer=.2;
    if(mode==='stale'||mode==='cancel'||mode==='air'){
      p.slideContactLatch=true;p.slideGraceHold=mode!=='cancel';
      if(mode!=='stale')p.prevPos.z+=.15;
    }
    if(mode==='stomp'||mode==='slam'||mode==='air'){
      p.state='air';p.grounded=false;p.vVel=-12;
      p.prevPos.y+=.2;p.slamActive=mode==='slam';
    }
    p.collide(level);
    assert.equal(!a.alive?'hit':p.state==='dead'?'dead':'clear',expected,[mode,x,y,z].join(' '));
    if(!a.alive)assert.ok(a.box.isEmpty()&&sliderOpening(a,box).isEmpty()&&a.mind.contactBox.isEmpty());
    contacts++;
  }
  for(const mode of ['run','spin','stale','cancel','board','air'])trial(mode,'dead');
  trial('immune','clear');trial('uber','hit',0,1.3);
  for(const mode of ['stomp','slam']){
    trial(mode,'dead',0,h-.061);
    trial(mode,'clear',0,h+.001);
  }
  for(const delta of [-.001,.001]){
    const d=reach+delta,r=d/Math.sqrt(2);
    trial('slide',delta<0?'hit':'clear',d);
    trial('slide',delta<0?'hit':'clear',-r,0,r);
    trial('run',delta<0?'dead':'clear',0,0,danger+delta);
    trial('slide',delta<0?'hit':'dead',0,(.49-.2)*h+.065+delta);
  }
  const wall=new T.Box3(new T.Vector3(-1,0,.55),new T.Vector3(1,2,.59));
  level.walls.push(wall);
  trial('slide','clear',0,0,1.13);
  level.walls.pop();
  trial('slide','hit',0,0,1.13);

  // The exact final 1/13 of a tick still owns its tiny displacement.
  // A lingering pose and the timed jump grace cannot extend that distance.
  a.speed=0;
  for(const gap of [-.00002,.00002]){
    reset();
    const input=makeInput({moveY:1,grabPressed:true,grabHeld:true});
    p.pos.z=TUNING.slideDistance+reach+gap;
    for(let i=0;i<24;i++){
      assert.ok(a.alive);
      step(input);input.grabHeld=false;
    }
    assert.ok(!p.slideTimer&&p.slideContactLatch&&p.slideGraceHold);
    assert.equal(!a.alive,gap<0,'partial-step reach');
    step(input);assert.ok(!p.sliding);
    assert.equal(!a.alive,gap<0,'attack lingered');
  }
  a.speed=1.8;

  // Real 12 m run-up at 9 m/s. On both axes the walker reverses just
  // before contact. Sweep the slide press and bracket the jump release.
  function run(e,mode,n){
    reset();
    const x=e.axis==='x',input=makeInput(x?{moveY:1}:{moveX:-1});
    if(x)p.pos.x=2.5;
    else p.pos.set(2,.1,-7.5);
    let clearance=Infinity;
    for(let i=0;i<140&&e.alive&&p.state!=='dead';i++){
      if(mode==='slide')input.grabPressed=input.grabHeld=i===n;
      if(mode==='jump'){
        const start=n-Math.ceil(TUNING.jumpChargeTime/dt);
        input.jumpPressed=i===start;input.jumpHeld=i>=start&&i<n;input.jumpReleased=i===n;
      }
      const {x:ex,z:ez}=e.group.position;
      step(input);
      if(Math.hypot(p.pos.x-ex,p.pos.z-ez)<danger)clearance=Math.min(clearance,p.pos.y-h);
    }
    if(mode==='slide')return !e.alive;
    if(p.state==='dead')return false;
    assert.ok(e.alive&&p.grounded&&clearance>0&&Number.isFinite(clearance));
    return true;
  }
  for(const e of level.enemies){
    assert.ok(!run(e,'run',0));
    for(let n=67;n<=103;n++){
      assert.equal(run(e,'slide',n),n>=68&&n<=102,e.axis+' slide tick '+n);
    }
    for(const n of [78,79,85,92,93]){
      assert.equal(run(e,'jump',n),n>=79&&n<=92,e.axis+' jump tick '+n);
    }
  }
  console.log('PASS slider', {poses,error,drift,contacts,reach,danger,slideTicks:35,axes:'XZ'});
},{levelEntry,vitePlugins});
