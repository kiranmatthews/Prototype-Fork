// node tools/enemies/check-carrier-grip.mjs
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as T from 'three';
import {withEnemyModules} from './role-harness.mjs';

// Run the production GLB loaders locally. No pixels are needed for skinning
// or raycasts, but the crate loaders require a decoded texture handle.
globalThis.ProgressEvent??=class extends Event {
  constructor(type,init){super(type);Object.assign(this,init);}
};
const glb=async path=>'data:model/gltf-binary;base64,'+
  (await readFile(new URL('../../public/'+path,import.meta.url))).toString('base64');
async function cargoSurfaces(server,size){
  globalThis.self??=globalThis;
  globalThis.createImageBitmap??=async()=>({width:1,height:1,close(){}});
  const {prepareCrateSculpt,crateSculptGeometry}=await server.ssrLoadModule('/src/crateSculpt.ts');
  const {prepareCrateExplosives}=await server.ssrLoadModule('/src/crateExplosive.ts');
  const files=new Map();
  for(const name of ['wood-sculpt','wood-fracture','wood-brace','explosive-stick']){
    const path='props/crate-family/'+name+'.glb';
    files.set('/'+path,await glb(path));
  }
  T.DefaultLoadingManager.setURLModifier(url=>files.get(url)??url);
  try{
    const [,{geometry:tnt}]=await Promise.all([prepareCrateSculpt(),prepareCrateExplosives()]);
    return [crateSculptGeometry('wood'),crateSculptGeometry('bouncy'),tnt].map(geometry=>{
      const shell=new T.Mesh(geometry);
      shell.scale.setScalar(size);
      shell.updateMatrixWorld(true);
      return shell;
    });
  }finally{T.DefaultLoadingManager.setURLModifier();}
}

