import assert from 'node:assert/strict';
import {withBlockworksRuntime} from './blockworks-runner.mjs';
import {writeFile,mkdir} from 'node:fs/promises';
import {createSkyBridgePilot} from './sky-bridge-pilot.mjs';
const out=process.env.SKY_CONSTRUCTION_OUTPUT||'/tmp/sky-construction-tests';await mkdir(out,{recursive:true});
const reports=[];
const options={modulePath:'/src/levels/sky-bridge.ts',source:m=>m.SKY_BRIDGE_LEVEL,levelId:'sky',endlessDeaths:true,
 controlFrame:()=>({x:0,z:-1})};
await withBlockworksRuntime(async r=>{
 const {l,source,THREE}=r;
 const boards=l.groundMeshes.filter(m=>m.children.some(c=>c.userData.suspensionDeck));
 assert.equal(boards.length,source.components.filter(c=>c.tex==='bridge-timber'||c.tex==='bridge-ice').length,
  'all timber, rotten and frozen decks retain board skins');
 assert.equal(boards.filter(m=>source.components[m.userData.editorIdx].p[2]>-487).length,16);
 let aged=0,frozen=0,plankCount=0;
 for(const owner of boards){
  const root=owner.children.find(c=>c.userData.suspensionDeck),skin=root.userData.suspensionDeck;
  const c=source.components[owner.userData.editorIdx];
  assert.ok(root.children.some(x=>x.userData.suspensionLashings),'boards lack rope lashings');
  const materials=[];root.traverse(o=>{if(o.isMesh)materials.push(...(Array.isArray(o.material)?o.material:[o.material]));
   assert.ok(!o.userData.woodPathRoles?.some(role=>role==='support-post'||role==='crossbeam'),'suspended boards still have pier legs');});
  const planks=root.children.find(g=>g.userData.woodPathPartRole==='plank');
  const bound=new THREE.Box3().setFromObject(planks);
  const target=c.p[1]+(c.t==='crumble'?0:c.s[1]/2)-(skin.frozen?.1:0);
  assert.ok(Math.abs(bound.max.y-target)<.04,'visual boards and collision differ vertically');
  assert.ok(Math.abs(bound.min.y-(target-.18))<.04,'boards must rest at the lower bearer rope crest');
  const cross=c.yaw===90?'z':'x',centre=c.p[cross==='z'?2:0];
  assert.ok(bound.min[cross]<centre-1.72&&bound.max[cross]>centre+1.72,'boards do not cross both ropes');
  for(const m of planks.children){plankCount+=m.count;
   if(skin.rotten)assert.ok(['plank-split','plank-chipped'].includes(m.userData.woodPathModel));}
  if(skin.rotten){aged++;assert.ok(materials.some(m=>m.name.startsWith('Rotten bridge boards')));}
  if(skin.frozen){frozen++;assert.ok(materials.some(m=>m.transparent&&m.opacity<1&&m.userData.iceSurface));
   assert.ok(root.children.some(m=>m.userData.frozenBoardGlaze));assert.equal(owner.userData.iceGrip,.12);}
 }
 assert.equal(aged,25);assert.equal(frozen,8);
 const ray=new THREE.Raycaster(),down=new THREE.Vector3(0,-1,0);
 const posts=[],sockets=[];l.root.traverse(o=>{if(o.name==='Rope anchor post')posts.push(o);if(o.name==='Rope post socket on landing')sockets.push(o);});
 assert.equal(l.ropes.length,36);
 assert.equal(posts.length,72);assert.equal(sockets.length,72);
 for(const post of posts){
   const bounds=new THREE.Box3().setFromObject(post);
   assert.ok(Math.abs(bounds.min.y+.05)<.001,'post base floats above its landing');
 }
 assert.equal(source.components.filter(c=>c.nm==='Lower rope eye fixed into masonry').length,72);

 for(const rope of l.ropes)for(const p of [rope.rest[0],rope.rest.at(-1)]){
  ray.set(p.clone().setY(3),down);const ground=ray.intersectObjects(l.groundMeshes,false).find(h=>h.face.normal.y>.5);
  assert.ok(ground&&Math.abs(ground.point.y)<.01,'a hand-rope post is floating off its masonry anchor');
 }
 const deep=source.components.filter(c=>c.nm?.startsWith('Continuous anchor shaft'));
 assert.equal(deep.filter(c=>c.p[1]<=-100).length,35);
 assert.equal(source.components.filter(c=>c.dkind==='coastarch').length,11);
 assert.equal(l.enemies.length,12);assert.equal(new Set(l.enemies.map(e=>e.kind)).size,4);
 for(const e of l.enemies)if(e.kind!=='airlane')for(let i=0;i<=24;i++){
  const x=e.x0+(e.x1-e.x0)*i/24,z=e.group.position.z;
  ray.set(new THREE.Vector3(x,e.baseY+3,z),down);const hit=ray.intersectObjects(l.groundMeshes,false)[0];
  assert.ok(hit&&Math.abs(hit.point.y-e.baseY)<.1,'enemy patrol has unsupported feet');
 }
 assert.equal(l.crates.filter(c=>c.tnt).length,7);assert.equal(l.crates.filter(c=>c.nitro).length,8);
 const templeWalls=source.components.filter(c=>c.t==='wall'&&c.invisible).map(c=>new THREE.Box3().setFromCenterAndSize(
  new THREE.Vector3(c.p[0],c.p[1]+c.s[1]/2,c.p[2]),new THREE.Vector3(...c.s)));
 for(const crate of l.crates)for(const wall of templeWalls)
  assert.ok(!crate.box.clone().expandByScalar(.1).intersectsBox(wall),'crate visually intersects a temple leg');
 const bonus=l.groundMeshes.find(m=>m.name==='bonus platform deck');
 if(bonus)for(const wall of templeWalls)assert.ok(!new THREE.Box3().setFromObject(bonus).intersectsBox(wall),'temple leg intersects the bonus landing');
 for(const rope of l.ropes)for(const p of [rope.rest[0],rope.rest.at(-1)])for(const wall of templeWalls)
  assert.ok(!new THREE.Box3().setFromCenterAndSize(p.clone().setY(.85),new THREE.Vector3(.6,1.8,.6)).intersectsBox(wall),'rope post intersects a temple leg');

 for(const cp of l.checkpoints)for(const c of l.crates.filter(c=>c.tnt||c.nitro))
  assert.ok(cp.spawnPos.distanceTo(c.mesh.position)>4.7,'an explosive crowds checkpoint recovery');
 reports.push({name:'construction',pass:true,boards:boards.length,plankCount,aged,frozen,ropeSpans:l.ropes.length,deepShafts:35,enemies:12,tnt:7,nitro:8});

 // The high road also works from rest, without breaking the approach stack.
 const {p}=r;
 // A hard reset restores the same course for each independent take, with
 // no held buttons carried in from the previous trial.
 function start(x,y,z){
  r.tick({});
  p.respawn(l,true,false,x===undefined?undefined:{
   position:new THREE.Vector3(x,y,z),heading:new THREE.Vector3(0,0,-1)});
  r.trace.length=0;
 }
 start(2.6,.1,-562);
 let grindFrames=0;
 r.until(()=>p.pos.z<-610,()=>{
  const grind=p.state==='grind';
  if(grind)grindFrames++;
  return {moveY:1,moveX:grind?Math.max(-1,Math.min(1,-p.balance*8-p.balanceVel*.8)):0,
   jumpHeld:p.grounded&&p.pos.z>-566.7,grindHeld:p.pos.z<-566.7,spinHeld:p.pos.z<-605};
 },{maxFrames:950,label:'outside rail to the high roost'});
 assert.ok(grindFrames>200&&p.grounded&&Math.abs(p.pos.y-3.15)<.05);
 const stack=l.crates.filter(c=>source.components[c.mesh.userData.editorIdx]?.nm==='Stair approach');
 assert.equal(stack.filter(c=>c.alive).length,6);
 reports.push({name:'stairway-rail',pass:true,grindFrames});

 start(0,.1,-714.4);
 foundry(r);

 // The breaking hit extends past the near edge of the lid. An early
 // dive that shatters it should still rebound and reach the runout.
 start(0,.1,-753);
 const forward={moveY:1};
 r.until(()=>p.pos.z<-758.85,forward,{maxFrames:110,label:'run to the seal'});
 r.stepFor(6,{...forward,jumpHeld:true});
 r.until(()=>p.pos.z<-762.7,forward,{maxFrames:40,label:'approach the near lip'});
 r.stepFor(3,{...forward,grabHeld:true});
 r.until(()=>p.vVel>15,forward,{maxFrames:45,label:'catch an early slam'});
 assert.equal(p.cratesBroken,9);
 r.until(()=>p.grounded&&p.pos.z<-773.8,forward,{maxFrames:110,label:'land the short rebound'});
 reports.push({name:'early-slam',pass:true});

 const end=l.crates.filter(c=>c.nitroBang);
 assert.equal(end.length,1);
 const switchAt=end[0].mesh.position;
 start(switchAt.x-4,source.components.find(c=>c.t==='gate').p[1]+.1,switchAt.z);
 r.until(()=>end[0].bangUsed,()=>({...r.steerToward(end[0].mesh.position,{pace:.6}),
  spinHeld:r.distanceTo(end[0].mesh.position)<1.6}),{maxFrames:220,label:'finish Nitro switch'});
 assert.equal(l.crates.filter(c=>c.nitro&&!c.alive).length,8);
 assert.ok(p.grounded&&p.totalDeaths===0);
 reports.push({name:'finish-switch',pass:true,cleared:8});

 for(const [test,position] of [
  [belfries,[0,.1,-891]],
  [ropeBypass,[-2.65,.12,6.8]], [escapeTnt,[-1.85,.12,-106.65]],
  [touchNitro,[1.15,.2,-24]], [stompTurtle,[2.5,.12,-230.5]],
  [crossing,[]],
 ]){
  start(...position);
  await test(r);
  console.log('PASS',reports.at(-1).name);
 }
},options);

