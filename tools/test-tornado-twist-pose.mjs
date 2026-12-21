import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {withSkateRuntime,makeInput} from './jungle-cup-harness.mjs';

await withSkateRuntime(async({player:p,server,THREE,Level})=>{
  const a=await server.ssrLoadModule('/src/animation/index.ts');
  const {createCharacterAnimationRuntime}=await server.ssrLoadModule('/src/characterAnimationRuntime.ts');
  const {evaluateSkateboardSurfaceHeight}=await server.ssrLoadModule('/src/skateboard/model.ts');
  const {directStretchableBones}=await server.ssrLoadModule('/src/character/stretchableBone.ts');
  const {withSkatePresentationRig}=await server.ssrLoadModule('/src/animation/skateCatalog.ts');
  const level=new Level(new THREE.Scene(),{id:'tornado-pose-test',name:'Tornado pose',data:{v:1,name:'Tornado pose',spawn:[0,2,0],killY:-30,
    components:[{t:'platform',p:[0,-.5,0],s:[1000,1,1000]},{t:'gate',p:[0,0,-450]}]}});
  const pipe=new Level(new THREE.Scene(),{id:'twist-pipe',name:'Twist pipe',data:{v:1,name:'Twist pipe',spawn:[0,.02,2.8],killY:-30,
    components:[{t:'platform',p:[0,-.5,0],s:[1000,1,1000]},{t:'vertramp',p:[0,0,5],len:140,w:2,rise:3,vkind:'half',yaw:90,arc:90},{t:'gate',p:[0,0,-450]}]}});
  const runtime=createCharacterAnimationRuntime(p,a.createPlayerStarterAnimationSuite(a.RigBinding.fromSculptRuntime(p.animationRig.root).definition));
  const v=(...xyz)=>new THREE.Vector3(...xyz),joint=name=>p.riderG.getObjectByName(name).getWorldPosition(v());
  const shorts=p.riderG.getObjectByName('meshy-shorts-surface');
  const vertex=v(),toBoard=new THREE.Matrix4();
  const inDeck=name=>p.boardG.worldToLocal(joint(name)),closest=v();
  let minArmClearance=Infinity,highestGaze=-Infinity;
  let frames=0,vertices=0,minClearance=Infinity,maxFoot=0,maxHand=0,maxShaftGap=0,minHipHeight=Infinity,maxKnee=0,backLean=0;
  const errors=[];
  function checkShorts(context){
    p.group.updateMatrixWorld(true);
    const s=p.boardG.userData.settings,scale=s.overallScale;
    const held=context.source==='native' ? p.specialGrab&&p.grabPose>.001 : context.grip;
    const side=context.stance>0?'right':'left';
    const forearm=held?new THREE.Line3(inDeck('elbow-'+side),inDeck('wrist-'+side)):null;
    toBoard.copy(p.boardG.matrixWorld).invert().multiply(shorts.matrixWorld);
    for(let i=0;i<shorts.geometry.attributes.position.count;i++){
      shorts.getVertexPosition(i,vertex).applyMatrix4(toBoard);vertices++;
      if(forearm){
        forearm.closestPointToPoint(vertex,true,closest);
        minArmClearance=Math.min(minArmClearance,closest.distanceTo(vertex));
      }
      if(Math.abs(vertex.x)>s.deckHalfWidth*scale||vertex.z< -s.deckTailLength*scale||vertex.z>s.deckNoseLength*scale)continue;
      const top=(s.boardToGroundDistance+evaluateSkateboardSurfaceHeight(s,vertex.x/scale,vertex.z/scale))*scale;
      const gap=vertex.y-top;minClearance=Math.min(minClearance,gap);
      if(gap<.02&&errors.length<8)errors.push({...context,kind:'shorts/board',gap,vertex:vertex.toArray()});
    }
  }
  const cases=[{heading:v(0,0,-1),arena:level,reverse:false},{heading:v(1,0,0),arena:level,reverse:false},
    ...[false,true].map(reverse=>({heading:v(0,0,-1),arena:pipe,reverse}))];
  for(const stance of [-1,1])for(const {heading,arena,reverse} of cases){
    const vert=arena===pipe;
    p.respawn(arena,true,true,{position:vert?v(0,.01,2.8):v(0,2,0),heading});runtime.restart();
    p.freeSkate=p.airFromSkate=true;p.skateMountT=-1;p.sidePose=p.deckPose=p.skatePose=1;p.stance=stance;
    p.axisF.copy(heading);p.axisL.set(heading.z,0,-heading.x);p.visualYaw=Math.atan2(heading.x,heading.z)-Math.PI;
    p.deckYawOffset=reverse?Math.PI:0;
    if(vert){
      p.state='ride';p.grounded=true;p.speed=20;p.balanceBoostT=60;p.charging=false;p.chargeTimer=0;
      p.groundHit=p.queryGround(arena);if(p.groundHit)p.rideNormal.copy(p.groundHit.normal);
    }else{
      p.state='air';p.grounded=false;p.speed=12;p.vVel=p.launchVy=20;p.airMomentum=true;p.airGrav='vert';
    }
    p.special.award(1200);
    let started=false,completed=false,landed=false,held=0,landFrames=0,airFrame=0;
    for(let f=0;f<260;f++){
      const input=makeInput({jumpHeld:vert&&!completed});
      if(p.state==='air')airFrame++;
      const step=vert?airFrame:f;
      if(step===(vert?1:2))input.moveX=1;
      if(step===(vert?3:4)){input.moveY=-1;input.grabPressed=input.grabHeld=true;}
      p.step(1/60,input,arena);frames++;
      if(p.specialGrab?.id==='the-900'){started=true;assert.equal(p.specialGrab.label,'Tornado Twist');}
      if(p.specialGrabLanding&&!completed){completed=true;assert.ok(Math.abs(p.grabSpinAngle-p.specialGrabStartAngle-stance*5*Math.PI)<1e-7,'the move lost its 900-degree spin');}
      assert.equal(p.isBailing,false,`native special bailed at frame ${f}`);
      if(started&&p.grounded){landed=true;landFrames++;}
      if(started){
        checkShorts({source:'native',stance,vert,reverse,f});
        maxFoot=Math.max(maxFoot,p.boardG.userData.skateContact?.footError??0);
        for(const side of ['left','right'])for(const [anchor,end] of [['shoulder','elbow'],['elbow','wrist']]){
          for(const bone of directStretchableBones(p.riderG.getObjectByName(`${anchor}-${side}`)))maxShaftGap=Math.max(maxShaftGap,bone.distalSocket.getWorldPosition(v()).distanceTo(joint(`${end}-${side}`)));
        }
      }
      if(p.specialGrab&&p.grabPose>.95){
        held++;
        // World up is a useful reference only during the level launch.
        if(!vert){
          const height=joint('hips').y-(joint('socket-foot-left').y+joint('socket-foot-right').y)/2;
          minHipHeight=Math.min(minHipHeight,height);
          const facing=p.riderG.getWorldDirection(v());facing.y=0;facing.normalize();
          const lean=joint('neck').sub(joint('spine')).normalize().dot(facing);backLean=Math.min(backLean,lean);
        }
        const knees=['left','right'].map(side=>joint(`knee-${side}`).sub(joint(`hip-${side}`)).angleTo(joint(`ankle-${side}`).sub(joint(`knee-${side}`))));
        maxKnee=Math.max(maxKnee,...knees);
        maxHand=Math.max(maxHand,p.boardG.userData.skateGrab?.error??Infinity);
        highestGaze=Math.max(highestGaze,p.headLookSocket.getWorldDirection(v()).y);
        const name=`socket-grip-${stance>0?'right':'left'}`;
        assert.equal(p.boardG.userData.skateGrab?.hand,name,'the leading-hand grip changed');
        const s=p.boardG.userData.settings,scale=s.overallScale,sign=reverse?-1:1;
        const x=s.deckHalfWidth*scale*stance*sign,z=-.07*sign;
        const y=(s.boardToGroundDistance+evaluateSkateboardSurfaceHeight(s,x/scale,z/scale))*scale;
        maxHand=Math.max(maxHand,inDeck(name).distanceTo(v(x,y,z)));
      }
      if(landFrames>(vert?12:40))break;
    }
    assert.ok(started&&completed&&landed&&held>5,'native entry, spin, grab, release and landing did not complete');
  }
  runtime.dispose();
  const catalog=JSON.parse(await readFile(new URL('../public/animations/skate-review/catalog.json',import.meta.url),'utf8'));
  const clip=catalog.clips.find(c=>c.id==='player.skate-study.special-the-900');
  assert.equal(clip.name,'Skate · S39 · Tornado Twist');
  p.enterAnimationPreview();
  const rig=withSkatePresentationRig(a.RigBinding.fromSculptRuntime(p.animationRig.root).definition),binding=a.RigBinding.fromDefinition(p.animationRig.root,rig),motion=a.createProceduralMotionContext();
  for(let f=0;f<=120;f++){
    p.applyAnimationDeformations({});
    const pose=a.sampleComposedClip(clip,clip.duration*f/120,motion);
    binding.applyPose(pose,{resetUnspecified:true});p.applyAnimationDeformations(pose.scalars);p.syncCharacterAppearance({upperArmRestAngleWeight:0});
    const entry=clip.metadata.transitionEvidence.filter(s=>s.time<=clip.duration*f/120+1e-6).at(-1);
    checkShorts({source:'review',f,grip:entry.twist&&entry.grabWeight>.95,stance:entry.stance});
  }
  p.exitAnimationPreview();level.dispose();pipe.dispose();
  console.log({frames,vertices,minClearance,minArmClearance,highestGaze,minHipHeight,maxKneeDegrees:maxKnee*180/Math.PI,maxFoot,maxHand,maxShaftGap,backLean,errors});
  assert.equal(errors.length,0,'shorts must remain above the board through the complete move');
  assert.ok(minHipHeight>.65&&maxKnee<1.4,'the pose collapsed into a deep squat');
  assert.ok(backLean<-.08,'the upper body does not lean back');
  assert.ok(highestGaze<0,'the held twist lost sight of the landing');
  assert.ok(minArmClearance>.04,'the grabbing forearm swept through the shorts');
  assert.ok(maxFoot<.006&&maxHand<.006,'foot or grab contact detached');
  assert.ok(maxShaftGap<.002,'reaching arm has a visible bone gap');
  console.log('PASS Tornado Twist in both stances, headings and pipe launches with either end leading. Complete 900, planted grip/feet, continuous arm shafts and skinned-shorts clearance.');
});