await withEnemyModules(async server=>{
  const {createCarrierVisual,CARGO_ALARM_HZ}=await server.ssrLoadModule('/src/enemies/carrierVisual.ts');
  const {CARRIER,carryBox,holdsBox,newCarrier,stepCarrier}=await server.ssrLoadModule('/src/enemies/carrier.ts');
  const {CRATE_SIZE}=await server.ssrLoadModule('/src/crateDimensions.ts');
  const half=CRATE_SIZE/2,dt=1/60;
  const url=await glb('skate/assets/GroundCargoBot-DSmrdwhB.glb');
  const [wood,arrow,tnt]=await cargoSurfaces(server,CRATE_SIZE);
  const ray=new T.Raycaster(),p=new T.Vector3(),face=new T.Box3();
  const toCrate=new T.Matrix4(),local=new T.Matrix4();
  const visible=bone=>bone.matrixWorld.determinant()>0;
  const at=(bone,index)=>bone.matrixWorld.elements[index];
  let contacts=0,maxError=0,triangles=0;
  for(const axis of ['x','z']){
    const visual=createCarrierVisual(url),{group,joints:j,skeleton}=visual;
    await visual.ready;
    const info=group.userData.enemyVisual;
    assert.equal(info.status,'ready',info.error);
    const mesh=group.getObjectByName('Enemy_carrier_Bot');
    assert.ok(mesh.isSkinnedMesh&&mesh.skeleton===skeleton&&info.meshes===1);
    const {skinIndex,skinWeight,rigidPart,position}=mesh.geometry.attributes;
    triangles=mesh.geometry.index.count/3;
    assert.ok(triangles<=30000);

    // The box fallback also has hands and rubber pads. Require the imported
    // track shells, cuffs, both halves of each claw and painted body panels.
    const vertices={};
    for(let i=0;i<position.count;i++){
      const bone=skeleton.bones[skinIndex.getX(i)];
      (vertices[bone.name]??=[]).push(i);
      assert.ok(Math.abs(skinWeight.getX(i)+skinWeight.getY(i)-1)<1e-6);
    }
    assert.ok(vertices.head.length>500&&vertices.chest.length>700);
    const arms=['L','R'].map((s,index)=>{
      const sign=index?-1:1;
      for(const part of ['track','cuff','thumb','finger'])assert.ok(vertices[part+s].length>=100,part+s);
      const pad=vertices['hand'+s].filter(i=>rigidPart.getX(i)===15&&sign*position.getX(i)<-.1);
      assert.ok(pad.length>=14);
      return {s,sign,pad,hub:j['hub'+s+'0'],lug:j['lug'+9*index],lastRoll:0,lastLug:new T.Vector3()};
    });

    const cargo={mesh:new T.Group(),box:new T.Box3(),alive:true,held:true};
    const e={group,cargo,axis,baseY:3.75,dir:1,speed:2,state:'patrol',stateT:0,x0:-2,x1:2,bot:newCarrier([-20,20])};
    const stage=new T.Group(),player=new T.Vector3();
    stage.position.set(18,5,-120);
    stage.rotation.y=.73;
    stage.add(group,cargo.mesh);
    group.position.y=e.baseY;
    stage.updateMatrixWorld(true);
    const clips=new Set(),turns=new Set(),bind=skeleton.bones.map(b=>b.matrixWorld.clone());
    let low=1,high=1,open=0,raised=0;
    for(let n=0;n<=525;n++){
      // Patrol through both ends. Light the fuse, reverse twice, then
      // break the load, skid, recover and hurry away with empty claws.
      if(n===250)cargo.fuse=1;
      if(n===325)e.speed=0;
      if(n===370)cargo.alive=false;
      if(n===417)e.speed=2;
      player[axis]=n<250?0:n<280?-9:n<370?9:10;
      const before=group.position[axis],yaw=group.rotation.y;
      stepCarrier(e,n?dt:0,player);
      carryBox(e,!n);
      const holding=holdsBox(e),speed=Math.abs(group.position[axis]-before)/dt;
      const burning=holding&&cargo.fuse!==undefined;
      assert.equal(holding,n<370);
      visual.update(n?dt:0,{time:n*dt,state:e.state,stateTime:e.stateT,holding,burning,speed,verticalVelocity:0});
      stage.updateMatrixWorld(true);
      clips.add(info.activeClip);
      if(e.state==='turn')turns.add(e.bot.turn);
      assert.ok(!visible(j.crate),'duplicate preview crate in play');
      const flash=burning&&(e.stateT*CARGO_ALARM_HZ)%1<.5;
      assert.equal(visible(j.alarm),flash);
      assert.equal(visible(j.bulbLit),flash);
      if(e.state==='reel'){
        const height=Math.hypot(at(j.chest,4),at(j.chest,5),at(j.chest,6));
        low=Math.min(low,height);high=Math.max(high,height);
      }
      toCrate.copy(cargo.mesh.matrixWorld).invert().multiply(mesh.matrixWorld);
      for(const arm of arms){
        const {s,sign,pad,hub,lug,lastLug}=arm;
        // Detached skin matrices live in bot space. Undo the track's lean
        // before measuring hub rotation and the lug travelling on the belt.
        const track=j['track'+s].matrixWorld;
        const delta=T.MathUtils.clamp(group.rotation.y-yaw,-20*dt,20*dt);
        const travel=e.state==='turn'?-sign*delta*.2285:e.state==='reel'?0:speed*dt;
        local.extractRotation(track).invert().multiply(hub.matrixWorld);
        const roll=Math.atan2(local.elements[6],local.elements[5]);
        const diff=roll-arm.lastRoll;
        assert.ok(Math.abs(Math.atan2(Math.sin(diff),Math.cos(diff))*.1675-travel)<1e-6,'hub '+s+' at '+n);
        arm.lastRoll=roll;
        p.setFromMatrixPosition(lug.matrixWorld).applyMatrix4(local.copy(track).invert());
        assert.ok(Math.abs(Math.hypot(p.y,Math.max(0,Math.abs(p.z)-.2))-.1735)<1e-6);
        if(n)assert.ok(Math.abs(p.distanceTo(lastLug)-Math.abs(travel))<.001,'lug '+s+' at '+n);
        lastLug.copy(p);

        const hand=j['hand'+s],finger=j['finger'+s],thumb=j['thumb'+s];
        // Both jaws must share a pivot and open equally about the palm.
        const pitch=bone=>{
          local.copy(hand.matrixWorld).invert().multiply(bone.matrixWorld);
          return Math.atan2(local.elements[6],local.elements[5]);
        };
        const grip=pitch(finger);
        assert.ok(Math.abs(grip+pitch(thumb))<1e-6);
        for(const i of [12,13,14]){
          assert.equal(at(finger,i),at(thumb,i));
          assert.equal(at(hand,i),at(j['cuff'+s],i));
        }
        if(!holding){
          if(e.state==='reel'){
            raised=Math.max(raised,at(hand,13));open=Math.max(open,grip);
          }
          continue;
        }
        assert.ok(Math.abs(grip-.1)<1e-6);
        // The pad seats 26 mm behind the nominal side face. Check its
        // actual skinned contact disc, including the move to the TNT strap.
        face.makeEmpty();
        for(const i of pad){
          mesh.getVertexPosition(i,p).applyMatrix4(toCrate);
          maxError=Math.max(maxError,Math.abs(sign*p.x-(half-.026)));
          face.expandByPoint(p);
        }
        assert.ok(maxError<1e-6,'palm slip '+s+' at '+n);
        face.getCenter(p);
        assert.ok(p.y>-.379&&p.y<-.206&&p.z>-.287&&p.z<-.184);
        if(n<250||n>=255){
          assert.ok(Math.abs(p.y-(burning?-.2074:-.3774))<.001);
          assert.ok(Math.abs(p.z-(burning?-.1852:-.2852))<.001);
        }
        contacts++;

        // At each grip height cast inward through the pad onto the real
        // shell. The unbraced arrow rail is recessed up to 15 mm more.
        if(axis==='x'&&[0,253,256].includes(n)){
          for(const shell of n?[tnt]:[wood,arrow,tnt]){
            let overlap=-Infinity;
            ray.ray.direction.set(-sign,0,0);
            for(const i of pad){
              mesh.getVertexPosition(i,p).applyMatrix4(toCrate);
              ray.ray.origin.copy(p).setX(sign);
              const hit=ray.intersectObject(shell)[0];
              if(hit)overlap=Math.max(overlap,sign*(hit.point.x-p.x));
            }
            assert.ok(overlap>=(shell===arrow?-.015:0)&&overlap<.06,'pad overlap '+overlap+' on '+s+' at '+n);
          }
        }
      }
    }
    assert.deepEqual(clips,new Set(['Carry','Turn','Panic','Reel','Dizzy','Empty hands','Hurry']));
    assert.deepEqual(turns,new Set([CARRIER.turn,CARRIER.spinRound]));
    assert.ok(low<.8&&high>1.1&&open>.5&&raised>1.8,'jammed release');
    assert.equal(e.bot.push,CARRIER.most);
    visual.reset();
    visual.update(0,{time:0,state:'patrol',stateTime:0,holding:true,burning:false,speed:0,verticalVelocity:0});
    skeleton.bones.forEach((b,i)=>assert.ok(b.matrixWorld.equals(bind[i]),b.name+' reset'));
    visual.dispose();
  }
  console.log('PASS '+triangles+' carrier triangles, '+contacts+' palm contacts, wood, arrow, TNT, turns, treads and recoil, '+
    maxError.toExponential(2)+' m pad drift');
});