// Chain the checkpoint, spring and high switch with a single jump.
// Neither main-route switch should unlock the side cargo.
function foundry(r){
 const {l,p}=r,pilot=createSkyBridgePilot(r.sourceModule);
 const advance=(goal,label)=>r.until(goal,()=>pilot.sample(p,l),{maxFrames:360,label});
 const circuit=id=>l.crates.filter(c=>c.groupIds?.includes(id));
 const bell=circuit(28).find(c=>c.bang),blast=circuit(29).find(c=>c.bang);
 const pending=id=>circuit(id).filter(c=>c.pending).length;
 const fuse=l.crates.filter(c=>c.tnt&&c.mesh.position.z<-780&&c.mesh.position.z>-788);
 const unopened=()=>{
  assert.equal(pending(28),18);assert.equal(pending(29),18);assert.equal(pending(26),9);
  assert.ok(!bell.bangUsed&&!blast.bangUsed);
  assert.equal(l.strappedCrates.filter(c=>c.alive).length,9);
  assert.equal(fuse.filter(c=>c.alive&&c.fuse===undefined).length,3);
 };
 assert.equal(l.spinBridges.length,0);
 r.until(()=>p.grounded,{}, {maxFrames:30,label:'settle on the approach'});
 const run={moveY:1};
 r.until(()=>p.pos.z<-715.65,run,{maxFrames:60,label:'line up on the checkpoint'});
 r.stepFor(6,{...run,jumpHeld:true});
 r.until(()=>!!l.activeCheckpoint,run,{maxFrames:60,label:'stomp the foundry checkpoint'});
 assert.equal(l.activeCheckpoint.spawnPos.z,-721);unopened();
 r.until(()=>p.vVel>15,run,{maxFrames:60,label:'drop onto the first spring'});
 r.until(()=>bell.bangUsed,run,{maxFrames:60,label:'spring onto the bell'});
 assert.ok(p.pos.y>4.5&&p.vVel>0);assert.equal(pending(28),0);assert.equal(pending(29),18);
 for(const z of [-738,-743])advance(()=>p.grounded&&Math.abs(p.pos.z-z)<2,'step on the revealed steel');
 advance(()=>p.slamActive,'dive onto the seal');
 advance(()=>!p.slamActive&&p.vVel>14,'spring out of the broken seal');
 assert.ok(l.strappedCrates.every(c=>!c.alive));assert.equal(p.cratesBroken,10);
 advance(()=>fuse[0].fuse>2.5,'stomp the first TNT');
 assert.ok(fuse.slice(1).every(c=>c.fuse===undefined));
 for(const box of fuse){
  advance(()=>!box.alive,'follow the fuse');
  assert.ok(p.grounded&&r.distanceTo(box.mesh.position)>4);
  assert.equal(pending(29),18);
 }
 advance(()=>blast.bangUsed,'blast the remote switch');
 assert.equal(pending(29),0);assert.equal(pending(26),9);
 advance(()=>p.vVel>14&&p.pos.z<-790,'touch the revealed arrows');
 advance(()=>p.grounded&&p.pos.y>1.9,'land on the high catch');
 advance(()=>p.grounded&&p.pos.z<-802,'reach the far bank');
 assert.equal(p.cratesBroken,13);assert.equal(p.totalDeaths,0);
 assert.ok(!r.trace.some(f=>f.input.spinHeld));

 // Deliberately fall before the next bank. All three puzzles must reset
 // together, including the used switches and the hidden launch pad.
 r.until(()=>p.pos.x>5.5,{moveX:1},{maxFrames:160,label:'leave the far bank'});
 r.charge(5,{moveX:1});r.releaseJump({moveX:1});
 r.until(()=>p.state==='dead',{moveX:1},{maxFrames:240,allowDeath:true,label:'fall past the foundry'});
 r.until(()=>p.grounded&&p.state==='ride',{}, {maxFrames:360,allowDeath:true,label:'foundry respawn'});
 assert.equal(p.totalDeaths,1);assert.ok(Math.abs(p.pos.z+721)<2);unopened();
 reports.push({name:'foundry',pass:true,seal:9,tnt:3,respawn:p.pos.z});
}

