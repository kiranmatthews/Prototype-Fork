// node tools/enemies/check-grunt.mjs
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { makeInput, withSkateRuntime } from '../jungle-cup-harness.mjs';

const kinds=['grunt','spiker','stompOnly','slider','turtle','press','shutters'];
const components=[{t:'platform',p:[0,-.5,-50],s:[48,1,138]}];
for(const [i,foe] of kinds.entries())for(const yaw of [0,90]){
  components.push({t:'enemy',foe,yaw,p:[yaw?10:-10,0,-14*i]});
}
const rampZ=-131;
components.push(
  {t:'ramp',p:[0,-.8,rampZ],w:24,len:16,rise:1.6},
  {t:'enemy',foe:'grunt',yaw:90,p:[-7,0,rampZ],terrainSupports:true},
  {t:'enemy',foe:'turtle',yaw:90,p:[7,0,rampZ],terrainSupports:true},
  {t:'enemy',foe:'grunt',p:[0,0,rampZ-3],range:3,terrainSupports:true},
  {t:'enemy',foe:'turtle',p:[0,0,rampZ+3],range:3,terrainSupports:true},
  {t:'gate',p:[0,0,-114]},
);
const levelEntry={id:'stride-test',name:'Walker',data:{
    v:1,name:'Patrol',spawn:[0,.1,12],killY:-12,components,
  }};
