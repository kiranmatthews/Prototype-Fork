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
await withSkateRuntime(async ({THREE:T,level,player:p,CONST})=>{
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
  function check(e,n,hold){
    // The default 192-step cycle and minimum 138-step cycle both preserve
    // the complete 18-step transfer. Check both boundary ticks and all poses.
    const i=n%(2*hold+36);
    const state=i<hold?'pad':i<hold+18?'lift':i<2*hold+18?'feet':'lower';
    assert.equal(e.state,state,'state at tick '+n);
    assert.equal(e.stompKill,state!=='feet');
    assert.equal(e.meleeKill,state!=='pad');
    assert.ok(!e.spinKill&&!e.slamKill&&e.spinRecoil&&e.touchHurt);
    assert.ok(!e.mind.sweeping&&!e.mind.contactBox.isEmpty());
    const {joints:j,group}=e.visual,mesh=group.getObjectByName('Proxy');
    group.updateMatrixWorld(true);
    let top=-Infinity;
    for(let k=0;k<mesh.geometry.attributes.position.count;k++){
      mesh.getVertexPosition(k,a);
      top=Math.max(top,a.y);
    }
    topError=Math.max(topError,Math.abs(top+group.position.y-e.box.max.y));
    assert.ok(topError<1e-5,'visible roof left the collision plane at '+n);
    for(const side of ['Left','Right']){
      const hand=j[side+'Hand'],grip=j[side+'Grip'],plate=j[side+'Shutter'];
      gripError=Math.max(gripError,hand.getWorldPosition(a).distanceTo(grip.getWorldPosition(b)));
      assert.ok(gripError<1e-5,'lost grip at '+n);
      if(state==='pad')assert.ok(plate.position.y<.25&&plate.rotation.z===0&&j.LandingPad.scale.x===1);
      if(state==='feet')assert.ok(plate.position.y>1.4&&Math.abs(plate.rotation.z)===Math.PI/2&&j[side+'Cuff'].scale.x===1);
    }
    frames++;
  }
  for(let n=0;n<420;n++){
    if(n)tick();
    check(actor,n,78);
    check(fast,n,51);
  }

  function reset(phase){
    actor.headStart=phase*dt;
    level.reset(true);
    p.state='ride';p.grounded=true;p.crawling=p.slamActive=false;
    p.invulnTimer=p.uberTimer=p.slideTimer=p.spinTimer=p.vVel=0;
    p.rawInput=makeInput();p.debrisSpinToken={};
    assert.ok(actor.alive&&!actor.mind.blockedSpin&&!actor.mind.recoil);
  }
  function hit(mode){
    p.pos.copy(actor.group.position);p.prevPos.copy(p.pos);
    if(mode==='stomp'||mode==='slam'||mode==='over'){
      p.state='air';p.grounded=false;p.vVel=-9;p.airJumpUsed=true;
      p.pos.y=actor.box.max.y+(mode==='over'?.18:-.19);
      p.prevPos.y=actor.box.max.y+.32;
      p.slamActive=mode==='slam';
    }
    if(mode==='spin')p.spinTimer=.2;
    if(mode==='slide')p.slideTimer=.2;
    p.collide(level);
  }
  for(const [first,last] of [[0,77],[78,95],[96,173],[174,191]]){
    for(const phase of [first,Math.round((first+last)/2),last]){
      for(const mode of ['contact','spin','stomp','slide','slam','over']){
        reset(phase);
        check(actor,phase,78);
        const wins=mode==='stomp'?actor.stompKill:mode==='slide'&&actor.meleeKill;
        hit(mode);
        const label=mode+' at '+phase;
        assert.equal(!actor.alive,wins,label);
        assert.equal(p.state==='dead',!wins&&mode!=='spin'&&mode!=='over',label);
        if(wins&&mode==='stomp')assert.ok(p.vVel>0&&!p.airJumpUsed,label+' lost rebound');
        counters++;
      }
    }
  }
  // A single spin spanning the whole change deflects only once. Neither
  // that token nor the recoil can persist through a checkpoint replay.
  reset(77);
  for(let n=77;n<=97;n++){
    if(n!==77)tick();
    hit('spin');
    assert.equal(actor.mind.blockedSpin,p.debrisSpinToken);
    assert.ok(actor.alive&&p.state!=='dead');
  }
  assert.equal(actor.state,'feet');
  assert.equal(actor.mind.recoil,0);
  reset(0);
  check(actor,0,78);
  console.log('PASS '+frames+' shutter poses, '+counters+' player contacts, held spin and replay, '+
    topError.toExponential(2)+' m roof error, '+gripError.toExponential(2)+' m grip error');
},{levelEntry,vitePlugins});