// Climb the side clouds, charge on the first balcony, grind to its partner
// and brake in time to take the two steps back to the main checkpoint.
function belfries(r){
 const {p,l}=r,steps=new Set();
 const clamp=(v,m=1)=>Math.max(-m,Math.min(m,v));
 let hold=0,rest=0,grindFrames=0;
 r.until(()=>p.pos.z<-973,()=>{
  const {x,z}=p.pos;
  if(p.groundHit?.mesh?.userData.cloudRoad)steps.add(p.groundHit.mesh);
  if(p.state==='grind'){
   grindFrames++;
   return {moveY:1,moveX:clamp(-p.balance*8-p.balanceVel*.8),grindHeld:true};
  }
  if(z<-915.7&&z>-939){
   const rail=z<-922.7;
   return {moveY:1,moveX:clamp((12.8-x)*.65-p.lastVelX*.13,.4),jumpHeld:p.grounded&&!rail,grindHeld:rail};
  }
  if(z<=-939&&p.freeSkate)return {moveY:1,grabHeld:p.grounded};
  const target=z>-903?6.2:z>-909?10.1:z>-942?12.8:z>-950?10.1:z>-956?6.1:z>-962?3.6:0;
  if(hold>0)hold--;else if(rest>0)rest--;
  else if(p.grounded&&[-900,-905.6,-912.3,-947.5,-953.75,-960].some(end=>z<end+1.85&&z>end-.35)){
   hold=5;rest=15;
  }
  return {moveX:clamp((target-x)*.85-p.walkVelocity.x*.055,.88),moveY:z<-941&&z>-962?.82:1,
   jumpHeld:hold>0,spinHeld:z>-894||z<-969};
 },{maxFrames:1100,label:'upper belfries'});
 assert.ok(p.grounded&&p.totalDeaths===0&&grindFrames>60);
 assert.equal(steps.size,4);assert.equal(l.activeCheckpoint?.spawnPos.z,-971);
 reports.push({name:'upper-belfries',pass:true,grindFrames,steps:steps.size});
}

