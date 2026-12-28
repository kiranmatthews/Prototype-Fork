import assert from 'node:assert/strict';
export function checkRig(kind,{createRig,createEnemyVisual,T}){
  const rest=createRig(kind);
  assert.ok(rest.mesh.isSkinnedMesh);
  const {skeleton,geometry}=rest.mesh;
  const {skinIndex,skinWeight}=geometry.attributes;
  for(const {ankle} of rest.legs){
    const sole=ankle.getWorldPosition(new T.Vector3()).y-rest.ankleY;
    assert.ok(Math.abs(sole)<1e-6,kind+' flat bind foot');
  }
  if(rest.joints.LeftWrist){
    const hand=rest.joints.LeftWrist.getWorldPosition(new T.Vector3());
    assert.ok(hand.x>rest.w/2,kind+' hand clears torso in bind pose');
  }
  assert.ok(geometry.index.count/3<=30000);
  assert.equal(new Set(skeleton.bones.map(b=>b.name)).size,skeleton.bones.length);
  for(const b of skeleton.bones)assert.ok(b.scale.distanceTo(new T.Vector3(1,1,1))<1e-6,
    kind+' '+b.name+' needs unit bind scale for skinning');
  for(let i=0;i<skinIndex.count;i++){
    const w=skinWeight.getX(i),second=skinWeight.getY(i);
    assert.ok(Math.abs(w+second-1)<1e-6&&w>=0&&second>=0);
    if(kind!=='carrier')assert.equal(w,1);
    if(second)assert.ok(skinIndex.getY(i)<skeleton.bones.length);
    assert.ok(skinIndex.getX(i)<skeleton.bones.length);
  }
  const vis=createEnemyVisual(kind);
  if(kind==='carrier'){
    assert.ok(rest.joints.trackL&&rest.joints.trackR&&rest.joints.handL&&rest.joints.lug17);
    for(const b of skeleton.bones.slice(1))assert.ok(vis.joints[b.name],b.name+' missing from tracked bot');
  }else assert.deepEqual(vis.skeleton.bones.map(b=>b.name),skeleton.bones.map(b=>b.name));
  const foot=new T.Vector3(), prev=new T.Vector3();
  let planted=false,contacts=0;
  // Side-step and leap rigs plan their own world-space root curves. Exercise
  // their grounded holds here. Their live curves are sampled in role tests.
  const speed=['intercept','pounce','sideswipe','orbit'].includes(kind)?0:kind==='runner'?6.4:1;
  const state=kind==='runner'?'sprint':speed?'patrol':'watch';
  for(let i=0;i<100;i++){
    vis.group.position.z=i*speed/60;
    vis.update(1/60,{time:i/60,state,stateTime:i/60,speed,verticalVelocity:0});
    vis.group.updateMatrixWorld(true);
    for(const b of vis.skeleton.bones)assert.ok(b.matrixWorld.elements.every(Number.isFinite));
    assert.equal(vis.group.scale.x,1);
    const joint=vis.joints.LeftAnkle??vis.joints.FrontLeftAnkle;
    if(!joint)continue;
    joint.getWorldPosition(foot);
    if(planted&&vis.planted[joint.name]){
      contacts++;
      assert.ok(foot.distanceTo(prev)<.002,kind+' foot slipped '+foot.distanceTo(prev));
    }
    planted=vis.planted[joint.name];prev.copy(foot);
  }
  if(rest.legs.length)assert.ok(contacts>15,kind+' planted stance');
  // Reset must produce the exact same pose as spawning a fresh rig. In
  // particular a decomposed 180° yaw can invert a child on the next pitch.
  const fresh=createEnemyVisual(kind);
  const frame={time:0,state,stateTime:0,speed:0,verticalVelocity:0};
  vis.group.position.set(0,0,0);
  vis.reset();
  for(const obj of [fresh,vis]){
    obj.update(0,frame);
    obj.group.updateMatrixWorld(true);
  }
  // The carrier's expression timings are intentionally staggered per spawn.
  for(const bone of kind==='carrier'?skeleton.bones.slice(1).map(b=>fresh.joints[b.name]):fresh.skeleton.bones){
    const actual=vis.joints[bone.name].matrixWorld.elements;
    const error=Math.max(...bone.matrixWorld.elements.map((x,i)=>Math.abs(x-actual[i])));
    assert.ok(error<1e-5,kind+' retry changed '+bone.name+' by '+error);
  }
  fresh.dispose();vis.dispose();
  skeleton.dispose();geometry.dispose();rest.mesh.material.dispose();
}
