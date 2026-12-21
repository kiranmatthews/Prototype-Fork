import assert from 'node:assert/strict';
import {withBlockworksRuntime} from './blockworks-runner.mjs';
await withBlockworksRuntime(r=>{
 const {p,l}=r,b=l.spinBridges[0];
 // The upright leaf has no edge along the route. On deployment the two
 // long sides become grindable and the transverse ends stay excluded.
 const rim=()=>l.surfaceEdgeRails.filter(e=>l.edgeSupport(e)===b.mesh);
 const deployedRim=()=>{
  const edges=rim();
  assert.equal(edges.length,2);
  assert.deepEqual(edges.map(e=>e.points[0].z).sort((a,b)=>a-b),[-2,2]);
  for(const e of edges){
   assert.ok(e.grindable&&l.grindRails.includes(e));
   assert.equal(Math.abs(e.points[0].x-e.points.at(-1).x),8);
   assert.ok(e.points.every(p=>p.z===e.points[0].z));
  }
  return edges;
 };
 assert.equal(rim().length,0);r.stepFor(20);assert.ok(p.grounded);
 r.walkTo([-2.9,0,0],{pace:.4,arrivalTolerance:.3});r.tick({spinHeld:true});r.stepFor(25);
 assert.ok(l.checkpoints[0].active,'safe terrace checkpoint banks before the timer');
 r.walkTo([-.8,0,0],{pace:.4,arrivalTolerance:.3});r.tick({spinHeld:true});r.until(()=>b.deployed,{}, {maxFrames:90,label:'timed floor settles'});
 assert.ok(l.groundMeshes.includes(b.mesh));const edges=deployedRim();
 r.walkTo([2.8,0,0],{pace:.8,settleFrames:0,arrivalTolerance:.7,tolerance:.3});
 assert.ok(p.grounded&&p.groundHit.mesh===b.mesh,'real player stands on timed support');
 r.until(()=>!b.deployed,{}, {maxFrames:240,label:'wait for authored expiry'});
 assert.ok(!l.groundMeshes.includes(b.mesh),'expired leaf leaves the native floor set');assert.ok(edges.every(e=>!e.grindable),'expired rim cannot support a ghost grind');
 // A timed leaf is sprung: let go with him on it, it throws him up and back over the hinge onto the terrace
 // it was spun from, as a body: he turns in the air, crashes there, bounces and gets up. (It used to leave
 // from under him, and he fell to the pit.)
 r.until(()=>!p.grounded&&p.vVel>8,{}, {maxFrames:8,label:'the let-go leaf throws him'});
 assert.ok(p.ragdollDiagnostics.active&&p.ragdollDiagnostics.thrownByBridge,'he is thrown as a body: a wipeout, not a jump');
 let apex=0,turns=0,rebounds=0,first=null;
 r.until(()=>{const rag=p.ragdollDiagnostics;apex=Math.max(apex,p.pos.y);rebounds=Math.max(rebounds,rag.rebounds);
  if(first===null){turns+=rag.spin/60/(2*Math.PI);if(rag.impacts>0)first=p.pos.x;}
  return p.grounded&&p.state==='ride'&&!p.isBailing;},{}, {maxFrames:360,label:'down on the terrace behind the hinge, and up again'});
 assert.equal(p.totalDeaths,0,'thrown, not dropped');
 assert.ok(apex>2&&turns>.9&&first<-1.5&&first>-4.5&&rebounds>=1&&p.pos.x<-1.5&&p.pos.x>-7.5&&Math.abs(p.pos.y)<.11,JSON.stringify({apex,turns,first,rebounds,...r.snapshot()}));
 r.until(()=>b.state==='closed',{}, {maxFrames:120,label:'the leaf stands again'});
 r.stepFor(12);assert.ok(!b.wallBox.isEmpty(),'and is a wall again');
 assert.equal(rim().length,0);
 assert.ok(edges.every(e=>!l.grindRails.includes(e)&&!e.grindable),'no retired rails after the throw');
 r.walkTo([-.8,0,0],{pace:.4,arrivalTolerance:.3});r.tick({spinHeld:true});r.until(()=>b.deployed,{}, {maxFrames:90,label:'repeat the lock after recovery'});
 assert.ok(l.groundMeshes.includes(b.mesh));deployedRim();
 console.log('PASS production player: timed support, physical expiry, the throw back to the terrace and repeat activation',JSON.stringify({frames:r.frame,checkpoint:l.activeCheckpoint!==null,bridge:b.state}));
},{modulePath:'/src/levels/waterfall-climb.ts',levelId:'timed-waterfall-contact',allowBridgeThrows:true,controlFrame:()=>({x:0,z:-1}),source:()=>({v:1,name:'Timed waterfall contact',spawn:[-5,.12,0],killY:-8,
 components:[{t:'platform',p:[-4,-.5,0],s:[8,1,7]}, {t:'spinbridge',p:[0,0,0],s:[8,.4,4],hold:2,cycle:.32},
 {t:'platform',p:[12,-.5,0],s:[8,1,7]},{t:'checkpoint',p:[-1.8,0,0]},{t:'gate',p:[15,0,0],yaw:90},
 {t:'pit',p:[5,-3,0],s:[10,1,8],invisible:true},{t:'clock',p:[-5,0,2.6]},{t:'zone',p:[4,0,0],s:[40,1,20],dir:'E'}]})});
