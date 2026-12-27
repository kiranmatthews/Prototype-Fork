import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {withBlockworksRuntime} from './blockworks-runner.mjs';
import {runInputPilot} from './test-puzzle-trilogy.mjs';
import {runAmbushCrossing,runAmbushDock} from './ambush-pilot.mjs';
const report=[];
await withBlockworksRuntime(async r=>{
 const {p,l,THREE}=r;
 const {CameraViewFraming,cameraViewAt}=await r.server.ssrLoadModule('/src/cameraViews.ts');
 const upperRail=l.rails.findIndex(a=>r.source.components[a.object.userData.editorIdx]?.nm==='Test Course 146');
 assert.ok(upperRail>=0,'upper rail');
 const stage=q=>{p.respawn(l,true,false,{position:new THREE.Vector3(...q),heading:new THREE.Vector3(0,0,-1)});r.stepFor(20);assert.ok(p.grounded);};
 const land=(q,label)=>{
  r.until(()=>p.grounded,()=>({...r.steerToward(q),jumpHeld:p.state==='hang'}),{maxFrames:300,label});
  assert.ok(Math.abs(p.pos.y-q[1])<.3,label+' height '+p.pos.toArray());assert.ok(r.distanceTo(q)<2,label+' distance '+p.pos.toArray());assert.equal(p.totalDeaths,0);report.push({label,landing:p.pos.toArray(),deaths:p.totalDeaths});
 };
 const double=(q,label)=>{
  r.charge();r.releaseJump(r.steerToward(q));
  r.until(()=>p.vVel<.65||p.state==='hang',()=>r.steerToward(q),{maxFrames:100,label:label+' apex'});
  r.tick({...r.steerToward(q),jumpHeld:true});r.tick({...r.steerToward(q),jumpReleased:true});land(q,label);
 };
 stage([4,-5,-187]);
 for(const q of [[4,-3.3,-192],[4,-1.1,-199],[4,1.1,-206],[4,3.3,-212]])double(q,'unassisted stair '+q[2]);
 for(const x of [115.6,116,116.6]){
  stage([x,-15.9,-1720]);
  double([125,-11.5,-1720],'unassisted upper side-scroll ledge from '+x);
 }
 for(const [route,late,hill,crates] of [
  ['steps',0,true,16],['steps',-8,false,11],['underpass',8,false,8],['rail',0,false,11],['board',0,true,13],
 ]){
  const label=route+' crossing, timing '+late;
  stage(route==='board'?[8,-18.9,-1720]:[0,-18.9,-1698]);
  const start=r.trace.length;
  const result=runInputPilot(r,ctx=>runAmbushCrossing(ctx,{route,late,hill})).result;
  assert.equal(result.deaths,0,label);
  assert.ok(p.grounded&&!p.isBailing&&Math.abs(p.pos.x-152)<2,label);
  assert.equal(result.checkpoints,hill?3:2,label);
  assert.equal(result.crates,crates,label);
  assert.equal(result.launches.length,route==='steps'||route==='rail'?2:1,label);
  assert.equal(result.grinding>=60,route==='rail'||route==='board',label);
  // Holding Grind on the approach must never pull the rider onto a rock rim.
  const grinds=r.trace.slice(start).filter(frame=>frame.state==='grind');
  assert.equal(grinds.length,result.grinding,label);
  assert.ok(grinds.every(frame=>frame.rail===upperRail),label);
  if(route==='steps'&&!late){
   const {breaks,landings,launches,taps}=result;
   // Actual contacts on the 28-step beat, including the automatic throw.
   for(const [a,b] of [[1,2],[2,3],[5,6]])assert.ok(Math.abs(breaks[b]-breaks[a]-28)<=2,label);
   const contacts=[landings[0],landings[1],launches[0],landings[2]];
   for(let i=1;i<contacts.length;i++)assert.ok(Math.abs(contacts[i]-contacts[i-1]-56)<=1,label);
   for(const i of [4,5])assert.ok(Math.abs(landings[i]-landings[i-1]-56)<=4,'moving step timing');
   // Frame the next two actual contacts before the player leaves the lip.
   const at=frame=>new THREE.Vector3(...r.trace[start+frame-1].position);
   for(const [press,receiver] of [[taps[0],landings[1]],[taps[1],launches[0]],[taps[2],landings[2]],
    [taps[3],landings[4]],[taps[4],landings[5]],[taps[6],landings[6]]]){
    const eye=new THREE.PerspectiveCamera(49,16/9,.08,240),feet=at(press);
    const match=cameraViewAt(l.cameraPresentationViews,feet.x,feet.y,feet.z);
    assert.equal(match?.weight,1,'full side view before takeoff');
    new CameraViewFraming().apply(eye,match,feet,true,undefined,{travel:{x:1,z:0}});
    eye.updateMatrixWorld();
    const next=at(receiver).project(eye);
    assert.ok(feet.project(eye).x<-.15&&next.x>0&&next.x<.95&&Math.abs(next.y)<.9,'visible receiver at '+press);
   }
  }
  report.push({label,...result});
 }
 // Miss each first jump and let the game run the entire death and retry.
 for(const [x,y,bank] of [[8,-19,10.6],[63,-16,73.2]]){
  stage([x,y+.1,-1720]);
  // This short approach starts from rest. Turn into the lane before spinning.
  const lives=p.lives,spins=x===8?[8.8,16.2,20.4,24.6]:[70.4];
  r.until(()=>p.state==='dead',()=>({moveX:1,spinHeld:spins.some(at=>p.pos.x>=at&&p.pos.x<at+.45)}),
   {maxFrames:320,allowDeath:true,label:'missed step'});
  r.until(()=>p.grounded&&p.state==='ride',{},{maxFrames:200,allowDeath:true,label:'pit retry'});
  assert.equal(p.lives,lives-1);assert.equal(p.cratesBroken,1);
  assert.ok(r.distanceTo([bank,y,-1720])<.2);
  report.push({label:'pit retry',bank,lives:p.lives});
  if(bank===10.6){
   // Take off almost a metre early. Climbing the timber still reaches the
   // rail, but loses more than half a second on the way.
   const start=r.trace.length;
   const retry=runInputPilot(r,ctx=>runAmbushCrossing(ctx,{route:'board',retry:true,ollieAt:33.64})).result;
   const timber=r.trace[start+retry.landings[0]-1];
   assert.ok(timber.grounded&&Math.abs(timber.position[1]+18)<.1&&timber.speed>18,'carry board speed across the timber');
   assert.ok(p.grounded&&p.freeSkate&&retry.grinding>=60&&p.lives===lives-1);
   assert.equal(retry.crates,8);
   report.push({label:'board from the entry checkpoint',timberSpeed:timber.speed,...retry});
  }else{
   // A retry starts dead centre, closer to the rail nose than a runner
   // steered through the turn. Even the early line must pass underneath.
   const early=[75.4,83.8,92.2];
   r.until(()=>p.pos.x>=103,()=>({moveX:1,jumpHeld:early.some(at=>p.pos.x>=at&&p.pos.x<at+.45)}),
    {maxFrames:330,label:'early taps from the middle checkpoint'});
   assert.ok(p.grounded&&p.lives===lives-1);
  }
 }
 stage([146.5,-25.9,-2089.8]);report.push({label:'dock arrow gap',...runInputPilot(r,runAmbushDock).result});
 for(const suffix of [10,11]){
  const name='04 Channel harvests / cargo '+suffix,boxes=l.crates.filter(b=>r.source.components[b.mesh.userData.editorIdx]?.nm.startsWith(name));
  const base=boxes[0];stage([base.mesh.position.x,base.box.min.y+.1,base.mesh.position.z+22]);let contactSpeed=0;
  r.until(()=>boxes.every(b=>!b.alive),()=>{if(boxes.every(b=>b.alive))contactSpeed=p.speed;return {moveY:1,jumpHeld:true};},{maxFrames:600,label:'charged channel formation '+suffix});
  assert.equal(p.totalDeaths,0);assert.ok(p.freeSkate&&!p.isBailing);assert.ok(contactSpeed>=12.5);report.push({label:'charged channel formation '+suffix,count:boxes.length,contactSpeed,deaths:p.totalDeaths});
 }
},{modulePath:'/src/levels/carlisle-coast.ts',source:m=>m.CARLISLE_COAST_LEVEL,levelId:'test',controlFrame:()=>({x:0,z:-1}),maxFrames:16000});
await writeFile(process.env.AMBUSH_ACCESS_OUTPUT||'/tmp/ambush-crate-access.json',JSON.stringify(report,null,2)+'\n');console.log('PASS access',JSON.stringify(report));
