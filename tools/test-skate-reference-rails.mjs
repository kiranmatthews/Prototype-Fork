import assert from 'node:assert/strict';
import { compareReferenceRails } from './reference-rail-parity.mjs';
import {withSkateRuntime} from './jungle-cup-harness.mjs';

await withSkateRuntime(async ({THREE,server,Player,Level,scene,CONST})=>{
 const {createSkateReference,referenceRailMotion}=await server.ssrLoadModule('/tools/skate-reference-measurements.ts');
 const {Rail}=await server.ssrLoadModule('/src/rails.ts');
 const reference={kind:'thps1',metresPerUnit:.01808,stats:{ollie:4,speed:8,air:8}};
 const profile=createSkateReference(reference),near=(a,b,e=1e-8)=>assert.ok(Math.abs(a-b)<e,`${a} != ${b}`);
 near(profile.railEntryBoost,7.0512);near(profile.railTransferAngle,17.578125*Math.PI/180);
 near(profile.railSlowThreshold,7.9453125);near(profile.railZeroSpeed,.132421875);
 near(profile.railSlopeBoost,.26484375);near(profile.finalSpeedLimit,50.5594285714,.0002);
 const cadence=[];
 for(const [initial,slope] of [[0,0],[2,0],[-2,0],[6,.4],[-6,-.4],[18,.4],[18,-.4]]){
  // Independent 30 Hz source-domain trace, before its final global cap.
  // Positions use Q12 velocity and half acceleration; low-speed decisions
  // occur at tick starts, including reversal on a climb.
  let qSpeed=initial/(30*.01808)*4096,qDistance=0;
  for(let frame=0;frame<90;frame++){
   if(!qSpeed)qSpeed=1000;
   if(Math.abs(qSpeed)<60000){if(slope>0)qSpeed-=2000;else if(slope<0)qSpeed+=2000;else qSpeed*=5/4;}
   qDistance+=qSpeed-slope*13000/2;qSpeed-=slope*13000;
  }
  for(const hz of [30,60,120]){
   let speed=initial,distance=0,seconds=0;
   for(let i=0;i<hz*3;i++) {const r=referenceRailMotion(profile,speed,slope,seconds,1/hz);speed=r.speed;distance+=r.distance;seconds=r.seconds;}
   near(speed,qSpeed/4096*30*.01808,1e-7);near(distance,qDistance/4096*.01808,1e-7);
   cadence.push({initial,slope,hz,speed,distance});
  }
 }
 const samples=compareReferenceRails({THREE,Player,Level,scene,CONST},Rail,reference);
 console.log('PASS',cadence.length,'historical source cadence samples and',samples.length,'live shared rail approaches and ollies.');
});