await withSkateRuntime(async({server,level,player,CONST,TUNING})=>{
  const {ENEMY_ROSTER:roles}=await server.ssrLoadModule('/src/enemies/catalog.ts');
  const dt=CONST.fixedStep;
  assert.equal(dt,1/60);
  level.reset(true);
  level.playerPos.set(0,0,12);
  const actors=level.enemies.map(e=>{
    const {joints:j,planted}=e.visual,mesh=e.group.getObjectByName('Proxy');
    const feet=Object.keys(planted).map(name=>{
      const base=name.replace('Ankle','');
      return {ankle:j[name],toe:j[base+'Toe'],hip:j[base+'Hip'],length:-j[base+'Knee'].position.y,
        held:false,last:new Vector3(),tip:new Vector3(),contacts:0,steps:0};
    });
    assert.equal(feet.length,roles[e.kind].rig==='quadruped'?4:2);
    const cap=[],head=[];
    if(e.kind==='grunt'){
      const {skinIndex,position}=mesh.geometry.attributes;
      for(let i=0;i<position.count;i++){
        const joint=mesh.skeleton.bones[skinIndex.getX(i)];
        if(joint===j.Crown&&Math.abs(position.getY(i)-roles.grunt.size[1])<1e-5)cap.push(i);
        if(joint===j.Head)head.push(i);
      }
      assert.ok(cap.length&&head.length&&mesh.geometry.index.count/3<=30000);
    }
    return {e,mesh,feet,cap,head,turns:0,dir:1,speed:e.speed};
  });
  assert.equal(actors.length,2*kinds.length+4);
  const a=new Vector3(),b=new Vector3(),c=new Vector3();
  let samples=0,drift=0,extension=0,topError=0;
  function tick(){
    level.time+=dt;
    level.updateEnemies(dt);
  }
  function review(actor){
    const {e,mesh,feet,cap,head}=actor,p=e.group.position,h=roles[e.kind].size[1];
    e.group.updateMatrixWorld(true);
    if(actor.dir!==e.dir){
      actor.turns++;
      actor.dir=e.dir;
      assert.equal(p[e.axis],e.dir<0?e.x1:e.x0,'patrol reversed away from its endpoint');
    }
    let support=0;
    for(const foot of feet){
      const {ankle,toe,hip,length,last,tip}=foot,on=e.visual.planted[ankle.name];
      a.setFromMatrixPosition(ankle.matrixWorld);
      b.setFromMatrixPosition(toe.matrixWorld);
      c.setFromMatrixPosition(hip.matrixWorld);
      // From the first frame, including across the ramp, the boot and
      // toe must each be exactly one ankle height normal to the deck.
      const slope=e.terrainSupports;
      const sole=slope?(a.y+.1*(a.z-rampZ))/Math.hypot(1,.1)-.06*h:a.y-p.y-.06*h;
      extension=Math.max(extension,a.distanceTo(c)/(2*length));
      assert.ok(extension<.99,e.kind+' leg overextension');
      assert.ok(sole> -1e-6,e.kind+' floor penetration');
      if(on){
        support++;
        assert.ok(Math.abs(sole)<1e-6,e.kind+' planted above the floor');
        if(slope)assert.ok(Math.abs(b.y-a.y+.1*(b.z-a.z))<1e-6,'toe failed to match ramp angle');
        if(foot.held){
          foot.contacts++;
          drift=Math.max(drift,a.distanceTo(last),b.distanceTo(tip));
          assert.ok(drift<1e-6,e.kind+' '+ankle.name+' slipped or twisted');
        }
      }else{
        if(foot.held)foot.steps++;
        assert.ok(sole>0,e.kind+' unplanted without lift');
      }
      foot.held=on;
      last.copy(a);tip.copy(b);
      samples++;
    }
    assert.ok(support,e.kind+' lost both support pairs');
    if(e.kind!=='grunt')return;
    // The visible crown must stay on the gameplay plane, and the bobbing
    // head must stay seated under it even at maximum compression.
    for(const i of cap){
      mesh.getVertexPosition(i,a).applyMatrix4(mesh.matrixWorld);
      topError=Math.max(topError,Math.abs(a.y-e.box.max.y));
    }
    let peak=-Infinity;
    for(const i of head)peak=Math.max(peak,mesh.getVertexPosition(i,a).applyMatrix4(mesh.matrixWorld).y);
    assert.ok(topError<1e-6&&peak<e.box.max.y&&peak>e.box.max.y-.098*h,'detached or buried crown');
  }
  function trace(){
    return actors.filter(({e},i)=>i<2||e.terrainSupports).flatMap(({e,feet})=>[
      e.group.position[e.axis],e.group.rotation.y,...feet.flatMap(({ankle})=>ankle.getWorldPosition(a).toArray()),
    ]);
  }
  const replay=[];
  for(let n=0;n<630;n++){
    if(n===315){
      // Same plane in world space, now with nonuniform mesh scale.
      const ramp=level.groundMeshes.find(m=>m.userData.nativeRampDeck);
      ramp.geometry.rotateX(ramp.rotation.x).scale(1,.5,1);
      ramp.rotation.x=0;
      ramp.scale.y=2;
      ramp.updateMatrixWorld();
    }
    tick();
    for(const actor of actors)review(actor);
    if(n<130)replay.push(trace());
    if(n%11===0){
      const snapshot=trace();
      for(const {e} of actors)level.updateEnemyVisual(e,0,0);
      assert.deepEqual(trace(),snapshot,'zero-dt sample consumed a step');
    }
  }
  for(const {e,turns,feet} of actors){
    assert.ok(turns>=2&&feet.every(foot=>foot.contacts>180&&foot.steps>16),e.kind+' incomplete gait');
    e.speed=0;
  }
  for(let i=0;i<40;i++){
    tick();
    for(const actor of actors)review(actor);
  }
  for(const {e,feet,speed} of actors){
    for(const foot of feet){
      assert.ok(foot.held,e.kind+' kept stepping after a stop');
      e.group.worldToLocal(a.copy(foot.last));
      assert.ok(Math.hypot(a.x-foot.hip.position.x,a.z-foot.hip.position.z)<1e-6,e.kind+' never returned to neutral');
    }
    e.speed=speed;
  }
  level.reset(false);
  for(const snapshot of replay){
    tick();
    assert.ok(trace().every((value,i)=>Math.abs(value-snapshot[i])<1e-7),'checkpoint restart changed patrol');
  }
  // Stop at each point in a stride during the low part of the idle cycle.
  // Two stacked compressions previously opened a gap underneath the cap.
  const walker=actors[0];
  for(let brake=25;brake<41;brake++){
    level.time=1.27-brake*dt;
    level.reset(false);
    walker.e.speed=1.75;
    walker.dir=1;
    for(const foot of walker.feet)foot.held=false;
    for(let n=0;n<brake+20;n++){
      if(n===brake)walker.e.speed=0;
      tick();
      review(walker);
    }
  }
  walker.e.speed=walker.speed;

  // Approach across the lane during a reversal. The spin must yield to
  // an overlapping stomp, including the last millimetre of allowed sole.
  for(const action of ['stomp','spin','slide','slam','miss','contact']){
    level.reset(true);
    player.rawInput=makeInput();
    player.respawn(level,true);
    const {e}=actors[0];
    for(let n=0;n<104;n++)tick();
    const top=e.box.max.y;
    player.state='ride';player.grounded=true;
    player.invulnTimer=player.uberTimer=player.spinTimer=player.slideTimer=player.vVel=0;
    player.pos.copy(e.group.position);
    player.prevPos.copy(player.pos);
    if(action==='stomp'||action==='miss'||action==='slam'){
      player.state='air';player.grounded=false;player.vVel=-18;player.airJumpUsed=true;
      player.pos.y=top-.19;player.prevPos.y=top+.11;
      if(action!=='slam')player.prevPos.z=player.pos.z=e.box.max.z+(action==='stomp'?.419:.421);
    }
    if(action==='stomp'||action==='spin')player.spinTimer=.2;
    if(action==='slide')player.slideTimer=.2;
    player.slamActive=action==='slam';
    player.collide(level);
    if(action==='contact')assert.ok(e.alive&&player.state==='dead');
    else if(action==='miss')assert.ok(e.alive&&player.vVel<0);
    else{
      assert.ok(!e.alive&&e.box.isEmpty()&&e.mind.contactBox.isEmpty()&&e.mind.targetBox.isEmpty(),action);
      if(action==='stomp')assert.ok(!player.airJumpUsed&&player.vVel===TUNING.crateBounce&&player.pos.y===top+.02);
      if(action==='slam')assert.ok(player.vVel<0);
      if(action==='spin')assert.ok(e.mind.bowling&&e.flungVel.length()>40);
    }
  }
  console.log('PASS '+samples+' foot samples, '+drift.toExponential(2)+' m max planted drift, '+
    (extension*100).toFixed(1)+'% peak leg extension, '+topError.toExponential(2)+' m crown error, both axes, stops, checkpoint and four counters');
},{levelEntry});
