// node tools/enemies/check-sightlines.mjs
import assert from 'node:assert/strict';
import {withSkateRuntime,makeInput} from '../jungle-cup-harness.mjs';
import {createCourseCameraHarness} from '../course-camera-harness.mjs';

const data={v:1,name:'Incoming shots',spawn:[0,.4,-8],killY:-12,components:[
  {t:'platform',p:[0,-.5,0],s:[140,1,80]},
  {t:'platform',p:[0,.15,-8],s:[7,.3,7]},
  {t:'enemy',foe:'sentry',p:[0,0,0],omni:true,yaw:180},
  {t:'enemy',foe:'disc',p:[-50,0,0]},
  {t:'enemy',foe:'seeker',p:[50,0,0]},
  {t:'enemy',foe:'dropper',p:[30,0,20]},
  {t:'gate',p:[0,0,-36]},
]};

await withSkateRuntime(async runtime=>{
  const {level:l,player:p,server,THREE:T,CONST}=runtime;
  const [gun,disc,ring,dropper]=l.enemies,dt=CONST.fixedStep;
  const {CameraPortraitFraming}=await server.ssrLoadModule('/src/cameraPortraitFraming.ts');
  const portrait=new CameraPortraitFraming(),rig=await createCourseCameraHarness({...runtime,l,p},16/9);
  const {camera}=rig,ray=new T.Raycaster();
  const marks=e=>(e.signal.bearings??[]).filter(b=>b.mesh.visible);
  const frame=()=>{
    p.step(dt,makeInput(),l);
    l.update(dt);
    p.flushLevelCrateRewards(l);
    p.commitRenderStep(l);
    p.collapseRenderInterpolation();
    rig.step(dt);
    camera.updateMatrixWorld(true);
    p.group.updateMatrixWorld(true);
    p.camDir.copy(rig.heading);
  };
  function until(predicate){
    for(let i=0;i<240;i++){frame();if(predicate())return;}
    assert.fail('missing shot or warning');
  }
  const inside=point=>point.clone().project(camera).toArray().every(x=>Math.abs(x)<1);
  function checkVisible(mark){
    assert.ok(mark.material.depthTest&&!mark.material.depthWrite);
    const pos=mark.geometry.getAttribute('position');
    mark.updateMatrixWorld(true);
    for(const aspect of [16/9,390/844]){
      camera.aspect=aspect;
      camera.updateProjectionMatrix();
      portrait.apply(camera,true);
      const sides=new Set();
      for(let i=0;i<pos.count;i++){
        const at=new T.Vector3().fromBufferAttribute(pos,i).applyMatrix4(mark.matrixWorld);
        assert.ok(inside(at),'no cropped bearing tips at '+aspect);
        ray.set(camera.position,at.clone().sub(camera.position).normalize());
        ray.far=at.distanceTo(camera.position);
        if(!ray.intersectObjects([...l.groundMeshes,p.meshyHead.mesh],false).length)
          sides.add(Math.sign(pos.getX(i)));
      }
      assert.equal(sides.size,2,'both sides of the bearing must be visible at '+aspect);
      portrait.restore(camera);
    }
    camera.aspect=16/9;
    camera.updateProjectionMatrix();
  }
  // The post is behind the camera. The nearby deck is a step higher than
  // the base of the gun. The sight and the incoming round must both read.
  until(()=>gun.mind.locked);
  // The viewer stands the actual rider on its grid. Compare visible vertices
  // with this settled gameplay frame, allowing for the breath between keys.
  const {createBonemanReference}=await server.ssrLoadModule('/src/enemies/bonemanReference.ts');
  const {CharacterInteractionBounds}=await server.ssrLoadModule('/src/character/interactionBounds.ts');
  const {characterProportionSettings}=await server.ssrLoadModule('/src/character/settings.ts');
  const {skateboardSettings}=await server.ssrLoadModule('/src/skateboard/settings.ts');
  const subscriptions=()=>[characterProportionSettings.listeners.size,skateboardSettings.listeners.size];
  const start=subscriptions(),measure=new CharacterInteractionBounds(),bounds=new T.Box3();
  assert.ok(measure.measureRelative(p.riderG,p.group,bounds));
  const live=bounds.getSize(new T.Vector3()),model=await createBonemanReference();
  assert.ok(measure.measureRelative(model.group,null,bounds));
  assert.ok(!model.group.getObjectByName('board')&&Math.abs(bounds.min.y)<1e-5);
  assert.ok(Math.abs(model.height-bounds.max.y)<1e-5&&Math.abs(model.width-(bounds.max.x-bounds.min.x))<1e-5);
  assert.ok(Math.abs(model.height/live.y-1)<.04&&Math.abs(model.width/live.x-1)<.10);
  const stage=new T.Scene();
  stage.add(model.group);
  model.dispose();
  assert.ok(!stage.children.length);
  assert.deepEqual(subscriptions(),start,'no persistent settings listeners in the viewer');
  assert.ok(!inside(gun.group.position.clone().setY(gun.box.max.y)));
  const stripe=gun.signal.mesh,points=stripe.geometry.attributes.position;
  assert.ok(stripe.visible&&Array.from({length:stripe.geometry.drawRange.count},(_,i)=>
    points.getY(i)+stripe.position.y).some(y=>y>p.pos.y),'stripe meets higher deck');
  checkVisible(marks(gun)[0].mesh);
  until(()=>l.projectiles.length);
  const [shot]=l.projectiles;
  assert.ok(!inside(shot.mesh.position)&&!stripe.visible);
  checkVisible(marks(gun)[0].mesh);
  // Shield the last half metre of travel, beyond the marker itself.
  l.walls.push(new T.Box3(new T.Vector3(-2,0,-7.48),new T.Vector3(2,3,-7.43)));
  frame();
  assert.ok(l.projectiles.length&&!marks(gun).length,'no cue behind close cover');
  l.walls.pop();
  frame();
  assert.equal(marks(gun).length,1,'cue returns when a path opens');
  const wall=new T.Box3(new T.Vector3(-2,0,-4),new T.Vector3(2,3,-3.95));
  l.walls.push(wall);
  frame();
  assert.ok(l.projectiles.length&&!marks(gun).length,'no forecast through new cover');
  until(()=>!l.projectiles.length);
  l.walls.pop();
  assert.equal(marks(gun).length,0);
  // The close view from the front and a quarter turn around the post.
  // Withdraw the warning as soon as cover enters the locked line.
  for(const [x,z] of [[0,10],[-10,0]]){
    p.respawn(l,true,false,{position:new T.Vector3(x,.1,z),heading:new T.Vector3(0,0,-1)});
    until(()=>gun.mind.locked);
    checkVisible(marks(gun)[0].mesh);
    l.walls.push(new T.Box3().setFromCenterAndSize(new T.Vector3(x/2,1,z/2),new T.Vector3(1,2,1)));
    frame();
    assert.ok(!marks(gun).length&&!gun.signal.visible);
    l.walls.pop();
  }

  // Direct fire may have more than one orb in play. A dodge cannot drag
  // either guide sideways. A reset, removal or parry clears only its own.
  const shoot=(owner,x,z)=>{
    const from=owner.group.position.clone().setY(.7);
    l.spawnProjectile(owner,from,new T.Vector3(x,.7,z));
    l.updateProjectiles(dt);
    return l.projectiles.at(-1);
  };
  l.playerPos.set(2,0,10);
  const a=shoot(gun,0,10), b=shoot(gun,2,10);
  assert.equal(marks(gun).length,2);
  for(const {mesh,shot} of marks(gun)){
    const line=mesh.position.clone().sub(shot.mesh.position);
    assert.ok(line.dot(shot.vel)>=0&&line.cross(shot.vel).length()<1e-6);
  }
  l.popProjectile(l.projectiles.indexOf(a));
  assert.deepEqual(marks(gun).map(m=>m.shot),[b]);
  l.killEnemy(gun);
  assert.ok(!marks(gun).length&&!l.projectiles.length);
  for(const owner of [disc,ring]){
    l.playerPos.set(owner.group.position.x,0,10);
    const wheel=shoot(owner,l.playerPos.x,10);
    assert.equal(marks(owner).length,1);
    if(owner===ring)assert.ok(marks(owner)[0].mesh.position.equals(wheel.mesh.position));
    l.parryProjectile(0);
    assert.equal(marks(owner).length,0);
    l.updateProjectiles(dt);
    assert.equal(marks(owner).length,0,'return is safe');
    l.clearProjectiles();
  }
  p.respawn(l,true);
  until(()=>gun.mind.locked);
  p.respawn(l,true);
  assert.ok(!gun.signal.visible&&!marks(gun).length);
  // Size review runs before rendering. The falling shoe translates the rig
  // and the landing compresses its joints independently on successive ticks.
  const {posedSkinBounds}=await server.ssrLoadModule('/src/enemies/reviewScale.ts');
  const skin=dropper.group.getObjectByName('Proxy'),rendered=new T.Box3();
  l.playerPos.copy(dropper.homePosition);
  let landed=false;
  for(let n=0;n<5/dt;n++){
    l.update(dt);
    posedSkinBounds(skin,bounds);
    dropper.group.updateMatrixWorld(true);
    rendered.setFromObject(skin,true);
    assert.ok(bounds.equals(rendered),'posed skin differs from rendered '+dropper.state+' at tick '+n);
    if(dropper.state==='grounded')landed=true;
    if(landed&&dropper.state==='raised')break;
  }
  assert.ok(landed&&dropper.state==='raised','measured a full moving cycle');
  console.log('PASS moving rig and posed skin bounds before rendering');
  console.log('PASS direct, return and guided shot bearings, raised deck, rear camera, touch, cover and cancellation');
},{levelEntry:{id:'check-sightlines',name:data.name,data},animationScheme:'D'});
