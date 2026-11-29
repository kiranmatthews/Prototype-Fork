import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {withSkateRuntime,makeInput} from './jungle-cup-harness.mjs';
await withSkateRuntime(async({server,THREE,Player,Level,scene,CONST})=>{
 const {nearestReferenceRail,railPointToNative}=await server.ssrLoadModule('/src/referenceRailCapture.ts');
 const {Rail}=await server.ssrLoadModule('/src/rails.ts');
 const {validSkateReference,createSkateReference}=await server.ssrLoadModule('/tools/skate-reference-measurements.ts');
 const {normalizeCustomLevelData}=await server.ssrLoadModule('/src/level.ts');
 const unit=.01808,base={kind:'thps1',metresPerUnit:unit,stats:{ollie:4,speed:8,air:8,balance:5}},frame={origin:[0,0,0],axes:[1,-2,3],unit};
 const reference={...base,railCapture:{origin:frame.origin,axes:frame.axes}};
 assert.equal(createSkateReference(base).railCapture,undefined);assert.ok(validSkateReference(reference));
 for(const railCapture of [null,false,[],{origin:[0,0,0],axes:[1,1,3]},{origin:[0,0,0],axes:[1,2,4]},{origin:[NaN,0,0],axes:[1,2,3]},{origin:[0,0],axes:[1,2,3]},{origin:[0,0,0],axes:[1,2,3],extra:1}])assert.equal(validSkateReference({...base,railCapture}),false);
 const point=a=>new THREE.Vector3(...a),line=new Rail([point([0,0,-10]),point([0,0,10])],false);
 const cross=nearestReferenceRail([line],point([-4,.5,0]),point([4,.5,0]),point([10,0,0]),frame,false);
 assert.equal(cross.rail,line);assert.ok(cross.sample.point.length()<.02,'Swept crossing must find the intervening contact');
 assert.equal(nearestReferenceRail([line],point([-4,2,0]),point([4,2,0]),point([10,0,0]),frame,false),null);
 assert.equal(nearestReferenceRail([line],point([-4,-.5,0]),point([4,-.5,0]),point([10,0,0]),frame,true),null);
 const shortRail=new Rail([point([0,0,-1]),point([0,0,1])],false),alternate=new Rail([point([0,.5,-4]),point([0,.5,4])],false);
 const endpoint=nearestReferenceRail([alternate,shortRail],point([-2,0,1.2]),point([2,0,1.2]),point([0,0,10]),frame,false);
 assert.equal(endpoint.rail,alternate,'An invalid nearer outward endpoint must not hide another eligible chain');
 assert.equal(nearestReferenceRail([shortRail],point([-2,0,1.2]),point([2,0,1.2]),point([0,0,10]),frame,false),null);
 assert.equal(nearestReferenceRail([shortRail],point([-2,0,1.2]),point([2,0,1.2]),point([0,0,-10]),frame,false).rail,shortRail);
 line.grindable=false;assert.equal(nearestReferenceRail([line],point([-4,.5,0]),point([4,.5,0]),point([10,0,0]),frame,false),null);line.grindable=true;
 const shifted={origin:[103,-21,407],axes:[-3,-2,-1],unit};
 assert.deepEqual(railPointToNative(point([103+2*unit,-21+3*unit,407+4*unit]),shifted),[-4*4096,-3*4096,-2*4096]);
 const data={v:1,name:'Source capture integration',skatepark:true,skateReference:reference,spawn:[0,.1,8],killY:-40,components:[{t:'platform',p:[0,-.5,0],s:[100,1,100],edgeGrinding:false},{t:'gate',p:[40,0,-40]}]};
 const level=new Level(scene,{id:'source-capture',name:data.name,data});level.update(0);scene.updateMatrixWorld(true);
 const p=new Player(scene);p.enterLevel('source-capture');p.rawInput=makeInput();p.respawn(level,true,false);level.rails.push(line);level.grindRails.push(line);
 try{
  assert.deepEqual(level.captureData().skateReference,reference);assert.deepEqual(normalizeCustomLevelData(level.captureData()).skateReference,reference);

  // Source dimensions belong to the course. Pressing grind at a supported
  // rail uses the same approach, ride height and regrind timer in both modes.
  for (const park of [false,true]) {
    level.skatepark=park;
    p.respawn(level,true,true);
    p.pos.copy(line.pointAt(line.totalLength/2)); p.prevPos.copy(p.pos);
    p.freeSkate=true; p.grounded=true; p.state='ride'; p.speed=10; p.vVel=0;
    p.axisF.set(0,0,-1); p.axisL.set(1,0,0); p.regrindCd=0;
    p.rawInput=makeInput({grindHeld:true,grindPressed:true});
    p.railCand = {rail:line,sample:line.closest(p.pos)};
    assert.ok(p.tryGrind(true,level)); assert.equal(p.grindRail,line); assert.equal(p.state,'grind');
    p.exitGrind(0,level); assert.equal(p.regrindCd,CONST.regrindCooldown);
  }
 }finally{level.dispose();}
 const report={sweptCrossing:true,outsideRadiusRejected:true,groundSideRejected:true,outwardEndpointRejected:true,alternateEligibleChain:true,inwardEndpointAccepted:true,disabledRailRejected:true,sourceFrameMapping:true,editorRoundTrip:true,invalidFramesRejected:true,legacyProfilesOptOut:true,productionCapture:true,sharedCooldownSeconds:CONST.regrindCooldown};
 await mkdir('/private/tmp/mall-recreation/measured',{recursive:true});
 await writeFile('/private/tmp/mall-recreation/measured/capture-integration.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));
});
