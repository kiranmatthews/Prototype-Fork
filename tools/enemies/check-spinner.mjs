// node tools/enemies/check-spinner.mjs
import assert from 'node:assert/strict';
import { makeInput, withSkateRuntime } from '../jungle-cup-harness.mjs';

const data={v:1,name:'Timed denial',spawn:[0,.1,12],killY:-12,components:[
  {t:'platform',p:[0,-.5,0],s:[36,1,42]},
  {t:'enemy',foe:'spinner',p:[0,0,0]},
  {t:'enemy',foe:'spinner',p:[9,0,-10],cycle:3.733,phase:2.033,wake:5},
  {t:'gate',p:[0,0,-18]},
]};
const vitePlugins=[{name:'no-hmr',config:()=>({server:{hmr:false,ws:false},optimizeDeps:{noDiscovery:true}})}];
await withSkateRuntime(async ({THREE:T,level,player:p,server,CONST,TUNING,step})=>{
  const {enemyAttackHits,enemyBodyHits}=await server.ssrLoadModule('/src/enemies/combat.ts');
  const {SPINNER}=await server.ssrLoadModule('/src/enemies/spinner.ts');
  const dt=CONST.fixedStep,[e,phased]=level.enemies,j=e.visual.joints;
  const mesh=e.group.getObjectByName('Proxy'),triangles=mesh.geometry.index.count/3;
  const point=new T.Vector3(),size=new T.Vector3(),origin=new T.Vector3(),box=new T.Box3();
  const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' vs '+b);
  assert.equal(dt,1/60);assert.ok(triangles<=30000);
  function reset(){
    p.rawInput=makeInput();p.respawn(level,false);
    p.invulnTimer=p.uberTimer=0;
    level.playerPos.copy(p.pos);
    assert.ok(e.alive&&e.state==='out'&&e.touchHurt&&e.mind.previousBox.isEmpty());
    assert.ok(phased.asleep&&!phased.signal.visible&&!phased.mind.radius);
    near(e.mind.pathPhase,0);near(phased.stateT,122*dt);
  }
  function tick(n=1){
    for(let k=0;k<n;k++){level.time+=dt;level.updateEnemies(dt);}
  }
  function probe(x,z,y=.46,half=.4){
    box.setFromCenterAndSize(point.set(x,y,z),size.set(2*half,.8,2*half));
    return enemyAttackHits(e,box,0,origin,level);
  }
  function pose(actor){
    actor.group.updateMatrixWorld(true);
    return actor.visual.skeleton.bones.flatMap(b=>b.matrixWorld.toArray());
  }

  // At rest the centre of the diagonal gap lies well inside a disc.
  // Test both sides of the real tip, edge and vertical margins.
  reset();
  const start=pose(e);
  e.visual.reset();
  pose(e).forEach((value,i)=>near(value,start[i]));
  level.updateEnemies(0);
  for(const [x,z,hit] of [[0,2.099,true],[0,2.101,false],[.539,1.42,true],[.541,1.42,false],
    [1.4,1.4,false],[2,2,false],[-1.42,.539,true],[-1.42,.541,false]]){
    assert.equal(probe(x,z),hit,'blade at '+[x,z]);
  }
  assert.ok(probe(0,1.6,.879)&&!probe(0,1.6,.881));
  assert.ok(!probe(0,0,e.box.max.y+.401)&&!enemyBodyHits(e,box));
  level.walls.push(new T.Box3(new T.Vector3(-.5,0,.79),new T.Vector3(.5,2,.85)));
  assert.ok(!probe(0,1.56)&&probe(0,-1.56),'cover must block only one side');
  level.walls.pop();
  tick();
  for(let i=0;i<4;i++){
    // The midpoint of the outboard arc is beyond both end poses.
    const yaw=i*Math.PI/2+dt*SPINNER.speed/2;
    for(const d of [1.698,1.702]){
      assert.equal(probe(Math.sin(yaw)*d,Math.cos(yaw)*d,.46,.0001),d<1.70);
    }
  }

  // Check skinned vertices through the first hold, braking, quiet beat,
  // warning and a full extension. Verify the first live step separately.
  let slip=0,poses=0,warning=0;
  reset();
  for(let i=0;i<255;i++){
    const m=e.mind,live=i<133||i>=222;
    assert.equal(e.state,i<133||i>=215?'out':'in','beat '+i);
    assert.equal(e.touchHurt,live);
    assert.equal(!e.attackBox.isEmpty(),live);
    assert.equal(e.signal.visible,live||m.warning>0);
    assert.equal(m.radius>0,live);
    for(const flag of ['spinKill','stompKill','meleeKill','slamKill'])assert.equal(e[flag],!live,flag+' '+i);
    if(m.warning>0){
      assert.ok(!live&&m.warning>=warning);
      warning=m.warning;
    }
    if(i===214)assert.ok(warning>.98&&m.blades>.2&&!live);
    const snapshot=pose(e);
    assert.ok(snapshot.every(Number.isFinite));
    if(i%13===0){
      const old=e.mind.lastTips[0].clone();
      level.updateEnemies(0);
      assert.deepEqual(pose(e),snapshot);
      assert.ok(old.equals(e.mind.lastTips[0]));
    }
    box.setFromObject(mesh,true);
    slip=Math.max(slip,Math.abs(box.min.y-e.box.min.y),Math.abs(box.max.y-e.box.max.y));
    for(let k=0;k<4;k++){
      const tip=j['Tip'+k].getWorldPosition(point);
      assert.equal(j['Rim'+k].scale.x===1,live);
      if(live){
        const yaw=m.pathPhase+k*Math.PI/2,r=m.radius-SPINNER.edge;
        slip=Math.max(slip,Math.abs(tip.y-SPINNER.height),
          Math.abs(tip.x-r*Math.sin(yaw)),Math.abs(tip.z-r*Math.cos(yaw)));
        assert.ok(probe(tip.x,tip.z,tip.y,.001));
      }
    }
    if(i===133)assert.ok(!probe(0,1.42)&&m.blades===1&&j.Pad.position.y===0);
    if(i===138)assert.ok(j.Shaft.scale.y<.95&&j.Pivot0.rotation.x<-.1);
    if(i===145)assert.ok(j.Shaft.scale.y>1);
    if(i===159||i===185)assert.ok(m.blades===0&&j.Shaft.scale.y===1&&!m.warning);
    if(i===222)assert.ok(m.lastTips[0].equals(m.lastTips[1]),'swept a harmless approach');
    poses++;tick();
  }
  assert.ok(slip<1e-5,'pose error '+slip);
  // Pier Pressure's phase, wake and round must survive checkpoint resets.
  const sleeping=pose(phased);
  for(const delay of [0,17,228]){
    reset();tick(delay);
    assert.deepEqual(pose(phased),sleeping);
    level.playerPos.copy(phased.group.position).z+=4;
    tick(17);assert.equal(phased.state,'in');
    tick(85);assert.equal(phased.state,'out');
    tick(139);assert.equal(phased.state,'in');
    near(phased.stateT,0);
  }

  for(const open of [false,true])for(const mode of ['spin','slide','stomp','slam']){
    reset();tick(open?133:10);
    const landing=mode==='stomp'||mode==='slam';
    p.pos.set(0,landing?e.box.max.y-.22:0,landing?e.box.max.z+.25:.88);
    p.prevPos.copy(p.pos);
    if(landing){
      p.state='air';p.grounded=false;p.prevPos.y+=.38;p.vVel=-.38/dt;
      p.slamActive=mode==='slam';
    }else{
      p.state='ride';p.grounded=true;
      if(mode==='slide')p.slideTimer=.2;
      else p.spinTimer=.2;
    }
    p.collide(level);
    assert.equal(e.alive,!open,mode+' opening '+open);
    assert.equal(p.state==='dead',!open,mode+' danger '+!open);
    if(open){
      assert.ok(!e.signal.visible&&e.attackBox.isEmpty()&&e.mind.targetBox.isEmpty());
      assert.ok(j.Tip0.getWorldPosition(point).distanceTo(e.group.position)<1,'flung with exposed tools');
      if(mode==='stomp')near(p.vVel,TUNING.crateBounce);
    }
  }

  for(const mode of ['spin','slide']){
    reset();
    p.state='ride';p.grounded=true;
    p.pos.set(1.08,0,1.08);p.prevPos.copy(p.pos);
    if(mode==='spin')p.spinTimer=.2;
    else p.slideTimer=.2;
    p.collide(level);
    assert.ok(e.alive&&p.state!=='dead','safe angular gap during '+mode);
    for(let i=0;i<5&&p.state!=='dead';i++){tick();p.collide(level);}
    assert.ok(e.alive&&p.state==='dead','held '+mode+' suppressed the next spoke');
  }

  // Pass real inputs through the motor. Neither a held spin nor the
  // fast end of a slide grants immunity. Both can punish retraction.
  function run(mode,delay,release=87,yaw=0){
    reset();tick(delay);
    const x=Math.sin(yaw),z=Math.cos(yaw);
    p.pos.set(x*12,.1,z*12);p.prevPos.copy(p.pos);
    const input=makeInput({moveX:-x,moveY:z});
    let performed=false;
    for(let i=0;i<142&&e.alive&&p.state!=='dead';i++){
      if(mode==='jump'){
        input.jumpPressed=i===release-24;input.jumpHeld=i>=release-24&&i<release;input.jumpReleased=i===release;
      }else if(mode==='spin'){
        input.spinPressed=i===82;input.spinHeld=i>=82;
      }else input.grabPressed=input.grabHeld=i===82;
      step(input);
      performed ||= mode==='spin'?p.spinning:mode==='slide'?p.sliding:p.vVel>0;
    }
    assert.ok(performed,'missing action '+mode);
    return p.state==='dead'?'dead':!e.alive?'hit':p.pos.z*z+p.pos.x*x< -2?'clear':'short';
  }
  for(const mode of ['spin','slide']){
    assert.equal(run(mode,0),'dead',mode+' vs live spokes');
    assert.equal(run(mode,60),'hit',mode+' vs exposed hub');
  }
  const windows=[];
  for(const [yaw,delay] of [[0,0],[Math.PI/2,0],[Math.PI/4,5]]){
    let streak=0,best=0;
    for(let release=83;release<=93;release++){
      const result=run('jump',delay,release,yaw);
      if(!delay)assert.equal(result,release===83||release===93?'dead':'clear','jump release '+release);
      streak=result==='clear'?streak+1:0;
      best=Math.max(streak,best);
    }
    assert.ok(best>=8,'short jump window '+[yaw,delay,best]);
    windows.push(best);
  }
  console.log('PASS timed denial',{poses,triangles,slip,windows});
},{levelEntry:{id:'spinner-test',name:data.name,data},vitePlugins});
