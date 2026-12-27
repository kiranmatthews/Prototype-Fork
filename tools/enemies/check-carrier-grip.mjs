// node tools/enemies/check-carrier-grip.mjs
import assert from 'node:assert/strict';
import * as T from 'three';
import { withEnemyModules } from './role-harness.mjs';

await withEnemyModules(async server=>{
  const {createEnemyVisual}=await server.ssrLoadModule('/src/enemies/runtime.ts');
  const {CARRIER,carryBox,holdsBox,newCarrier,stepCarrier}=await server.ssrLoadModule('/src/enemies/carrier.ts');
  const {CRATE_SIZE}=await server.ssrLoadModule('/src/crateDimensions.ts');
  const half=CRATE_SIZE/2,dt=1/60;
  let contacts=0,maxError=0,maxStep=0;
  for(const axis of ['x','z']){
    const visual=createEnemyVisual('carrier'), {group,joints,skeleton}=visual;
    const bind=skeleton.bones.map(b=>b.matrix.clone());
    const mesh=group.getObjectByName('Proxy'), {skinIndex}=mesh.geometry.attributes;
    const cargo={mesh:new T.Group(),box:new T.Box3(),alive:true,held:true};
    const e={group,cargo,axis,baseY:3.75,dir:1,speed:2,state:'patrol',stateT:0,x0:-2,x1:2,bot:newCarrier([-20,20])};
    const stage=new T.Group(),player=new T.Vector3();
    stage.position.set(18,5,-120);
    stage.rotation.y=.73;
    stage.add(group,cargo.mesh);
    group.position.y=e.baseY;
    const arms=['Left','Right'].map(side=>{
      const hand=joints[side+'Hand'],sign=side==='Left'?1:-1;
      const palm=[],forearm=[];
      for(let i=0;i<skinIndex.count;i++){
        const bone=skeleton.bones[skinIndex.getX(i)];
        if(bone===hand)palm.push(i);
        if(bone===joints[side+'Elbow'])forearm.push(i);
      }
      return {hand,palm,forearm,sign,last:new T.Vector3()};
    });
    const states=new Set(),toCrate=new T.Matrix4(),toBody=new T.Matrix4(),p=new T.Vector3();
    for(let n=0;n<=390;n++){
      // Patrol through both ends, ignite the fuse and turn at chase speed,
      // brace under the load, then break the shield at maximum shove speed.
      if(n===250)cargo.fuse=1;
      if(n===292)e.speed=0;
      if(n===340)cargo.alive=false;
      player[axis]=n<250?0:n<273?-9:n<340?9:10;
      const before=group.position[axis];
      stepCarrier(e,n?dt:0,player);
      carryBox(e,!n);
      states.add(e.state==='turn'?e.bot.turn:e.state);
      const holding=holdsBox(e),speed=Math.abs(group.position[axis]-before)/dt;
      assert.equal(holding,n<340,'cargo changed before the scripted break');
      const warning=n>292&&n<340?Math.sin(Math.PI*(n-292)/48):0;
      visual.update(n?dt:0,{time:n*dt,state:e.state,stateTime:e.stateT,holding,speed,warning,verticalVelocity:0});
      stage.updateMatrixWorld(true);
      toCrate.copy(cargo.mesh.matrixWorld).invert().multiply(mesh.matrixWorld);
      toBody.copy(group.matrixWorld).invert();
      for(const {hand,palm,forearm,sign,last} of arms){
        if(holding){
          // Measure the actual skin against the rotating side face. A wrist
          // can be in the right place while a visible palm still misses.
          let nearest=Infinity,error=Infinity;
          for(const i of palm){
            mesh.getVertexPosition(i,p).applyMatrix4(toCrate);
            nearest=Math.min(nearest,sign*p.x-half);
            error=Math.min(error,Math.hypot(sign*p.x-half,p.y,p.z+half/2));
          }
          for(const i of forearm){
            mesh.getVertexPosition(i,p).applyMatrix4(toCrate);
            if(Math.abs(p.y)<half&&Math.abs(p.z)<half)nearest=Math.min(nearest,sign*p.x-half);
          }
          assert.ok(nearest>=-1e-5&&error<1e-5,`${axis} ${n} ${hand.name} gap ${nearest}, error ${error}`);
          maxError=Math.max(maxError,error);
          contacts++;
        }
        p.setFromMatrixPosition(hand.matrixWorld).applyMatrix4(toBody);
        if(e.state==='reel'){
          const step=p.distanceTo(last);
          assert.ok(step<(e.stateT===0 ? .03 : .1),`${hand.name} release jump ${step}`);
          if(e.stateT>=CARRIER.shove)assert.ok(p.z<.22,'grip persisted after shove');
          maxStep=Math.max(maxStep,step);
        }
        last.copy(p);
      }
    }
    assert.deepEqual(states,new Set(['patrol',CARRIER.turn,'chase',CARRIER.spinRound,'reel']));
    assert.equal(e.bot.push,CARRIER.most);
    visual.reset();
    stage.updateMatrixWorld(true);
    skeleton.bones.forEach((b,i)=>assert.ok(b.matrix.elements.every((v,k)=>Math.abs(v-bind[i].elements[k])<1e-6),b.name+' bind reset'));
    visual.dispose();
  }
  console.log(`PASS ${contacts} carrier palm contacts, maximum error ${maxError.toExponential(2)} m, maximum release step ${maxStep.toFixed(3)} m`);
});
