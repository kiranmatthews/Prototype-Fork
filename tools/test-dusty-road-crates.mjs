import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {withBlockworksRuntime} from './blockworks-runner.mjs';
import {runInputPilot} from './test-puzzle-trilogy.mjs';
import {runThemedBonusJourney} from './themed-bonus-pilot.mjs';
import {runCactusCache,runDryWash} from './dusty-road-bonus-pilot.mjs';
const out=process.env.DUSTY_CRATE_OUTPUT??'/tmp/dusty-crates';await mkdir(out,{recursive:true});
if(!process.argv.includes('--main-only'))await withBlockworksRuntime(async r=>{
 r.course=r.sourceModule.DUSTY_ROAD_BONUS_COURSE;r.id='bonus-bryce-canyon';
 const tuning=JSON.stringify(r.TUNING), {p,l}=r;
 const reset=()=>{
  p.respawn(l,true);l.update(0);
  assert.ok(l.crates.every(c=>c.alive && !c.bangUsed && !!c.pending===!!c.wasOutline),'restore crates and all switches');
  assert.equal(p.cratesBroken,0);
 };
 const lower=runInputPilot(r,runDryWash);
 assert.equal(lower.state,'finished');assert.equal(lower.deaths,0);assert.equal(lower.gemEarned,false);
 assert.ok(l.crates.filter(c=>c.wasOutline).every(c=>c.pending),'the lower trail must leave the hoist and freight locked');
 await writeFile(out+'/bonus-negative.json',JSON.stringify(lower,null,2));
 reset();
 // One player spins through the tower. The other fires the loading switch
 // and cuts down the arrow one bounce too soon. Both still ride the whole rail.
 for(const mistake of ['rush','cut']){
  const run=runInputPilot(r,ctx=>runCactusCache(ctx,{mistake}));
  const missed=l.crates.filter(b=>b.alive&&!b.metal&&!b.bang);
  assert.equal(run.state,'finished');
  assert.equal(run.deaths,0);
  assert.equal(run.gemEarned,false);
  assert.ok(missed.length>0 && missed.every(b=>r.source.components[b.mesh.userData.editorIdx].nm==='Return cargo'));
  assert.ok(missed.every(b=>b.pending===(mistake==='rush')),'cargo should be solid only after the first launch');
  assert.equal(run.cratesBroken+missed.length,l.totalCrates);
  await writeFile(out+'/bonus-'+mistake+'.json',JSON.stringify(run,null,2));
  reset();
 }
 const positive=runInputPilot(r,runThemedBonusJourney);
 assert.equal(positive.state,'finished');assert.equal(positive.cratesBroken,l.totalCrates);assert.equal(positive.deaths,0);assert.equal(positive.gemEarned,true);
 assert.ok(l.crates.filter(c=>c.bang).every(c=>c.bangUsed));
 await writeFile(out+'/bonus.json',JSON.stringify(positive,null,2));
 reset();
 verifyCachePlatforms(r);
 assert.equal(JSON.stringify(r.TUNING),tuning);
 console.log('PASS Cactus Cache: low trail, both early cuts, two-way winch, freight grind, all-box gem and reset');
},{modulePath:'/src/levels/dusty-road-bonus.ts',source:m=>m.DUSTY_ROAD_BONUS_LEVEL,levelId:'bonus-bryce-canyon',controlFrame:()=>({x:0,z:-1}),maxFrames:18000});

// Independent starting poses probe the faces that a clean run never touches.
function verifyCachePlatforms({l,p,THREE,source,tick,stepFor}){
 const place=(x,y,dir=1)=>{
  p.respawn(l,true,false,{position:new THREE.Vector3(x,y,0),heading:new THREE.Vector3(dir,0,0)});
  l.update(0);
 };
 const ray=new THREE.Raycaster(),down=new THREE.Vector3(0,-1,0);
 let platforms=0,checkedRoof=false;
 for(const mesh of l.groundMeshes){
  const c=source.components[mesh.userData.editorIdx];
  if(c?.t!=='mesh'||c.nm==='High line · trestle rim')continue;
  const {min,max}=new THREE.Box3().setFromObject(mesh),top=max.y;
  platforms++;
  for(let x=min.x+.05;x<max.x;x+=.1){
   ray.set(new THREE.Vector3(x,top+.2,0),down);ray.far=.4;
   const hit=l.raycastGround(ray)[0];
   assert.ok(hit?.object===mesh&&Math.abs(hit.point.y-top)<.005,`${c.nm}: missing support at ${x}`);
  }
  place(min.x+1.5,top+1.6);
  stepFor(25);
  assert.ok(p.grounded&&Math.abs(p.pos.y-top)<.01,`${c.nm}: dropped through the top`);
  // Spin just under each lip and try to jump back inside from a deep fall.
  for(const dir of [1,-1])for(const depth of [.5,3.8]){
   const edge=dir>0?min.x:max.x;
   place(edge-dir*.62,top-depth,dir);
   for(let i=0;i<24;i++){
    tick({moveX:dir,spinHeld:depth<1,jumpHeld:depth>1&&i===6});
    if(p.state==='dead'||p.state==='hang'||p.pos.y>=top-.25)break;
    if(p.pos.y+2*p.hitboxHalf.y>min.y+.01)
     assert.ok((p.pos.x-edge)*dir<=.01,`${c.nm}: entered the end face`);
   }
  }
  if(c.nm==='High line · loading trestle'){
   for(const x of [min.x+.8,c.p[0],max.x-.8]){
    place(x,min.y-2);
    let head=-Infinity;
    for(let i=0;i<25;i++){
     tick({jumpHeld:i===2});
     assert.notEqual(p.state,'hang','caught the deck from underneath');
     head=Math.max(head,p.pos.y+2*p.hitboxHalf.y);
    }
    assert.ok(Math.abs(head-min.y)<.01,'jump should stop at the timber underside');
   }
   checkedRoof=true;
  }
 }
 assert.ok(checkedRoof,'no trestle tested');
 console.log('PASS Dusty Road Bonus support, end faces and underside across',platforms,'platforms');
}

