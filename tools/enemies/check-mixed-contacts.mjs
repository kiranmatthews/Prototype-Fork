// node tools/enemies/check-mixed-contacts.mjs
import assert from 'node:assert/strict';
import { makeInput, withSkateRuntime } from '../jungle-cup-harness.mjs';

const levelEntry={id:'mixed-contacts',name:'Mixed contacts',data:{
  v:1,name:'Mixed contacts',spawn:[0,.1,6],killY:-12,components:[
    {t:'platform',p:[0,-.5,-49],s:[56,1,126]},
    {t:'enemy',foe:'turtle',p:[0,0,0]},
    {t:'enemy',foe:'spiker',p:[1.31,0,0],range:0,speed:0},
    {t:'enemy',foe:'turtle',p:[0,0,-12]},
    {t:'enemy',foe:'grunt',p:[0,0,-24]},
    {t:'enemy',foe:'shover',p:[0,0,-36]},
    {t:'enemy',foe:'fuse',p:[2,0,-34.58]},
    {t:'wall',p:[-1.03,0,-46.58],s:[1,12,5]},
    {t:'enemy',foe:'shover',p:[0,0,-48]},
    {t:'platform',p:[-.576,.576,-62.5],s:[1.6,1.152,1.4]},
    {t:'enemy',foe:'shover',p:[-.576,1.152,-62.5]},
    {t:'crate',kind:'wood',p:[0,0,-60]},
    {t:'crate',kind:'wood',p:[0,0,-60.96]},
    {t:'enemy',foe:'shutters',p:[0,0,-76],phase:1.65,range:0,speed:0},
    {t:'enemy',foe:'intercept',p:[0,0,-88]},
    {t:'enemy',foe:'duelist',p:[0,0,-100]},
    {t:'enemy',foe:'guard',p:[8,0,-100]},
    {t:'gate',p:[0,0,-108]},
  ]}};
