import assert from 'node:assert/strict';
import {withSkateRuntime,makeInput} from './jungle-cup-harness.mjs';

await withSkateRuntime(async({player:p,Level,THREE,CONST})=>{
  const v=(...xyz)=>new THREE.Vector3(...xyz);
  const level=new Level(new THREE.Scene(),{id:'wall-facing-test',name:'Wall facing',data:{v:1,name:'Wall facing',spawn:[0,4,0],killY:-30,
    components:[{t:'platform',p:[0,-.5,0],s:[1000,1,1000]},
      {t:'wallpath',p:[20,0,0],pts:[[0,-30],[8,0],[0,30]],w:.2,rise:20,curve:'spline'},
      {t:'gate',p:[0,0,-450]}]}});
  const surfaces=[];
  for(const axis of ['x','z'])for(const sign of [-1,1]){
    const normal=axis==='x'?v(sign,0,0):v(0,0,sign);
    const box=axis==='x'?new THREE.Box3(v(-.1,0,-60),v(.1,20,60)):new THREE.Box3(v(-60,0,-.1),v(60,20,.1));
    surfaces.push({name:`box ${axis}/${sign}`,normal,point:v(),box,thickness:.1});
  }
  const pathBox=level.walls.find(box=>level.wallPathForBox(box));
  const path=level.wallPathForBox(pathBox);
  for(const side of [-1,1]){
    const sample=level.wallPathSample(path,path.length*.45,side),normal=v(sample.nx,0,sample.nz),point=v(sample.x,0,sample.z);
    const boxes=level.walls.filter(box=>level.wallPathForBox(box)===path);
    const box=boxes.reduce((best,next)=>next.distanceToPoint(point)<best.distanceToPoint(point)?next:best);
    surfaces.push({name:`curved/${side}`,normal,point,box,thickness:path.halfThickness});
  }
  let attempts=0,accepted=0,frames=0;
  const emit=p.emitSparks.bind(p);
  let wallSparks=0;
  p.emitSparks=(count,colour,kick)=>{
    if (colour===0xffd0a0) wallSparks+=count;
    emit(count,colour,kick);
  };
  for(const surface of surfaces)for(const stance of [-1,1])for(const movement of ['forward','reverse','into','away','up','down'])for(const angle of [0,60,90,120,180])for(const jump of (angle<76 ? [false,true] : [false])){
    const n=surface.normal,tangent=v(-n.z,0,n.x);
    const velocity=movement==='forward'?tangent.clone().multiplyScalar(12):movement==='reverse'?tangent.clone().multiplyScalar(-12)
      :movement==='into'?n.clone().multiplyScalar(-12):movement==='away'?n.clone().multiplyScalar(12):v(0,movement==='up'?9:-9,0);
    const position=surface.point.clone().addScaledVector(n,surface.thickness+Math.abs(n.x)*CONST.playerHalf.x+Math.abs(n.z)*CONST.playerHalf.z-.03);position.y=4;
    p.respawn(level,true,true,{position,heading:tangent});
    p.freeSkate=p.airFromSkate=true;p.state='air';p.grounded=false;p.skateMountT=-1;p.sidePose=p.deckPose=p.skatePose=1;p.stance=stance;
    p.wallCoolT=0;p.wallrideLatched=false;p.vertAir=false;p.wallriding=false;p.wallridePose=0;
    p.speed=Math.hypot(velocity.x,velocity.z);p.vVel=velocity.y;
    p.axisF.copy(p.speed>0?v(velocity.x,0,velocity.z).normalize():tangent);p.axisL.set(p.axisF.z,0,-p.axisF.x);
    const face=n.clone().negate().applyAxisAngle(v(0,1,0),angle*Math.PI/180),worldYaw=Math.atan2(face.x,face.z);
    p.visualYaw=worldYaw-Math.PI-stance*Math.PI/2;
    p.group.position.copy(position);p.group.rotation.set(0,Math.PI,0);p.bodyGroup.rotation.set(0,worldYaw-Math.PI,0);p.riderG.rotation.set(0,0,0);
    // Looking back over a shoulder does not turn the torso into a valid catch.
    p.headM.rotation.y=Math.PI;
    p.rawInput=makeInput({grindHeld:true});
    const result=p.tryWallride(surface.box,level),expected=angle<76;attempts++;
    assert.equal(result,expected,`${surface.name}, stance ${stance}, ${movement}, facing ${angle}°`);
    if(!result)continue;
    accepted++;
    if(!p.wallPath){p.wallBox=surface.box;}
    for(let frame=0;frame<20;frame++){
      p.step(1/60,makeInput({jumpHeld:jump}),level);frames++;
      assert.equal(p.wallriding,true,'a valid direction lost its wallride');
      const f=p.riderG.getWorldDirection(v()),horizontal=Math.hypot(f.x,f.z);
      assert.ok(-(f.x*p.wallNormal.x+f.z*p.wallNormal.z)/horizontal>.9,'torso turned its back to the wall while riding');
      if(frame>=12) {
        const normal=p.wallNormal;
        const skin=Math.abs(normal.x)*CONST.playerHalf.x+Math.abs(normal.z)*CONST.playerHalf.z+.05;
        const gap=p.boardG.getWorldPosition(v()).sub(p.pos).dot(normal)+skin;
        assert.ok(Math.abs(gap)<.002,`${surface.name}: deck offset from wall by ${gap} m`);
      }
      if(frame>=16 && (movement==='up'||movement==='down')){
        const gaze=p.headLookSocket.getWorldDirection(v());
        assert.ok(gaze.dot(p.wallNormal)<-.75 && gaze.y*p.vVel>0,'a vertical wall ride looked down a fictitious tangent');
      }
    }
    if (jump) {
      p.stepWallride(1/60,makeInput({jumpReleased:true}),level);
      assert.ok(!p.wallriding && p.state==='air' && p.vVel>0,'jump did not release the ride');
      continue;
    }
    p.riderG.rotateY(Math.PI);
    p.stepWallride(1/60,makeInput(),level);
    assert.equal(p.wallriding,false,'a back-to-wall pose retained the wallride');
  }
  assert.equal(wallSparks,0,'wall ride emitted sparks on entry, traversal or jump');
  level.dispose();
  // A box wall that only holds the course together (`containment`) stops him like any other, and cannot be ridden.
  for(const containment of [false,true]){
    const lane=new Level(new THREE.Scene(),{id:'wall-boundary-test',name:'Boundary',data:{v:1,name:'Boundary',spawn:[0,4,0],killY:-30,
      components:[{t:'platform',p:[0,-.5,0],s:[1000,1,1000]},{t:'wall',p:[0,0,-1],s:[120,30,.6],invisible:true,...(containment?{containment}:{})},{t:'gate',p:[0,0,-450]}]}});
    let rode=0,deepest=Infinity;
    p.respawn(lane,true,true,{position:v(-20,9,.2),heading:v(1,0,0)});
    p.freeSkate=p.airFromSkate=true;p.state='air';p.grounded=false;p.skateMountT=-1;p.sidePose=p.deckPose=p.skatePose=1;p.stance=1;p.wallCoolT=0;p.wallrideLatched=p.vertAir=false;
    p.axisF.set(1,0,0);p.axisL.set(0,0,-1);p.speed=12;p.vVel=0;p.group.position.copy(p.pos);
    for(let frame=0;frame<40;frame++){
      p.pos.z-=.08; // (pushed at it all the way)
      p.step(1/60,makeInput({grindHeld:true}),lane);rode+=p.wallriding;deepest=Math.min(deepest,p.pos.z);
    }
    assert.equal(rode>0,!containment,`an unseen ${containment?'boundary was ridden':'wall was not ridden'}`);
    assert.ok(deepest>-.7+CONST.playerHalf.z-.09,`${containment?'a boundary':'the wall'} let him in to z ${deepest.toFixed(2)}`);
    lane.dispose();
  }
  // He rides the face he has met. Run at the end of a block whose sides are nearer to each other than its ends, he used to be
  // set down on its side, metres away. In a side view (its line runs along x) no face across the line is ridden at all.
  for(const [what,size,line,rides,face='x',z=-.3] of [
    ['the end of a thick block',[12,30,8],false,true],['the side of a thick block',[8,30,12],false,true],['the end of a thick block, a hand from its corner',[12,30,8],false,true,'x',-3.9],
    ['the end of a thin wall',[12,30,1],false,true,'z'],['the end of a thick block across a side view',[12,30,8],true,false],['the side of a thick block across a side view',[8,30,12],true,false],
    ['a wall along a side view',[12,30,1],true,true,'z']]) {
    const course=new Level(new THREE.Scene(),{id:'wall-met-test',name:'Met',data:{v:1,name:'Met',spawn:[0,4,-60],killY:-30,
      components:[{t:'platform',p:[0,-.5,0],s:[1000,1,1000]},{t:'wall',p:[0,0,0],s:size},...(line?[{t:'zone',p:[0,0,0],s:[400,1,40],dir:'E',sideOn:true}]:[]),{t:'gate',p:[0,0,-450]}]}});
    const box=course.walls.find(w=>w.max.y>20&&w.min.x<-1&&w.max.x>1);
    assert.ok(box,'the block has no collider');
    p.respawn(course,true,true,{position:v(-size[0]/2-CONST.playerHalf.x+.2,9,z),heading:v(1,0,0)});
    p.freeSkate=p.airFromSkate=true;p.state='air';p.grounded=false;p.skateMountT=-1;p.sidePose=p.deckPose=p.skatePose=1;p.stance=1;p.wallCoolT=0;p.wallrideLatched=p.vertAir=p.wallriding=false;
    p.axisF.set(1,0,0);p.axisL.set(0,0,-1);p.speed=20;p.vVel=0;p.group.position.copy(p.pos);
    // (his chest is turned to the face he would be put on)
    const yaw=face==='z'?0:Math.PI/2;p.group.rotation.set(0,Math.PI,0);p.bodyGroup.rotation.set(0,yaw-Math.PI,0);p.riderG.rotation.set(0,0,0);p.rawInput=makeInput({grindHeld:true});
    const from=p.pos.clone(),rode=p.tryWallride(box,course),moved=from.distanceTo(p.pos);
    assert.equal(rode,rides,`${what} was ${rode?'':'not '}ridden`);
    assert.ok(moved<1.2,`${what}: he was set down ${moved.toFixed(2)} m away`);
    if(rode)assert.ok(Math.abs(p.wallNormal[face])>.99,`${what}: he rides another face`);
    course.dispose();
  }
  // A long wall made of a row of blocks, each deeper than it is long: wherever he flies at it he rides along the wall, and is never set into the next block.
  {
    const row=new Level(new THREE.Scene(),{id:'wall-row-test',name:'Row',data:{v:1,name:'Row',spawn:[6,.1,30],killY:-40,
      components:[{t:'platform',p:[0,-.5,0],s:[60,1,120]},...[0,1,2,3,4,5].map(i=>({t:'platform',p:[-4,5,-i*4.1],s:[8,10,4.1]})),{t:'gate',p:[6,0,-50]}]}});
    let flights=0,ridden=0;
    for(let z=-2;z>=-20;z-=.5)for(const way of [-1,1]){
      const heading=v(-Math.sin(.6),0,way*Math.cos(.6)),from=v(CONST.playerHalf.x+.9,2,z);let rode=false;flights++;
      p.respawn(row,true,true,{position:from.clone(),heading});
      p.freeSkate=p.airFromSkate=true;p.state='air';p.grounded=false;p.skateMountT=-1;p.sidePose=p.deckPose=p.skatePose=1;p.stance=1;p.wallCoolT=0;p.wallrideLatched=p.vertAir=p.wallriding=false;
      p.axisF.copy(heading);p.axisL.set(heading.z,0,-heading.x);p.speed=16;p.vVel=3;p.pos.copy(from);p.prevPos.copy(from);p.group.position.copy(from);
      for(let frame=0;frame<40;frame++){
        p.step(1/60,makeInput({grindHeld:true,grindPressed:frame===0}),row);
        if(p.wallriding){rode=true;assert.ok(Math.abs(p.wallNormal.x)>.99,`met at z ${z} he rides the seam between two blocks`);}
        assert.ok(p.pos.x>-.05||p.pos.z>2.05||p.pos.z<-22.55,`met at z ${z} he is set ${(-p.pos.x).toFixed(1)} m into the wall`);
      }
      ridden+=rode;
    }
    assert.ok(ridden>20,`only ${ridden} of ${flights} flights at the row of blocks became a ride`);row.dispose();
  }
  console.log(`PASS ${attempts} facing/direction cases, ${accepted} permitted entries and ${frames} native wallride frames; straight/curved walls, both sides/stances, head-on/reverse/vertical travel, back-facing rejection and continuation gate.`);
});
