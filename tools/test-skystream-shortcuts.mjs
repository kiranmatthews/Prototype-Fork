import assert from 'node:assert/strict';
import {writeFile,mkdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {withBlockworksRuntime} from './blockworks-runner.mjs';
import {rideShortcut} from './skystream-shortcut-pilot.mjs';
const output=process.env.SKYSTREAM_REVIEW_DIR??join(tmpdir(),'skystream-review');
await mkdir(output,{recursive:true});
await withBlockworksRuntime(async r=>{
 const {sourceModule:m,THREE}=r,results=[];
 for(const cut of m.SKYSTREAM_SHORTCUTS){
  const {entry,jump,landing,trail,trace,rideOut}=rideShortcut(r,cut);
  const near=(a,b)=>new THREE.Vector3(...a).distanceTo(new THREE.Vector3(...b))<.5;
  assert.ok(near(entry,cut.entry)&&near(landing.position,cut.exit),cut.name+': changed takeoff or landing');
  assert.ok(trail.every((point,i)=>near(point,cut.trail[i])),cut.name+': fruit missed the flight');
  rideOut();
  results.push({name:cut.name,target:cut.aim,jump,landing,trail,end:r.snapshot(),trace});
  console.log(JSON.stringify({name:cut.name,entry:jump.position,landing:landing.position,seconds:(landing.frame-jump.frame)*r.dt}));
 }
 await writeFile(join(output,'cuts.json'),JSON.stringify(results));
},{modulePath:'/src/levels/skystream.ts',source:m=>m.SKYSTREAM_LEVEL,levelId:'skystream',endlessDeaths:true,maxFrames:5000,
 controlFrame:r=>r.p.courseInputDirection(r.l)??r.p.camDir});
