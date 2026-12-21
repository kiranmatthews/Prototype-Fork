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
      components:[{t:'platform',p:[0,-.5,0],s:[1000,1,1000]},
        {t:'wall',p:[100,0,0],s:[.2,50,100]},{t:'gate',p:[0,0,-450]}]}});
    const joint=id=>p.animationRig.jointsById.get(id).node;
    const head=p.headLookSocket??joint('head'),hips=joint('hips'),chest=joint('chest');
    const socket=(side,where)=>p.animationRig.root.getObjectByName(`socket-${where}-${side}`).getWorldPosition(v());
    const relative=node=>node.getWorldPosition(v()).sub(p.pos);
    const feet=()=>['left','right'].map(side=>socket(side,'foot').sub(p.pos));
    const facing=node=>{node.updateWorldMatrix(true,false);const e=node.matrixWorld.elements;return v(e[8],0,e[10]).normalize();};
    for(const [n,name] of WALLS)for(const way of [1,-1])for(const stance of [1,-1])for(const fakie of [false,true]){
      const normal=v(...n),tangent=v(-normal.z,0,normal.x).multiplyScalar(way);
      const box=normal.x?new THREE.Box3(v(-.1,0,-60),v(.1,20,60)):new THREE.Box3(v(-60,0,-.1),v(60,20,.1));
      const position=normal.clone().multiplyScalar(.1+Math.abs(normal.x)*CONST.playerHalf.x+Math.abs(normal.z)*CONST.playerHalf.z-.03);position.y=4;
      p.respawn(level,true,true,{position,heading:tangent});
      p.freeSkate=p.airFromSkate=true;p.state='air';p.grounded=false;p.skateMountT=-1;p.sidePose=p.deckPose=p.skatePose=1;p.stance=stance;
      p.deckYawOffset=fakie?Math.PI:0;
      p.wallCoolT=0;p.wallrideLatched=false;p.vertAir=false;p.wallriding=false;p.wallridePose=0;
      p.speed=12;p.vVel=4;p.axisF.copy(tangent);p.axisL.set(p.axisF.z,0,-p.axisF.x);
      // He comes to the wall chest on, as a wall ride is caught.
      const worldYaw=Math.atan2(-normal.x,-normal.z);
      p.visualYaw=worldYaw-Math.PI-stance*Math.PI/2;
      p.group.position.copy(position);p.group.rotation.set(0,Math.PI,0);p.bodyGroup.rotation.set(0,worldYaw-Math.PI,0);p.riderG.rotation.set(0,0,0);
      hips.quaternion.identity();
      p.rawInput=makeInput({grindHeld:true});
      const label=`${animationScheme??'native rig'}: ${name}, travelling ${way>0?'one way':'the other'}, stance ${stance}, fakie ${fakie}`;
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
      const gaze=head.getWorldDirection(v()),along=facing(head).dot(tangent),inward=-facing(chest).dot(normal);
      if(process.env.WALL_HEAD_REPORT)console.log(label,'| gaze',gaze.toArray(),'| chest into wall',inward.toFixed(2),'| sharpest',most.toFixed(1));
      assert.ok(along>.995 && gaze.dot(tangent)>.95,`${label}: gaze follows travel, including pitch`);
      assert.ok(inward>.9 && -facing(hips).dot(normal)>.98,`${label}: chest and hips face into the wall`);
      assert.ok(facing(chest).dot(tangent)>.15,`${label}: looks across the leading shoulder`);
      assert.ok(socket('left','foot').sub(socket('right','foot')).dot(tangent)*way>.55,`${label}: feet do not cross`);
      for(const side of ['left','right']){
        const foot=socket(side,'foot');
        assert.ok(socket(side,'toe').sub(foot).normalize().y>.96,`${label}: ${side} toes face up the wall`);
        assert.ok(joint(side==='left'?'kneeLeft':'kneeRight').getWorldPosition(v()).y>foot.y,`${label}: ${side} knee above shoe`);
      }
      assert.ok(v(0,1,0).applyQuaternion(p.boardG.getWorldQuaternion(new THREE.Quaternion()).normalize()).dot(normal)>.99,
        `${label}: wheels against the wall`);
      assert.ok(facing(p.boardG).dot(tangent)*way*stance*(fakie?1:-1)>.99,`${label}: nose retains its end after a revert`);
      assert.ok(most<25,`${label}: the look comes round over frames, never in one (${most.toFixed(1)} degrees in a frame)`);
      worst=Math.min(worst,along);sharpest=Math.max(sharpest,most);cases++;
    }
    // Approach under actual air animation, without setting a single joint.
    // The library authors the sideways stance below a forward-facing root.
    // Check both that a half-turn can offer the wall and that it can lose it.
    let catches=0;
    for(const way of [-1,1])for(const stance of [-1,1])for(const turned of [false,true]){
      const heading=v(-.39,0,way*.92).normalize();
      p.respawn(level,true,true,{position:v(105.4,11,-10*way),heading});
      p.competitionMode=false;
      p.freeSkate=p.airFromSkate=true;p.state='air';p.grounded=false;p.skateMountT=-1;
      p.sidePose=p.deckPose=p.skatePose=1;p.stance=stance;p.deckYawOffset=turned?Math.PI:0;
      p.grabSpinAngle=turned?way*Math.PI:0;
      p.wallCoolT=0;p.wallrideLatched=p.vertAir=p.wallriding=false;p.wallridePose=0;
      p.boardOllieAir=p.airMomentum=true;p.airGrav='board';p.speed=18;p.vVel=p.launchVy=11;
      p.axisF.copy(heading);p.axisL.set(heading.z,0,-heading.x);p.visualYaw=Math.atan2(heading.x,heading.z)-Math.PI;
      const shouldCatch=(way===stance)===turned;
      const label=`${animationScheme??'native rig'} approach ${way}, stance ${stance}, half turn ${turned}`;
      let ride=-1;
      for(let i=0;i<100;i++){
        const before=head.getWorldDirection(v()),seat=relative(hips),eyes=relative(head),soles=feet();
        const deck=p.boardG.getWorldQuaternion(new THREE.Quaternion()).normalize();
        p.step(CONST.fixedStep,makeInput({grindHeld:true,jumpHeld:ride>=0&&ride<25,jumpReleased:ride===25}),level);
        level.update(CONST.fixedStep);p.commitRenderStep(level);
        if(p.wallriding||ride>=0)ride++;
        if(ride<0){if(i>=55)break;continue;}
        assert.ok(shouldCatch,`${label}: a back-facing skater caught the wall`);
        assert.equal(p.wallriding,ride<=25,`${label}: catch holds until the wallie`);
        const gaze=head.getWorldDirection(v());
        // Subtract actual travel. The jump changes velocity immediately,
        // but it must not yank the rider or shoes a second time.
        assert.ok(deg(before.angleTo(gaze))<18,`${label}: abrupt gaze change through wall contact`);
        assert.ok(deg(deck.angleTo(p.boardG.getWorldQuaternion(new THREE.Quaternion()).normalize()))<18,
          `${label}: deck rolled too far on frame ${ride}`);
        assert.ok(seat.distanceTo(relative(hips))<.18 && eyes.distanceTo(relative(head))<.25,
          `${label}: body jumped on frame ${ride}`);
        assert.ok(feet().every((foot,i)=>foot.distanceTo(soles[i])<.11),`${label}: a foot jumped on frame ${ride}`);
        if(ride===11)assert.ok(p.playerAnimationBridge.deformationValue('deform.torso.length')<.93,`${label}: missing catch squash`);
        if(ride===19)assert.ok(p.playerAnimationBridge.deformationValue('deform.torso.length')>1.01,`${label}: missing rebound`);
        if(ride>=12&&ride<=25){
          assert.ok(facing(hips).x<-.98 && gaze.z*way>.95,`${label}: torso and gaze diverged from wall and travel`);
          assert.ok(p.boardG.userData.skateContact.footError<.002,`${label}: a sole pulled free`);
        }
        if(ride===36)assert.ok(p.vVel>0&&p.state==='air',`${label}: wallie failed`);
        if(ride===52){assert.equal(p.wallridePose,0,`${label}: lingering wall release`);break;}
      }
      assert.equal(ride>=0,shouldCatch,`${label}: catch gate disagrees with the visible stance`);
      if(ride>=0)catches++;
    }
    assert.equal(catches,4);
    level.dispose();
  },animationScheme?{animationScheme}:{});
  return {cases,worst,sharpest};
}

for(const scheme of [undefined,'D']){
  const {cases,worst,sharpest}=await run(scheme);
  console.log(`PASS ${scheme??'native rig'}: ${cases} wall rides (four walls, both ways, both stances, either end leading): head within ${deg(Math.acos(worst)).toFixed(0)} degrees of travel at worst, turning at most ${sharpest.toFixed(1)} degrees in a frame.`);
}
