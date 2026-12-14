import assert from 'node:assert/strict';
import {withSkateRuntime,makeInput} from './jungle-cup-harness.mjs';

await withSkateRuntime(async({player:p,server,THREE,Level})=>{
  const a=await server.ssrLoadModule('/src/animation/index.ts');
  const {createCharacterAnimationRuntime}=await server.ssrLoadModule('/src/characterAnimationRuntime.ts');
  const {Rail}=await server.ssrLoadModule('/src/rails.ts');
  const level=new Level(new THREE.Scene(),{id:'darkslide-review',name:'Darkslide review',data:{v:1,name:'Darkslide review',spawn:[0,.02,0],killY:-30,
    components:[{t:'platform',p:[0,-.5,0],s:[1000,1,1000]},{t:'gate',p:[0,0,-450]}]}});
  const runtime=createCharacterAnimationRuntime(p,a.createPlayerStarterAnimationSuite(a.RigBinding.fromSculptRuntime(p.animationRig.root).definition));
  const v=(...xyz)=>new THREE.Vector3(...xyz),joint=name=>p.riderG.getObjectByName(name).getWorldPosition(v());
  let frames=0,maxDarkStep=0;let maxDarkCase=null;
  for(const stance of [-1,1])for(const direction of [-1,1]){
    const railY=.8,rail=new Rail([v(0,railY,70),v(0,railY,-70)],false);
    level.grindRails.length=level.rails.length=0;level.grindRails.push(rail);level.rails.push(rail);
    p.respawn(level,true,true,{position:v(0,0,0),heading:v(0,0,-direction)});runtime.restart();
    p.freeSkate=p.airFromSkate=true;p.skateMountT=-1;p.sidePose=p.deckPose=p.skatePose=1;p.stance=stance;
    p.state='ride';p.grounded=true;p.speed=12;p.balance=p.balanceVel=0;p.balanceBoostT=60;
    for(let f=0;f<60;f++){p.runTime=f/60;p.syncVisual(makeInput(),1/60);}
    p.state='air';p.grounded=false;p.pos.set(0,railY+.25,0);p.prevPos.copy(p.pos);p.vVel=-1;p.grindVel=12;p.regrindCd=0;
    p.axisF.set(0,0,-direction);p.axisL.set(-direction,0,0);p.visualYaw=Math.atan2(p.axisF.x,p.axisF.z)-Math.PI;
    p.special.award(1200);
    let held=0,landed=false,previous=null;
    const hips=p.animationRig.jointsById.get('hips').node, headPath=[];
    for(let f=0;f<=252;f++){
      const input=makeInput();
      if(f===2){input.grindPressed=input.grindHeld=true;input.moveX=1;}
      if(f===0)input.moveX=-1;
      const load=126,release=138;
      input.jumpHeld=f>=load&&f<release;input.jumpPressed=f===load;input.jumpReleased=f===release;
      // Hold the lateral exit before takeoff so Darkslide lands beside the
      // bar. A fresh airborne direction is a spin, not a sideways transfer.
      if(f>=136&&f<154)input.moveX=1;
      p.step(1/60,input,level);frames++;
      assert.equal(p.isBailing,false,`dark route bailed at ${f}`);
      const origin=p.boardG.getWorldPosition(v());
      const boardUp=p.boardG.localToWorld(v(0,1,0)).sub(origin).normalize();
      if(p.state==='grind'&&f>20){
        held++;assert.ok(boardUp.y<-.999,'Darkslide griptape must face the rail');
        const feet=['left','right'].map(side=>joint('socket-foot-'+side));
        const width=Math.abs(p.boardG.worldToLocal(feet[0].clone()).z-p.boardG.worldToLocal(feet[1].clone()).z);
        assert.ok(width<.85,'Darkslide stance is too wide');
        assert.ok(joint('hips').y>Math.max(joint('knee-left').y,joint('knee-right').y)+.15,'Darkslide groin is below the knees');
        assert.ok(joint('hips').y-(feet[0].y+feet[1].y)/2>.7,'Darkslide collapsed into a deep squat');
        assert.ok(p.boardG.userData.skateContact.footError<.006,'Darkslide feet detached');
        // Check the rider's balance during the hold, before loading the exit.
        // Measuring in hip space excludes travel and the board's rotation.
        if(f<load){
          headPath.push(hips.worldToLocal(joint('head')));
          if(headPath.length>10)headPath.shift();
          if(headPath.length===10)assert.ok(new THREE.Box3().setFromPoints(headPath).getSize(v()).length()>.003,
            `Darkslide held a rigid pose for nine ticks ending at ${f}`);
        }
      }
      const current=joint('hips').sub(p.pos);
      if(previous&&current.distanceTo(previous)>maxDarkStep){maxDarkStep=current.distanceTo(previous);maxDarkCase={stance,direction,f,state:p.state,delta:current.clone().sub(previous).toArray()};}
      previous=current;
      if(f>release&&p.grounded)landed=true;
    }
    assert.ok(held>20&&landed,'the complete entry/hold/exit/landing was not reviewed');
  }
  runtime.dispose();level.dispose();
  console.log(JSON.stringify({frames,maxDarkStep,maxDarkCase}));
  assert.ok(maxDarkStep<.24,'Darkslide pelvis snaps during entry or exit');
  console.log('PASS upright narrow Darkslide through native inputs in both stances/directions.');
});
