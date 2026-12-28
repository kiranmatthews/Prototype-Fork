// node tools/enemies/check-shutters.mjs
import assert from 'node:assert/strict';
import {withSkateRuntime,makeInput} from '../jungle-cup-harness.mjs';

const levelEntry={id:'shutter-test',name:'Armour',data:{
  v:1,name:'Armour',spawn:[0,.1,8],killY:-12,components:[
    {t:'platform',p:[0,-.5,0],s:[24,1,50]},
    {t:'enemy',foe:'shutters',p:[0,0,0]},
    {t:'enemy',foe:'shutters',p:[0,0,-10],yaw:90,cycle:2},
    {t:'gate',p:[0,0,-21]},
  ]}};
const vitePlugins=[{name:'no-hmr',config:()=>({server:{hmr:false,ws:false}})}];
await withSkateRuntime(async ({THREE:T,server,scene,Level,level,player:p,CONST,TUNING})=>{
  const dt=CONST.fixedStep,[actor,fast]=level.enemies;
  assert.equal(dt,1/60);
  assert.equal(actor.axis,'x');
  assert.equal(fast.axis,'z');
  const a=new T.Vector3(),b=new T.Vector3();
  let frames=0,counters=0,topError=0,gripError=0;
  function tick(){
    level.time+=dt;
    level.updateEnemies(dt);
  }

  // Both the default and shortest permitted cycle give a full 36-tick
  // warning. Neither a turn nor the plate motion can suspend the patrol.
  for(const [e,open,cycle] of [[actor,96,192],[fast,63,144]]){
    level.reset(true);
    const {joints:j,group}=e.visual,mesh=group.getObjectByName('Proxy');
    const {position,skinIndex}=mesh.geometry.attributes;
    assert.ok(mesh.geometry.index.count/3<=30000);
    let x=group.position[e.axis],dir=e.dir,turns=0;
    for(let n=0;n<420;n++){
      if(n)tick();
      const i=n%cycle, state=i<open?'open':i<open+36?'brace':'sealed';
      const sealed=state==='sealed';
      assert.equal(e.state,state,'state at tick '+n);
      for(const flag of ['spinKill','stompKill','meleeKill','slamKill'])assert.equal(e[flag],!sealed,flag+' at '+n);
      assert.ok(e.touchHurt&&!e.spinRecoil&&!e.mind.sweeping&&!e.mind.contactBox.isEmpty());
      if(state!=='brace')assert.equal(e.mind.warning,0);
      if(i===open+18)assert.ok(Math.abs(e.mind.warning-.5)<1e-6);
      if(n)x+=dir*e.speed*dt;
      if(x>e.x1||x<e.x0){x=dir>0?e.x1:e.x0;dir=-dir;turns++;}
      assert.ok(Math.abs(x-group.position[e.axis])<1e-6&&e.dir===dir);
      assert.ok(Object.values(e.visual.planted).some(Boolean));

      // Sample the real skinned cap and points. A sealed profile reaches
      // the same roof and both limits of the body, in either travel axis.
      group.updateMatrixWorld(true);
      let roof=-Infinity,points=-Infinity,side=0,end=0;
      for(let k=0;k<position.count;k++){
        const bone=mesh.skeleton.bones[skinIndex.getX(k)];
        mesh.getVertexPosition(k,a);
        roof=Math.max(roof,a.y);
        if(bone===j.CrownSpikes)points=Math.max(points,a.y);
        if(bone===j.LeftSpikes||bone===j.RightSpikes)side=Math.max(side,Math.abs(a.x));
        if(bone===j.LeftTeeth||bone===j.RightTeeth)end=Math.max(end,Math.abs(a.z));
      }
      topError=Math.max(topError,Math.abs(roof+group.position.y-e.box.max.y));
      assert.ok(topError<1e-5,'visible roof left the collision plane at '+n);
      assert.equal(Math.abs(points-roof)<1e-5,sealed);
      assert.equal(Math.abs(side-.68)<1e-5,sealed);
      assert.equal(Math.abs(end-.68)<1e-5,sealed);
      assert.equal(j.LandingPad.scale.x===1,!sealed);
      for(const name of ['Left','Right']){
        const hand=j[name+'Hand'],grip=j[name+'Grip'],plate=j[name+'Plates'];
        gripError=Math.max(gripError,hand.getWorldPosition(a).distanceTo(grip.getWorldPosition(b)));
        assert.ok(gripError<1e-5,'lost grip at '+n);
        if(!n||i===16)assert.ok(plate.scale.x<.01);
        if(sealed||i===open+35)assert.ok(plate.scale.x>.99);
      }
      frames++;
    }
    assert.ok(turns>=2);
  }

  function reset(phase){
    actor.headStart=phase*dt;
    p.respawn(level,true);
    p.invulnTimer=p.uberTimer=0;
    p.rawInput=makeInput();
    assert.ok(actor.alive&&!actor.mind.blockedSpin&&!actor.mind.recoil);
  }
  // Exercise actual collision at both edges of the warning, the lock and
  // the release. A spin at reach is safe. Spinning into the points is not.
  for(const phase of [0,95,96,114,131,132,162,191,192]){
    for(const mode of ['contact','spin','stomp','slide','slam','over','reach','uber']){
      reset(phase);
      const sealed=phase>=132&&phase<192;
      if(sealed)assert.equal(level.killEnemy(actor,new T.Vector3(4,0,0),{},{}),false);
      p.pos.copy(actor.group.position);
      if(mode==='reach')p.pos.z+=1.4;
      p.prevPos.copy(p.pos);
      if(mode==='stomp'||mode==='slam'||mode==='over'){
        p.state='air';p.grounded=false;p.vVel=-9;p.airJumpUsed=true;
        p.pos.y=actor.box.max.y+(mode==='over'?.18:-.19);
        p.prevPos.y=actor.box.max.y+.32;
        p.slamActive=mode==='slam';
      }else {p.state='ride';p.grounded=true;}
      if(mode==='spin'||mode==='reach')p.spinTimer=.2;
      if(mode==='slide')p.slideTimer=.2;
      if(mode==='uber')p.uberTimer=.2;
      p.collide(level);
      const wins=!sealed&&mode!=='contact'&&mode!=='over',label=mode+' at '+phase;
      assert.equal(!actor.alive,wins,label);
      assert.equal(p.state==='dead',!wins&&!['over','reach','uber'].includes(mode),label);
      if(wins&&mode==='stomp')assert.ok(p.vVel===TUNING.crateBounce&&!p.airJumpUsed,label+' lost rebound');
      counters++;
    }
  }

  // Replay the first Lab approach on a flat deck using its source timings,
  // wake distance and spawn. Only ordinary player input after each retry.
  const {LAB_APPROACHES,ENEMY_LAB_LEVEL}=await server.ssrLoadModule('/src/levels/enemy-lab.ts');
  const {distance,x}=LAB_APPROACHES.find(a=>a.kind==='shutters');
  const foe=ENEMY_LAB_LEVEL.components.find(c=>c.foe==='shutters');
  const lane=new Level(scene,{id:'armour-lane',name:'First approach',data:{
    v:1,name:'First approach',spawn:[x,.1,-distance],killY:-12,components:[
      {t:'platform',p:[0,-.5,foe.p[2]],s:[12,1,48]},foe,{t:'gate',p:[0,0,foe.p[2]-18]},
    ]}});
  try{
    const [e]=lane.enemies;
    for(const action of ['run','spin','slide','stomp','slam']){
      p.respawn(lane,true);
      const step=input=>{p.step(dt,makeInput(input),lane);lane.update(dt);};
      for(let n=0;n<20;n++)step();
      assert.ok(p.grounded&&e.asleep&&e.state==='sealed');
      const jump=action==='stomp'||action==='slam';
      let start=-1,slammed=false;
      for(let n=0;n<165&&p.state!=='dead'&&e.alive;n++){
        if(start<0&&-p.pos.z>=(jump?658.75:660)){
          start=n;
          assert.ok(!e.asleep&&e.state==='open');
        }
        const t=start<0?-1:n-start;
        const grab=action==='slide'&&t===0||action==='slam'&&t===18;
        step({moveY:1,jumpPressed:jump&&t===0,jumpHeld:jump&&t>=0&&t<2,jumpReleased:jump&&t===2,
          spinPressed:action==='spin'&&t===0,spinHeld:action==='spin'&&t>=0&&t<3,grabPressed:grab,grabHeld:grab});
        if(p.slamActive)slammed=true;
      }
      assert.equal(e.alive,action==='run',action);
      assert.equal(p.state==='dead',action==='run',action);
      if(action==='stomp')assert.ok(p.vVel>0&&!p.airJumpUsed);
      if(action==='slam')assert.ok(slammed&&p.vVel<=0);
    }
  }finally{lane.dispose();}
  console.log('PASS '+frames+' armour poses, '+counters+' contacts, four running attacks, '+
    topError.toExponential(2)+' m roof error, '+gripError.toExponential(2)+' m grip error');
},{levelEntry,vitePlugins});
