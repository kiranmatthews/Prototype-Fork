// node tools/enemies/check-swoop.mjs
import assert from 'node:assert/strict';
import { Box3, Group, Ray, Vector3 } from 'three';
import { withEnemyModules } from './role-harness.mjs';

await withEnemyModules(async server=>{
  const load=name=>server.ssrLoadModule('/src/enemies/'+name+'.ts');
  const {CONST,TUNING}=await server.ssrLoadModule('/src/tuning.ts');
  const {stepSwoop}=await load('swoop');
  const {EnemyMind}=await load('tactics');
  const {EnemySignal}=await load('signals');
  const {ENEMY_ROSTER:{swoop}}=await load('catalog');
  const {createEnemyVisual}=await load('runtime');
  const {updateCombatBoxes,enemyBodyHits,enemyHurtBox,crossesEnemyTop}=await load('combat');
  const {range,speed,size:[w]}=swoop, dt=CONST.fixedStep;
  const visual=createEnemyVisual('swoop'),{group,joints:j}=visual, p=group.position;
  const mesh=group.getObjectByName('Proxy'),triangles=mesh.geometry.index.count/3;
  assert.ok(triangles<=30000);
  assert.deepEqual(swoop.attacks,['spin','stomp']);
  const scene=new Group(), signal=new EnemySignal(scene);
  const player=new Vector3(), old=new Vector3(), ray=new Ray(), hit=new Vector3();
  const half=new Vector3().copy(CONST.playerHalf), reach=new Vector3(CONST.spinReach,0,CONST.spinReach);
  const world={
    walls:[],crates:[],playerPos:player,nearbyFloorY:()=>0,zoneAt:()=>null,cameraDirAt:()=>null,
    enemyTargetLive:true,enemyTargetBoard:false,enemyTargetGrounded:true,enemyBoardVelocity:new Vector3(),
    projectilePathBlocked(a,b){
      ray.origin.copy(a);ray.direction.subVectors(b,a).normalize();
      const blocked=(box,pad)=>ray.intersectBox(box,hit)&&a.distanceTo(hit)<=a.distanceTo(b)+pad;
      return this.walls.some(box=>blocked(box,.28))||
        this.crates.some(c=>c.alive&&!c.pending&&blocked(c.box,.12));
    },
  };
  const wall=(x,y,z)=>new Box3(new Vector3(x-.02,y-.05,z-.01),new Vector3(x+.02,y+.05,z+.01));
  let e,n,frames=0;
  function reset(x=0,z=4,options={}){
    world.walls.length=world.crates.length=0;
    world.nearbyFloorY=()=>0;
    world.zoneAt=world.cameraDirAt=()=>null;
    world.enemyTargetLive=true;
    world.enemyTargetBoard=false;
    world.enemyBoardVelocity.set(0,0,0);
    n=0;
    player.set(x,0,z);
    visual.reset();
    group.rotation.set(0,0,0);p.set(0,options.baseY??0,0);
    e={kind:'swoop',alive:true,state:swoop.start,stateT:0,baseY:0,vy:0,dir:1,x0:-range,x1:range,speed,
      homePosition:p.clone(),group,visual,mind:new EnemyMind(),box:new Box3(),...options};
    tick(0);
    assert.ok(e.mind.previousBox.isEmpty()&&!signal.visible&&!e.touchHurt);
  }
  function tick(step=dt){
    const m=e.mind;
    old.copy(p);
    if(step)n++;
    frames++;
    m.observe(player,step);
    stepSwoop(e,world,step);
    visual.update(step,{time:n*dt,state:e.state,stateTime:e.stateT,verticalVelocity:e.vy,flight:m.pathPhase,
      speed:step?p.distanceTo(old)/step:0,aimPitch:m.pitch,blades:m.blades,warning:m.warning,locked:m.locked});
    group.updateMatrixWorld(true);
    updateCombatBoxes(e);
    signal.update(e);
    assert.equal(signal.visible,m.locked);
    assert.ok(e.spinKill&&e.stompKill&&!e.slamKill&&!e.meleeKill);
    assert.equal(e.touchHurt,e.state==='pass');
    assert.ok(e.group.scale.equals(new Vector3(1,1,1))&&j.Root.scale.equals(e.group.scale));
    if(n)assert.ok(p.distanceTo(old)<.3,'jump '+p.distanceTo(old)+' on tick '+n);
    assert.ok(Math.hypot(p.x,p.z)<=e.x1+1e-6,'left post');
  }
  function until(state){
    for(let i=0;e.state!==state&&i<210;i++)tick();
    assert.equal(e.state,state);
  }
  function wait(ticks){
    for(let i=0;i<ticks;i++)tick();
  }
  function attacks(player){
    const feet=new Box3(player.clone().sub(half),player.clone().add(half)).translate(new Vector3(0,half.y,0));
    const body=enemyHurtBox(new Box3(),feet);
    return {hurt:enemyBodyHits(e,body),spin:feet.expandByVector(reach).intersectsBox(e.mind.targetBox)};
  }

  // Compare the rig with its landing and contact planes on every low frame.
  reset();
  const phases=[], route=[], samples=[], bounds=new Box3(), initial=e.box.clone();
  let open=0, roll=0, stretch=0, spread=0, low=0;
  for(let i=0;i<190;i++){
    const before=e.state;
    tick();
    const m=e.mind;
    samples.push({box:e.box.clone(),mind:{previousBox:m.previousBox.clone()},contact:attacks(player)});
    if(before!==e.state)phases.push([n,e.state]);
    if(m.locked){
      if(!route.length)route.push(m.origin.clone(),m.target.clone());
      assert.ok(m.origin.equals(route[0])&&m.target.equals(route[1]));
      assert.ok(scene.children[0].position.distanceTo(m.origin)<.04);
    }
    bounds.setFromObject(mesh,true);
    assert.ok(bounds.min.y>0,'ground strike on '+e.state+' '+n);
    if(e.state==='dive')stretch=Math.max(stretch,j.Breast.scale.z);
    if(e.state==='bank'){
      roll=Math.max(roll,Math.abs(j.Centre.rotation.z));
      if(attacks(route[1]).spin)open++;
    }
    spread=Math.max(spread,bounds.max.x-bounds.min.x);
    if(e.state!=='pass')continue;
    low++;
    assert.ok(bounds.min.x>=m.targetBox.min.x&&bounds.max.x<=m.targetBox.max.x,'unreachable wing');
    assert.ok(Math.abs(bounds.max.y-e.box.max.y)<1e-5&&Math.abs(bounds.min.y-e.box.min.y)<1e-5,
      'mesh vs contact on '+n+': '+(bounds.max.y-e.box.max.y)+' / '+(bounds.min.y-e.box.min.y));
    const at=p.clone().setY(0);
    assert.deepEqual(attacks(at),{hurt:true,spin:true});
    at.y=.55;
    assert.ok(attacks(at).spin,'jump-spin missed the low pass');
    at.set(p.x+w/2-.09+half.x-.1-.001,0,p.z);
    assert.ok(attacks(at).hurt);
    const corner=at.clone().setZ(p.z+w/2-.09+half.z-.101);
    assert.deepEqual(attacks(corner),{hurt:false,spin:true},'empty space beside the beak');
    at.x+=.002;
    assert.ok(!attacks(at).hurt,'sidestep clipped by wing');
    const a=m.previousBox.getCenter(new Vector3()).setY(m.previousBox.max.y+.15);
    const b=p.clone().setY(e.box.max.y-.1);
    a.x+=w/2+.419;b.x+=w/2+.419;
    assert.ok(crossesEnemyTop(e,a,b),'lost edge stomp');
    a.x+=.002;b.x+=.002;
    assert.ok(!crossesEnemyTop(e,a,b),'accepted a missed stomp');
    a.copy(b).setY(b.y-.2);
    assert.ok(!crossesEnemyTop(e,a,b),'upward stomp');
  }
  assert.deepEqual(phases,[[1,'lock'],[31,'dive'],[58,'pass'],[84,'bank'],[174,'hover']]);
  assert.ok(low>=20&&open>=12&&roll>.6&&spread>2.4&&stretch>1.09);
  // Approximate a quick tap using the on-foot rise and fall constants.
  // The real moving-top test still decides each descending crossing.
  let stomps=0,run=0;
  for(let press=0;press<samples.length;press++){
    if(samples[press].contact.hurt)break;
    let vy=TUNING.jumpMinVelocity, landed=false;
    const before=player.clone(),after=player.clone();
    for(let i=press;i<samples.length;i++){
      vy-=(vy>0?TUNING.riseGravity:TUNING.fallGravity)*dt;
      after.y+=vy*dt;
      if(vy<0&&crossesEnemyTop(samples[i],before,after)){landed=true;break;}
      if(after.y<0)break;
      before.copy(after);
    }
    run=landed?run+1:0;
    stomps=Math.max(stomps,run);
  }
  assert.ok(stomps>=12,'only '+stomps+' standing jump starts');
  reset();assert.ok(initial.equals(e.box));
  until('dive');wait(13);
  const snapshot=e.box.clone();
  tick(0);assert.ok(snapshot.equals(e.box),'pause advanced the dive');
  reset();assert.ok(initial.equals(e.box));
  wait(44);assert.ok(snapshot.equals(e.box),'reset diverged from the original dive');

  // Sweep the spin button one tick at a time against the real contact and
  // target boxes. A pre-existing spin wins on the first dangerous tick.
  const spinTicks=Math.round(TUNING.spinDuration/dt);
  let window=Infinity;
  for(const pace of [0,TUNING.walkSpeed,TUNING.cruiseSpeed,TUNING.maxSpeed,TUNING.downhillMax]){
    reset(0,pace?Math.max(24,pace*1.1+range):4);
    world.enemyTargetBoard=pace>TUNING.walkSpeed;
    if(world.enemyTargetBoard)world.enemyBoardVelocity.z=-pace;
    const contacts=[];
    let lock,hit;
    do{
      player.z-=pace*dt;
      // Player resolves the previous pose before the new one is published.
      const contact=attacks(player);
      tick();
      if(e.mind.locked&&!lock)lock=n;
      contacts.push(contact);
      if(contact.hurt&&!hit)hit=n;
    }while(e.state!=='bank'&&n<240);
    assert.ok(lock&&n<240,'never acquired '+pace+' m/s approach');
    assert.ok(hit&&hit-lock>=57,'missed or late tell at '+pace+' m/s');
    let best=0,streak=0;
    for(let press=0;press<hit;press++){
      const killed=contacts.slice(press,Math.min(hit,press+spinTicks)).some(c=>c.spin);
      streak=killed?streak+1:0;
      best=Math.max(best,streak);
    }
    window=Math.min(window,best);
  }
  assert.ok(window>=18,'only '+window+' successful spin ticks');
  // A short wake in a side view still allows a full tell against a
  // runner already at speed. There is only one sample of their motion.
  for(const sign of [-1,1]){
    reset(sign*10,0);
    world.zoneAt=()=>({dir:sign>0?'W':'E'});
    let lock,hit;
    for(let i=0;i<90;i++){
      player.x-=sign*TUNING.walkSpeed*dt;
      if(attacks(player).hurt)hit??=i;
      tick();
      if(e.mind.locked)lock??=i;
    }
    assert.ok(hit-lock>=57,'missed a running side approach');
  }
  // Waking inside the rider's travel during the tell is too late. Do
  // not swing round to chase them or draw a warning behind their board.
  reset(0,TUNING.maxSpeed*.8);
  world.enemyTargetBoard=true;
  world.enemyBoardVelocity.z=-TUNING.maxSpeed;
  for(let i=0;i<80;i++){
    player.addScaledVector(world.enemyBoardVelocity,dt);
    tick();
    assert.equal(e.state,'hover','attacked after the rider had gone by');
  }

  // Once the route is painted, a carve does not steer the pass. Check
  // both sides with the same real velocity data as the direct approach.
  for(const side of [-1,1]){
    reset(0,32);
    world.enemyTargetBoard=true;
    let track,lock;
    for(let i=0;i<125&&e.state!=='bank';i++){
      const yaw=lock?side*Math.min(.5,Math.max(0,n-lock-30)*dt):0;
      world.enemyBoardVelocity.set(Math.sin(yaw),0,-Math.cos(yaw)).multiplyScalar(TUNING.maxSpeed);
      player.addScaledVector(world.enemyBoardVelocity,dt);
      assert.ok(!attacks(player).hurt,'carve caught by moving strip');
      tick();
      if(!lock&&e.mind.locked){track=e.mind.target.clone();lock=n;}
      if(track)assert.ok(track.equals(e.mind.target),'carve moved the lock');
    }
    assert.ok(lock&&e.state==='bank'&&Math.sign(player.x)===side);
  }

  // A late change of lane never drags the track. Clearing the near edge
  // by a single centimetre is enough even if the player then stops.
  reset();until('dive');
  player.z=e.mind.origin.z-half.z-.01;
  for(let k=0;k<65;k++){tick();assert.ok(!attacks(player).hurt,'clipped the near edge');}
  for(const side of [-1,1]){
    reset(side*1.3,4);
    tick();
    const expected=e.mind.target.clone();
    player.x=-side*2.5;
    for(let k=0;k<93;k++){
      tick();
      assert.ok(!attacks(player).hurt&&expected.equals(e.mind.target),'retargeted');
    }
    assert.equal(e.state,'bank');
    reset(side*4,0);
    world.zoneAt=()=>({dir:side===1?'W':'E'});
    until('pass');
    assert.ok(Math.abs(p.z)<1e-6&&Math.sign(p.x)===side);
  }
  // The compact previewer, curved camera lanes and run-at-camera zones.
  reset(0,1.7,{x0:-3.5,x1:3.5});until('pass');
  assert.ok(e.mind.origin.z<1.7&&e.mind.target.z>1.7);
  reset(0,-4);wait(90);assert.equal(e.state,'hover','attacked from behind');
  world.zoneAt=()=>({dir:'N'});until('pass');assert.ok(p.z<0);
  reset(0,-4);world.cameraDirAt=()=>({x:0,z:1});until('pass');
  reset();player.y=1000;wait(120);assert.equal(e.state,'hover');

  // Support checks, obstructions at altitude and thin off-centre posts.
  reset();world.nearbyFloorY=(_,z)=>z>2.7&&z<3.6?null:0;
  wait(70);assert.equal(e.state,'hover');
  reset();world.nearbyFloorY=(_,z)=>z*.08;
  until('pass');wait(12);assert.ok(Math.abs(p.y-.38-.08*p.z)<1e-6);
  reset(0,4,{baseY:3.8,aloft:true});assert.equal(p.y,3.8);
  until('pass');assert.ok(Math.abs(p.y-.38)<1e-6);
  reset();world.walls.push(wall(.5,2.3,0));
  wait(70);assert.equal(e.state,'hover','dove through overhead cover');
  reset();world.crates.push({box:wall(.51,.53,3),alive:true});
  wait(70);assert.equal(e.state,'hover','ignored a crate beside the ray');
  world.crates[0].alive=false;until('lock');
  world.walls.push(wall(0,.68,3));
  until('bank');assert.ok(!signal.visible&&p.y>3);
  until('hover');
  for(const phase of ['dive','pass']){
    reset();until(phase);
    const obstacle=wall(.45,.59,4);
    world.walls.push(obstacle);
    while(e.state!=='hover'&&n<235){
      tick();
      assert.ok(!obstacle.intersectsBox(e.box)&&!attacks(player).hurt,'crossed late cover');
    }
    assert.ok(e.state==='hover'&&!e.mind.locked&&!e.mind.spent,'blocked return');
  }

  // Losing a live target at full extension used to leave the stripe
  // and damage active. Folding for the escape must not snap a joint.
  let arc=0;
  for(const [state,ticks] of [['lock',16],['dive',12],['pass',4]]){
    reset();until(state);wait(ticks);
    world.enemyTargetLive=false;
    const bones=visual.skeleton.bones;
    for(let i=0;i<125&&e.state!=='hover';i++){
      const previous=bones.map(b=>b.quaternion.clone());
      tick();
      for(let j=0;j<bones.length;j++)arc=Math.max(arc,previous[j].angleTo(bones[j].quaternion));
      assert.ok(!signal.visible&&!e.mind.warning&&!e.touchHurt,'stale warning on '+state);
      if(!i&&state!=='pass'){
        const held=bones.map(b=>b.quaternion.toArray());
        tick(0);
        assert.deepEqual(bones.map(b=>b.quaternion.toArray()),held,'pause moved a folding wing');
      }
    }
    assert.ok(e.state==='hover'&&!e.mind.spent&&p.y>3,'failed to return from '+state);
  }
  assert.ok(arc<.3,'interrupted wing snapped '+arc+' rad');
  console.log('PASS swoop',frames,'frames,',low,'low,',open,'safe recovery,',window,'spin starts,',
    stomps,'quick-jump starts,',arc.toFixed(3),'rad on interrupt,',triangles,'triangles');
  signal.dispose();
  visual.dispose();
});