// Take the opposite pair of suspension decks and the higher, eastern arch
// at full speed and stay on the board down to the forest. The cloud-extension
// test rides the lower western wire and takes the final steps on foot.
async function crossing(r){
 const {p,l}=r,pilot=createSkyBridgePilot(r.sourceModule,{ice:true,east:true,skateDescent:true});
 const landings=new Set();
 for(let i=0;i<10000&&p.state!=='finished';i++){
  r.tick(pilot.sample(p,l));pilot.observe(p,l);
  if(p.totalDeaths||p.isBailing)throw new Error('route failed '+JSON.stringify(r.snapshot()));
  if(p.grounded&&p.freeSkate)landings.add(p.groundHit?.mesh?.userData.editorIdx);
 }
 const {ice,falling,jumps}=pilot.evidence,falls=new Set(falling);
 assert.equal(p.state,'finished');assert.equal(p.totalDeaths,0);assert.equal(ice.length,7);assert.equal(falls.size,22);
 assert.ok(l.checkpoints.every(c=>c.active));
 for(const [i,c] of r.source.components.entries()){
  if(c.t==='platform'&&c.solid!==false&&c.p[1]<-5&&c.p[2]>r.sourceModule.SKY_BRIDGE_FINISH[2])
   assert.ok(landings.has(i),'board missed '+c.nm);
 }
 assert.ok(l.crates.some(c=>c.nitroBang&&c.bangUsed),'board missed the forest switch');
 assert.ok(r.trace.some(f=>f.state==='grind'&&f.position[0]>7&&f.position[2]<-1134),'east arch missed');
 const result={name:'continuous-route',pass:true,frames:r.trace.length,jumps,ice:ice.length,falling:falls.size,cratesBroken:p.cratesBroken,
  enemyDefeats:l.enemies.filter(e=>!e.alive).length,final:r.snapshot()};reports.push(result);
 await writeFile(out+'/route.json',JSON.stringify({result,trace:r.trace},null,2));
}

