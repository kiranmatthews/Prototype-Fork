// node tools/enemies/check-press.mjs
import assert from 'node:assert/strict';
import { makeInput, withSkateRuntime } from '../jungle-cup-harness.mjs';

const levelEntry={id:'press-test',name:'Armour',data:{
    v:1,name:'Armour',spawn:[0,.1,8],killY:-12,components:[
      {t:'platform',p:[0,-.5,0],s:[24,1,50]},
      {t:'enemy',foe:'press',p:[0,0,0]},
      {t:'enemy',foe:'press',p:[0,0,-10],yaw:90},
      {t:'gate',p:[0,0,-21]},
    ]}};
await withSkateRuntime(async({THREE:T,server,level,player:p,CONST,TUNING})=>{
  const {ENEMY_ROSTER:{press}}=await server.ssrLoadModule('/src/enemies/catalog.ts');
  const dt=CONST.fixedStep,[w,h]=press.size;
  assert.equal(dt,1/60);
  assert.deepEqual(press.attacks,['slam']);
  const [actor,other]=level.enemies;
  assert.equal(actor.axis,'x');
  assert.equal(other.axis,'z');
  function reset(){
    level.reset(true);
    p.rawInput=makeInput();
    p.respawn(level,true);
    p.state='ride';p.grounded=true;
    p.invulnTimer=p.uberTimer=p.spinTimer=p.slideTimer=p.vVel=0;
    assert.ok(actor.alive&&actor.state==='patrol'&&!actor.mind.blockedSpin&&!actor.mind.recoil);
    assert.ok(actor.mind.previousBox.isEmpty()&&Math.abs(actor.box.max.y-h)<1e-6);
  }
  function tick(){
    level.time+=dt;
    level.updateEnemies(dt);
  }
  function descend(e,offset=0){
    p.pos.copy(e.group.position);
    p.pos.z+=offset;
    p.pos.y=e.box.max.y-.21;
    p.prevPos.copy(p.pos);p.prevPos.y+=.4;
    p.state='air';p.grounded=false;p.vVel=-.4/dt;p.airJumpUsed=true;
    p.collide(level);
  }
  function rebound(e,offset){
    const score=p.points,top=e.box.max.y;
    descend(e,offset);
    assert.ok(e.alive&&e.state==='compress'&&p.state==='air'&&!p.airJumpUsed);
    assert.equal(p.vVel,TUNING.crateBounce);
    assert.equal(p.pos.y,top+.02);
    assert.equal(p.points,score,'repeatable landing awarded a defeat');
  }

  const point=new T.Vector3(),roof=new T.Box3();
  let error=0,poses=0;
  function check(e){
    assert.ok(e.slamKill&&!e.stompKill&&!e.spinKill&&!e.meleeKill&&e.touchHurt&&e.spinRecoil);
    const mesh=e.group.getObjectByName('Proxy');
    e.group.updateMatrixWorld(true);
    roof.makeEmpty();
    let low=Infinity,high=-Infinity;
    for(let i=0;i<mesh.geometry.attributes.position.count;i++){
      mesh.getVertexPosition(i,point).applyMatrix4(mesh.matrixWorld);
      low=Math.min(low,point.y);
      high=Math.max(high,point.y);
      if(Math.abs(point.y-e.box.max.y)<1e-5)roof.expandByPoint(point);
    }
    error=Math.max(error,Math.abs(high-e.box.max.y),Math.abs(low-e.box.min.y),
      Math.abs(roof.min.x-e.box.min.x),Math.abs(roof.min.z-e.box.min.z),roof.max.distanceTo(e.box.max));
    assert.ok(error<1e-5,'plate or sole mismatch on pose '+poses+' by '+error);
    for(const [name,planted] of Object.entries(e.visual.planted))if(planted){
      const sole=e.visual.joints[name].getWorldPosition(point).y-.06*h;
      assert.ok(Math.abs(sole-e.box.min.y)<1e-5,'planted foot lifted');
    }
    poses++;
  }

  // Impact just before both turns. The feet pivot under the level plate
  // while the previous landing surface remains available for swept hits.
  reset();
  for(let n=0;n<330;n++){
    const age=n>=280?n-280:n-88;
    for(const e of [actor,other]){
      if(age===0)rebound(e);
      check(e);
      const delta=e.box.max.y-e.baseY-h;
      if(age===7)assert.ok(delta<-.18);
      if(age===17)assert.ok(delta>.1);
      if(age===23)assert.ok(delta<-.02);
      if(age>=30||age<0)assert.ok(Math.abs(delta)<1e-6&&e.state==='patrol');
      if(age===10){
        const travel=e.group.position[e.axis]-e.mind.previousBox.getCenter(point)[e.axis];
        assert.ok(Math.abs(travel-e.speed*e.dir*dt)<1e-6,'landing interrupted the patrol');
      }
    }
    tick();
  }
  reset();
  p.spinTimer=.2;
  rebound(actor,w/2+.419);
  assert.ok(!actor.mind.blockedSpin,'spin overrode the downward landing');
  for(let i=0;i<8;i++)tick();
  const depressed=actor.box.max.y;
  rebound(actor);
  tick();
  assert.ok(Math.abs(actor.box.max.y-depressed)<.05,'repeat bounce snapped the plate back up');
  reset();
  descend(actor,w/2+.421);
  assert.ok(p.vVel<0&&actor.state==='patrol','caught a landing beyond the sole');

  for(const mode of ['contact','slide','spin','invincible']){
    reset();
    if(mode==='spin')p.spinTimer=.2;
    if(mode==='slide')p.slideTimer=.2;
    if(mode==='invincible')p.uberTimer=1;
    for(let i=0;i<(mode==='spin'?20:1);i++){
      p.pos.copy(actor.group.position);p.pos.z+=.96;p.prevPos.copy(p.pos);
      p.collide(level);
      assert.ok(actor.alive&&actor.state==='patrol');
      assert.equal(p.state==='dead',mode==='contact'||mode==='slide',mode);
      if(mode==='spin'){
        assert.equal(actor.mind.blockedSpin,p.debrisSpinToken);
        tick();check(actor);
      }
    }
    assert.equal(actor.mind.recoil,0,'same spin deflected twice');
    assert.ok(!level.killEnemy(actor),'ordinary debris broke the plate');
  }

  // Use a fresh slam input during the rebound. Only a direct hit removes
  // the plate in flight. Offset landings need an actual ground impact.
  for(const mode of ['direct','shock','out']){
    reset();
    if(mode==='direct')rebound(actor);
    else{
      p.state='air';p.grounded=false;
      p.pos.set(0,2,TUNING.slamRadius+(mode==='out'?.61:0));
      p.prevPos.copy(p.pos);
    }
    const input=makeInput({grabPressed:true,grabHeld:true});
    for(let i=0;i<90&&!p.grounded;i++){
      p.step(dt,input,level);
      level.update(dt);
      input.consumeEdges();
      if(!i)assert.ok(p.slamActive);
      if(!p.grounded&&mode!=='direct')assert.ok(actor.alive,'premature ground shock');
    }
    assert.ok(p.grounded&&!p.slamActive&&p.state!=='dead');
    assert.equal(actor.state,mode==='direct'?'stomped':mode==='shock'?'removed':'patrol');
    assert.equal(actor.alive,mode==='out');
    if(!actor.alive)assert.ok(!actor.group.visible&&actor.box.isEmpty()&&actor.mind.contactBox.isEmpty());
  }
  const triangles=actor.group.getObjectByName('Proxy').geometry.index.count/3;
  assert.ok(triangles<=30000);
  console.log('PASS '+poses+' press poses, '+error.toExponential(2)+' m max error, '+triangles+
    ' triangles, repeat bounce, blocked spin, slide, direct slam and ground shock');
},{levelEntry});
