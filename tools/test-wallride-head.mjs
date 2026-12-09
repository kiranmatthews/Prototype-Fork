// A wall ride is travelled looking where it goes. Whichever wall it is (to his
// left or his right, running away from the camera, toward it or across the
// screen), in either stance, with the native rig alone or under the gameplay
// animation scheme, the rider's head is turned along the wall the way he is
// travelling, his chest stays into the wall, and the look comes round over a
// few frames instead of arriving in one.
import assert from 'node:assert/strict';
import {withSkateRuntime,makeInput} from './jungle-cup-harness.mjs';

const WALLS=[
  // [wall normal, name]: the wall's face points along the normal, the ride runs across it
  [[1,0,0],'a wall along the lane, facing +X'],[[-1,0,0],'a wall along the lane, facing -X'],
  [[0,0,1],'a wall across the lane, facing the camera'],[[0,0,-1],'a wall across the lane, facing away'],
];
const deg=radians=>radians*180/Math.PI;

async function run(animationScheme){
  let cases=0,worst=1,sharpest=0;
  await withSkateRuntime(async({player:p,Level,THREE,CONST})=>{
    const v=(...xyz)=>new THREE.Vector3(...xyz);
    const level=new Level(new THREE.Scene(),{id:'wall-head-test',name:'Wall head',data:{v:1,name:'Wall head',spawn:[0,4,0],killY:-30,
      components:[{t:'platform',p:[0,-.5,0],s:[1000,1,1000]},{t:'gate',p:[0,0,-450]}]}});
    const head=p.animationRig.jointsById.get('head').node;
    const facing=node=>{node.updateWorldMatrix(true,false);const e=node.matrixWorld.elements;return v(e[8],0,e[10]).normalize();};
    for(const [n,name] of WALLS)for(const way of [1,-1])for(const stance of [1,-1]){
      const normal=v(...n),tangent=v(-normal.z,0,normal.x).multiplyScalar(way);
      const box=normal.x?new THREE.Box3(v(-.1,0,-60),v(.1,20,60)):new THREE.Box3(v(-60,0,-.1),v(60,20,.1));
      const position=normal.clone().multiplyScalar(.1+Math.abs(normal.x)*CONST.playerHalf.x+Math.abs(normal.z)*CONST.playerHalf.z-.03);position.y=4;
      p.respawn(level,true,true,{position,heading:tangent});
      p.freeSkate=p.airFromSkate=true;p.state='air';p.grounded=false;p.skateMountT=-1;p.sidePose=p.deckPose=p.skatePose=1;p.stance=stance;
      p.wallCoolT=0;p.wallrideLatched=false;p.vertAir=false;p.wallriding=false;p.wallridePose=0;
      p.speed=12;p.vVel=4;p.axisF.copy(tangent);p.axisL.set(p.axisF.z,0,-p.axisF.x);
      // He comes to the wall chest on, as a wall ride is caught.
      const worldYaw=Math.atan2(-normal.x,-normal.z);
      p.visualYaw=worldYaw-Math.PI-stance*Math.PI/2;
      p.group.position.copy(position);p.group.rotation.set(0,Math.PI,0);p.bodyGroup.rotation.set(0,worldYaw-Math.PI,0);p.riderG.rotation.set(0,0,0);
      p.rawInput=makeInput({grindHeld:true});
      const label=`${animationScheme??'native rig'}: ${name}, travelling ${way>0?'one way':'the other'}, stance ${stance}`;
      assert.equal(p.tryWallride(box,level),true,`${label}: the wall ride is caught`);
      p.wallBox=box;
      let before=null,most=0;
      for(let frame=0;frame<30;frame++){
        p.step(1/60,makeInput(),level);
        assert.equal(p.wallriding,true,`${label}: the wall ride holds`);
        const look=facing(head);
        if(before)most=Math.max(most,deg(before.angleTo(look)));
        before=look;
      }
      const travel=v(p.axisF.x,0,p.axisF.z).normalize(),look=facing(head),chest=facing(p.riderG);
      const along=look.dot(travel);
      if(process.env.WALL_HEAD_REPORT){console.log(label,'| head off travel',deg(Math.acos(Math.max(-1,Math.min(1,along)))).toFixed(0),'| chest into wall',(-chest.dot(p.wallNormal)).toFixed(2),'| sharpest',most.toFixed(1));cases++;continue;}
      assert.ok(along>.5,`${label}: his head is turned the way he travels along the wall (${deg(Math.acos(Math.max(-1,Math.min(1,along)))).toFixed(0)} degrees off it)`);
      assert.ok(-chest.dot(p.wallNormal)>.9,`${label}: his chest stays into the wall`);
      assert.ok(most<25,`${label}: the look comes round over frames, never in one (${most.toFixed(1)} degrees in a frame)`);
      worst=Math.min(worst,along);sharpest=Math.max(sharpest,most);cases++;
    }
    level.dispose();
  },animationScheme?{animationScheme}:{});
  return {cases,worst,sharpest};
}

for(const scheme of [undefined,'D']){
  const {cases,worst,sharpest}=await run(scheme);
  console.log(`PASS ${scheme??'native rig'}: ${cases} wall rides (four walls, both ways along each, both stances): head within ${deg(Math.acos(worst)).toFixed(0)} degrees of travel at worst, turning at most ${sharpest.toFixed(1)} degrees in a frame.`);
}
