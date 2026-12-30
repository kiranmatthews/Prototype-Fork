import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {withBlockworksRuntime} from './blockworks-runner.mjs';
import {createSkyBridgePilot} from './sky-bridge-pilot.mjs';
const out=process.env.SKY_EXTENSION_OUTPUT||'/tmp/sky-bridge-cloud-extension';
await mkdir(out,{recursive:true});
const extensionOnly=!!process.env.SKY_EXTENSION_ONLY;

await withBlockworksRuntime(async r=>{
 const {p,l,sourceModule:source,THREE}=r,course=source.SKY_BRIDGE_LEVEL;
 const cloudContacts=l.groundMeshes.filter(m=>m.userData.cloudRoad),cloudVisuals=[];
 l.root.traverse(o=>{if(o.userData.cloudPlatformVisual)cloudVisuals.push(o);});
 assert.equal(cloudContacts.length,13);assert.equal(cloudVisuals.length,49);
 assert.ok(cloudContacts.every(m=>!m.visible));
 assert.equal(course.spawn[2]-source.SKY_BRIDGE_FINISH[2],3*488);
 const ray=new THREE.Raycaster(),down=new THREE.Vector3(0,-1,0);
 for(const c of course.components.filter(c=>c.cloudRoad&&c.solid===false)){
  ray.set(new THREE.Vector3(c.p[0],2,c.p[2]),down);ray.far=10;
  assert.equal(ray.intersectObjects(l.groundMeshes,false).length,0,'Scenery cannot provide hidden support');
 }
 for(const flight of [...source.SKY_BRIDGE_SKATE_GAPS,...source.SKY_HEIGHTS_FLIGHTS]){
  ray.set(new THREE.Vector3(0,4,(flight.takeoff+flight.landing)/2),down);ray.far=12;
  assert.equal(ray.intersectObjects(l.groundMeshes,false).length,0,flight.name);
 }
 const pilot=createSkyBridgePilot(source);
 assert.equal(l.spinBridges.length,0);
 const stones=new Set();
 const step=pilot=>{
  r.tick(pilot.sample(p,l));pilot.observe(p,l);
  if(p.isBailing||p.totalDeaths||['dead','gameover'].includes(p.state))
   throw Error('Route failed at '+JSON.stringify(r.snapshot()));
 };
 let error;
 try{
  for(let i=0;i<11000&&p.state!=='finished';i++){
   const count=pilot.evidence.checkpoints.length;
   step(pilot);
   if(pilot.evidence.checkpoints.length>count)console.log('Checkpoint',count+1,'at',p.pos.z.toFixed(1),'frame',r.frame);
   if(p.groundHit?.moverId!==undefined)stones.add(p.groundHit.moverId);
  }
 }catch(e){error=String(e);}
 const {evidence}=pilot,report={error,evidence,movers:stones.size,final:r.snapshot()};
 await writeFile(out+'/native.json',JSON.stringify({...report,trace:r.trace}));console.log(JSON.stringify(report));
 assert.equal(error,undefined);assert.equal(p.state,'finished');assert.equal(p.totalDeaths,0);assert.equal(evidence.bails,0);
 assert.equal(evidence.ice.length,extensionOnly?4:7);
 assert.equal(evidence.falling.length,extensionOnly?15:22);
 assert.equal(evidence.checkpoints.length,extensionOnly?17:20);
 assert.equal(stones.size,2);
 assert.deepEqual(l.crates.filter(c=>c.bangUsed).map(c=>c.groupIds[0]),[28,29]);
 assert.equal(l.strappedCrates.filter(c=>!c.alive).length,9);
 assert.equal(l.crates.filter(c=>c.tnt&&!c.alive).length,3);
 assert.equal(evidence.grindFrames.length,5);assert.ok(evidence.grindFrames.every(n=>n>60));
 assert.equal(evidence.gaps.length,5);assert.ok(evidence.gaps.every(g=>g.board));
 assert.ok(report.final.time<course.medalTimes.gold,'the full ordinary route must fit the gold target');

 // Start each leg from rest. Cover the opposite ice/wood pair and the high
 // eastern wire on these retries, as well as both sides of the old finish.
 const retries=[];
 const points=l.checkpoints.map(c=>c.spawnPos.z);
 assert.equal(points.length,20);
 const restart=z=>{
  // Release buttons from the preceding run. Earn the checkpoint by spinning
  // it, then use the game's saved spawn and normal post-death state.
  r.tick({});
  p.respawn(l,true,false,{position:new THREE.Vector3(0,.1,z),heading:new THREE.Vector3(0,0,-1)});
  r.stepFor(5,{spinHeld:true});
  r.tick({});
  assert.equal(l.activeCheckpoint?.spawnPos.z,z,'checkpoint not banked at '+z);
  p.respawn(l);
  assert.ok(Math.abs(p.pos.z-z)<.1);
 };
 for(const [i,z] of points.entries()){
  restart(z);
  const retry=createSkyBridgePilot(source,{east:true,ice:true}),start=r.frame;
  const next=l.checkpoints[i+1];
  try{
   while(r.frame-start<1400&&p.state!=='finished'&&(!next||!next.active))step(retry);
   assert.ok(l.checkpoints[i].active,'missed starting checkpoint at '+z);
   assert.ok(next?next.active:p.state==='finished','failed restart at '+z);
  }catch(error){
   await writeFile(out+'/restart-failure.json',JSON.stringify({from:z,evidence:retry.evidence,trace:r.trace.slice(start)}));
   throw error;
  }
  if(z===-643){
   assert.equal(retry.evidence.falling.length,3);
   assert.ok(retry.evidence.falling.every(id=>!evidence.falling.includes(id)),'retry must take the other decks');
   assert.ok(retry.evidence.ice.some(id=>!evidence.ice.includes(id)),'retry must take the other ice lane');
  }
  if(z===-1109){
   assert.ok(retry.evidence.grindFrames[3]>60);
   assert.ok(r.trace.slice(start).some(f=>f.state==='grind'&&f.position[0]>7),'east arch was not ridden');
  }
  retries.push({from:z,frames:r.frame-start,evidence:retry.evidence});
  console.log('Restart',z,'passed in',r.frame-start,'frames');
  await writeFile(out+'/retries.json',JSON.stringify({retries},null,2));
 }

 const recoveries=[];
 for(const z of [-433,-1388]){
  restart(z);
  r.stepFor(18);assert.ok(l.checkpoints[points.indexOf(z)].active);
  r.until(()=>p.pos.x>5.5,{moveX:1},{maxFrames:180,label:'walk to the receiver edge'});
  r.charge(5,{moveX:1});r.releaseJump({moveX:1});
  r.until(()=>p.state==='dead',{moveX:1},{maxFrames:360,allowDeath:true,label:'fall from a cloud receiver'});
  r.until(()=>p.grounded&&p.state==='ride',{}, {maxFrames:360,allowDeath:true,label:'recover at the earned checkpoint'});
  assert.ok(Math.abs(p.pos.z-z)<2);assert.equal(p.totalDeaths,1);recoveries.push(r.snapshot());
 }
 await writeFile(out+'/retries.json',JSON.stringify({retries,recoveries},null,2));
 console.log('PASS complete 1,464 m course, every checkpoint from rest, both forks and two checkpoint fall recoveries');
},{modulePath:'/src/levels/sky-bridge.ts',source:m=>m.SKY_BRIDGE_LEVEL,levelId:'sky',endlessDeaths:true,
 start:extensionOnly?[0,.1,-236]:undefined,controlFrame:()=>({x:0,z:-1})});
