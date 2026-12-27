// node tools/enemies/check-dropper.mjs
import assert from 'node:assert/strict';
import {makeInput,withSkateRuntime} from '../jungle-cup-harness.mjs';

const levelEntry={id:'dropper-test',name:'Dropper',data:{
  v:1,name:'Dropper',spawn:[0,.1,8],killY:-12,components:[
    {t:'platform',p:[0,-.5,-12],s:[32,1,72]},
    {t:'enemy',foe:'dropper',p:[0,0,0]},{t:'gate',p:[0,0,-42]},
  ]}};
const vitePlugins=[{name:'no-hmr',config:()=>({server:{hmr:false,ws:false}})}];
await withSkateRuntime(async({THREE:T,level,player:p,CONST,step,server})=>{
  const {DROPPER:d}=await server.ssrLoadModule('/src/enemies/dropper.ts');
  const {enemyAttackHits,enemyBodyHits}=await server.ssrLoadModule('/src/enemies/combat.ts');
  const {ENEMY_ROSTER:{dropper:{size:[w,h]}}}=await server.ssrLoadModule('/src/enemies/catalog.ts');
  const dt=CONST.fixedStep,[e]=level.enemies,{group,visual:{joints:j}}=e;
  const mesh=group.getObjectByName('Proxy'),point=new T.Vector3(),target=new T.Vector3();
  const core=new T.Box3(),size=new T.Vector3(.8,.8,.8),wait=makeInput();
  const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' vs '+b);
  const pose=()=>e.visual.skeleton.bones.flatMap(b=>[...b.position,...b.quaternion,...b.scale]);
  const stats={frames:0,error:0,radius:0,margin:Infinity,speed:[],triangles:mesh.geometry.index.count/3};
  assert.equal(dt,1/60);
  assert.ok(stats.triangles<=30000);
  function place(x,y,z){
    p.pos.set(x,y,z);p.prevPos.copy(p.pos);level.playerPos.copy(p.pos);
  }
  function reset(z=0){
    level.time=0;p.rawInput=makeInput();p.respawn(level,true);
    p.state='ride';p.grounded=true;p.freeSkate=false;
    p.vVel=p.invulnTimer=p.uberTimer=p.spinTimer=p.slideTimer=p.spinCd=p.slideCd=0;
    place(0,0,z);
    assert.ok(e.alive&&e.state==='raised'&&!e.touchHurt&&!e.signal.visible);
    assert.ok(!e.mind.cooldown&&!e.mind.locked&&e.mind.previousBox.isEmpty()&&e.mind.contactBox.isEmpty());
    near(e.box.min.y,d.clearance);near(e.box.max.y,d.clearance+h);
  }
  function tick(n=1){
    for(let i=0;i<n;i++){level.time+=dt;level.updateEnemies(dt);}
  }
  function until(state){
    for(let i=0;i<260&&e.state!==state;i++)tick();
    assert.equal(e.state,state);
  }

  // Check the actual skinned shoe, the moving bearing, and each hinge,
  // even on the four frames of maximum compression after landing.
  function checkPose(){
    const {box,mind:m,state}=e,live=state==='drop',open=state==='grounded';
    const before=pose(),bounds=box.clone();
    level.updateEnemies(0);
    assert.deepEqual(pose(),before);assert.ok(box.equals(bounds));
    assert.equal(e.touchHurt,live);
    assert.equal(m.contactBox.isEmpty(),!live);
    for(const flag of ['spinKill','stompKill','meleeKill','slamKill'])assert.equal(e[flag],open);
    assert.equal(e.signal.visible,live||state==='lock');
    if(e.signal.visible){
      const signal=e.signal.mesh,{attributes:{position},drawRange}=signal.geometry;
      assert.ok(m.locked&&m.target.equals(e.homePosition));
      near(signal.position.x,m.target.x);near(signal.position.z,m.target.z);
      let r=0;
      for(let k=0;k<drawRange.count;k++)r=Math.max(r,Math.hypot(position.getX(k),position.getZ(k)));
      near(r,d.radius);
    }
    group.updateMatrixWorld(true);
    let min=Infinity,max=-Infinity;
    for(let k=0;k<mesh.geometry.attributes.position.count;k++){
      mesh.getVertexPosition(k,point).applyMatrix4(mesh.matrixWorld);
      min=Math.min(min,point.y);max=Math.max(max,point.y);
      stats.radius=Math.max(stats.radius,Math.hypot(point.x,point.z));
    }
    stats.error=Math.max(stats.error,Math.abs(min-box.min.y),Math.abs(max-box.max.y));
    near(j.Root.scale.y,1);
    if(open)near(min,e.baseY);
    for(const side of ['Left','Rear','Right','Front']){
      const lower=j[side+'Link'],upper=j[side+'Return'];
      lower.getWorldPosition(target);
      target.y=group.position.y+j.Cap.position.y-lower.position.y;
      upper.localToWorld(point.set(0,upper.position.y,0));
      near(point.distanceTo(target),0);
    }
    stats.frames++;
  }
  reset(1.2);level.updateEnemies(0);
  assert.equal(e.state,'raised');
  const changes=[];
  for(let n=0;n<=214;n++){
    const old=e.state,y=group.position.y;
    tick();checkPose();
    if(e.state!==old)changes.push([n,e.state]);
    if(!n)place(2,0,-5);
    if(e.state==='raised')place(0,0,0);
    near(group.position.x,0);near(group.position.z,0);near(e.vy,(group.position.y-y)/dt);
    if(n===42){near(e.box.min.y,d.clearance+d.draw);assert.ok(j.Shaft.scale.y<.8);}
    if(n===54)assert.ok(j.Shaft.scale.y>1.1);
    if(n===60)near(e.box.min.y,0);
    if(n===66)assert.ok(e.box.max.y<h-.22);
    if(n===72)assert.ok(e.box.max.y>h+.12);
    if(n>=81&&n<=133)near(e.box.max.y,h);
  }
  assert.ok(stats.error<1e-6&&stats.radius<=w/2+1e-6,JSON.stringify(stats));
  assert.deepEqual(changes,[[0,'lock'],[42,'drop'],[61,'grounded'],[133,'lift'],[181,'raised'],[214,'lock']]);

  // Neither prediction nor a neighbouring floor trips the plate. Both
  // the sight line and the full circular column must clear solid cover.
  reset();
  for(const xyz of [[1.4,0,1.4],[0,2.7,0],[0,-1,0]]){
    place(...xyz);tick(10);assert.equal(e.state,'raised');
  }
  place(0,0,1.65);level.enemyTargetLive=false;tick(2);
  assert.equal(e.state,'raised');level.enemyTargetLive=true;
  const wall=new T.Box3(new T.Vector3(-1,0,1),new T.Vector3(1,2,1.1));
  level.walls.push(wall);tick(20);assert.equal(e.state,'raised');level.walls.pop();
  until('lock');
  const edge=new T.Box3(new T.Vector3(.66,0,0),new T.Vector3(2,.5,.16));
  for(const age of [0,7,14]){
    reset();tick(42+age);
    const before=pose(),y=group.position.y;
    level.crates.push({alive:true,box:edge});tick();level.crates.pop();
    assert.equal(e.state,'lift');near(group.position.y,y);
    assert.ok(!e.touchHurt&&!e.signal.visible);
    pose().forEach((v,i)=>near(v,before[i]));
    until('raised');
  }

  reset();until('drop');tick(13);
  const hit=(x,z)=>enemyBodyHits(e,core.setFromCenterAndSize(point.set(x,e.box.min.y+.46,z),size));
  const reach=e.mind.contactBox.max.x+.4;
  for(let k=0;k<24;k++){
    const a=k*Math.PI/12;
    for(const offset of [-.001,.001]){
      const r=reach+offset;
      assert.equal(hit(r*Math.cos(a),r*Math.sin(a)),offset<0);
    }
  }
  assert.ok(!hit(.8,.8));
  core.setFromCenterAndSize(point.set(0,.46,0),size);
  assert.ok(!enemyBodyHits(e,core)&&enemyAttackHits(e,core,2.25)&&!enemyAttackHits(e,core,0));
  level.activateBonusCheckpoint(point.set(0,.1,8),0,0,0);
  p.respawn(level,false);
  assert.ok(e.alive&&e.state==='raised'&&!e.signal.visible&&!e.mind.locked);
  near(group.position.y,d.clearance);near(j.Shaft.scale.y,1);

  for(const [wind,recovery,warningFrames,openFrames] of [[.25,.25,42,72],[.9,1.5,54,90]]){
    e.windup=wind;e.recovery=recovery;
    reset();tick(warningFrames);assert.equal(e.state,'lock');
    tick();assert.equal(e.state,'drop');
    until('grounded');tick(openFrames-1);assert.ok(e.spinKill);
    tick();assert.equal(e.state,'lift');
  }
  e.windup=e.recovery=undefined;

  // All four counters are live on the recovering body. A spinning or
  // sliding character who stays under the last active frame still loses.
  for(const phase of ['drop','grounded','lift'])for(const mode of ['wait','spin','slide','stomp','slam']){
    reset();until(phase);
    tick(phase==='drop'?18:8);
    if(mode==='spin')p.spinTimer=.2;
    if(mode==='slide')p.slideTimer=.2;
    if(mode==='stomp'||mode==='slam'){
      p.state='air';p.grounded=false;p.vVel=-9;p.slamActive=mode==='slam';
      p.pos.y=e.box.max.y-.22;p.prevPos.y=e.box.max.y+.15;
    }
    p.collide(level);
    assert.equal(p.state==='dead',phase==='drop',phase+' '+mode);
    assert.equal(!e.alive,phase==='grounded'&&mode!=='wait',phase+' '+mode);
    if(!e.alive)assert.ok(e.box.isEmpty()&&e.mind.contactBox.isEmpty()&&!e.signal.visible);
  }

  // Normal player input and movement order. A runner and a mounted
  // rider both beat the trap on approach, without relying on protection.
  for(const speed of [0,12,23]){
    reset(10);
    if(speed){p.freeSkate=true;p.speed=speed;p.axisF.set(0,0,-1);}
    const input=makeInput({moveY:1});
    let pace=0;
    for(let n=0;n<220&&e.state!=='grounded';n++){
      step(input);
      if(e.state==='lock'&&!pace){
        // The trap observes the last completed player sample. A fast
        // board can already be a step farther on when we inspect it.
        const observed=level.playerPos.z;
        assert.ok(observed<=d.trigger&&observed>d.trigger-24*dt,JSON.stringify({speed,observed,z:p.pos.z}));
        assert.equal(p.freeSkate,!!speed);
        pace=Math.abs((p.pos.z-p.prevPos.z)/dt);
      }
      if(e.state==='drop'&&e.box.min.y<=2.25)assert.ok(p.pos.z<-2);
      assert.ok(p.state!=='dead'&&e.alive);
    }
    assert.equal(e.state,'grounded');
    assert.ok(pace>=8.99,pace);
    stats.speed.push(+pace.toFixed(2));
  }
  for(const [moveX,moveY] of [[1,0],[-1,0],[0,-1],[0,1],[0,0]]){
    reset();step(wait);assert.equal(e.state,'lock');
    for(let i=0;i<18;i++)step(wait);
    const input=makeInput({moveX,moveY});
    for(let i=0;i<70&&e.state!=='grounded'&&p.state!=='dead';i++){
      step(input);
      if((moveX||moveY)&&e.state==='drop'&&e.box.min.y<=2.25){
        stats.margin=Math.min(stats.margin,Math.hypot(p.pos.x,p.pos.z)-d.radius-CONST.playerHalf.x);
      }
    }
    assert.equal(p.state==='dead',!moveX&&!moveY);
  }
  assert.ok(stats.margin>.06&&Number.isFinite(stats.margin),JSON.stringify(stats));
  // A player who entered slowly can back out, brake, and take the
  // opening on the same cycle. No teleports or forced combat flags.
  reset(.72);
  const back=makeInput({moveY:-1}),counter=makeInput({moveY:1});
  for(let i=0;i<120&&e.alive;i++){
    counter.spinPressed=e.state==='grounded'&&p.pos.z<=1.36;
    step(i>=19&&i<44?back:e.state==='grounded'?counter:wait);
    assert.notEqual(p.state,'dead');
    if(e.state==='drop')assert.ok(p.pos.z>1.22);
  }
  assert.ok(!e.alive&&e.state==='removed'&&e.flungVel);
  console.log('PASS dropper',JSON.stringify(stats));
},{levelEntry,vitePlugins});
