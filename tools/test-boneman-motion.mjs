// Exercise the final in-game rider, including the GLB stop / stand / step-on
// layer. Testing the source motion alone misses pops introduced by contact IK.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import {makeInput,withSkateRuntime} from './jungle-cup-harness.mjs';

const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const asset=path=>readFile(new URL('../public/'+path,import.meta.url));
const glb=async file=>{
  const bytes=await asset('skate/assets/'+file);
  return loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'');
};
const motion=async file=>JSON.parse(gunzipSync(await asset('motion-study/'+file+'.json.gz')));
const [rider,bank,jak,skate]=await Promise.all([
  glb('rider-8hLA3rnq.glb'),glb('clips-Cp8eKOfk.glb'),motion('jak/motion'),motion('skate/gameplay'),
]);
await withSkateRuntime(async({player:p,level,scene,server,THREE,CONST})=>{
  const load=name=>server.ssrLoadModule('/src/'+name+'.ts');
  const [a,{createCharacterAnimationRuntime},{gameplayAnimationDocument,GameplayAnimationPresentation},
    {ParkRiderPose},{relativeRotation}]=await Promise.all(['animation/index','characterAnimationRuntime',
      'gameplayAnimationScheme','shopifySkate/riderPose','skateReferenceLab/retarget'].map(load));
  const rig=a.RigBinding.fromSculptRuntime(p.animationRig.root).definition;
  const doc=gameplayAnimationDocument(a.createPlayerStarterAnimationSuite(rig),rig,jak);
  const degrees=(q,r)=>THREE.MathUtils.radToDeg(q.angleTo(r));
  const turn=v=>new THREE.Quaternion().fromArray(v).normalize();
  let samples=0;
  for(const clip of doc.clips){
    const context=a.createProceduralMotionContext();
    const count=Math.ceil((clip.range.end-clip.range.start)*60);
    let previous,first;
    for(let f=0;f<=count;f++){
      const pose=a.sampleComposedClip(clip,THREE.MathUtils.lerp(clip.range.start,clip.range.end,f/count),context);
      first??=pose;
      assert.ok(Object.values(pose.scalars).every(Number.isFinite),clip.id+' control');
      for(const [id,joint] of Object.entries(pose.joints)){
        for(const v of [joint.position,joint.scale,joint.quaternion])if(v)assert.ok(v.every(Number.isFinite),clip.id+' '+id);
        if(!joint.quaternion)continue;
        const q=turn(joint.quaternion);
        if(clip.loop.mode==='loop' && f===count && first.joints[id]?.quaternion){
          assert.ok(degrees(q,turn(first.joints[id].quaternion))<.15,clip.id+' '+id+' loop');
        }
        if(previous?.joints[id]?.quaternion && (clip.id==='player.jak-short-land' ||
          id==='ankleRight' && ['jump','jump-forward'].includes(clip.metadata?.jakSourceClip))){
          assert.ok(degrees(q,turn(previous.joints[id].quaternion))<42,clip.id+' '+id+' frame '+f);
        }
      }
      samples++;
      previous=pose;
    }
  }

  const {evaluateSkateboardSurfaceHeight,evaluateSkateboardHalfWidth}=await load('skateboard/model');
  const runtime=createCharacterAnimationRuntime(p,doc);
  const ink=new THREE.Texture(),presentation=new GameplayAnimationPresentation(p,scene,{jak,skate,ink});
  const m=presentation.skate,board=m.retarget.board;
  const park=new ParkRiderPose(p,board,{root:rider.scene,clips:bank.animations});
  park.install(m);
  const node=id=>p.animationRig.jointsById.get(id).node;
  const at=n=>n.getWorldPosition(new THREE.Vector3());
  const tick=(keys={})=>{
    const input=makeInput(keys);
    p.rawInput=input;p.step(CONST.fixedStep,input,level);level.update(CONST.fixedStep);
    p.commitRenderStep(level);p.group.updateMatrixWorld(true);
  };
  const tracked=['hips','spine','chest','head',...['Left','Right'].flatMap(side=>
    ['shoulder','elbow','wrist','hip','knee','ankle'].map(id=>id+side))].map(node);
  const metrics={degrees:0,elbowStep:0,drift:0,boardAcceleration:0,mountKnee:0,brakeArm:0,stepSamples:0};
  try{
    for(const stance of [-1,1])for(const yaw of [0,Math.PI]){
      m.setActive(false);p.respawn(level,true);park.reset();runtime.restart();
      for(let f=0;f<8;f++)tick();
      p.mountBoardFromFoot();p.stance=stance;p.deckYawOffset=yaw;p.speed=0;p.skateMountT=0;
      p.axisF.set(0,0,-1);p.axisL.set(-1,0,0);m.setActive(true);m.reset(true);
      const planted=stance===-1?'right':'left';
      const ankle=node(stance===-1?'ankleRight':'ankleLeft');
      const shoe=ankle.getObjectByName('socket-foot-'+planted);
      const surfaces=['sole','shoe','shoe-foxing'].map(part=>ankle.getObjectByName(part+'-'+planted));
      // The foot stepping down clears a curved tail, including between ticks.
      function checkStep(){
        if(m.phase!=='ride'||!m.footworkBlend||p.parkBoardStanding)return;
        const s=board.userData.settings,point=new THREE.Vector3();
        for(const alpha of [1,.25,.5,.75]){
          if(alpha<1){p.applyRenderInterpolation(alpha);m.constrainRenderPose();p.group.updateMatrixWorld(true);}
          metrics.stepSamples++;
          for(const mesh of surfaces){
            const matrix=board.matrixWorld.clone().invert().multiply(mesh.matrixWorld),xyz=mesh.geometry.attributes.position;
            for(let i=0;i<xyz.count;i++){
              point.fromBufferAttribute(xyz,i).applyMatrix4(matrix).divideScalar(s.overallScale);
              const u=2*point.z/(s.deckTailLength+s.deckNoseLength);
              if(Math.abs(u)>1||Math.abs(point.x)>evaluateSkateboardHalfWidth(s,u))continue;
              const gap=s.overallScale*(point.y-s.boardToGroundDistance-evaluateSkateboardSurfaceHeight(s,point.x,point.z));
              assert.ok(gap>=-.001,`${mesh.name} penetrated the deck while stepping off (${gap} m)`);
            }
          }
          if(alpha<1)p.restoreRenderPose();
        }
      }
      let origin,previous,velocity,minPitch=1,maxPitch=-1,headMotion=0,mount;
      // Include the wrap at 9.458 seconds, after the opening brake and step off.
      for(let f=0;f<760;f++){
        tick();
        if(m.phase==='mount'){
          const knees=['Left','Right'].map(side=>node('knee'+side).quaternion.clone());
          if(mount)for(const [i,q] of knees.entries())metrics.mountKnee=Math.max(metrics.mountKnee,degrees(q,mount[i]));
          mount=knees;
        }
        if(f<125){checkStep();continue;}
        assert.ok(p.parkBoardStanding && m.phase==='ride');
        if(f===125){
          assert.ok(mount,'missed the step onto the board');
          for(const side of ['Left','Right'])assert.ok(node('fingerOuterProximal'+side).rotation.x>.15,'glove lost its relaxed curl');
        }
        const frame={p:tracked.map(at),q:tracked.map(n=>relativeRotation(n)),shoe:at(shoe),board:at(board)};
        origin??=frame;
        const pitch=board.getWorldDirection(new THREE.Vector3()).y;
        minPitch=Math.min(minPitch,pitch);maxPitch=Math.max(maxPitch,pitch);
        headMotion=Math.max(headMotion,frame.p[3].distanceTo(origin.p[3]));
        metrics.drift=Math.max(metrics.drift,frame.shoe.distanceTo(origin.shoe));
        if(previous){
          const delta=frame.board.clone().sub(previous.board);
          if(velocity)metrics.boardAcceleration=Math.max(metrics.boardAcceleration,delta.distanceTo(velocity));
          velocity=delta;
          for(let i=0;i<tracked.length;i++){
            metrics.degrees=Math.max(metrics.degrees,degrees(previous.q[i],frame.q[i]));
            if(i===5||i===11)metrics.elbowStep=Math.max(metrics.elbowStep,frame.p[i].distanceTo(previous.p[i]));
          }
        }
        previous=frame;
      }
      assert.ok(headMotion>.025 && maxPitch-minPitch>.1,'stand or board animation was frozen');
      for(let f=0;f<15;f++)tick({moveX:1});
      for(let f=0;f<110;f++)tick({moveY:1});
      assert.ok(p.freeSkate && p.speed>2 && !p.parkBoardStanding,'could not push out of pivot');
      let elbows;
      for(let f=0;f<240;f++){
        tick({brakeHeld:f<90});
        checkStep();
        const current=['Left','Right'].map(side=>node('elbow'+side).quaternion.clone());
        if(elbows)for(const [i,q] of current.entries())metrics.brakeArm=Math.max(metrics.brakeArm,degrees(q,elbows[i]));
        elbows=current;
      }
      assert.ok(p.parkBoardStanding && p.freeSkate,'brake did not return to standing');
    }
    console.log({clips:doc.clips.length,samples,...metrics});
    assert.ok(metrics.degrees<1.7 && metrics.elbowStep<.011,'standing joints snapped');
    assert.ok(metrics.drift<.002 && metrics.boardAcceleration<.003,'planted shoe or board jumped at wrap');
    assert.ok(metrics.mountKnee<30 && metrics.brakeArm<25,'mount or stop changed the bend plane abruptly');
    assert.ok(metrics.stepSamples>0,'missed the rear foot stepping onto pavement');

    // Roll off under charge, pop on the next tick and ask for a wallplant
    // during the ollie blend. The farther lane leaves room for a second pop.
    p.shopifyBoardWallPlant=true;
    for(const stance of [-1,1])for(const second of [false,true]){
      p.respawn(level,true,true,{position:new THREE.Vector3(second?60:50,9,8),heading:new THREE.Vector3(0,0,-1)});
      Object.assign(p,{stance,speed:16,state:'ride',grounded:true,freeSkate:true,
        sidePose:1,deckPose:1,skatePose:1,skateMountT:-1});
      p.groundHit=p.queryGround(level);
      runtime.restart();park.reset();
      let prior,edge=-1,aimed=0,planted=false,peak=0;
      for(let i=0;i<100;i++){
        const age=edge<0?-1:i-edge;
        const tap=age===6||second&&age===10;
        tick({jumpPressed:i===0||tap,jumpHeld:age<0||tap,jumpReleased:age===1||age===7||second&&age===11});
        if(edge<0&&!p.grounded){
          assert.equal(m.nativeOwner,'surface balance');
          edge=i;
        }
        const now=[board,node('head'),node('hips')].map(n=>relativeRotation(n));
        if(prior&&p.parkWallPlant.reaching&&park.wallPlantWeight===0){
          if(!aimed)assert.equal(p.airJumpUsed,second,'wrong jump claimed the wall');
          peak=Math.max(peak,...now.map((q,j)=>degrees(q,prior[j])));
          aimed++;
        }
        prior=now;
        planted ||= p.parkWallPlant.planted;
        if(planted&&p.axisF.z>.9)break;
      }
      assert.ok(aimed>15&&planted&&p.axisF.z>.9&&p.vVel>0&&p.freeSkate,'missed wallplant or launch');
      assert.ok(peak<20,`stance ${stance}, double jump ${second} turned ${peak}° in one tick approaching the wall`);
    }
    p.shopifyBoardWallPlant=false;

    // The loading screen samples the final pose before movement has run.
    // Check the drawn shoe and board too, since the controller was already
    // reporting a stand while the rider was still playing Brake Frontside.
    level.skatepark=true;
    p.onRespawn=()=>park.reset();
    const shoe=node('ankleRight').getObjectByName('socket-foot-right');
    const checkStand=()=>{
      assert.ok(p.parkBoardStanding && m.phase==='ride');
      assert.equal(park.lastStopClip,'Stand Idle');
      assert.equal(park.lastStopWeight,1);
      assert.ok(board.getWorldDirection(new THREE.Vector3()).y>.25,'the nose is still down');
      assert.ok(Math.abs(at(shoe).y-p.pos.y)<.04,'the back shoe is still on the board');
    };
    for(const dt of [0,CONST.fixedStep]){
      p.respawn(level,true);
      p.prepareStartPresentation(level,dt);
      assert.ok(p.groundHit && Math.abs(p.pos.y)<.001,'the reveal should already be at floor height');
      checkStand();
      if(dt===0){
        for(let i=0;i<75;i++){tick();checkStand();}
      }
      tick({moveY:1});
      assert.ok(p.speed>0 && park.lastStopClip==='Jump on Board','first input should push from the stand');
    }
    p.respawn(level,true);
    tick();
    checkStand();
    tick({moveX:1});
    assert.ok(p.speed===0 && park.lastStopClip==='Stand Pivot','turn on the tail from rest');
    p.respawn(level,true);
    tick({moveY:1});
    assert.ok(p.speed>0 && park.lastStopClip==='Jump on Board','push immediately on a restart without a reveal');

    // The controller can accept a push during the last frames of a
    // stationary landing, before the rider has stepped off the flat deck.
    for(const push of [true,false]){
      p.respawn(level,true);
      tick();
      Object.assign(p,{state:'air',grounded:false,airFromSkate:true,vVel:-4,speed:0});
      p.pos.y=1;
      for(let i=0;i<80 && !(m.phase==='land' && p.parkBoardStanding);i++)tick();
      assert.ok(m.phase==='land' && p.parkBoardStanding,'missed the stopped landing');
      let previous=at(board).sub(p.pos),previousShoe=at(shoe).sub(p.pos);
      for(let i=0;i<105;i++){
        const landing=m.phase==='land';
        tick(push?{moveY:1}:{});
        const current=at(board).sub(p.pos),currentShoe=at(shoe).sub(p.pos);
        assert.ok(current.distanceTo(previous)<.08,'deck jumped from the landing into a stand');
        if(landing)assert.ok(currentShoe.distanceTo(previousShoe)<.04,'shoe lifted at the end of the landing');
        previous=current;previousShoe=currentShoe;
      }
      if(push)assert.ok(p.freeSkate && p.speed>2,'missed the push through the landing');
      else checkStand();
    }
  }finally{
    presentation.dispose();runtime.dispose();ink.dispose();
  }
},{levelEntry:{id:'rider-motion',name:'Rider motion',data:{v:1,name:'Rider motion',spawn:[0,.03,6],killY:-30,
  components:[{t:'platform',p:[0,-.5,0],s:[2000,1,2000]},{t:'gate',p:[0,0,-880]},
    {t:'platform',p:[55,8.5,10],s:[20,1,20],edgeGrinding:false},
    {t:'wall',p:[50,0,-12],s:[8,22,1]},{t:'wall',p:[60,0,-15.5],s:[8,22,1]}]}}});
