import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {withBlockworksRuntime} from './blockworks-runner.mjs';
const out=process.env.SKY_CRATES_OUTPUT??'/tmp/sky-crates';await mkdir(out,{recursive:true});
await withBlockworksRuntime(async r=>{
 const {p,l,THREE,source}=r,report={harvests:[],maxFloorError:0};
 if(process.env.SKY_CRATES_BASELINE){
  const before=JSON.parse(await readFile(process.env.SKY_CRATES_BASELINE,'utf8'));
  assert.equal(JSON.stringify(source.components.filter(c=>c.t!=='crate')),JSON.stringify(before.components));
  assert.deepEqual(Object.fromEntries(Object.entries(source).filter(([k])=>k!=='components')),Object.fromEntries(Object.entries(before).filter(([k])=>k!=='components')));
  report.nonCratesExact=report.settingsExact=true;
 }
 assert.equal(l.crates.length,source.components.filter(c=>c.t==='crate').length);
 const counted=source.components.filter(c=>c.t==='checkpoint'||c.t==='crate'&&
  (c.strapped||!['metal','metalbounce','bang','nitrobang'].includes(c.kind)));
 assert.equal(l.totalCrates,counted.length+l.bonusCrateTotal);assert.equal(l.bonusCrateTotal,22);assert.equal(l.enemies.length,12);
 const component=b=>source.components[b.mesh.userData.editorIdx];
 const approaches=[5,-38,-71.5,-71.5,-140,-172.5,-233,-234,-239.5,-305.5,-312.5,-373,-381,-381,-438,-479].map((z,i)=>{
  const prefix=`Sky supply / section ${Math.floor(i/2)+1} / cache ${i%2+1} /`;
  const boxes=l.crates.filter(b=>component(b)?.nm?.startsWith(prefix));assert.equal(boxes.length,5);
  return {prefix,boxes,q:[0,0,z]};
 });
 // The airborne strapped sheet and its spring landing are exercised
 // together by the foundry route in test-sky-bridge-construction.
 assert.equal(l.strappedCrates.length,9);
 const stores=l.crates.filter(b=>!b.strapped&&component(b)?.p[2]<-487&&['wood','life'].includes(component(b).kind));
 assert.equal(stores.filter(b=>b.pending).length,18);
 for(const [prefix,boxes] of Object.entries(Object.groupBy(stores,b=>component(b).nm))){
  const c=component(boxes[0]);
  const floor=source.components.find(m=>['coast-stone','treehouse-loam'].includes(m.tex)&&m.t==='platform'&&
    Math.abs(c.p[2]-m.p[2])<m.s[2]/2&&Math.abs(c.p[0]-m.p[0])<m.s[0]/2);
  assert.ok(floor,prefix);
  if(l.zoneAt(c.p[0],c.p[2])?.line){
   approaches.push({prefix,boxes,q:[c.p[0]-2.5,c.p[1],c.p[2]]});
   continue;
  }
  const key=c.outline?l.crates.find(b=>b.bang&&component(b).grp===c.grp):null;
  if(c.outline){assert.ok(key);assert.equal(boxes.length,9);}
  // Turn off the supported centre aisle beside the cache, past any arch
  // legs. Leave room to approach a patrol or a switch before spinning.
  const nearest=Math.max(...boxes.map(b=>b.mesh.position.z));
  const near=floor.p[2]+floor.s[2]/2-2;
  const approach=key?near:Math.min(near,nearest);
  const guarded=l.enemies.some(e=>Math.abs(e.group.position.z-approach)<2&&Math.abs(e.group.position.x)<2.5);
  approaches.push({prefix,boxes,key,q:[floor.p[0],c.p[1],guarded?near:approach]});
 }
 const ray=new THREE.Raycaster(),down=new THREE.Vector3(0,-1,0);
 for(const [i,{prefix,boxes,key,q}] of approaches.entries()){
  const base=Math.min(...boxes.map(b=>b.box.min.y));
  for(const b of boxes.filter(b=>Math.abs(b.box.min.y-base)<.01))for(const dx of [-.556,.556])for(const dz of [-.556,.556]){
   ray.set(b.mesh.position.clone().setY(base+3).add(new THREE.Vector3(dx,0,dz)),down);ray.far=6;const h=l.raycastGround(ray)[0];assert.ok(h,prefix+' corner support');report.maxFloorError=Math.max(report.maxFloorError,Math.abs(h.point.y-base));
  }
  ray.set(new THREE.Vector3(...q).add(new THREE.Vector3(0,3,0)),down);ray.far=6;const floor=l.raycastGround(ray)[0];assert.ok(floor,prefix+' route approach');
  p.respawn(l,true,false,{position:floor.point.clone().add(new THREE.Vector3(0,.1,0)),heading:new THREE.Vector3(0,0,-1)});r.stepFor(20);const first=r.frame;let held=false;
  if(key){
   assert.ok(boxes.every(b=>b.pending));
   r.until(()=>key.bangUsed,()=>({...r.steerToward(key.mesh.position,{pace:.55}),spinHeld:r.distanceTo(key.mesh.position)<1.6}),{maxFrames:300,label:prefix+' switch'});
   assert.ok(boxes.every(b=>!b.pending));assert.equal(stores.filter(b=>b.pending).length,9,'other lock must stay shut');
  }
  // Keep walking between distinct spins so a full row can be cleared in one pass.
  try{
   r.until(()=>boxes.every(b=>!b.alive),()=>{
    const target=boxes.find(b=>b.alive).mesh.position,spin=p.spinning||!held;
    held=spin;
    return {...r.steerToward(target,{pace:.65}),spinHeld:spin};
   },{maxFrames:900,label:prefix});
  }
  catch(error){await writeFile(out+'/main-failure.json',JSON.stringify({group:i,position:p.pos.toArray(),spinTimer:p.spinTimer,spinCooldown:p.spinCd,boxes:boxes.map(b=>({name:source.components[b.mesh.userData.editorIdx]?.nm,alive:b.alive,pending:b.pending,position:b.mesh.position.toArray(),base:b.box.min.y})),tail:r.trace.slice(-50)},null,2));throw error;}
  assert.equal(p.totalDeaths,0);assert.ok(!l.runMode&&!l.timeTrial);
  report.harvests.push({name:prefix,count:boxes.length,frames:r.frame-first,deaths:0,fromSupportedLanding:true});
  await writeFile(out+'/main-progress.json',JSON.stringify(report,null,2));
 }
 assert.ok(report.maxFloorError<.04);p.respawn(l,true);assert.ok(l.crates.every(b=>b.alive));assert.ok(l.enemies.every(e=>e.alive));report.reset={crates:l.crates.length,enemies:l.enemies.length};
 assert.equal(stores.filter(b=>b.pending).length,18);
 assert.equal(report.harvests.reduce((n,h)=>n+h.count,0),l.crates.filter(b=>!b.strapped&&['wood','life'].includes(component(b).kind)).length);
 await writeFile(out+'/main.json',JSON.stringify(report,null,2));console.log('PASS all shore and forest rewards through separately staged approaches, two independent locks, supported footprints and reset');
},{modulePath:'/src/levels/sky-bridge.ts',source:m=>m.SKY_BRIDGE_LEVEL,levelId:'sky',controlFrame:r=>r.p.courseInputDirection(r.l)??r.p.camDir,maxFrames:48000});