if(!process.argv.includes('--bonus-only'))await withBlockworksRuntime(async r=>{
 const {p,l,THREE,source,sourceModule:m}=r,report={harvests:[],maxFloorError:0};
 if(process.env.DUSTY_CRATE_BASELINE){
  const before=JSON.parse(await readFile(process.env.DUSTY_CRATE_BASELINE,'utf8'));
  assert.ok(JSON.stringify(source.components.filter(c=>c.t!=='crate'))===JSON.stringify(before.components),'retain every original non-crate component');
  assert.deepEqual(Object.fromEntries(Object.entries(source).filter(([k])=>!['components','groups'].includes(k))),Object.fromEntries(Object.entries(before).filter(([k])=>!['components','groups'].includes(k))));report.geometryExact=report.settingsExact=true;
 }
 assert.equal(l.crates.length,185);assert.equal(l.totalCrates,221);assert.equal(l.bonusCrateTotal,18);assert.equal(l.checkpoints.length,18);assert.equal(l.enemies.length,0);
 const ray=new THREE.Raycaster(),down=new THREE.Vector3(0,-1,0),name=b=>source.components[b.mesh.userData.editorIdx].nm;
 const rail=l.rails.find(r=>r.object.userData.sourceName==='Wash · high grind');
 const freight=l.crates.filter(c=>name(c)==='Wash · rail freight');
 assert.equal(freight.length,5);
 for(const c of freight){
  const base=c.mesh.position.clone().setY(c.box.min.y);
  assert.ok(rail.closest(base).distance<.01,'Each high-line crate sits on the bar');
 }
 for(const [index,[station]] of m.DESERT_SUPPLY_STATIONS.entries())for(const side of [-1,1]){
  p.respawn(l,true);const prefix=`Section ${Math.floor(index/2)+1} · supply ${index%2+1} · ${side<0?'left':'right'}`,boxes=l.crates.filter(b=>name(b).startsWith(prefix));assert.equal(boxes.length,side<0?2:3);
  const base=Math.min(...boxes.map(b=>b.box.min.y)),lower=boxes.find(b=>b.box.min.y===base);
  for(const dx of [-.556,.556])for(const dz of [-.556,.556]){ray.set(lower.mesh.position.clone().setY(base+2).add(new THREE.Vector3(dx,0,dz)),down);ray.far=4;const h=l.raycastGround(ray)[0];assert.ok(h,prefix+' corner support');report.maxFloorError=Math.max(report.maxFloorError,Math.abs(h.point.y-base));}
  const q=new THREE.Vector3(...m.desertPoint(station));ray.set(q.clone().add(new THREE.Vector3(0,3,0)),down);ray.far=6;const floor=l.raycastGround(ray)[0];assert.ok(floor,prefix+' route approach');
  p.respawn(l,true,false,{position:floor.point.clone().add(new THREE.Vector3(0,.1,0)),heading:new THREE.Vector3(...m.desertPoint(station+2)).sub(q).setY(0).normalize()});
  r.stepFor(30,{grabHeld:true});assert.ok(!p.freeSkate,'Dismount to collect a supply stack');const first=r.frame;let held=false;
  r.until(()=>boxes.every(b=>!b.alive),()=>{const spin=p.spinning||!held;held=spin;return{...r.steerToward(lower.mesh.position,{pace:p.spinning?.3:0}),spinHeld:spin};},{maxFrames:900,label:prefix});assert.equal(p.totalDeaths,0);
  report.harvests.push({name:prefix,count:boxes.length,station,fromMainRoute:true,frames:r.frame-first,deaths:0});
  if(side>0&&index%2)console.log(`PASS supplies in checkpoint section ${Math.floor(index/2)+1}`);
 }
 assert.ok(report.maxFloorError<.25,'upright stacks retain close support across the sloping trail');
 p.respawn(l,true);assert.ok(l.crates.every(c=>c.alive));report.reset={crates:l.crates.length,enemies:l.enemies.length};
 await writeFile(out+'/main.json',JSON.stringify(report,null,2));console.log('PASS all 180 Dusty Road supply crates from separately staged main-route approaches, support and full reset');
},{modulePath:'/src/levels/desert-canyon.ts',source:m=>m.DESERT_CANYON_LEVEL,levelId:'bryce-canyon',controlFrame:r=>r.p.inputBasis(r.l),maxFrames:70000});
