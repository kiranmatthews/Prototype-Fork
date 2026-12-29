import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInThisContext} from 'node:vm';
import {createServer} from 'vite';
import * as THREE from 'three';
const harness=await readFile(new URL('./validate-editor-roundtrip.mjs',import.meta.url),'utf8');
runInThisContext(harness.slice(harness.indexOf('function installHeadlessDom()'),harness.indexOf('\nfunction round('))+'\ninstallHeadlessDom();');
const nativeFetch=globalThis.fetch;globalThis.self=globalThis;
globalThis.createImageBitmap=async()=>({width:1024,height:1024,close(){}});
globalThis.ProgressEvent??=class{constructor(type,data){this.type=type;Object.assign(this,data);}};
globalThis.fetch=async input=>{const url=typeof input==='string'?input:input.url;if(url.startsWith('blob:'))return nativeFetch(input);const path=new URL(url,'http://headless.invalid').pathname;const match=path.match(/\/(nightworks-kit\/[\w-]+\.glb)$/);return match?new Response(await readFile(new URL('../public/'+match[1],import.meta.url))):new Response('',{status:404});};
const server=await createServer({logLevel:'silent',server:{middlewareMode:true},appType:'custom'});
try {
 const {Level,normalizeCustomLevelData,setEditorBuild}=await server.ssrLoadModule('/src/level.ts');
 const {Player}=await server.ssrLoadModule('/src/player.ts');
 const {CONST}=await server.ssrLoadModule('/src/tuning.ts');
 const {NIGHTWORKS_LEVEL}=await server.ssrLoadModule('/src/levels/nightworks.ts');
 const {createJungleAssetScope}=await server.ssrLoadModule('/src/jungleAssets.ts');
 const inspection=createJungleAssetScope(),loadJungleAssetTemplate=inspection.load;
 assert.ok(normalizeCustomLevelData(JSON.parse(JSON.stringify(NIGHTWORKS_LEVEL))));
 const scene=new THREE.Scene(),level=new Level(scene,{id:'dark',name:'The Nightworks'});
 await level.nightworksRocks.ready();await level.prepareJungleAssets();level.update(0);level.update(0);level.root.updateMatrixWorld(true); // (what moves stands at the middle of its way until the first step)
 // (counted from the course itself: this test is about the rocks and how they are stood on, whatever the layout is; that is tools/test-torchlight-trouble.mjs)
 const of=(...types)=>NIGHTWORKS_LEVEL.components.filter(c=>types.includes(c.t)),night=of('platform','mover','phasepad','rail').filter(c=>c.dkind?.startsWith('night'));
 assert.deepEqual(level.nightworksRocks.errors,[]);assert.equal(level.nightworksRocks.solids.length,night.length);assert.ok(night.length>60);
 // (a rail on a ridge of rock is a mover too, so that the rock goes with it)
 assert.equal(level.movers.length,of('mover').length+of('rail').filter(c=>c.dkind).length);assert.equal(level.phasePads.length,of('phasepad').length);assert.equal(level.ropeSwings.length,of('ropeswing').length);
 const ray=new THREE.Raycaster();const down=new THREE.Vector3(0,-1,0);
 const floor=(x,z,y=120)=>{ray.set(new THREE.Vector3(x,y,z),down);ray.near=0;ray.far=200;return ray.intersectObjects(level.groundMeshes,false)[0];};
 // Arrival includes the existing raised warp pad, so probe the actual spawn.
 assert.ok(Math.abs(floor(level.spawnPos.x,level.spawnPos.z).point.y-level.spawnPos.y)<.2,'supported spawn');
 // ONE CAMERA HEADING. No view steers, and what frames a leg from the side looks the same way at the same tilt as the
 // camera behind him: up on the stick is north and right is east from the spawn to the gate.
 assert.equal(level.cameraViews.length,0,'no view turns the stick');assert.ok(level.cameraPresentationViews.length>=5,'every leg across the picture has its framing');
 for(const view of of('camnode').filter(c=>c.cameraView)){
   const look=new THREE.Vector3(...view.cameraTarget).sub(new THREE.Vector3(...view.cameraPosition));
   assert.ok(Math.abs(look.x)<1e-6&&look.z<0,`${view.nm} looks north`);
   assert.ok(Math.abs(Math.atan2(-look.y,-look.z)*180/Math.PI-NIGHTWORKS_LEVEL.cameraRig.camPitch)<.05,`${view.nm} has the tilt of the camera behind him`);
 }
 const invalidView=JSON.parse(JSON.stringify(NIGHTWORKS_LEVEL));
 delete invalidView.components.find(c=>c.cameraView).s;
 assert.equal(normalizeCustomLevelData(invalidView),null,'view volumes require dimensions');
 const invalidFlag=JSON.parse(JSON.stringify(NIGHTWORKS_LEVEL));
 invalidFlag.components.find(c=>c.cameraView).cameraView='true';
 assert.equal(normalizeCustomLevelData(invalidFlag),null,'view flag is a boolean');
 // The real Player runs where the stick points, in the open, on every leg and at every corner, with the stick held or pushed anew.
 const cs=new THREE.Scene(),cl=new Level(cs,{id:'night-camera',name:'Night camera',data:{...NIGHTWORKS_LEVEL,name:'Night camera',spawn:[0,101,0],components:[
   ...NIGHTWORKS_LEVEL.components.filter(c=>c.t==='camnode'||c.t==='zone'),
   {t:'platform',p:[200,100,-230],s:[600,1,700]},{t:'gate',p:[0,100,-560]}]}});
 const cp=new Player(cs),ci={moveX:0,moveY:0,consumeEdges(){}};
 const stops=[NIGHTWORKS_LEVEL.spawn,...of('checkpoint').map(c=>c.p),...of('camnode').flatMap(c=>[c.cameraTarget,[c.p[0]-c.s[0]/2+12,0,c.cameraTarget[2]],[c.p[0]+c.s[0]/2-14,0,c.cameraTarget[2]-3]])];
 for(const [x,,z] of stops)for(const [ix,iy] of [[1,0],[0,1]]){
   cp.pos.set(x-2,100.5,z+2);cp.prevPos.copy(cp.pos);cp.state='ride';cp.freeSkate=false;cp.speed=0;cp.walkVelocity.set(0,0,0);cp.laneCursor.s=-1;cp.settle(cl);
   cp.camDir.set(0,0,-1);cp.viewInput.reset();ci.moveX=ix;ci.moveY=iy;cp.rawInput=ci;const start=cp.pos.clone();
   for(let frame=0;frame<60;frame++){cl.update(CONST.fixedStep);cp.step(CONST.fixedStep,ci,cl);}
   const dx=cp.pos.x-start.x,dz=cp.pos.z-start.z;
   assert.ok(dx*ix-dz*iy>3&&Math.abs(ix?dz:dx)<.001,`the stick means what the picture shows at ${[x,z]}: ${[dx,dz]}`);
 }
 cl.dispose();
 const normal=new THREE.Vector3();const slots=[];let ledges=0,sideProbes=0,groundProbes=0,joinedEdges=0,guarded=0;
 const player=new Player(scene),input={moveX:0,moveY:0,consumeEdges(){}};
 for(const k of ['jumpHeld','grindHeld','spinHeld','grabHeld','transferHeld','jumpPressed','jumpReleased','grindPressed','spinPressed','grabPressed','restartPressed','transferPressed'])input[k]=false;
 player.rawInput=input;player.lives=500;
 // Exercise actual irregular boundaries in eight directions, including corners.
 // Phase rocks take turns, so the team that is a ghost now is probed half a round later (only it: the
 // rest keep the clock they were probed at). A second update settles the movers' step delta after the jump.
 // (Where another rock stands in his way before he is over the edge, nobody falls there. A face that leans back under its top does not: where the floor ends before it, he drops behind the floor.)
 const shut=(mesh,top,dx,dz,edge)=>{const at=far=>new THREE.Vector3(mesh.position.x+dx*far,top+.05,mesh.position.z+dz*far),to=at(edge+.45),got=to.clone();level.nightworksRocks.resolve(at(edge-.8),got,CONST.playerHalf,normal);return got.distanceTo(to)>.3;};
 const probed=new Set(),probeTime=level.time,padMeshes=new Set(level.phasePads.map(q=>q.mesh));
 for(const teamTime of [probeTime,probeTime+(level.phasePads[0]?.cycle??0)/2]){if(teamTime!==probeTime){level.time=teamTime;level.update(0);level.update(0);}
 for(const solid of level.nightworksRocks.solids.filter(s=>s.mesh.userData.nightworksRock!=="nightrockridge"&&s.active()&&!probed.has(s)&&(teamTime===probeTime||padMeshes.has(s.mesh)))){probed.add(solid);
   const mesh=solid.mesh,top=mesh.position.y+mesh.geometry.boundingBox.max.y;
   // (A step of a stair goes on under the next one. Its middle lies in the rock there, and what can be found from it is no edge of its own.)
   const above=floor(mesh.position.x,mesh.position.z,top+2.5);if(above&&above.object!==mesh&&above.point.y>top+.5)continue;
   for(let i=0;i<8;i++){
     const dx=Math.cos(i*Math.PI/4),dz=Math.sin(i*Math.PI/4);let edge=0;
     // (Two rocks that overlap lie three centimetres apart, or twice that where a third lies between: the floor goes on. And a single ray can slip through the seam of two triangles: two in a row have to miss.)
     for(let r=0,missed=0;r<60&&missed<2;r+=.035){const hit=floor(mesh.position.x+dx*r,mesh.position.z+dz*r,top+.3);if(!hit||Math.abs(hit.point.y-top)>.07)missed++;else{edge=r;missed=0;}}
     assert.ok(edge>1,`broad walkable top: ${mesh.position.toArray()} ${i} ${edge}`);groundProbes++;
     const outside=new THREE.Vector3(mesh.position.x+dx*(edge+.6),top-1.1,mesh.position.z+dz*(edge+.6));
     const inside=new THREE.Vector3(mesh.position.x+dx*(edge-1),top-1.1,mesh.position.z+dz*(edge-1));
     // Test the visible side face, not empty air beneath a natural overhang.
     ray.set(outside.clone().add(new THREE.Vector3(0,.46,0)),new THREE.Vector3(-dx,0,-dz));ray.near=0;ray.far=20;
     const side=ray.intersectObject(mesh,false)[0];
     if(side){
       const end=side.point.clone().add(new THREE.Vector3(-dx,-.46,-dz));
       const result=end.clone();level.nightworksRocks.resolve(outside,result,CONST.playerHalf,normal);
       assert.ok(result.distanceTo(end)>.1,`solid side ${mesh.position.toArray()} ${i}`);sideProbes++;
     }
     player.pos.copy(outside);player.prevPos.copy(outside);player.state='air';player.grounded=false;player.vVel=-1;player.speed=0;player.freeSkate=false;
     player.lastVelX=-dx*4;player.lastVelZ=-dz*4;player.axisF.set(-dx,0,-dz);player.axisL.set(dz,0,-dx);player.ledgeCoolT=0;player.comboRun=false;
     // (on a leg seen from the side unseen boundaries lead him to the line: he never comes to an edge that lies behind one, nor to one his shoulders do not fit before)
     if(level.boundaryBetween({x:mesh.position.x,y:top-.6,z:mesh.position.z},{x:outside.x+dx*.5,y:top-.6,z:outside.z+dz*.5})||level.containmentWalls.some(box=>box.distanceToPoint(outside.clone().setY(top-.6))<.5)){guarded++;continue;}
     if(player.tryLedgeGrabMesh(level)){
       // (his hands may find the rim of a rock that stands on this one or beside it: he is held as well)
       assert.ok(player.ledgeLip>top-.07&&player.ledgeLip<top+1.3,`${mesh.position.toArray()} ${i}: ${player.ledgeLip-top}`);assert.ok(floor(player.ledgeLanding.x,player.ledgeLanding.z,Math.max(top,player.ledgeLip)+.3));ledges++;
     } else {
       const neighbour=floor(outside.x,outside.z,top+1.5);
       // (a deck close below is a step down and no ledge: his feet would stand on it before his hands found the lip; one a step higher is up to a jump; and a notch in its own rim is floor again)
       if(neighbour&&top-neighbour.point.y<2.6||shut(mesh,top,dx,dz,edge))joinedEdges++;else slots.push(`${mesh.userData.nightworksRock} at ${mesh.position.toArray().map(v=>v.toFixed(1))} towards ${i*45} degrees: ${neighbour?(neighbour.point.y-top).toFixed(2):'nothing'} beyond it (${outside.toArray().map(v=>v.toFixed(2))})`);
     }
   }
 }
 }
 level.time=probeTime;level.update(0);level.update(0);
 // (each team is probed while the other is a ghost: two rock edges that bordered the other team's rock when
 // every rock was solid at once now join the ground beyond instead of being hung from)
 assert.deepEqual(slots,[],'an edge he can neither hang from nor step over is a slot he falls into');assert.equal(ledges+joinedEdges+guarded,groundProbes);assert.ok(ledges>groundProbes*.6,`${ledges} of ${groundProbes} edges can be hung from`);
 // Every fixed-tick moving top, collision proxy and Meshy visual share a transform.
 const mover=level.movers[0];for(let i=0;i<180;i++){level.update(1/60);const top=mover.mesh.position.y+mover.mesh.geometry.boundingBox.max.y;assert.ok(Math.abs(floor(mover.mesh.position.x,mover.mesh.position.z,top+.3).point.y-top)<.001);}
 const pad=level.phasePads[0];level.time=pad.cycle*.75;level.update(0);assert.equal(pad.on,false);assert.ok(!level.groundMeshes.includes(pad.mesh));assert.ok(pad.mesh.children.every(c=>c===pad.outline?c.visible:!c.visible),'an off rock hides its model and shows its ghost outline');
 level.time=0;level.update(0);assert.equal(pad.on,true);assert.ok(level.groundMeshes.includes(pad.mesh));
 // Curved rope velocity must be the derivative of the actual visible/contact curve.
 for(const rope of level.ropeSwings)for(const time of [0,.8,2.7,6.2]){
   level.time=time;level.update(0);const d=rope.len*.57,p=level.ropePointAt(rope,d,new THREE.Vector3()),v=level.ropeVelAt(rope,d,new THREE.Vector3());
   assert.ok(Math.abs(level.ropeClosestDistance(rope,p)-d)<.006);
   const dt=.00001;level.time=time+dt;level.update(0);const next=level.ropePointAt(rope,d,new THREE.Vector3());
   assert.ok(next.sub(p).divideScalar(dt).distanceTo(v)<.002,'analytic curved rope velocity');
   const knot=level.ropePointAt(rope,rope.len,new THREE.Vector3());rope.pivot.updateWorldMatrix(true,true);
   assert.ok(rope.visual.endKnot.getWorldPosition(new THREE.Vector3()).distanceTo(knot)<1e-5,'visual knot/contact endpoint');
 }
 // Compare actual loaded render triangles against the synchronous collision surface.
 let matchingRays=0;
 for(const kind of ['nightplateau','nightlongisland','nightsteppingrock','nightphaserock']){
   const source=level.nightworksRocks.solids.find(s=>s.mesh.userData.nightworksRock===kind).mesh;
   const template=await loadJungleAssetTemplate(kind),visual=new THREE.Mesh(template.geometry,new THREE.MeshBasicMaterial());
   const data=level.captureData().components.find(c=>c.dkind===kind&&['platform','mover','phasepad'].includes(c.t));
   const turn=(data.yaw??0)*Math.PI/180;visual.scale.fromArray(data.s);visual.rotation.y=turn;visual.position.copy(source.position).add(new THREE.Vector3(0,-data.s[1]/2,0));visual.updateMatrixWorld(true);
   const top=source.position.y+source.geometry.boundingBox.max.y;
   for(let x=-.55;x<=.55;x+=.055)for(let z=-.55;z<=.55;z+=.055){
     ray.set(new THREE.Vector3(x*data.s[0],top+.5-source.position.y,z*data.s[2]).applyAxisAngle(new THREE.Vector3(0,1,0),turn).add(source.position),down);ray.far=30;
     const a=ray.intersectObject(source,false)[0],b=ray.intersectObject(visual,false)[0];
     assert.equal(!!a,!!b,'render/collision footprint agreement');if(a)assert.ok(Math.abs(a.point.y-b.point.y)<.0002,'render/collision height agreement');matchingRays++;
   }
 }
 // A real player hangs from a vertically moving irregular rim and mantles onto it.
 const fixtureData={v:1,name:'Moving rock mantle',spawn:[0,10,0],killY:-30,components:[{t:'mover',dkind:'nightsteppingrock',p:[0,10,0],s:[4.5,3.69,4.5],axis:'y',amp:3,speed:.7,phase:0},{t:'gate',p:[0,0,-80]}]};
 const fs=new THREE.Scene(),fl=new Level(fs,{id:'rock-mantle',name:'Rock mantle',data:fixtureData}),fp=new Player(fs);fl.update(0);fs.updateMatrixWorld(true);
 fp.rawInput=input;fp.lives=20;fp.pos.set(2.62,8.9,0);fp.prevPos.copy(fp.pos);fp.state='air';fp.grounded=false;fp.vVel=-1;fp.lastVelX=-4;fp.lastVelZ=0;fp.axisF.set(-1,0,0);fp.axisL.set(0,0,-1);
 assert.ok(fp.tryLedgeGrabMesh(fl),'catch moving rock');assert.equal(fp.ledgeMoverId,0);
 for(let i=0;i<35;i++){fl.update(CONST.fixedStep);fp.step(CONST.fixedStep,input,fl);}
 assert.equal(fp.state,'hang');assert.ok(Math.abs(fp.ledgeLip-(fl.movers[0].mesh.position.y+1.845))<.02,'grip carried with moving rim');
 input.jumpHeld=true;input.jumpPressed=true;for(let i=0;i<150;i++){fl.update(CONST.fixedStep);fp.step(CONST.fixedStep,input,fl);input.jumpPressed=false;}
 input.jumpHeld=false;assert.ok(fp.grounded,'mantle onto moving rock');assert.ok(Math.abs(fp.pos.y-(fl.movers[0].mesh.position.y+1.845))<.06);fl.dispose();
 // Asset completion while a pad is off must hide the lit proxy, never its ghost.
 const lateData={...fixtureData,name:'Late phase rock',components:[{t:'phasepad',dkind:'nightphaserock',p:[0,10,0],s:[5,3.8,5],phase:.5,cycle:4.4,amp:.5},{t:'gate',p:[0,0,-80]}]};
 const late=new Level(new THREE.Scene(),{id:'phase-late',name:'Late phase rock',data:lateData});late.update(0);await late.prepareJungleAssets();
 const off=late.phasePads[0];assert.equal(off.on,false);assert.equal(off.litMat.visible,false);assert.equal(off.ghostMat.visible,true);
 late.time=3;late.update(0);assert.equal(off.on,true);assert.equal(off.mesh.material,off.litMat);assert.ok(off.mesh.children.every(c=>c.visible));late.dispose();
 // The global grind rope's deforming visual samples the same rebaked polyline.
 const bridge=new Level(new THREE.Scene(),{id:'rope-braid',name:'Braided rope',data:{v:1,name:'Braided rope',spawn:[0,0,0],killY:-30,components:[{t:'rope',p:[0,4,0],len:14},{t:'gate',p:[0,0,-30]}]}});
 const sky=bridge.ropes[0],riderPosition=sky.rail.pointAt(sky.rail.totalLength/2).clone();
 for(let i=0;i<80;i++){bridge.grindRope(sky.rail,riderPosition);bridge.update(CONST.fixedStep);}
 assert.ok(sky.rail.points.some((p,i)=>p.y<sky.rest[i].y-.01),'loaded grind rope sags');
 const vertices=sky.visual.mesh.geometry.attributes.position;
 const ropeSides=sky.visual.radialSegments;
 for(let i=0;i<=sky.visual.segments;i+=7){const center=new THREE.Vector3();for(let j=0;j<ropeSides;j++)center.add(new THREE.Vector3().fromBufferAttribute(vertices,i*(ropeSides+1)+j));center.multiplyScalar(1/ropeSides);
   assert.ok(center.distanceTo(sky.rail.pointAt(i/sky.visual.segments*sky.rail.totalLength))<.00002,'braid centre follows physical grind path');}
 bridge.dispose();
 // Falling below the authored void kills; the summit gate still completes the level.
 player.state='air';player.pos.set(100,-27,0);player.prevPos.copy(player.pos);player.vVel=-5;player.grounded=false;player.step(CONST.fixedStep,input,level);assert.ok(['dead','gameover'].includes(player.state),'void death');
 const gate=of('gate')[0].p;player.respawn?.(level);player.state='ride';player.pos.set(gate[0],gate[1]+.1,gate[2]);player.prevPos.copy(player.pos);player.settle(level);player.step(CONST.fixedStep,input,level);assert.equal(player.state,'finished','summit finish');
 const copy=new Level(new THREE.Scene(),{id:'dark-copy',name:'Copy',data:JSON.parse(JSON.stringify(level.captureData()))});
 assert.deepEqual(copy.captureData(),level.captureData());
 // (rocks that go round one another are movers with an `orbit`: it has to come back out of the editor)
 assert.equal(copy.movers.filter(m=>m.orbit).length,of('mover').filter(c=>c.orbit).length);copy.dispose();
 console.log(`PASS Nightworks: ${groundProbes} surface probes, ${sideProbes} swept side/corner collisions, ${ledges} real Player ledge catches, ${joinedEdges} supported joins, ${guarded} edges behind the unseen boundaries of the side legs, ${matchingRays} visual/collision comparisons; moving mantle and death/finish; moving support, phase collision and visibility, rope endpoints/velocity, editor round trip.`);
 level.dispose();inspection.dispose();
} finally {await server.close();}
