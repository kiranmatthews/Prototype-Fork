// Fatal contact on the real player, including the production motion scheme.
// No UI, headless shapes use the same skeletal hierarchy and post-pose solver.
import assert from 'node:assert/strict';
import {withSkateRuntime,makeInput} from './jungle-cup-harness.mjs';

const levelEntry={id:'fatal-contacts',name:'Fatal contacts',data:{v:1,name:'Fatal contacts',spawn:[0,.1,0],
 killY:-300,components:[{t:'platform',p:[0,-.5,0],s:[40,1,40]},{t:'gate',p:[0,0,-15]}]}};
await withSkateRuntime(async({player:p,level,server,THREE:T,CONST})=>{
 const {HIT_NAMES,TAKEDOWNS,bodyOrWeapon,projectileHit,deathSupportWeight}=await server.ssrLoadModule('/src/enemies/deaths.ts');
 const {sampleEnemyDeath,deathRestTime}=await server.ssrLoadModule('/src/animation/enemyDeath.ts');
 const {ENEMY_KINDS}=await server.ssrLoadModule('/src/enemies/types.ts');
 const all=Object.keys(HIT_NAMES),sources=Object.keys(TAKEDOWNS);
 assert.deepEqual(new Set(sources),new Set([...ENEMY_KINDS,'guardian','grindosaurus','angryball']));
 assert.deepEqual(new Set([...sources,...Object.values(TAKEDOWNS).map(s=>s.attack).filter(Boolean)]),new Set(all));
 const curves=new Set(), poses=new Map(), frame=CONST.fixedStep;
 for(const hit of all){
  const sample=(elapsed,bearing=.7)=>sampleEnemyDeath({hit,bearing,elapsed,overWater:false});
  const rest=deathRestTime(hit),end=sample(rest);
  assert.ok(rest<1.35,hit+' must come to rest before the held final pose');
  assert.deepEqual(sample(3),end,hit+' settle');
  assert.ok(Object.values(end.scalars).every(s=>Math.abs(s-1)<1e-6));
  const previous=new Map(),key=[];
  let maxAngle=0, maxStretch=0;
  for(let i=0;i<=80;i++){
   const a=sample(i/60),b=sample(i/60,-.7);
   assert.ok(!a.joints.root.scale&&!a.joints.hips.scale);
   assert.ok(Math.abs(a.joints.root.position[0]+b.joints.root.position[0])<1e-6);
   assert.deepEqual(a.joints.shoulderLeft.quaternion.map((v,j)=>j===1||j===2?-v:v),b.joints.shoulderRight.quaternion);
   for (const [joint,part] of Object.entries(a.joints)){
    const q=new T.Quaternion().fromArray(part.quaternion);
    assert.ok(Math.abs(q.length()-1)<1e-6,hit+' '+joint+' rotation');
    if(previous.has(joint))maxAngle=Math.max(maxAngle,q.angleTo(previous.get(joint)));
    previous.set(joint,q);
   }
   for(const n of Object.values(a.scalars)){
    assert.ok(n>.7&&n<1.3,hit+' segment length');
    maxStretch=Math.max(maxStretch,Math.abs(n-1));
   }
   if(i%4===0)key.push(a.joints.hips.quaternion,a.joints.wristLeft.quaternion,a.joints.hipLeft.quaternion);
  }
  assert.ok(maxStretch>.06,hit+' compression');
  assert.ok(maxAngle<1.75,hit+' motion jumps '+maxAngle);
  curves.add(JSON.stringify(key));
 }
 assert.equal(curves.size,all.length,'every reaction needs a distinct trajectory');
 console.log('PASS '+all.length+' distinct, mirrored, finite player performances.');
 const ticking=makeInput(), step=()=>{p.step(frame,ticking,level);p.commitRenderStep(level);};
 const reset=()=>{p.respawn(level,true);p.lives=3;p.invulnTimer=0;p.uberTimer=0;step();};
 p.competitionMode=p.endlessDeaths=false;
 let deaths=0;
 p.onDeath=()=>deaths++;
 const left=new T.Vector3(-1,0,0), normal=new T.Vector3(0,1,0);
 const head=new T.Vector3(), shoulder=new T.Vector3();
 const point=id=>p.animationRig.jointsById.get(id).node;
 for(const hit of all){
  reset();const start=deaths;
  assert.equal(p.enemyDeath,null);
  p.die('contact',left,hit);p.die('contact',left,'charger');
  assert.equal(p.state,'dead');assert.equal(p.enemyDeath?.hit,hit);
  assert.equal(p.lives,2);assert.equal(deaths-start,1);
  const history=[];
  for(let i=0;i<85;i++){
   step();assert.equal(p.state,'dead');
   assert.ok(p.grounded&&p.pos.length()<.11,hit+' displaced a grounded player');
   point('head').getWorldPosition(head);point('wristLeft').getWorldPosition(shoulder);
   assert.ok(Number.isFinite(head.length()+shoulder.length()));
   if(i%6===0)history.push([...head.toArray(),...shoulder.toArray()].map(n=>n.toFixed(3)));
   if(i%10===0){
    const bottom=p.interactionMeasure.minimumPlaneDistance(p.riderG,normal,p.pos);
    assert.ok(bottom>-.065,hit+' at '+i+' clipped through floor: '+bottom);
    if(deathSupportWeight(hit,p.enemyDeath.elapsed)===1)assert.ok(bottom<.07,hit+' has no support at '+i+' '+bottom);
   }
  }
  assert.ok(p.deathPresentationDiagnostics.frozen);
  assert.equal(p.enemyDeathFade,0,hit+' concealed the final pose');
  assert.equal(p.lives,2);
  poses.set(hit,JSON.stringify(history));
  assert.equal(p.enemyDeath.hit,hit);
 }
 assert.equal(new Set(poses.values()).size,all.length,'the live pose owner must use the per-hit curves');
 console.log('PASS live player skin, support, distinct acting, one reserve and no post-reset pose in all '+all.length+' reactions.');
 // Hit the live standing rig partway through a balance warning. A shot
 // retires at contact, so the rider must retain the pose independently.
 reset();
 p.pos.z=-19.8;p.prevPos.copy(p.pos);
 p.grounded=true;p.groundHit=p.queryGround(level);
 for(let i=0;i<28;i++)step();
 assert.ok(p.teetering&&p.teeterPose>.5,'need an active balance pose');
 const at=p.pos.clone().add(new T.Vector3(.15,.6,0));
 level.spawnProjectile({kind:'sentry'},at,p.pos);
 const orb=level.projectiles.at(-1);
 orb.box.setFromCenterAndSize(at,new T.Vector3(.48,.48,.48));
 p.collide(level);
 assert.equal(level.projectiles.length,0);
 assert.equal(p.enemyDeath?.hit,'ember');
 assert.equal(p.teeterPose,0);assert.equal(p.teetering,false);
 for(let i=0;i<84;i++)step();
 assert.equal(p.animationRuntime.activeClipId,'player.death');
 assert.ok(p.deathPresentationDiagnostics.frozen&&p.enemyDeath.hit==='ember');
 assert.equal(p.lives,2);
 console.log('PASS an orb interrupts a balance warning and the fatal pose survives projectile removal.');
 reset();p.lives=1;
 p.die('contact',left,'spiker');assert.equal(p.lives,0);
 for(let i=0;i<120;i++){
  step();
  if(i<90)assert.equal(p.enemyDeathFade,0);
  if(i===101)assert.ok(Math.abs(p.enemyDeathFade-.5)<1e-5);
  if(i>=114)assert.equal(p.enemyDeathFade,1);
 }
 for(let i=0;i<210&&p.state==='dead';i++)step();
 assert.equal(p.state,'ride');assert.equal(p.enemyDeath,null);
 assert.equal(p.enemyDeathFade,null,'respawn must return the curtain to the HUD');
 p.die('contact',left,'grunt');assert.equal(p.lives,0);
 for(let i=0;i<210&&p.state==='dead';i++)step();
 assert.equal(p.state,'gameover');
 reset();p.die('contact');assert.equal(p.enemyDeath,null);assert.equal(p.enemyDeathFade,null);
 const spreads=[];
 for(const kind of ['hopper','diver','pouncer']){
  reset();p.die('crush',left,kind);step();
  assert.equal(p.breakApartDiagnostics.style,'crush');
  assert.equal(p.enemyDeath,null,'intact rig must yield to the crush');
  assert.equal(p.deathPresentationDiagnostics.enemy,kind);
  assert.equal(p.lives,2);
  assert.equal(p.breakApart.impulse.length()>1,kind==='diver',kind+' rotor direction');
  spreads.push(p.breakApart.strength);
 }
 assert.ok(spreads[0]<spreads[1]&&spreads[1]<spreads[2],'landing weight must drive the crush');
 reset();p.die('crush',left);step();
 assert.equal(p.breakApart.strength,1);
 assert.equal(p.breakApart.impulse.length(),0,'no residual rotor kick on scenery');
 reset();p.pos.y=120;p.grounded=false;p.die('contact',left,'hook');
 for(let i=0;i<76;i++)step();
 assert.equal(p.enemyDeath?.hit,'hook');assert.equal(p.deathPresentationDiagnostics.mode,'ragdoll');
 assert.equal(p.lives,2);
 reset(); p.freeSkate=true;p.speed=8;p.die('contact',left,'grindosaurus');
 assert.ok(p.looseBoard && p.flyBoardVel.y>0,'real deck must separate on impact');
 reset();p.state='swim';p.pos.y=3.4;p.grounded=false;
 const oldSurface=level.swimmingSurfaceAt;
 level.swimmingSurfaceAt=()=>5;
 p.die('contact',left,'skimmer');
 assert.ok(p.enemyDeath.overWater);
 for(let i=0;i<31;i++)step();
 assert.ok(p.pos.y>4 && p.pos.y<5,'first reach out of the water must surface');
 for(let i=0;i<52;i++)step();
 assert.ok(p.pos.y<3 && p.pos.y>2.5 && p.enemyDeath?.hit==='skimmer' && !p.deathRagdoll,'undertow settles below the surface');
 level.swimmingSurfaceAt=oldSurface;
 console.log('PASS board separation and finite undertow at the real water height.');
 for(const row of [['moa','peck','peck'],['pouncer','impact','wave'],['mortar','burst','lob'],['snapper','snap','pinch'],['hunter','swipe','hook']]){
  assert.equal(bodyOrWeapon(row[0],row[1],true),row[2]);assert.equal(bodyOrWeapon(row[0],row[1],false),row[0]);
 }
 assert.equal(projectileHit('sentry'),'ember');assert.equal(projectileHit('keeper'),'return-fire');assert.equal(projectileHit('mortar'),'lob');
 console.log('PASS 0-life attempt, ordinary falls, crush ownership, airborne handoff and weapon classification.');
}, {levelEntry,animationScheme:'D'});
