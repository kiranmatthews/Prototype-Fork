import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {withBlockworksRuntime} from './blockworks-runner.mjs';
import {slipstreamPlayableLength} from './slipstream-course-length.mjs';
import {createSkystreamPilot} from './skystream-pilot.mjs';
const output=process.env.SKYSTREAM_REVIEW_DIR??join(tmpdir(),'skystream-review');
await mkdir(output,{recursive:true});
let lightingStats;
let frameTextures=0,disposedFrames=0;

await withBlockworksRuntime(async r=>{
 const {p,l,source,sourceModule:m}=r;
 lightingStats=(await r.server.ssrLoadModule('/src/cloudRoadVolume.ts')).cloudRoadVolumeDiagnostics;
 assert.equal(lightingStats().textures,2,'The full course shares one density and one empty-space texture');
 const frames=new Set();l.root.traverse(o=>{if(o.userData.cloudRoadVolume){frames.add(o.material.uniforms.uFrames.value);frames.add(o.material.uniforms.uLight.value);frames.add(o.userData.cloudCoordinates.texture);assert.ok(o.material.uniforms.uLight.value.image.width<=2048&&o.material.uniforms.uLight.value.image.height<=2048);}});
 frameTextures=frames.size;for(const texture of frames)texture.addEventListener('dispose',()=>disposedFrames++);
 const saved=JSON.parse(await readFile(new URL('./fixtures/skystream/saved-slipstream.json',import.meta.url),'utf8'));
 const original=await r.server.ssrLoadModule('/src/levels/skystream-source.ts');
 assert.deepEqual(original.SAVED_SLIPSTREAM_LEVEL,saved,'Keep the exact exported saved course as the mirrored foundation');
 const api=await r.server.ssrLoadModule('/src/level.ts');
 assert.ok(api.normalizeCustomLevelData(source),'The full editor data must survive normalization');
 assert.ok(p.freeSkate&&p.downhill?.road===l.downhillRoad&&l.downhillRoad.data.fatalEdges);
 assert.equal(l.downhillRoad.halfWidthAt(0),11,'Cloudhead court spans 22 metres');
 assert.equal(l.downhillRoad.halfWidthAt(l.downhillRoad.finish),13);
 const before=slipstreamPlayableLength(saved).playable,after=slipstreamPlayableLength(source).playable;
 console.log({baselineMetres:before,skystreamMetres:after,ratio:after/before,components:source.components.length});
 assert.ok(after/before>3.3&&after/before<4,'Retain the long route and extend it with two full loops');
 for(const original of saved.components.filter(c=>c.t==='vertramp')){
  const reflected=source.components.find(c=>c.t==='vertramp'&&c.p[2]===original.p[2]);
  const a=api.vertRampSpine(original),b=api.vertRampSpine(reflected);
  assert.equal(a.length,b.length);
  a.forEach((q,i)=>{assert.ok(Math.abs(q.x+b[i].x)<1e-6&&Math.abs(q.y-b[i].y)<1e-6&&Math.abs(q.z-b[i].z)<1e-6&&Math.abs(q.roll+b[i].roll)<1e-6);});
 }
 assert.equal(l.loopMeshes.length,3);assert.ok(l.loopMeshes.every(mesh=>!('loopRequired' in mesh.userData)));
 assert.ok(source.components.every(c=>!['rail','rope','ropeswing'].includes(c.t)),'Skystream has no standalone rails or ropes');
 assert.equal(l.ropeSwings.length,0);assert.equal(l.ropes.length,0);
 assert.deepEqual(l.loopMeshes.map(mesh=>mesh.userData.loopKind??'vertical'),['vertical','wall','vertical']);
 const roads=source.components.filter(c=>c.t==='vertramp'||c.t==='mesh'&&c.solid!==false);
 assert.ok(roads.every(c=>c.cloudRoad&&c.tex==='solid'),'Every road is cloud, without marble or painted markings');
 const shells=[];l.root.traverse(o=>{if(o.isMesh&&o.userData.cloudRoadVisual)shells.push(o);});
 assert.ok(shells.length>100&&shells.every(mesh=>!l.groundMeshes.includes(mesh)),'Cloud billows must never affect driving contact');
 assert.ok(l.groundMeshes.filter(mesh=>mesh.userData.cloudRoad).every(mesh=>!mesh.visible),'Only the cloud shell should be visible');
 const roundtrip=api.normalizeCustomLevelData(l.captureData());
 assert.ok(roundtrip&&roundtrip.components.some(c=>c.loopKind==='wall'),'Editor roundtrip preserves wall-loop orientation');
 const {resolveLevelAtmosphere}=await r.server.ssrLoadModule('/src/levelAtmosphere.ts');
 const atmosphere=resolveLevelAtmosphere(l);
 assert.equal(atmosphere.fogNear,90);assert.equal(atmosphere.fogFar,440);
 assert.equal(l.crystalPickup,null);assert.equal(l.isBossLevel,false);
 const probes=[source.spawn,...source.components.filter(c=>['checkpoint','gate','crate'].includes(c.t)).map(c=>c.p)];
 const ray=new r.THREE.Raycaster();l.root.updateMatrixWorld(true);
 for(const q of probes){
  ray.set(new r.THREE.Vector3(q[0],q[1]+2,q[2]),new r.THREE.Vector3(0,-1,0));ray.far=4;
  const hit=ray.intersectObjects(l.groundMeshes.filter(mesh=>!mesh.userData.startWarpPad&&!mesh.userData.finishPad),false)[0];
  assert.ok(hit&&Math.abs(hit.point.y-q[1])<.5,'Unsupported crate/checkpoint/spawn/finish '+q+' actual '+hit?.point.y);
 }
 const crates=source.components.filter(c=>c.t==='crate');
 for(const line of m.SKYSTREAM_CRATE_LINES){
  for(let i=1;i<line.positions.length;i++)
   assert.ok(new r.THREE.Vector3(...line.positions[i]).distanceTo(new r.THREE.Vector3(...line.positions[i-1]))>=13,
    line.name+': give the rider room to recover speed between boxes');
 }
 for(const c of crates)for(const gap of m.SKYSTREAM_GAPS){
  const position=new r.THREE.Vector3(...c.p);
  assert.ok(position.distanceTo(new r.THREE.Vector3(...gap.takeoff))>24,'Keep jump setup clear');
  assert.ok(position.distanceTo(new r.THREE.Vector3(...gap.landing))>28,'Keep touchdown and rollout clear');
 }
 const footprints={crates:l.crates.length,corners:0,minFloorDelta:Infinity,maxFloorDelta:-Infinity};
 for(const crate of l.crates)for(const dx of [-.556,.556])for(const dz of [-.556,.556]){
  ray.set(crate.mesh.position.clone().setY(crate.box.min.y+4).add(new r.THREE.Vector3(dx,0,dz)),new r.THREE.Vector3(0,-1,0));ray.far=8;
  const hits=l.raycastGround(ray).sort((a,b)=>Math.abs(a.point.y-crate.box.min.y)-Math.abs(b.point.y-crate.box.min.y));
  assert.ok(hits.length,'Each steering crate corner has actual cloud-road support');
  const delta=hits[0].point.y-crate.box.min.y;assert.ok(Math.abs(delta)<1.5,'Corner belongs to the local road, not a distant overlapping loop');
  footprints.corners++;footprints.minFloorDelta=Math.min(footprints.minFloorDelta,delta);footprints.maxFloorDelta=Math.max(footprints.maxFloorDelta,delta);
 }
 await writeFile(join(output,'footprints.json'),JSON.stringify(footprints,null,2));
 if(process.argv.includes('--structure'))return;
 const pilot=createSkystreamPilot(m),tuning=JSON.stringify(r.TUNING);
 let error,finished,recovery;
 try{
  for(let i=0;i<42000&&p.state!=='finished';i++){
   r.tick(pilot.sample(p,l));pilot.observe(p,l);
   if(i%1800===0)console.log(JSON.stringify({frame:i,index:pilot.index,p:p.pos.toArray(),speed:p.speed,state:p.state}));
   assert.ok(!p.isBailing&&!['dead','gameover'].includes(p.state),'Lost route '+JSON.stringify({index:pilot.index,...r.snapshot()}));
  }
  assert.equal(p.state,'finished');assert.equal(p.totalDeaths,0);
  assert.ok(pilot.evidence.tucked&&pilot.evidence.slid&&p.downhill.over);
  assert.equal(pilot.evidence.checkpoints.length,l.checkpoints.length);
  assert.ok(pilot.evidence.inverted&&pilot.evidence.loopEntrySpeed>55);
  assert.equal(p.loopStatus.completed,3);
  assert.ok(pilot.evidence.loops[0].inverted&&pilot.evidence.loops[1].wall&&pilot.evidence.loops[2].inverted);
  assert.equal(pilot.evidence.gaps.length,4);assert.ok(pilot.evidence.gaps.every(g=>g.aired&&g.landed));
  assert.equal(JSON.stringify(r.TUNING),tuning);
  finished={...r.snapshot(),cratesBroken:p.cratesBroken,totalCrates:l.totalCrates,
   remainingCrates:l.crates.filter(c=>c.alive).map(c=>c.mesh.position.toArray())};
  assert.equal(p.cratesBroken,l.totalCrates-l.bonusCrateTotal,'Collect every main-course box/checkpoint in one forward skating run');
  r.stepFor(150);
  assert.ok(p.grounded&&p.speed===0&&p.downhill.over,'Roll out on the finish court');
  // A normal retry uses the checkpoint earned by the route above. Drive off
  // its edge, let the real pit/death path run, and verify the supported return.
  p.respawn(l,false);
  const checkpoint=p.pos.clone();
  let bail=false,fade=false;
  for(let i=0;i<600&&p.totalDeaths===0;i++){
   r.tick(bail?{}:{moveX:1});
   bail ||= p.isBailing&&p.downhill?.fall.active;
   fade ||= p.downhill?.fall.lost;
  }
  assert.ok(bail&&fade,'Leaving the ribbon tumbles and fades before the pit death');
  assert.equal(p.totalDeaths,1);
  for(let i=0;i<600&&(p.isBailing||p.state==='dead'||!p.grounded);i++)r.tick({});
  assert.ok(p.grounded&&!p.isBailing&&p.pos.distanceTo(checkpoint)<3,'Pit respawn must return to the earned checkpoint');
  assert.ok(p.freeSkate&&p.speed>13,'Rejoin the road rolling');
  recovery=r.snapshot();
 }catch(e){error=String(e);}
 await writeFile(join(output,'native.json'),JSON.stringify({evidence:pilot.evidence,index:pilot.index,end:finished??r.snapshot(),recovery,error,trace:r.trace}));
 console.log(JSON.stringify({evidence:pilot.evidence,index:pilot.index,end:finished??r.snapshot(),recovery,error}));
 assert.equal(error,undefined);
},{modulePath:'/src/levels/skystream.ts',source:m=>m.SKYSTREAM_LEVEL,levelId:'skystream',endlessDeaths:true,maxFrames:43000,
 controlFrame:r=>r.p.courseInputDirection(r.l)??r.p.camDir});
assert.deepEqual(lightingStats(),{owners:0,textures:0,densityBytes:0,emptyBytes:0,buildMs:0},'Leaving the real level must release every cloud material and its shared texture');
assert.ok(frameTextures>0&&disposedFrames===frameTextures,'Leaving the real level must release every coordinate, frame and sunlight texture');
