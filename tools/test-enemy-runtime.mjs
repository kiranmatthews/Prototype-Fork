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
  for(let i=0;i<skinIndex.count;i++){
    assert.equal(skinWeight.getX(i),1);
    assert.ok(skinIndex.getX(i)<skeleton.bones.length);
  }
  const vis=createEnemyVisual(kind);
  assert.deepEqual(vis.skeleton.bones.map(b=>b.name),skeleton.bones.map(b=>b.name));
  const foot=new T.Vector3(), prev=new T.Vector3();
  let planted=false,contacts=0;
  for(let i=0;i<100;i++){
    vis.group.position.z=i/60;
    vis.update(1/60,{time:i/60,state:'patrol',stateTime:i/60,speed:1,verticalVelocity:0});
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
  vis.reset();vis.dispose();
  skeleton.dispose();geometry.dispose();rest.mesh.material.dispose();
}