const vitePlugins=[{name:'no-hmr',config:()=>({server:{hmr:false,ws:false}})}];
await withSkateRuntime(async({THREE:T,level,player:p,step,server,CONST,TUNING})=>{
  const {crossesEnemyTop,firstEnemyLanding,enemyAttackHits,enemyBodyHits,enemyHurtBox}=await server.ssrLoadModule('/src/enemies/combat.ts');
  const {SHOVER}=await server.ssrLoadModule('/src/enemies/shover.ts');
  const dt=CONST.fixedStep;
  const [spring,spiker,solo,grunt,push,fuse,wallPush,boxPush,shutters,intercept,duelist,guard]=level.enemies;
  const springTop=solo.box.max.y, springEdge=solo.box.max.x, walkerTop=grunt.box.max.y, spikeTop=spiker.box.max.y;
  // A higher spring is reached only by the last 2 cm of the shoe after
  // the lower platform was already underfoot. Resolve the actual contact,
  // including when both are placed in the opposite order in the editor.
  {
    const top=(kind,x,y)=>({kind,alive:true,stompKill:true,slamKill:true,
      mind:{previousBox:new T.Box3()},box:new T.Box3(new T.Vector3(x,0,-.5),new T.Vector3(x+1,y,.5))});
    const low=top('grunt',0,1),late=top('turtle',1.04,1.1);
    const before=new T.Vector3(0,1.2,0),after=new T.Vector3(.9,.8,0);
    for(const slam of [true,false]){
      assert.ok(crossesEnemyTop(late,before,after));
      assert.equal(firstEnemyLanding([late,low],before,after,slam),1);
      assert.equal(firstEnemyLanding([low,late],before,after,slam),0);
      late.mind.previousBox.copy(late.box).translate(new T.Vector3(-.6,0,0));
      assert.equal(firstEnemyLanding([late,low],before,after,slam),0);
      late.mind.previousBox.makeEmpty();
    }
  }
  function reset(x,y,z){
    level.time=0;
    p.rawInput=makeInput();
    p.respawn(level,true,false,{position:new T.Vector3(x,y,z),heading:new T.Vector3(0,0,-1)});
    p.invulnTimer=0;
    p.prevPos.copy(p.pos);
  }
  function tick(n=1){
    for(let i=0;i<n;i++){level.time+=dt;level.updateEnemies(dt);}
  }
  function until(e,state,after=0){
    for(let n=0;n<120&&e.state!==state;n++)tick();
    assert.equal(e.state,state);
    tick(after);
  }
  function air(v){
    p.state='air';p.grounded=false;p.vVel=v;p.airJumpUsed=true;
  }

  assert.equal(dt,1/60);
  const close=(actual,expected,label)=>assert.ok(Math.abs(actual-expected)<1e-6,`${label}: ${actual} vs ${expected}`);
  function hurtAt(pos){
    const half=p.hitboxHalf;
    const hull=new T.Box3().setFromCenterAndSize(pos.clone().setY(pos.y+half.y),
      new T.Vector3(half.x,half.y,half.z).multiplyScalar(2));
    return enemyHurtBox(hull,hull);
  }
  function launch(actor,x){
    assert.equal(p.state,'air');
    assert.ok(!p.grounded&&!p.airJumpUsed&&!p.isBailing);
    assert.equal(p.vVel,TUNING.crateBounce);
    assert.ok(!actor.alive&&actor.shell);
    close(p.pos.y,actor.shell.box.max.y+.02,'landing on raised plate');
    close(p.pos.x,x,'no sideways ejection');
  }

  // Approach the back of the guard so the live plates do not mask the
  // body test. A diagonal graze misses even inside the old corner. A
  // closer approach must still hurt or shove. Stomp reach stays square.
  for(const e of [grunt,shutters,duelist,guard]){
    for(const action of ['graze','touch','stomp']){
      reset(0,0,6);
      const body=e.mind.contactBox, pos=e.group.position;
      const radius=body.max.x-pos.x+hurtAt(new T.Vector3()).max.x;
      const inset=e===duelist?.12:.01;
      const d=action==='touch'?radius-inset:radius+.12;
      p.pos.copy(pos).addScaledVector(new T.Vector3(1,0,-1).normalize(),d);
      assert.ok(body.intersectsBox(hurtAt(p.pos)),e.kind+' missed the broad phase');
      p.prevPos.copy(p.pos);
      const bumps=p.bumps;
      if(action==='stomp'){
        p.prevPos.y=e.box.max.y+.1;
        p.pos.y=e.box.max.y-.18;
        air((p.pos.y-p.prevPos.y)/dt);
        p.spinTimer=.2;
      }
      p.collide(level);
      const hit=action==='touch',label=e.kind+' '+action;
      assert.equal(p.state==='dead',hit&&e!==guard,label);
      assert.equal(p.bumps-bumps,hit&&e===guard?1:0,label);
      assert.equal(e.alive,action!=='stomp',label);
      if(action==='stomp')assert.ok(p.vVel===TUNING.crateBounce&&!p.airJumpUsed,label);
    }
  }
  // The counter fighter keeps the full guard in front and has a
  // thinner back, including after a turn. A rising foot above the
  // shoulder must only take damage if it actually clips the head.
  reset(0,0,6);
  const centre=duelist.group.position;
  const r=duelist.mind.contactBox.max.x-centre.x+hurtAt(new T.Vector3()).max.x;
  for(const yaw of [0,.7,-Math.PI/2,Math.PI]){
    duelist.group.rotation.y=yaw;
    const axis=new T.Vector3(Math.sin(yaw),0,Math.cos(yaw));
    const side=new T.Vector3(axis.z,0,-axis.x);
    const at=(d,dir=axis,y=0)=>enemyBodyHits(duelist,
      hurtAt(centre.clone().addScaledVector(dir,d).setY(centre.y+y)));
    assert.ok(at(r-.01)&&at(.16-r)&&!at(.08-r),'thin back, full front at '+yaw);
    const head=duelist.box.max.y-centre.y-.19;
    for(const dir of [axis,side,side.clone().negate()]){
      assert.ok(at(r-.01,dir),'lost shoulder contact at '+yaw);
      assert.ok(!at(r-.01,dir,head)&&at(r-.12,dir,head),'crown clearance at '+yaw);
    }
  }
  for(const reverse of [false,true]){
    if(reverse)level.enemies.reverse();
    for(const crown of [false,true]){
      const x=crown?.7:.45, y=crown?spikeTop+.02:springTop+.08;
      reset(x,y,0);
      tick();
      close(spring.group.position.x,spring.speed*dt,'spring movement');
      const end=p.pos.clone().setY(.55);
      assert.ok(crossesEnemyTop(spring,p.pos,end));
      assert.equal(crossesEnemyTop(spiker,p.pos,end),crown);
      assert.ok(!enemyBodyHits(spiker,hurtAt(p.pos))&&enemyBodyHits(spiker,hurtAt(end)));
      air((end.y-y)/dt+TUNING.fallGravity*dt);
      step(makeInput({spinPressed:crown,spinHeld:crown}));
      assert.ok(spiker.alive);
      if(crown){
        assert.equal(p.state,'dead','spike tips are above the spring');
        assert.ok(spring.alive);
      }else launch(spring,x);
    }

    // The 0.8 s wind-up puts the palms in reach on the only live blast tick.
    reset(0,0,-34.58);
    until(fuse,'burst');
    for(const e of [push,fuse])assert.ok(enemyAttackHits(e,hurtAt(p.pos),2.25,undefined,level),e.kind);
    const bumps=p.bumps, deaths=p.totalDeaths;
    step(makeInput());
    assert.equal(p.state,'dead');
    assert.equal(p.totalDeaths,deaths+1);
    assert.equal(p.bumps,bumps);
    assert.equal(fuse.mind.radius,0);
    if(reverse)level.enemies.reverse();
  }

  // 5 cm above a lid is already a landing. 5.7 cm enters the spin
  // padding first. 6.6 cm is still clear of both contacts.
  for(const [actor,clearance,spin] of [
    [solo,.049,true],[solo,.057,true],[solo,.066,true],[solo,.057,false],[grunt,.057,true],
  ]){
    const springHit=actor===solo,start=(springHit?springTop:walkerTop)+.231;
    reset(.112,start,actor.homePosition.z);
    tick();
    const top=actor.box.max.y,y=top+clearance;
    air((y-start)/dt+TUNING.fallGravity*dt);
    const attack=makeInput({spinHeld:spin,spinPressed:spin});
    step(attack);
    if(y>top+.05){
      assert.ok(actor.alive&&p.vVel<0,'premature spin at '+y);
      close(p.pos.y,y,'falling sample');
      step(attack);
    }
    assert.equal(p.spinning,spin);
    if(springHit)launch(actor,.112);
    else{
      assert.equal(actor.state,'stomped');
      assert.ok(!p.airJumpUsed&&p.vVel===TUNING.crateBounce);
      close(p.pos.y,top+.02,'walker stomp');
    }
  }

  // A lateral spin at the same padded height converts immediately.
  // Only another spin can send the stationary pad flying.
  reset(1.55,springTop+.231,-12);
  tick();
  air((.057-.231)/dt+TUNING.fallGravity*dt);
  const spin=()=>makeInput({spinPressed:true,spinHeld:true});
  step(spin());
  assert.ok(solo.shell&&solo.shell.lastSpin===p.debrisSpinToken&&p.vVel<0);
  for(let n=0;n<36;n++)step(makeInput());
  assert.ok(solo.shell&&p.grounded&&!p.spinning);
  step(spin());
  assert.equal(solo.state,'shell-flung');

  // After 48 board ticks the sole is just outside the moving spring and
  // already 15 cm below its top. It has 2 cm of the late catch left before
  // reaching the ordinary .05 m floor tolerance in the same step.
  const boardSpeed=TUNING.maxSpeed, approach=48;
  function boardDrop(x,y){
    reset(x,y,-12);
    air(0);
    p.airGrav='board';
    p.airPeakY=y;
    p.freeSkate=p.airFromSkate=true;
    p.axisF.set(-1,0,0);p.axisL.set(0,0,1);
    p.speed=boardSpeed;
  }
  for(const offset of [0,1]){
    const clearance=.485+offset;
    boardDrop(springEdge+clearance+dt*(boardSpeed*approach+solo.speed*(approach-1)),22.698656);
    const coast=makeInput();
    for(let i=0;i<approach;i++)step(coast);
    close(p.pos.y,.91,'approach height');
    close(p.pos.x-solo.mind.previousBox.max.x,clearance,'previous clearance');
    assert.equal(p.vVel,-CONST.maxFallSpeed);
    assert.ok(p.freeSkate&&p.state==='air'&&solo.alive);
    const end=p.pos.clone().addScaledVector(new T.Vector3(-boardSpeed,p.vVel,0),dt);
    assert.ok(end.y>0&&end.y<.05);
    assert.equal(crossesEnemyTop(solo,p.pos,end),!offset);
    step(coast);
    if(!offset)launch(solo,end.x);
    else{
      assert.ok(solo.alive&&p.grounded&&p.state==='ride'&&!p.isBailing);
      close(p.pos.y,0,'ordinary landing');
    }
  }

  boardDrop(25,28);
  for(let n=0;n<60&&!p.isBailing;n++)step(makeInput());
  assert.ok(solo.alive&&p.isBailing,'a clear huge drop still bails');
  // A spin reaches the armour first. The still-moving slide must get
  // an independent hit when its tighter body box reaches exposed legs.
  reset(0,0,shutters.homePosition.z+2.5);
  assert.ok(shutters.spinKill&&shutters.meleeKill,'the warning is still open to both attacks');
  for(let n=0;n<8&&shutters.alive;n++)step(makeInput({moveY:1,grabPressed:true,spinPressed:true,spinHeld:true}));
  assert.ok(!shutters.alive&&p.state==='ride','overlapping attacks beat the arming walker');
  for(const e of [intercept,duelist]){
    for(const mode of ['slide','early','cancel']){
      const cancel=mode==='cancel';
      reset(0,0,e.homePosition.z+(cancel?5.27:2.5));
      if(e===intercept){
        level.playerPos.z=e.homePosition.z+2.5;
        until(e,'plant');
        level.playerPos.copy(p.pos);
      }
      assert.ok(e.spinRecoil&&e.meleeKill&&!e.spinKill);
      const input=makeInput({moveY:1,grabPressed:true});
      if(cancel){
        for(let i=0;i<12;i++)step(input);
        assert.ok(e.alive&&p.slideTimer>0&&p.slideTimer<=CONST.slideSpinCancel);
        assert.ok(!p.playerBox.intersectsBox(e.mind.targetBox));
        input.spinHeld=input.spinPressed=true;
        step(input);
        assert.ok(p.spinning&&p.slideTimer===0&&p.playerBox.intersectsBox(e.mind.targetBox));
        assert.equal(e.mind.blockedSpin,p.debrisSpinToken);
        step(input);
        assert.ok(e.alive&&!p.sliding&&p.state==='ride',e.kind+' lost guard after a late cancel');
      }else{
        input.spinHeld=input.spinPressed=mode==='early';
        for(let i=0;i<4&&e.alive;i++)step(input);
        assert.ok(!e.alive&&p.sliding&&p.grounded&&p.state==='ride',e.kind+' '+mode);
        assert.ok(p.slideTimer>CONST.slideSpinCancel);
        assert.equal(p.spinning,mode==='early');
        if(mode==='early')assert.equal(e.mind.blockedSpin,p.debrisSpinToken);
      }
    }
  }

  // A valid slide wins even on the same frame as a shielded spin.
  reset(8,0,-97.5);
  const charge=makeInput({moveY:1,grabPressed:true,spinPressed:true,spinHeld:true});
  const beforeGuard=p.bumps;
  for(let n=0;n<24&&guard.alive;n++)step(charge);
  assert.ok(!guard.alive&&p.bumps===beforeGuard&&p.state==='ride');

  // Interrupt an actual grind on the two wooden boxes. Level.reset
  // reuses the Crate instances, so a stale run exempts those very boxes.
  for(const shove of [false,true]){
    reset(-.576,1.4,-61);
    // Bait the shove before mounting. A rider already moving across
    // both boxes will have left the platform by the end of the wind-up.
    if(shove)until(boxPush,'strike');
    air(-2);
    p.speed=5;p.freeSkate=p.airFromSkate=true;p.airGrav='board';
    const grind=makeInput({grindPressed:true,grindHeld:true});
    for(let n=0;n<3;n++)step(grind);
    const rail=p.grindRail, boxes=[...level.crates];
    assert.ok(p.state==='grind'&&rail&&p.grindCrate===boxes[1]);
    assert.ok(p.grindRun.size===2&&boxes.every(c=>p.grindRun.has(c)));
    if(shove){
      tick(7);
      const bumps=p.bumps;
      step(grind);
      assert.ok(p.bumps===bumps+1&&p.state==='air'&&p.vVel===SHOVER.lift);
      assert.ok(p.lastRail===rail&&p.grindLatched,'held grind did not release');
    }else{
      reset(0,0,-57.5);
      for(let n=0;n<45;n++)step(makeInput({moveY:1}));
      assert.ok(boxes.every((c,i)=>c===level.crates[i]&&c.alive));
      close(p.pos.z,boxes[0].box.max.z+p.hitboxHalf.z+.03,'walk into restored crate');
    }
    assert.ok(p.grindRail===null&&p.grindRun===null&&p.grindCrate===null);
  }

  // A fresh jump press on the wall arms a delayed launch. Neither
  // the shove nor a retry may let that launch fire a few ticks later.
  for(const shove of [false,true]){
    reset(.13,.85,-46.58);
    air(-1);
    p.walkVelocity.set(-9,0,0);p.slideAirLat=-9;
    step(makeInput({moveX:-1}));
    assert.ok(p.wallPlantContactT>0);
    step(makeInput({jumpPressed:true,jumpHeld:true}));
    assert.ok(p.wallPlantStickT>0&&p.wallPlantWall&&p.wallPlantChain===1);
    if(shove){
      until(wallPush,'strike',10);
      const bumps=p.bumps;
      step(makeInput());
      assert.ok(p.bumps===bumps+1&&p.state==='air'&&p.vVel===SHOVER.lift);
    }else reset(0,0,6);
    assert.ok(p.wallPlantStickT===0&&p.wallPlantWall===null&&p.wallPlantChain===0);
    const start=p.pos.clone();
    for(let n=0;n<6;n++)step(makeInput());
    assert.ok(!p.wallKickAir&&p.vVel<SHOVER.lift);
    close(p.pos.x,start.x,'unexpected wall kick');
    if(shove)assert.ok(p.pos.z>start.z+.4);
    else assert.ok(p.grounded&&p.pos.equals(start));
  }

  console.log('PASS mixed contacts: spring, walker, spikes, slides, shield, fuse, shove and retry');
},{levelEntry,vitePlugins});
