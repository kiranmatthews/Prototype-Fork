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
 const toe=r.source.components.find(c=>c.nm==='Ambush · loose toe board');
 const net=r.source.components.find(c=>c.nm==='Ambush · slingshot');
 const over=(part,x)=>Math.abs(x-part.p[0])<part.s[0]/2;
 // From the top, the lower board used to hide behind the one under
 // the player's feet. Project both lips along the same line of travel.
 const stairs=['high step','sinking step','crystal perch'].map(n=>r.source.components.find(c=>c.nm==='Court · '+n));
 const top=c=>c.p[1]+(c.t==='crumble'?0:c.s[1]/2);
 const {camHeight,camDist,camPitch,camFov}=r.source.cameraRig;
 for(const [i,d] of [[0,1640],[1,1649]]){
  const here=stairs[i],next=stairs[i+1],x=(here.p[0]+next.p[0])/2;
  const feet=new THREE.Vector3(here.p[0],top(here),-d);
  const eye=new THREE.PerspectiveCamera(camFov,16/9,.08,240);
  eye.position.copy(feet).add(new THREE.Vector3(0,camHeight,camDist));
  eye.rotation.x=-camPitch*Math.PI/180;
  const view=cameraViewAt(l.cameraPresentationViews,feet.x,feet.y,feet.z);
  assert.ok(view?.weight>.9,'look down from '+here.nm);
  new CameraViewFraming().apply(eye,view,feet,true,undefined,{travel:{x:0,z:-1},distance:camDist});
  eye.updateMatrixWorld();
  const lip=(c,side)=>new THREE.Vector3(x,top(c),c.p[2]+side*c.s[2]/2).project(eye).y;
  assert.ok(lip(next,1)-lip(here,-1)>.075,'distinct landing from '+here.nm);
 }
 assert.equal(cameraViewAt(l.cameraPresentationViews,3,-22.9,-1645),null,'look ahead through the bowl');
 // A 16 m/s board can pass the warp pad to claim the all-box gem on
 // the right. The old shoulder ended under the rider before it stopped.
 for(const x of [154.6,155.5,156.4])for(let d=2293;d<=2310;d+=.5){
  const y=l.nearbyFloorY(x,-d,-26);
  assert.ok(y!==null&&Math.abs(y+26)<.05,'braking room beside the gem at '+[x,-d]);
 }
 const stage=q=>{p.respawn(l,true,false,{position:new THREE.Vector3(...q),heading:new THREE.Vector3(0,0,-1)});r.stepFor(20);assert.ok(p.grounded);};
 for(const late of [0,-5,5]){
  stage([-5,-8.9,-1630]);
  const taps=[1633.6,1642,1650.4].map(d=>d+late*.15),landings=[];
  let held=0;
  for(let i=0;i<280&&-p.pos.z<1662;i++){
   const ground=p.grounded,d=-p.pos.z,x=d<1641?-4.4:d<1649?-2.85:0;
   if(d>=taps[0]){
    assert.ok(ground,'firm takeoff at '+d+' with '+late+' frames of offset');
    taps.shift();held=3;
   }
   r.tick({moveY:1,moveX:Math.max(-1,Math.min(1,(x-p.pos.x)*.64)),jumpHeld:held-- >0,spinHeld:i<3});
   if(!ground&&p.grounded)landings.push(p.pos.toArray());
  }
  assert.equal(landings.length,3,'three steps to the crystal');
  for(const [i,[x,y,z]] of landings.entries()){
   const step=stairs[i];
   assert.ok(over(step,x)&&Math.abs(y-top(step))<.2&&Math.abs(z-step.p[2])<step.s[2]/2,'land on '+step.nm);
  }
  assert.ok(p.hasCrystal&&p.totalDeaths===0&&p.grounded);
  report.push({label:'crystal descent',late,landings});
 }
 const land=(q,label)=>{
  r.until(()=>p.grounded,()=>({...r.steerToward(q),jumpHeld:p.state==='hang'}),{maxFrames:300,label});
  assert.ok(Math.abs(p.pos.y-q[1])<.3,label+' height '+p.pos.toArray());assert.ok(r.distanceTo(q)<2,label+' distance '+p.pos.toArray());assert.equal(p.totalDeaths,0);report.push({label,landing:p.pos.toArray(),deaths:p.totalDeaths});
 };
 const double=(q,label)=>{
  r.charge();r.releaseJump(r.steerToward(q));
  r.until(()=>p.vVel<.65||p.state==='hang',()=>r.steerToward(q),{maxFrames:100,label:label+' apex'});
  r.tick({...r.steerToward(q),jumpHeld:true});r.tick({...r.steerToward(q),jumpReleased:true});land(q,label);
 };
 // All four off-centre steps must remain accessible without using a
 // crate as a permanent foothold. Land just shy of the rewards.
 stage([2.1,-5.4,-187]);
 for(const q of [[3.35,-3.75,-192],[3.95,-2,-201.8],[3.15,-.25,-210.4],[3.6,1.5,-218.3]])
  double(q,'unassisted stair '+q[2]);
 for(const [route,late,hill,crates] of [
  ['steps',0,true,16],['steps',-5,false,11],['underpass',5,false,9],['rail',0,false,18],['board',0,true,23],
 ]){
  const label=route+' crossing, timing '+late;
  stage(route==='board'?[8,-18.9,-1720]:[0,-18.9,-1698]);
  const start=r.trace.length;
  const result=runInputPilot(r,ctx=>runAmbushCrossing(ctx,{route,late,hill})).result;
  assert.equal(result.deaths,0,label);
  assert.ok(p.grounded&&!p.isBailing&&Math.abs(p.pos.x-152)<2,label);
  assert.equal(result.checkpoints,hill?3:2,label);
  assert.equal(result.crates,crates,label);
  assert.equal(result.launches.length,route==='underpass'?1:2,label);
  assert.equal(result.grinding>=60,route==='rail'||route==='board',label);
  if(route==='board'){
   const approach=r.trace.slice(start,start+result.launches[0]);
   assert.equal(approach.filter(f=>f.input.jumpReleased).length,1,'one ollie to the first spring');
   const takeoff=approach.at(-1).position[0];
   assert.ok(over(net,takeoff)&&takeoff<net.p[0],'board lands on the near half of the net');
   assert.ok(p.freeSkate,'ride out of the presses');
  }
  if(route==='underpass'){
   // The head can overlap the timbers while the movement collider still fits.
   // Leave room under both the boards and the ropes holding them up.
   const roof=r.source.components.find(c=>c.nm==='Test Course 53');
   const {SUSPENSION_BEARER_Y,SUSPENSION_BEARER_RADIUS}=await r.server.ssrLoadModule('/src/carlisleTimber.ts');
   const underside=roof.p[1]+roof.s[1]/2+SUSPENSION_BEARER_Y-SUSPENSION_BEARER_RADIUS;
   assert.ok(Number.isFinite(result.underpassPeak)&&result.underpassPeak<underside-.1,'headroom on the lower jump');
  }
  // Holding Grind on the approach must never pull the rider onto a rock rim.
  const grinds=r.trace.slice(start).filter(frame=>frame.state==='grind');
  assert.equal(grinds.length,result.grinding,label);
  assert.ok(grinds.every(frame=>frame.rail===upperRail),label);
  if(route==='steps'&&!late){
   const {landings,launches,taps}=result;
   // The two takeoffs in each short phrase are 56 frames apart. The
   // springs and the different heights of the receivers change airtime.
   for(const [a,b] of [[0,1],[2,3],[4,5],[5,6]])
    assert.ok(Math.abs(taps[b]-taps[a]-56)<=1,'jump spacing '+a);
   const at=frame=>new THREE.Vector3(...r.trace[start+frame-1].position);
   assert.ok(over(toe,at(landings[0]).x),'first running jump lands on the loose board');
   assert.ok(over(net,at(launches[0]).x),'second running jump hits the net');
   assert.ok(r.trace[start+landings[5]-1].mover!==null,'landed on the moving rung');
   assert.ok(at(landings[7]).x<127.15,'on foot, first catch the loose half of the balcony');
   // Frame the next actual foothold from each takeoff with no jumps
   // concealed under the HUD or beyond the edge of the side camera.
   for(const [press,receiver] of [[taps[0],landings[0]],[taps[1],launches[0]],[launches[0],landings[1]],
    [taps[2],landings[2]],[taps[3],landings[3]],[taps[4],landings[4]],[taps[5],landings[5]],
    [taps[6],landings[6]],[taps[7],launches[1]],[launches[1],landings[7]]]){
    const eye=new THREE.PerspectiveCamera(49,16/9,.08,240),feet=at(press);
    const match=cameraViewAt(l.cameraPresentationViews,feet.x,feet.y,feet.z);
    assert.equal(match?.weight,1,'full side view before takeoff');
    new CameraViewFraming().apply(eye,match,feet,true,undefined,{travel:{x:1,z:0}});
    eye.updateMatrixWorld();
    const next=at(receiver).project(eye);
    assert.ok(feet.project(eye).x<-.15&&next.x>-.22&&next.x<.95&&Math.abs(next.y)<.9,'visible receiver at '+press);
   }
  }
  report.push({label,...result});
 }
 // Miss each first jump and let the game run the entire death and retry.
 for(const [x,y,bank] of [[8,-19,10.6],[63,-16,71]]){
  stage([x,y+.1,-1720]);
  // This short approach starts from rest. Turn into the lane before spinning.
  const lives=p.lives,spins=x===8?[8.8,14.7,18.9]:[68.3];
  r.until(()=>p.state==='dead',()=>({moveX:1,spinHeld:spins.some(at=>p.pos.x>=at&&p.pos.x<at+.45)}),
   {maxFrames:320,allowDeath:true,label:'missed step'});
  r.until(()=>p.grounded&&p.state==='ride',{},{maxFrames:200,allowDeath:true,label:'pit retry'});
  assert.equal(p.lives,lives-1);assert.equal(p.cratesBroken,1);
  assert.ok(r.distanceTo([bank,y,-1720])<.2);
  report.push({label:'pit retry',bank,lives:p.lives});
  if(bank===10.6){
   const retry=runInputPilot(r,ctx=>runAmbushCrossing(ctx,{route:'board'})).result;
   assert.ok(p.grounded&&p.freeSkate&&retry.grinding>=60);
   assert.ok(p.lives>=lives-1&&p.state==='ride');
   report.push({label:'board from entry checkpoint',...retry});
  }else{
   const retry=runInputPilot(r,ctx=>runAmbushCrossing(ctx,{route:'steps'})).result;
   assert.ok(p.grounded&&retry.grinding===0&&retry.launches.length===1);
   assert.ok(p.lives>=lives-1&&p.state==='ride');
   report.push({label:'low route from middle checkpoint',...retry});
  }
 }
 // The automatic bonus position used to catch a runner by the hands
 // when turning towards the shelter. Play the fork both ways.
 for(const bonus of [false,true]){
  stage([-1.1,-21.9,-1172]);
  r.until(()=>bonus ? p.grounded&&l.bonusPlatformAt(p.pos) : -p.pos.z>1206,()=>{
   const d=-p.pos.z, x=bonus ? (d<1182?-1.1:-3.95) : (d<1185?-1.1:2.35);
   return {moveY:1,moveX:Math.max(-1,Math.min(1,(x-p.pos.x)*.64)),
    spinHeld:d>=1174.2&&d<1174.65,jumpHeld:bonus&&d>=1183.3&&d<1183.75};
  },{maxFrames:290,label:bonus?'Quayside pad':'shelter'});
  assert.ok(p.grounded&&p.cratesBroken===4);
  assert.ok(Math.abs(p.pos.y-(bonus?-20.95:-20.4))<.1);
  report.push({label:bonus?'Quayside pad':'shelter',position:p.pos.toArray()});
 }
 stage(l.bonusReturnPoint().toArray());
 r.until(()=>-p.pos.z>=1226,()=>({moveY:1,moveX:Math.max(-1,Math.min(1,(2.5-p.pos.x)*.64)),
  spinHeld:-p.pos.z>=1207.2&&-p.pos.z<1207.65}),{maxFrames:280,label:'return over the boulder'});
 assert.ok(p.grounded&&p.cratesBroken===2);
 report.push({label:'bonus return',position:p.pos.toArray()});
 stage([146.5,-25.9,-2089.8]);report.push({label:'dock arrow gap',...runInputPilot(r,runAmbushDock).result});
 for(const side of ['right','left']){
  const boxes=l.crates.filter(b=>r.source.components[b.mesh.userData.editorIdx]?.nm==='Channel · steer '+side);
  assert.equal(boxes.length,3);const base=boxes[0];
  stage([base.mesh.position.x,base.box.min.y+.1,base.mesh.position.z+22]);let contactSpeed=0;
  r.until(()=>boxes.every(b=>!b.alive),()=>{if(boxes.every(b=>b.alive))contactSpeed=p.speed;return {moveY:1,jumpHeld:true};},
   {maxFrames:600,label:'charged channel formation '+side});
  assert.equal(p.totalDeaths,0);assert.ok(p.freeSkate&&!p.isBailing);assert.ok(contactSpeed>=12.5);
  report.push({label:'charged channel formation '+side,count:boxes.length,contactSpeed,deaths:p.totalDeaths});
 }
},{modulePath:'/src/levels/carlisle-coast.ts',source:m=>m.CARLISLE_COAST_LEVEL,levelId:'test',controlFrame:()=>({x:0,z:-1}),maxFrames:20000});
await writeFile(process.env.AMBUSH_ACCESS_OUTPUT||'/tmp/ambush-crate-access.json',JSON.stringify(report,null,2)+'\n');console.log('PASS access',JSON.stringify(report));
