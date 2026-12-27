// node tools/enemies/check-spiker.mjs
import assert from 'node:assert/strict';
import { makeInput, withSkateRuntime } from '../jungle-cup-harness.mjs';

const levelEntry={id:'spiker-test',name:'Side spin',data:{
  v:1,name:'Side spin',spawn:[0,.1,8],killY:-12,components:[
    {t:'platform',p:[0,-.5,-6],s:[24,1,38]},
    {t:'enemy',foe:'spiker',p:[0,0,0]},
    {t:'enemy',foe:'spiker',p:[0,0,-12],yaw:90},
    {t:'gate',p:[0,0,-21]},
  ],
}};

await withSkateRuntime(async ({THREE:T,server,level,player:p,CONST})=>{
  const {ENEMY_ROSTER:{spiker}}=await server.ssrLoadModule('/src/enemies/catalog.ts');
  const {crossesEnemyTop}=await server.ssrLoadModule('/src/enemies/combat.ts');
  const [w,h]=spiker.size,dt=CONST.fixedStep,[a,b]=level.enemies;
  assert.equal(dt,1/60);
  assert.equal(a.axis,'x');
  assert.equal(b.axis,'z');
  const point=new T.Vector3();
  let poses=0,contacts=0,drift=0,error=0,low=Infinity,high=-Infinity;
  function reset(){
    level.time=0;
    level.reset(false);
    level.playerPos.set(.35,0,1.2);
    p.rawInput=makeInput();
    p.state='ride';p.grounded=true;
    p.invulnTimer=p.uberTimer=p.spinTimer=p.slideTimer=p.vVel=0;
    p.slamActive=p.spinCrouched=false;
    p.debrisSpinToken={};
    for(const e of level.enemies){
      assert.ok(e.alive&&e.mind.previousBox.isEmpty());
      assert.ok(e.spinKill&&e.touchHurt&&!e.stompKill&&!e.meleeKill&&!e.slamKill);
    }
  }
  function tick(){
    level.time+=dt;
    level.updateEnemies(dt);
  }

  // Inspect the weighted vertices. The sockets travel with the gait but
  // the points and the bright flank strip must stay on their contacts.
  reset();
  const actors=level.enemies.map(e=>{
    const mesh=e.group.getObjectByName('Proxy'),{joints,planted}=e.visual;
    const {skinIndex,position,color}=mesh.geometry.attributes;
    const tips=new Map(),roots=[],strip=[],chest=[];
    const red=new T.Color(0xf14b3d),cyan=new T.Color(0x39e1ce),c=new T.Color();
    for(let i=0;i<position.count;i++){
      const bone=mesh.skeleton.bones[skinIndex.getX(i)];
      c.fromBufferAttribute(color,i);
      if(bone.name.startsWith('Spike')){
        assert.ok(c.toArray().every((x,k)=>Math.abs(x-red.toArray()[k])<1e-6));
        if(Math.abs(position.getY(i)-h)<1e-5)tips.set(bone.name,i);
        else roots.push(i);
      }
      if(bone===joints.SpinBand&&Math.abs(c.g-cyan.g)<1e-6)strip.push(i);
      if(bone===joints.Chest)chest.push(i);
    }
    assert.equal(tips.size,9);
    assert.ok(roots.length&&strip.length&&chest.length&&mesh.geometry.index.count/3<=30000);
    const feet=Object.keys(planted).map(name=>({name,held:false,last:new T.Vector3()}));
    assert.equal(feet.length,4);
    return {e,mesh,feet,tips,roots,strip,chest,turns:0,dir:1};
  });
  const trace=()=>actors.flatMap(({e})=>e.visual.skeleton.bones.flatMap(bone=>{
    bone.updateWorldMatrix(true,false);
    return bone.matrixWorld.toArray();
  }));
  const replay=[];
  for(let n=0;n<420;n++){
    tick();
    for(const actor of actors){
      const {e,mesh,feet,tips,roots,strip}=actor,{joints,planted}=e.visual,at=e.group.position;
      if(e.dir!==actor.dir){actor.turns++;actor.dir=e.dir;}
      e.group.updateMatrixWorld(true);
      const vertex=i=>mesh.getVertexPosition(i,point).applyMatrix4(mesh.matrixWorld);
      const height=vertex(tips.get('SpikeCentre')).y;
      for(const [name,i] of tips){
        vertex(i);
        const reach=name==='SpikeCentre'?0:.29*w;
        error=Math.max(error,Math.abs(point.y-e.box.max.y),Math.abs(Math.hypot(point.x-at.x,point.z-at.z)-reach));
      }
      const seat=joints.Back.getWorldPosition(point).y;
      low=Math.min(low,height-seat);high=Math.max(high,height-seat);
      for(const i of roots)assert.ok(vertex(i).y<=seat+1e-6,'exposed spike socket');
      // The white torso must fit under the 12-sided bearing throughout
      // a reversal. A flash through the rim can resemble a new opening.
      for(const i of actor.chest){
        vertex(i);
        assert.ok(point.y<seat);
        if(point.y>at.y+.615*h)assert.ok(Math.hypot(point.x-at.x,point.z-at.z)<.425*w*Math.cos(Math.PI/12));
      }
      let top=-Infinity,bottom=Infinity;
      for(const i of strip){
        const y=vertex(i).y;
        top=Math.max(top,y);bottom=Math.min(bottom,y);
      }
      error=Math.max(error,Math.abs(top+.065-e.mind.targetBox.max.y),Math.abs(bottom-.065-e.mind.targetBox.min.y));
      assert.ok(error<1e-6,'visual mismatch '+error);
      for(const foot of feet){
        const held=planted[foot.name];
        joints[foot.name].getWorldPosition(point);
        if(held){
          assert.ok(Math.abs(point.y-at.y-.06*h)<1e-6);
          if(foot.held){contacts++;drift=Math.max(drift,point.distanceTo(foot.last));}
          foot.last.copy(point);
        }
        foot.held=held;
      }
      poses++;
    }
    if(n%23===0){
      const pose=trace();
      for(const e of level.enemies)level.updateEnemyVisual(e,0,0);
      assert.deepEqual(trace(),pose,'zero-dt update changed the pose');
      replay.push(pose);
    }
  }
  assert.ok(actors.every(a=>a.turns>=2)&&contacts>800&&drift<1e-6);
  assert.ok(high-low>.025,'static sockets');
  reset();
  for(let n=0;n<420;n++){
    tick();
    if(n%23===0){
      const original=replay.shift();
      assert.ok(trace().every((v,i)=>Math.abs(v-original[i])<1e-6),'reset changed the patrol');
    }
  }

  // Measure relative sweeps against both moving lanes. At the instant
  // of contact the player is just inside or outside the last red point.
  const crown=.29*w+CONST.playerHalf.x-.10, body=w/2-.09+CONST.playerHalf.x-.10;
  const reach=w/2+.12+CONST.playerHalf.x+CONST.spinReach;
  let sweeps=0;
  for(const e of level.enemies){
    const old=e.mind.previousBox.getCenter(new T.Vector3()),at=e.group.position;
    for(let i=0;i<24;i++)for(const delta of [-.001,.001]){
      const c=Math.cos(i*Math.PI/12),s=Math.sin(i*Math.PI/12);
      const from=new T.Vector3(old.x+c*(crown+delta+.16),e.mind.previousBox.max.y+.2,old.z+s*(crown+delta+.16));
      const to=new T.Vector3(at.x+c*(crown+delta-.24),e.box.max.y-.3,at.z+s*(crown+delta-.24));
      assert.equal(crossesEnemyTop(e,from,to),delta<0);
      assert.ok(!crossesEnemyTop(e,to,from),'rising foot');
      sweeps++;
    }
  }

  let trials=0;
  function trial(action,expected,x,z=0,y=0,fromY=y,fromX=x){
    reset();
    p.pos.set(x,y,z);
    p.prevPos.set(fromX,fromY,z);
    p.vVel=(y-fromY)/dt;
    if(y||fromY){p.state='air';p.grounded=false;}
    if(action==='spin'||action==='low')p.spinTimer=.2;
    if(action==='low')p.spinCrouched=true;
    if(action==='slide')p.slideTimer=.2;
    if(action==='slam')p.slamActive=true;
    if(action==='rope')p.ropeSpinSmash(level);
    else p.collide(level);
    assert.equal(p.state==='dead'?'dead':a.alive?'clear':'hit',expected,[action,x,z,y,fromY,fromX].join(' '));
    if(expected==='hit'&&action!=='rope'){
      assert.ok(a.mind.bowling&&a.flungVel.length()>40);
      assert.ok(a.box.isEmpty()&&a.mind.targetBox.isEmpty()&&a.mind.contactBox.isEmpty());
    }
    trials++;
  }
  const band=a.mind.targetBox.max.y;
  for(const sign of [-1,1]){
    trial('spin','hit',sign*(reach-.001));
    trial('spin','clear',sign*(reach+.001));
    trial('low','hit',sign*1.1);
    trial('slide','dead',sign*(body-.001));
    trial('contact','clear',sign*(body+.001));
    trial('contact','clear',sign*.7,.7);
    trial('spin','clear',sign*1.1,0,band+.001,band+.10);
    trial('spin','hit',sign*1.1,0,band-.001,band+.10);
    for(const k of [0,Math.PI/4,Math.PI/2]){
      for(const d of [-.001,.001]){
        const x=sign*(crown+d)*Math.cos(k),z=(crown+d)*Math.sin(k);
        trial('spin',d<0?'dead':'clear',x,z,h-.20,h+.10);
        trial('spin',d<0?'dead':'hit',x,z,h+.1-CONST.maxFallSpeed*dt,h+.1);
      }
    }
  }
  trial('spin','clear',0,0,h+.001,h+.15);
  trial('spin','dead',0,0,band-.1,h-.01);
  trial('spin','dead',1,0,band-.05,h+.1,.5);
  trial('spin','hit',.6,0,band-.05,h+.1,1);
  trial('stomp','dead',0,0,h-.001,h+.15);
  trial('slam','dead',0,0,h+.1-CONST.slamSpeed*dt,h+.1);
  trial('rope','clear',0,0,h+.001);
  trial('rope','hit',1.2);
  console.log('PASS spiker', {poses,contacts,drift,error,sweeps,trials,crown,body,reach,band});
},{levelEntry});
