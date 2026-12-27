// node tools/enemies/check-stomp-only.mjs
import assert from 'node:assert/strict';
import { makeInput, withSkateRuntime } from '../jungle-cup-harness.mjs';

const data={v:1,name:'Armoured patrol',spawn:[0,.1,8],killY:-12,components:[
  {t:'platform',p:[0,-.5,-10],s:[24,1,46]},
  {t:'enemy',foe:'stompOnly',p:[0,0,0]},
  {t:'enemy',foe:'stompOnly',p:[0,0,-16],yaw:90},
  {t:'enemy',foe:'grunt',p:[0,0,4],range:0,speed:0},
  {t:'gate',p:[0,0,-29]},
]};
const vitePlugins=[{name:'no-hmr',config:()=>({publicDir:false,server:{hmr:false,ws:false},optimizeDeps:{noDiscovery:true}})}];
await withSkateRuntime(async ({THREE:T,level,player:p,CONST,TUNING,step,server})=>{
  const {ENEMY_ROSTER:{stompOnly:spec}}=await server.ssrLoadModule('/src/enemies/catalog.ts');
  const {crossesEnemyTop,deflectSpin}=await server.ssrLoadModule('/src/enemies/combat.ts');
  const [actor,other,grunt]=level.enemies,dt=CONST.fixedStep,[w,h]=spec.size;
  assert.equal(dt,1/60);
  assert.deepEqual(spec.attacks,['stomp']);
  assert.deepEqual([actor.axis,other.axis],['x','z']);
  const a=new T.Vector3(),b=new T.Vector3(),top=new T.Box3();
  const triangles=actor.group.getObjectByName('Proxy').geometry.index.count/3;
  assert.ok(triangles<=30000);
  const close=(x,y)=>assert.ok(Math.abs(x-y)<1e-6,x+' vs '+y);
  let poses=0,error=0,drift=0;
  function reset(hard=true){
    p.respawn(level,hard);
    p.rawInput=makeInput();p.invulnTimer=p.uberTimer=p.vVel=0;
    p.state='ride';p.grounded=true;
    for(const e of [actor,other]){
      assert.ok(e.alive&&e.group.visible&&e.state==='patrol'&&!e.stateT);
      assert.ok(!e.shell&&!e.mind.blockedSpin&&!e.mind.recoil&&e.mind.previousBox.isEmpty());
      assert.ok(e.group.position.equals(e.homePosition));
      close(e.box.max.y,e.baseY+h);
    }
  }
  function tick(n=1){
    for(let i=0;i<n;i++){level.time+=dt;level.updateEnemies(dt);}
  }
  for(const e of [actor,other]){
    reset();
    const {group:g,visual:{joints:j,planted}}=e,mesh=g.getObjectByName('Proxy');
    const feet=Object.keys(planted).map(name=>({name,down:false,ankle:new T.Vector3(),toe:new T.Vector3()}));
    assert.equal(feet.length,4);
    const stop=new T.Vector3();
    let age=Infinity,bearing,turns=0;
    for(let n=0;n<490;n++){
      // Brake on a straight, during the first pivot, and before the return pivot.
      if([24,159,385].includes(n)){
        const token={};
        assert.ok(deflectSpin(e,token)&&!deflectSpin(e,token));
        stop.copy(g.position);bearing=g.rotation.y;age=0;
      }
      const dir=e.dir;
      tick();age++;
      if(e.dir!==dir)turns++;
      assert.equal(e.state,age<51?'tuck':'patrol');
      assert.equal(e.touchHurt,age>=51);
      assert.ok(e.stompKill&&e.spinRecoil&&!e.spinKill&&!e.meleeKill&&!e.slamKill);
      if(age<51){
        close(e.stateT,age*dt);
        assert.ok(stop.equals(g.position)&&g.rotation.y===bearing);
      }else close(e.box.max.y,e.baseY+h);
      if(age>=8&&age<=39){
        close(e.box.max.y,e.baseY+h*.89);
        assert.ok(j.FrontLeftGuard.position.y>-.32*h);
        if(age>=18)assert.ok(feet.every(({name})=>planted[name]),'feet never settled');
      }
      const old=e.mind.previousBox,lid=e.box;
      close(e.mind.contactBox.max.y,lid.max.y-.09);
      close(e.mind.targetBox.max.y,lid.max.y+.065);
      for(const gap of [.419,.421]){
        a.copy(old.max).addScalar(gap);a.y=old.max.y+.16;
        b.copy(lid.max).addScalar(gap);b.y=lid.max.y-.36;
        assert.equal(crossesEnemyTop(e,a,b),gap<.42,'moving corner');
        assert.ok(!crossesEnemyTop(e,b,a),'ascent');
      }
      g.updateMatrixWorld(true);top.makeEmpty();
      let low=Infinity,peak=-Infinity;
      for(let i=0;i<mesh.geometry.attributes.position.count;i++){
        mesh.getVertexPosition(i,a).applyMatrix4(mesh.matrixWorld);
        low=Math.min(low,a.y);peak=Math.max(peak,a.y);
        if(Math.abs(a.y-lid.max.y)<1e-5)top.expandByPoint(a);
      }
      error=Math.max(error,Math.abs(low-lid.min.y),Math.abs(peak-lid.max.y),
        Math.abs(top.min.x-lid.min.x),Math.abs(top.min.z-lid.min.z),top.max.distanceTo(lid.max));
      assert.ok(error<1e-5,'pad or floor mismatch '+error);
      for(const foot of feet){
        const down=planted[foot.name];
        j[foot.name].getWorldPosition(a);
        j[foot.name.replace('Ankle','Toe')].getWorldPosition(b);
        if(down)close(a.y,e.baseY+h*.06);
        if(foot.down&&down)drift=Math.max(drift,a.distanceTo(foot.ankle),b.distanceTo(foot.toe));
        foot.ankle.copy(a);foot.toe.copy(b);foot.down=down;
      }
      assert.ok(drift<1e-6&&feet.some(foot=>foot.down),'lost support '+drift);
      if(n%7===0){
        const pose=mesh.skeleton.bones.map(joint=>joint.matrixWorld.clone());
        level.updateEnemyVisual(e,0,0);g.updateMatrixWorld(true);
        for(const [i,joint] of mesh.skeleton.bones.entries()){
          assert.ok(joint.matrixWorld.equals(pose[i]),'zero dt changed '+joint.name+' at tick '+n);
        }
      }
      // Repeat late enough on the last stop for its rebound to overlap
      // the first long recovery step. At least one pair must stay down.
      if(age===(n<385?24:46))assert.ok(deflectSpin(e,{}),'fresh strike failed to deflect');
      poses++;
    }
    assert.ok(turns>=2);
    deflectSpin(e,{});tick(24);reset(false);
  }

  // The 17 cm late catch is measured from the moving previous surface.
  // A clean downward landing wins over an active spin even on rearm.
  for(const age of [0,5,30,46,51])for(const [gap,from,to,result] of [
    [.419,.16,-.45,'hit'],[.421,.16,-.45,'miss'],[.17,-.169,-.28,'hit'],
    [.32,-.171,-.28,'miss'],[.17,.12,.049,'hit'],[.17,.12,.051,'miss'],
  ]){
    reset();
    if(age){deflectSpin(actor,{});tick(age);}
    const roof=actor.box.max.y,old=actor.mind.previousBox;
    p.pos.copy(actor.group.position);p.pos.z+=w/2+gap;p.pos.y=roof+to;
    p.prevPos.copy(p.pos);p.prevPos.y=(old.isEmpty()?roof:old.max.y)+from;
    p.state='air';p.grounded=false;p.vVel=(p.pos.y-p.prevPos.y)/dt;p.airJumpUsed=true;
    if(result==='hit')p.spinTimer=.2;
    p.collide(level);
    assert.equal(!actor.alive,result==='hit',[age,gap,from,to].join(','));
    if(!actor.alive){
      assert.ok(!actor.shell&&!actor.group.visible&&actor.box.isEmpty()&&actor.mind.contactBox.isEmpty());
      assert.ok(p.state==='air'&&!p.airJumpUsed&&p.vVel===TUNING.crateBounce);
      close(p.pos.y,roof+.02);
    }else assert.ok(p.state==='air'&&p.vVel<0);
  }

  function place(z,y=0){
    p.pos.set(0,y,z);p.prevPos.copy(p.pos);
    if(y){p.state='air';p.grounded=false;}
  }
  for(const [action,gap,dead] of [
    ['body',.309,true],['body',.311,false],['slide',.309,true],['slide',.311,false],
    ['spin',1.419,false],['spin',1.421,false],['uber',.309,false],
  ]){
    reset();place(w/2+gap);
    if(action==='spin')p.spinTimer=.2;
    if(action==='slide')p.slideTimer=.2;
    if(action==='uber')p.uberTimer=1;
    p.collide(level);
    assert.equal(p.state==='dead',dead,action+' '+gap);
    assert.equal(actor.alive,action!=='uber');
    assert.equal(actor.state==='tuck',action==='spin'&&gap<1.42);
  }

  // The shell rising through motionless feet gives neither a free stomp
  // nor a side hit. An actual contact costs a life only after rearming.
  for(const y of [0,h*.89,h-.151,h-.149]){
    reset();deflectSpin(actor,{});tick(38);place(0,y);
    for(let n=38;n<=51;n++){
      p.collide(level);
      assert.ok(actor.alive);
      assert.equal(p.state==='dead',n===51&&y<h-.15,'rearm '+[n,y]);
      tick();
    }
  }
  // Real input. Stop with a glancing spin and use the resulting opening
  // for a standing jump that would miss a walker left in motion.
  reset();place(1.04);
  step(makeInput({spinHeld:true,spinPressed:true}));
  assert.ok(actor.state==='tuck'&&actor.mind.blockedSpin===p.debrisSpinToken);
  const jump=makeInput({jumpHeld:true,jumpPressed:true});
  let landing=0;
  while(actor.alive&&landing<50){
    if(landing===5){jump.jumpHeld=false;jump.jumpReleased=true;}
    step(jump);landing++;
  }
  assert.ok(actor.state==='stomped'&&landing<50&&p.vVel===TUNING.crateBounce);
  assert.ok(!actor.shell&&!p.airJumpUsed&&p.comboPoints===CONST.ptsEnemy);
  for(let i=0;i<90&&p.comboPoints;i++)step(makeInput());
  assert.ok(p.grounded&&p.points===CONST.ptsEnemy&&!p.comboPoints);

  // The same shock knocks out an ordinary walker. Neither the shock nor
  // the descending body slam is a normal stomp, even inside a pause.
  for(const mode of ['shock','direct','paused']){
    reset();place(mode==='shock'?2:0,2);
    if(mode==='paused')deflectSpin(actor,{});
    const input=makeInput({grabHeld:true,grabPressed:true});
    for(let n=0;n<60&&!p.grounded&&p.state!=='dead';n++){
      step(input);if(!n)assert.ok(p.slamActive);
    }
    assert.ok(actor.alive&&!actor.shell);
    assert.equal(p.state==='dead',mode==='direct');
    if(mode==='shock')assert.ok(!grunt.alive&&p.grounded);
  }
  reset();place(5.3);
  step(makeInput({spinHeld:true,spinPressed:true}));
  assert.ok(!grunt.alive&&grunt.mind.bowling);
  for(let n=0;n<10&&grunt.mind.bowling;n++)step(makeInput());
  assert.ok(!grunt.mind.bowling&&actor.alive&&actor.state==='patrol'&&!level.consumeBowlingHits());
  console.log('PASS '+poses+' poses, '+error.toExponential(2)+' m plane error, '+drift.toExponential(2)+
    ' m planted drift, '+triangles+' triangles, both axes, moving lip, side armour, slam, bowling, reset, spin to stomp in '+landing+' ticks');
},{levelEntry:{id:'stomp-only',name:data.name,data},vitePlugins});
