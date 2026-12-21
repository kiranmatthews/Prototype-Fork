import assert from 'node:assert/strict';
import {withSkateRuntime,makeInput} from './jungle-cup-harness.mjs';

await withSkateRuntime(async({THREE,player:p,level,step,server})=>{
 const surface=new THREE.Mesh(new THREE.PlaneGeometry(80,80).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({side:THREE.DoubleSide}));
 surface.userData.authoredGround=true;level.addCollisionSurfaces([surface],[]);
 const center=new THREE.Vector3(3,4,-5);
 let cases=0;
 for(const yaw of [0,.6,1.7,2.9]){
  const inward=new THREE.Vector3(Math.sin(yaw),0,Math.cos(yaw)),along=new THREE.Vector3(inward.z,0,-inward.x);
  const mesh=new THREE.Mesh();mesh.userData={authoredLipStalls:true,vertCopings:[
   [center.clone().addScaledVector(along,-4),center.clone(),center.clone().addScaledVector(along,4).addScaledVector(inward,.5)],
  ]};
  const contact=()=>{
   p.respawn(level,true,true);p.freeSkate=true;p.camDir.set(0,0,-1);
   p.pos.copy(center).addScaledVector(inward,.2);p.pos.y-=.4;p.axisF.copy(inward).negate();
   p.rawInput=makeInput();const hit={mesh,normal:inward};
   const lip=p.authoredLipContact(hit,true);assert.ok(lip,'curved coping must accept a square approach');
   assert.ok(lip.center.distanceTo(center)<.05);assert.ok(lip.inward.dot(inward)>.98);
   p.axisF.copy(along);assert.equal(p.authoredLipContact(hit,true),null,'along-coping arrivals remain grinds');
   p.axisF.copy(inward).negate();mesh.userData.authoredLipStalls=false;
   assert.equal(p.authoredLipContact(hit,true),null,'existing levels remain opt-in');mesh.userData.authoredLipStalls=true;
   p.enterLipStall(null,lip);return lip;
  };
  const lip=contact();for(let i=0;i<8;i++)step(makeInput());
  assert.ok(p.lipStallT>0&&p.grounded,'native balance owns the held stall');
  assert.ok(p.pos.distanceTo(lip.center)<1e-8,'stall is pinned to the authored coping');
  step(makeInput({transferPressed:true}));
  assert.equal(p.lipStallT,0);assert.equal(p.authoredLip,null);assert.equal(p.state,'air');
  assert.ok(p.axisF.dot(inward)<-.98,'R2 exits onto the actual outside of a rotated coping');
  contact();const stance=p.stance;step(makeInput({jumpPressed:true,jumpHeld:true}));
  assert.equal(p.lipStallT,0);assert.equal(p.authoredLip,null);assert.ok(p.vVel>0);
  assert.ok(p.axisF.dot(inward)>.98,'Cross drops into the transition');assert.equal(p.stance,-stance,'drop-in preserves native fakie change');
  for(const sign of [-1,1]){
   contact();p.balance=sign*.995;p.balanceVel=sign;step(makeInput());
   assert.equal(p.lipStallT,0);assert.equal(p.isBailing,sign<0,'native inward recovery/outward bail is preserved');
  }
  contact();p.respawn(level,true,true);assert.equal(p.authoredLip,null,'restart clears the authored contact');
  cases++;
 }
 console.log(`PASS authored lip contacts: ${cases} coping orientations, approach routing, balance, Cross/R2 exits, bail/recovery and respawn`);

 // Two mesh quarters meeting at a rotated ridge use the same geometry and
 // release path as imported parks. The single near wall is an explicit control.
 const {MeshCopings} = await server.ssrLoadModule('/src/meshCopings.ts');
 const ridge = new THREE.Vector3(85,6,80), inside = new THREE.Vector3(.8,0,.6), tangent = new THREE.Vector3(-.6,0,.8);
 const at = (distance,height,along=0) => ridge.clone().addScaledVector(inside,distance).addScaledVector(tangent,along).setY(height);
 const line = [at(0,6,-15),at(0,6,15)];
 function quarter(sign) {
   const vertices=[],indices=[];
   for(let i=0;i<=36;i++) {
     const theta=i*Math.PI/72,d=sign*6*(1-Math.cos(theta)),h=6*(1-Math.sin(theta));
     for(const along of [-15,15]) vertices.push(...at(d,h,along).toArray());
     if(i===0)continue;
     const a=(i-1)*2,b=a+2;
     indices.push(...(sign>0?[a,a+1,b,b,a+1,b+1]:[a,b,a+1,b,b+1,a+1]));
   }
   const geometry=new THREE.BufferGeometry();
   geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
   geometry.setIndex(indices);geometry.computeVertexNormals();
   const mesh=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({side:THREE.DoubleSide}));
   mesh.userData={authoredGround:true,authoredVertMesh:true,pipeTransition:true,copingHang:true,hangLock:true,
     authoredLipStalls:true,vert:true,vertCopings:[line],solidSides:true};
   return mesh;
 }
 const near=quarter(1),far=quarter(-1),out=inside.clone().negate();
 level.addCollisionSurfaces([near,far],[]);
 const bare=new MeshCopings([line],[near]);
 assert.equal(bare.spineBeyond(ridge,out),false);
 assert.equal(bare.landingBeyond(ridge,out,ridge.y),null);
 const movingDeck=new THREE.Mesh(new THREE.BoxGeometry(1.8,.2,1.8),new THREE.MeshBasicMaterial());
 movingDeck.userData.solidDynamic=true;movingDeck.position.copy(at(-1.2,7.2));movingDeck.updateMatrixWorld();
 const raised=new MeshCopings([line],[near,movingDeck]);
 assert.ok(Math.abs(raised.landingBeyond(ridge,out,ridge.y)-7.3)<.001,'a raised deck reports the height the rider must clear');
 movingDeck.position.y+=3;movingDeck.updateMatrixWorld();
 assert.equal(raised.landingBeyond(ridge,out,ridge.y),null,'moving deck has left reach');
 level.meshCopings=new MeshCopings([line],[near,far]);
 assert.equal(level.meshCopings.spineBeyond(ridge,out),true);
 assert.equal(level.meshCopings.deckAt(at(.1,6),out),null,'a shared ridge has no deck to perch on');
 const start=at(3,6-Math.sqrt(27));
 p.respawn(level,true,true,{position:start,heading:out});
 p.pos.copy(start);p.prevPos.copy(start);p.axisF.copy(out);p.axisL.set(out.z,0,-out.x);p.camDir.copy(out);
 p.freeSkate=p.grounded=true;p.state='ride';p.speed=22;
 p.groundHit=p.queryGround(level);p.rideNormal.copy(p.groundHit.normal);
 for(let f=0;f<90&&!p.vertAir;f++)step(makeInput());
 assert.ok(p.vertAir&&p.lockedCoping===line,'the approach must launch from the near mesh');
 for(let f=0;f<8;f++)step(makeInput());
 step(makeInput({moveY:1,jumpHeld:true,jumpPressed:true}));
 p.commitRenderStep(level);
 const before=p.vVel, hanging=p.pos.clone(), up=p.alignNormal.clone(), snap=p.renderSnapVersion;
 step(makeInput({moveY:1,jumpReleased:true}));
 assert.ok(p.vertNormal.dot(out)>.99&&p.comboLabels.includes('Spine Transfer')&&p.vVel<=before,'aimed release mirrors the arc onto the opposite wall');
 p.commitRenderStep(level);
 p.applyRenderInterpolation(1);
 assert.equal(p.renderSnapVersion,snap,'rotated coping preserves the render history');
 assert.ok(Math.abs(p.renderPosition.clone().sub(hanging).dot(out))<.003&&p.alignNormal.angleTo(up)<.015,
   'position and tilt start smoothly along a diagonal crossing');
 p.restoreRenderPose();
 for(let f=0;f<180&&!p.grounded;f++)step(makeInput());
 assert.ok(p.grounded&&p.freeSkate&&!p.isBailing&&p.groundHit?.mesh===far,'the rider must land on the receiving transition');
 console.log('PASS rotated mesh spine release, far-side landing and bare-wall rejection');
},{levelEntry:{id:'authored-lip-test',name:'Authored lip test',data:{v:1,name:'Authored lip test',spawn:[0,.1,0],skatepark:true,killY:-20,components:[{t:'gate',p:[0,-1000,0]}]}}});
