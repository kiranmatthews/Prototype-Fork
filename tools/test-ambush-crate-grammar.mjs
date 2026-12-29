import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {withBlockworksRuntime} from './blockworks-runner.mjs';
import {runInputPilot} from './test-puzzle-trilogy.mjs';
import {runAmbushOpening,runAmbushRail,runAmbushCrossing} from './ambush-pilot.mjs';
// The first two lines can be taken at running speed. The right-hand
// pads on the last two crossings supply the climb and the long ollie.
const railRuns=[
 {start:[.95,-13,-333],entry:343,end:429,count:8},
 {start:[0,-13,-556],entry:568,end:666,count:7},
 {start:[0,-13.5,-805],entry:832,end:924,spinAt:838.5,charge:true,turns:[[853,-1],[882,1]],count:8},
 {start:[2.1,-22,-1227],entry:1237,end:1409,charge:true,turns:[[1297,-1],[1338,1]],count:9},
 {start:[-2.3,-13,-1478],entry:1486,end:1523,count:3},
 {start:[156,-18.56,-1750],entry:1754,end:1816,count:2},
 {start:[150.2,-26,-1857],entry:1863,end:1979,spinAt:1969,count:0},
 {start:[154.5,-26,-1857],charge:true,entry:1863,end:1979,turns:[[1905,0]],spinAt:1969,count:6},
 {start:[149.5,-25.22,-2178],entry:2186.5,end:2243.7,count:5},
];
const report={harvests:[],patrolProbes:0};
await withBlockworksRuntime(async r=>{
 const {p,l,THREE}=r,ray=new THREE.Raycaster(),down=new THREE.Vector3(0,-1,0),groups=new Map();
 assert.equal(l.crates.length,170);assert.equal(l.totalCrates,205);assert.equal(l.bonusCrateTotal,25);
 const spec=box=>r.source.components[box.mesh.userData.editorIdx];
 const name=box=>spec(box).nm;
 const counted=l.crates.filter(b=>!b.metalBounce&&!b.bang&&!b.nitroBang);
 const tested=new Set();
 const group=prefix=>l.crates.filter(b=>name(b).startsWith(prefix));
 function check(label,boxes,n){
  assert.equal(boxes.length,n,label);
  assert.equal(p.totalDeaths,0,label);
  assert.ok(!p.isBailing,label);
  for(const b of boxes){
   assert.ok(!b.alive,label+' missed '+name(b)+' at '+spec(b).p);
   tested.add(b);
  }
  report.harvests.push({name:label,count:boxes.length});
 }
 const stage=([x,y,z])=>{
  p.respawn(l,true,false,{position:new THREE.Vector3(x,y+.1,z),heading:new THREE.Vector3(0,0,-1)});
  r.stepFor(16);
  assert.ok(p.grounded,'grounded at '+[x,y,z]);
 };
 const pilot=fn=>runInputPilot(r,fn).result;
 p.respawn(l,true);
 report.opening=pilot(runAmbushOpening);
 check('Depot',[...group('Depot · first sweep'),...group('Grind · Depot')],9);
 // Four taps take the steps in stride. Spin the top row and let the
 // dive feed into the net before landing on the three lower boxes.
 stage([0,-5.5,-179]);
 r.until(()=>-p.pos.z>=222,()=>{
  const d=-p.pos.z,x=d<185?0:d<198?3.35:3.55;
  const tap=at=>d>=at&&d<at+.45;
  return {moveY:1,moveX:Math.max(-1,Math.min(1,(x-p.pos.x)*.64)),
   jumpHeld:[188.8,197,205.1,213.2].some(tap),spinHeld:[182.5,193.3,217.9].some(tap)};
 },{maxFrames:400,label:'four steps'});
 const dive=pilot(ctx=>runAmbushRail(ctx,{entry:222,end:319}));
 assert.equal(dive.railCount,1);assert.ok(p.grounded);
 check('Dive and landing',[...group('Steps ·'),...group('Grind · Steps')],9);
 for(const line of railRuns){
  stage(line.start);
  const {entry,end,count}=line;
  const route=pilot(ctx=>runAmbushRail(ctx,line));
  const bars=group('Grind ·').filter(b=>!b.bang&&!b.nitro&&-spec(b).p[2]>entry&&-spec(b).p[2]<end);
  if(count)check('rail '+entry,bars,count);
  if(line.turns?.length)assert.equal(route.transfers,line.turns.length);
  assert.equal(route.railCount,1+(line.turns?.length??0),'distinct catches '+entry);
  assert.ok(p.grounded&&!p.isBailing,'dry exit '+entry);
  if(entry===832)assert.ok(group('Grind · changeover')[0].bangUsed);
  if(entry===1863)check('Harbour bowl',group('Harbour · pins'),4);
  if(entry===1754)check('Chute exit',group('Chute · safe hand').filter(b=>spec(b).p[0]>152),2);
  assert.ok(l.crates.filter(b=>b.nitro).every(b=>b.alive),'cleared the hurdle');
 }
 stage([0,-19,-1698]);
 pilot(ctx=>runAmbushCrossing(ctx,{route:'rail',hill:true}));
 check('Side view',[...group('Ravine ·'),...group('Grind · 146'),...group('Chute · safe hand')],20);
 // A normal run into the guard launches it at the formation. Keep going
 // through the pins to prove the remaining route stays open.
 for(const [start,d,label,n] of [
  [[0,-5.15,-108],120,'Pass · pins',6],
  [[-1.1,-22,-1171.3],1177,'Precipice · pins',4],
  [[152,-26,-1962],1971,'Harbour · pins',4],
  [[152,-26,-2235],2247,'Sanctuary · last strike',6],
 ]){
  stage(start);
  r.until(()=>-p.pos.z>d+8,()=>({moveY:1,moveX:(start[0]-p.pos.x)*.64,spinHeld:-p.pos.z>=d-2.7&&-p.pos.z<d-2.25}),{maxFrames:220,label});
  check(label,group(label),n);
 }
 // The switch creates six temporary grind surfaces on the way to the life.
 stage([-2.8,-22,-1083.2]);
 r.until(()=>-p.pos.z>=1124,()=>{
  const d=-p.pos.z,lean=p.balance+p.balanceVel*.12;
  const tap=at=>d>=at&&d<at+.45;
  return {moveY:1,moveX:p.state==='grind'&&p.balanceAge>.08&&Math.abs(lean)>.05?-Math.sign(lean):0,
   jumpHeld:[1090.7,1096.7,1106.9].some(tap),spinHeld:[1085.9,1111.9].some(tap),grindHeld:d>=1097&&d<1107.4};
 },{maxFrames:420,label:'market roof'});
 check('Market roof',[...group('Market · breakable bridge'),...group('Market · roof')],9);
 // The remote detonator should credit the warehouse payload and both
 // high Nitro hurdles together. Recover all of them on a fresh attempt.
 const button=l.crates.find(c=>c.nitroBang);
 stage(button.mesh.position.clone().add(new THREE.Vector3(-2,0,2)).toArray());
 r.until(()=>button.bangUsed,()=>({...r.steerToward(button.mesh.position,{pace:.3}),spinHeld:r.frame%24<12}),{maxFrames:400,label:'remote Nitro credit'});
 r.stepFor(90);
 check('Deferred cargo',counted.filter(b=>b.nitro||name(b)==='Warehouse deferred cap'),5);
 report.deferredCargo=5;
 // Ground formations can also be collected on foot. Probe from both
 // directions so a missed spin does not silently strand a crate.
 for(const box of counted){
  if(tested.has(box))continue;
  const label=name(box);
  assert.ok(!box.pending&&!label.startsWith('Grind ·'),'untested route '+label);
  if(!groups.has(label))groups.set(label,[]);
  groups.get(label).push(box);
 }
 for(const [label,boxes]of groups){
  const [x,y,z]=spec(boxes[0]).p;
  const candidates=[];
  for(const [dx,dz]of [[0,2.5],[0,-2.5],[2.5,0],[-2.5,0]]){
   ray.set(new THREE.Vector3(x+dx,y+3,z+dz),down);ray.far=7;const hit=l.raycastGround(ray)[0];
   if(hit&&Math.abs(hit.point.y-y)<1.1){
    const point=hit.point.clone();
    candidates.push({point,clearance:Math.min(...l.enemies.map(e=>e.group.position.distanceTo(point)))});
   }
  }
  candidates.sort((a,b)=>b.clearance-a.clearance);
  assert.ok(candidates.length,'approach '+label);
  stage(candidates[0].point.toArray());
  r.until(()=>boxes.every(c=>!c.alive),()=>{
   const box=boxes.find(c=>c.alive);
   return {...r.steerToward(box.mesh.position,{pace:.4}),spinHeld:r.frame%24<12};
  },{maxFrames:600,label});
  check(label,boxes,boxes.length);
 }
 assert.equal(tested.size,166,'tested all 166 countable crates on the main course');
 l.reset(true);assert.ok(l.crates.every(b=>b.alive));assert.equal(l.crates.filter(b=>b.pending).length,12);
 assert.ok(l.crates.filter(b=>b.bang||b.nitroBang).every(b=>!b.bangUsed));report.retryRestores=true;
 report.enemyKinds=[...new Set(l.enemies.map(e=>e.kind))];assert.equal(l.enemies.length,18);
 for(let f=0;f<600;f++){l.update(1/60);if(f%20)continue;for(const enemy of l.enemies){
  ray.set(new THREE.Vector3(enemy.group.position.x,enemy.baseY+2,enemy.group.position.z),down);ray.far=4;const hit=l.raycastGround(ray)[0];
  assert.ok(hit&&Math.abs(hit.point.y-enemy.baseY)<.65,'supported '+enemy.kind+' at '+enemy.group.position.toArray());report.patrolProbes++;
 }}
},{modulePath:'/src/levels/carlisle-coast.ts',source:m=>m.CARLISLE_COAST_LEVEL,levelId:'test',controlFrame:()=>({x:0,z:-1}),maxFrames:60000,allowCheckpointTrips:true});
await writeFile(process.env.AMBUSH_GRAMMAR_OUTPUT||'/tmp/ambush-crate-grammar.json',JSON.stringify(report,null,2)+'\n');console.log('PASS Ambush cargo',JSON.stringify(report));