async function ropeBypass(r){
 const {p,l}=r;
 r.charge(Math.ceil(r.TUNING.skateHoldTime*60)+3,{moveY:1});
 r.until(()=>p.pos.z<2,{moveY:1,jumpHeld:true},{maxFrames:120,label:'build board speed on the departure island'});
 const charged={speed:p.speed,board:p.freeSkate};assert.equal(charged.board,true);
 r.releaseJump({moveY:1,grindHeld:true});
 r.until(()=>p.state==='grind',{moveY:1,grindHeld:true},{maxFrames:100,label:'charged ollie onto first hand rope'});
 const caught=l.ropes.find(rope=>rope.rail===p.grindRail);assert.ok(caught);
 const balance=()=>({moveX:Math.max(-1,Math.min(1,-p.balance*8-p.balanceVel*.8)),grindHeld:true});
 // Leave room to charge before the loaded spring rope reaches its fixed end.
 r.until(()=>p.pos.z<-30.5,balance,{maxFrames:400,label:'clear the ice and Nitro by grinding'});
 r.charge(6,balance);r.charge(2,{grindHeld:true,moveX:.5});r.releaseJump({moveX:.5});
 r.until(()=>p.grounded,{moveY:1},{maxFrames:140,label:'land inside the temple refuge, clear of its fixed rope-side pillar'});
 assert.equal(p.totalDeaths,0);assert.equal(p.isBailing,false);assert.ok(p.pos.z<-36&&p.pos.z>-44.5);
 const result={name:'charged-ollie-rope-bypass',pass:true,charged,frames:r.trace.length,final:r.snapshot()};reports.push(result);
 await writeFile(out+'/skate.json',JSON.stringify({result,trace:r.trace},null,2));
}

async function escapeTnt(r){
 const {p,l}=r,tnt=l.crates.find(c=>c.tnt&&Math.abs(c.mesh.position.z+109)<.01);
 r.stepFor(8);r.charge(26);r.releaseJump({moveY:.5});
 r.until(()=>tnt.fuse!==undefined,()=>r.steerToward([-1.85,.96,-109],{pace:.55}),{maxFrames:150,label:'stomp the shrine TNT'});
 const lit=tnt.fuse;
 r.until(()=>p.pos.x>1.6,{moveX:1},{maxFrames:160,label:'escape the lit TNT'});
 r.until(()=>!tnt.alive,{},{maxFrames:250,label:'TNT countdown and blast'});
 r.stepFor(90); // Include the full expanding blast and settle, not only fuse expiry.
 assert.ok(lit>2.5);assert.equal(p.totalDeaths,0);assert.equal(p.isBailing,false);
 const result={name:'TNT-stomp-and-escape',pass:true,fuse:lit,frames:r.trace.length,final:r.snapshot()};reports.push(result);
 await writeFile(out+'/tnt.json',JSON.stringify({result,trace:r.trace},null,2));
}

async function touchNitro(r){
 const {p,l}=r,nitro=l.crates.find(c=>c.nitro&&Math.abs(c.mesh.position.z+27)<.01);
 r.until(()=>p.totalDeaths>0,{moveY:1},{maxFrames:500,allowDeath:true,label:'Nitro contact remains lethal'});
 assert.equal(nitro.alive,false);reports.push({name:'Nitro-contact',pass:true,frames:r.trace.length,deaths:p.totalDeaths});
}

async function stompTurtle(r){
 const {p,l}=r,turtle=l.enemies.find(e=>e.kind==='turtle');
 r.stepFor(10);r.charge(26);r.releaseJump({moveY:.5});
 r.until(()=>!turtle.alive,()=>r.steerToward(turtle.group.position,{pace:.8}),{maxFrames:170,label:'stomp the observatory Mossback'});
 assert.equal(p.totalDeaths,0);reports.push({name:'Mossback-stomp',pass:true,frames:r.trace.length,state:p.state});
}
console.log(JSON.stringify(reports,null,2));await writeFile(out+'/report.json',JSON.stringify(reports,null,2));
