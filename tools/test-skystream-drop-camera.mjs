import assert from 'node:assert/strict';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {withBlockworksRuntime} from './blockworks-runner.mjs';
import {createCourseCameraHarness} from './course-camera-harness.mjs';

import {rideShortcut} from './skystream-shortcut-pilot.mjs';

const output=process.env.SKYSTREAM_DROP_OUTPUT||'/tmp/skystream-drop-camera';
const capture=process.env.SKYSTREAM_DROP_CAPTURE==='1';
const replay=JSON.parse(gunzipSync(await readFile(new URL('./fixtures/skystream-drop-replay.json.gz',import.meta.url))));
await mkdir(output,{recursive:true});
await withBlockworksRuntime(async r=>{
  const rig=await createCourseCameraHarness(r),{p,l,THREE}=r;
  const {Replayer}=await r.server.ssrLoadModule('/src/replay.ts');
  const replayer=new Replayer(),input={},samples=[],trajectory=createHash('sha256');
  let previousEye=null;
  const sample=f=>{
    p.collapseRenderInterpolation();rig.step(1/60);rig.camera.updateMatrixWorld(true);
    const eye=rig.camera.position.toArray(),center=p.pos.clone().add(new THREE.Vector3(0,1.3,0)).project(rig.camera);
    const nearest={s:-1};l.laneDirAt(p.pos.x,p.pos.y,p.pos.z,nearest);
    const row={f,position:p.pos.toArray(),state:p.state,grounded:p.grounded,vy:p.vVel,
      eye,ndc:center.toArray(),held:previousEye?.every((v,i)=>v===eye[i])??false,
      lane:rig.cursor.s,nearest:nearest.s,playerLane:p.laneCursor.s,road:rig.road.spot.s,playerRoad:p.downhill?.spot.s};
    previousEye=eye;return row;
  };
  replayer.begin(replay);
  try{
    for(let f=0;f<replay.frames;f++){
      // Stored quantised axes are already the consumed device sample. A second
      // normalization changes their direction and eventually changes the run.
      replayer.feed(input,p.camDir);p.step(1/60,input,l);l.update(1/60);
      p.flushLevelCrateRewards(l);p.commitRenderStep(l);
      trajectory.update(JSON.stringify([p.pos.toArray(),p.speed,p.vVel,p.state,p.grounded]));
      samples.push(sample(f));
    }
  }finally{replayer.end();}
  const cuts=[];
  for(const cut of r.sourceModule.SKYSTREAM_SHORTCUTS){
    const rows=[],inputs=[];
    const {start,heading}=rideShortcut(r,cut,(f,input)=>{
      inputs.push(input);
      rows.push(sample(f));
      p.camDir.copy(rig.heading);
    });
    const landing=rows.at(-1);
    const air=rows.filter(row=>!row.grounded),held=air.filter(row=>row.held).length;
    const outside=air.filter(row=>Math.abs(row.ndc[0])>.8||Math.abs(row.ndc[1])>.85||row.ndc[2]>1).length;
    const control=p.courseInputDirection(l),expected=l.laneDirAt(p.pos.x,p.pos.y,p.pos.z);
    const controlError=Math.acos(THREE.MathUtils.clamp(control.x*expected.x+control.z*expected.z,-1,1))*180/Math.PI;
    cuts.push({name:cut.name,start,heading,held,outside,landing,controlError,rows,inputs});
  }
  const report={frames:replay.frames,trajectory:trajectory.digest('hex'),samples,cuts};
  await writeFile(`${output}/native.json`,JSON.stringify(report));
  console.log(JSON.stringify({...report,samples:samples.length,cuts:cuts.map(({rows,inputs,...cut})=>cut)},null,2));
  if(!capture){
    assert.equal(samples.slice(3701,3742).filter(s=>s.held).length,0,'Reported rescue jump still freezes');
    for(const cut of cuts){
      assert.equal(cut.held,0,cut.name+': froze during a valid drop');
      assert.equal(cut.outside,0,cut.name+': lost the rider');
      assert.ok(Math.abs(cut.landing.road-cut.landing.playerRoad)<.001,cut.name+': camera kept the upper road');
      assert.ok(cut.controlError<.01,cut.name+': steering kept the upper road');
    }
  }
},{modulePath:'/src/levels/skystream.ts',source:m=>m.SKYSTREAM_LEVEL,levelId:'skystream',
  endlessDeaths:replay.endlessDeaths,maxFrames:5000,controlFrame:r=>r.p.courseInputDirection(r.l)??r.p.camDir});
