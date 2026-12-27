// node tools/enemies/check-spring.mjs
import assert from 'node:assert/strict';
import * as T from 'three';
import { withEnemyModules } from './role-harness.mjs';

await withEnemyModules(async server=>{
  const {createEnemyVisual}=await server.ssrLoadModule('/src/enemies/runtime.ts');
  const {ENEMY_ROSTER}=await server.ssrLoadModule('/src/enemies/catalog.ts');
  const {EnemyMind,faceYaw}=await server.ssrLoadModule('/src/enemies/tactics.ts');
  const {crossesEnemyTop,updateCombatBoxes}=await server.ssrLoadModule('/src/enemies/combat.ts');
  const {size:[w,h],speed,range}=ENEMY_ROSTER.turtle,dt=1/60;
  const vis=createEnemyVisual('turtle'),{group,joints,skeleton}=vis;
  const proxy=group.getObjectByName('Proxy'),spring=group.getObjectByName('Spring');
  const base=spring.getObjectByName('SpringBase'),coil=spring.getObjectByName('SpringCoil');
  const deck=spring.getObjectByName('SpringDeck');
  const {skinIndex,position}=proxy.geometry.attributes;
  const rim=[],tips=[];
  for(let i=0;i<position.count;i++){
    if(skeleton.bones[skinIndex.getX(i)]===joints.Back&&Math.abs(position.getY(i)-h)<1e-5)rim.push(i);
    if(skeleton.bones[skinIndex.getX(i)]===joints.SpringPost&&Math.abs(position.getY(i)-h*.88)<1e-5)tips.push(i);
  }
  assert.ok(rim.length>10,'missing contact plate in the bind mesh');
  assert.ok(tips.length>20,'missing post tips');
  const e={kind:'turtle',state:'patrol',group,box:new T.Box3(),mind:new EnemyMind()};
  const p=new T.Vector3(),q=new T.Vector3(),bounds=new T.Box3();
  let maxError=0,frames=0;
  function pose(state,t,speed,step=dt){
    vis.update(step,{state,stateTime:t,time:t,speed,verticalVelocity:0,alert:1,lookYaw:1.2});
    group.updateMatrixWorld(true);
  }
  function catchEdge(box){
    const old=e.shell?box:e.mind.previousBox;
    p.set(old.max.x+.48,old.max.y+.3,old.max.z+.48);
    q.set(box.max.x+.48,box.max.y-.7,box.max.z+.48);
    assert.ok(crossesEnemyTop(e,p,q),'lost a two-centimetre diagonal toe catch');
    assert.ok(!crossesEnemyTop(e,q,p),'ascending through the plate counted as a catch');
  }
  for(const axis of ['x','z']){
    vis.reset();
    group.position.set(0,3.75,0);
    let dir=1,turns=0;
    for(let n=0;n<460;n++){
      const travel=n<30?0:speed;
      group.position[axis]+=dir*travel*dt;
      if(Math.abs(group.position[axis])>range){
        group.position[axis]=dir*range;dir*=-1;turns++;
      }
      faceYaw(e,axis==='x'?dir*Math.PI/2:dir>0?0:Math.PI,dt,8);
      pose('patrol',n*dt,travel);
      updateCombatBoxes(e);
      assert.ok(proxy.visible&&!spring.visible);
      bounds.makeEmpty();
      for(const i of rim){
        proxy.getVertexPosition(i,p).applyMatrix4(proxy.matrixWorld);
        maxError=Math.max(maxError,Math.abs(p.y-e.box.max.y));
        bounds.expandByPoint(p);
      }
      assert.ok(maxError<1e-5,'moving plate missed the landing plane');
      bounds.getSize(p);
      assert.ok(Math.min(p.x,p.z)>.96*w,'moving plate too narrow');
      for(const i of tips){
        proxy.getVertexPosition(i,p).applyMatrix4(proxy.matrixWorld);
        assert.ok(Math.abs(p.y-group.position.y-.88*h)<1e-5,'strut separated from deck');
      }
      p.set(0,-.22*h,0).applyMatrix4(joints.SpringPost.matrixWorld);
      q.set(0,.05*h,0).applyMatrix4(joints.Chest.matrixWorld);
      assert.ok(Math.abs(p.y-q.y)<1e-5,'strut separated from moving chest');
      frames++;
    }
    assert.ok(turns>=2);
    catchEdge(e.box);
  }

  // Conversion uses stateTime=1 until a repeat landing supplies bounceT.
  group.rotation.y=.57;
  pose('shell',1,0,0);
  assert.ok(spring.visible&&!proxy.visible);
  const box=new T.Box3().setFromCenterAndSize(new T.Vector3(0,.7,0),new T.Vector3(1.65,1.4,2)).applyMatrix4(group.matrixWorld);
  e.shell={box};
  bounds.setFromObject(spring);
  assert.ok(bounds.min.distanceTo(box.min)<1e-5&&bounds.max.distanceTo(box.max)<1e-5,'stationary shell footprint');
  catchEdge(box);
  const rest=deck.position.y,foot=base.matrixWorld.clone();
  const heights=[];
  for(let bounce=0;bounce<2;bounce++)for(let n=0;n<=36;n++){
    pose('shell',n*dt,0);
    assert.ok(base.matrixWorld.equals(foot),'base lifted off the floor');
    const dy=bounds.setFromObject(deck).max.y-box.max.y;
    assert.ok(Math.abs(dy-(deck.position.y-rest))<1e-5,'deck thickness changed');
    const head=coil.position.y+(rest-coil.position.y)*coil.scale.y;
    assert.ok(Math.abs(deck.position.y-head)<1e-5,'coil disconnected from deck');
    if(n>=27)assert.ok(Math.abs(dy)<1e-5&&coil.scale.y===1,'spring failed to settle');
    if(!bounce)heights.push(dy);
    else assert.equal(dy,heights[n],'repeat bounce changed');
  }
  assert.ok(heights[6]<-.18&&heights[15]>.10&&heights[21]<-.02,'missing compression, release or catch');
  pose('shell',.1,0);
  vis.reset();
  assert.ok(proxy.visible&&!spring.visible&&deck.position.y===rest&&coil.scale.y===1,'stale bounce after reset');
  const meshes=[proxy,base,deck,coil];
  const triangles=meshes.reduce((n,m)=>n+m.geometry.index.count/3,0);
  assert.ok(triangles<=30000);
  vis.dispose();
  console.log(`PASS ${frames} moving spring poses, max error ${maxError.toExponential(2)} m, two 0.45 s rebounds, ${triangles} triangles`);
});
