// Capture the current gameplay presentation, not a second set of pose guesses.
import fs from 'node:fs/promises';
import cp from 'node:child_process';
import assert from 'node:assert/strict';
import {withSkateRuntime,makeInput} from './jungle-cup-harness.mjs';
import {GAMEPLAY_BANK,readBank} from './skate-gameplay-motion.mjs';

// The main game also fits the riding feet and crouch through ParkRiderPose.
// Load its published skeleton and clip bank for the grounded ride studies.
const rideStudies=new Set(['basic:Skate idle','basic:Rolling','basic:Charge idle','basic:Idle to charge','basic:Skate mount']);
async function loadRiderStock(){
  const [{GLTFLoader},{MeshoptDecoder}]=await Promise.all([
    import('three/examples/jsm/loaders/GLTFLoader.js'),import('three/examples/jsm/libs/meshopt_decoder.module.js'),
  ]);
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const [rider,bank]=await Promise.all(['rider-8hLA3rnq.glb','clips-Cp8eKOfk.glb'].map(async name=>{
    const bytes=await fs.readFile('public/skate/assets/'+name);
    return loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
  }));
  return {root:rider.scene,clips:bank.animations};
}

const only=new Set((process.env.SKATE_REVIEW_ONLY??'').split(',').filter(Boolean));
const riderStock=!only.size||[...only].some(id=>rideStudies.has(id))?await loadRiderStock():null;

await withSkateRuntime(async ({player:p,scene,Level,server,THREE})=>{
  const level=new Level(new THREE.Scene(),{id:'skate-review-capture',name:'Skate review capture',data:{v:1,name:'Skate review capture',spawn:[0,.02,0],killY:-30,
    components:[{t:'platform',p:[0,-.5,0],s:[1000,1,1000]},{t:'gate',p:[0,0,-450]}]}});
  const lipLevel=new Level(new THREE.Scene(),{id:'skate-review-pipe',name:'Skate review pipe',data:{v:1,name:'Skate review pipe',spawn:[0,.02,2.8],killY:-30,
    components:[{t:'platform',p:[0,-.5,0],s:[1000,1,1000]},{t:'vertramp',p:[0,0,5],len:140,w:2,rise:3,vkind:'half',yaw:90,arc:90},{t:'gate',p:[0,0,-450]}]}});
  const wallLevel=new Level(new THREE.Scene(),{id:'skate-review-wall',name:'Skate review wall',data:{v:1,name:'Skate review wall',spawn:[.2,3,0],killY:-30,
    components:[{t:'platform',p:[0,-.5,0],s:[1000,1,1000]},{t:'wall',p:[-.65,0,0],s:[.2,7,140]},{t:'gate',p:[0,0,-450]}]}});
  const a=await server.ssrLoadModule('/src/animation/index.ts');
  const {SKATE_REVIEW_ENTRIES,SKATE_REVIEW_REVISION,withSkatePresentationRig,skateReviewSignature}=await server.ssrLoadModule('/src/animation/skateCatalog.ts');
  const previousSignatures={},previousClips=new Map();
  for(const id of only)assert.ok(SKATE_REVIEW_ENTRIES.some(e=>e.id===id),`Unknown capture: ${id}`);
  for(const path of ['public/animations/skate-review/catalog.json',process.env.SKATE_REVIEW_PREVIOUS].filter(Boolean)){
    let previous;
    try{previous=JSON.parse(await fs.readFile(path,'utf8'));}catch(error){if(error.code==='ENOENT')continue;throw error;}
    if(path==='public/animations/skate-review/catalog.json')for(const clip of previous.clips??[])previousClips.set(clip.id,clip);
    for(const clip of previous.clips??[])previousSignatures[clip.id]=[...new Set([...(previousSignatures[clip.id]??[]),...(previous.previousSignatures?.[clip.id]??[]),skateReviewSignature(clip)])];
  }
  const {withCharacterElasticity}=await server.ssrLoadModule('/src/animation/elasticity.ts');
  const {closeLoop}=await server.ssrLoadModule('/src/animation/loopSeam.ts');
  const {createCharacterAnimationRuntime}=await server.ssrLoadModule('/src/characterAnimationRuntime.ts');
  const {DECK_TRICKS,GRIND_CONTACTS}=await server.ssrLoadModule('/src/skateTricks.ts');
  const {SPECIAL_TRICKS}=await server.ssrLoadModule('/src/specialTricks.ts');
  const {Rail}=await server.ssrLoadModule('/src/rails.ts');
  const base=a.RigBinding.fromSculptRuntime(p.animationRig.root).definition;
  const rig=withSkatePresentationRig(base),binding=a.RigBinding.fromDefinition(p.animationRig.root,rig);
  // Player.step supplies the events. The final gameplay layer supplies the
  // visible ride, airborne tuck and handovers into and out of each trick.
  const {GameplayAnimationPresentation,gameplayAnimationDocument}=await server.ssrLoadModule('/src/gameplayAnimationScheme.ts');
  const assets={jak:await readBank('public/motion-study/jak/motion.json.gz'),skate:await readBank(GAMEPLAY_BANK),ink:new THREE.Texture()};
  const runtime=createCharacterAnimationRuntime(p,gameplayAnimationDocument(a.createPlayerStarterAnimationSuite(base),base,assets.jak));
  const presentation=new GameplayAnimationPresentation(p,scene,assets);
  const rail=new Rail([new THREE.Vector3(0,.8,4),new THREE.Vector3(0,.8,-4)],false);
  const runRail=new Rail([new THREE.Vector3(0,.8,70),new THREE.Vector3(0,.8,-70)],false);
  level.grindRails.push(runRail);level.rails.push(runRail);
  const clips=[],fps=30;
  // The ride studies install additional park pose hooks. Capture them last
  // so those hooks cannot change the existing trick routes.
  const order=[...SKATE_REVIEW_ENTRIES].sort((a,b)=>Number(rideStudies.has(a.id))-Number(rideStudies.has(b.id)));
  let maxRoundtrip=0,parkPose;
  for(const entry of order){
    if(only.size&&!only.has(entry.id)){
      const previous=previousClips.get(entry.clipId);assert.ok(previous,`Missing preserved capture: ${entry.name}`);
      clips.push({...previous,metadata:{...previous.metadata,skateReviewRevision:SKATE_REVIEW_REVISION}});continue;
    }
    const [category,id]=entry.id.split(':');
    const nativeMount=entry.id==='basic:Skate mount',rideStudy=rideStudies.has(entry.id);
    presentation.skate.setActive(false);
    if(rideStudy){
      if(!parkPose){
        const {ParkRiderPose}=await server.ssrLoadModule('/src/shopifySkate/riderPose.ts');
        parkPose=new ParkRiderPose(p,p.boardG,riderStock);
        parkPose.install(presentation.skate);
      }
      level.grindRails.length=level.rails.length=0;
      level.skatepark=false;level.reset(true);level.setRunModesEnabled(false);
      p.competitionMode=false;p.enterLevel('skate-review-capture');p.rawInput=makeInput();
      p.respawn(level,true,false,{position:new THREE.Vector3(0,.02,0),heading:new THREE.Vector3(0,0,-1)});
      runtime.restart();parkPose.reset();
      if(!nativeMount){
        // Spawn on a stationary board or coast into frame. Only the initial
        // condition is placed. Player.step owns speed and stance from here.
        p.freeSkate=p.airFromSkate=true;p.speed=id==='Skate idle'?0:13;
        p.skateMountT=-1;p.axisF.set(0,0,-1);p.axisL.set(-1,0,0);
      }
    }else{
      p.respawn(level,true,true,{position:new THREE.Vector3(),heading:new THREE.Vector3(0,0,-1)});runtime.restart();
      p.freeSkate=p.airFromSkate=true;p.skateMountT=-1;p.sidePose=p.deckPose=1;
      p.alignPose=p.slopePose=p.slopeRoll=0;p.axisF.set(0,0,-1);p.axisL.set(-1,0,0);p.visualYaw=0;
    }
    const denseCapture=category==='flip';
    const tickFps=denseCapture?240:60,dt=1/tickFps,substeps=tickFps/60;
    let previousCommand=null;
    const nativeGrind=category==='grind'||id==='darkslide';
    const nativeLip=category==='lip',nativeWall=id==='Wallride',nativeManual=id==='Manual'||id==='Nose Manual';
    const nativeRevert=id==='Revert',nativeGrab=category==='grab'&&(id==='indy'||id==='melon'||id==='nose'||id==='tail'||id==='method'||id==='mute'||id==='stalefish'||id==='japan');
    // Downward grab inputs select Tailgrab/Stalefish/Japan in parks; campaign uses slam.
    level.skatepark=nativeGrab&&(id==='tail'||id==='stalefish'||id==='japan');
    const nativeBackflip=id==='kickflip-mctwist',nativeFootFlip=category==='flip'&&(id==='kick'||id==='heel'||id==='shove'||id==='imposs'||id==='varial'||id==='varial-heel'||id==='hardflip'||id==='inward-heel');
    // Record the same charged pop as the flips for S05, and the same
    // pipe approach as Backflip for S39. Let the controller time the air.
    const nativeOllie=id==='Ollie',nativeTwist=id==='the-900';
    const flatJump=nativeOllie||nativeFootFlip||nativeGrab;
    const vertSpecial=nativeBackflip||nativeTwist,pipeStudy=nativeLip||vertSpecial;
    const native=rideStudy||nativeGrind||pipeStudy||nativeWall||nativeManual||nativeRevert||flatJump;
    const arena=pipeStudy?lipLevel:nativeWall?wallLevel:level;
    const grindDirections={normal:[0,0],nose:[0,1],five0:[0,-1],board:[1,0],lip:[1,0],smith:[-1,-1],feeble:[1,-1],crook:[-1,1]};
    const stateTrace=[];
    let lipEnteredAt=null,lipExitSent=false,landedAt=null,airFrames=0,mountReleasedAt=null;
    const hold=category==='grind'||category==='lip'||id==='darkslide'||id==='Manual'||id==='Nose Manual'||id==='Wallride';
    const frames=[];
    function pose(time){
      if(rideStudy){
        const f=Math.round(time*tickFps),held=mountReleasedAt===null;
        const command=makeInput();
        if(nativeMount){
          // Idle, run, hold jump with forward, brake to rest and step off.
          // Release after pickup so the held charge never requests an ollie.
          command.moveY=f>=10&&f<116?1:0;
          command.jumpPressed=f===36;command.jumpHeld=f>=36&&held;
          command.grabPressed=f===116;command.grabHeld=f>=116&&held;
          command.jumpReleased=f===mountReleasedAt;
        }else if(id==='Charge idle'||id==='Idle to charge'){
          const press=id==='Charge idle'?-45:36,cancel=id==='Charge idle'?Infinity:134;
          command.jumpPressed=f===press;command.jumpHeld=f>=press&&f<cancel;
          command.jumpCancelled=f===cancel;
        }
        p.rawInput=command;p.restoreRenderPose();p.beginFixedStep();p.step(dt,command,level);
        level.update(dt);p.commitRenderStep(level);p.applyRenderInterpolation(1);
        if(nativeMount&&f>=116&&held&&!p.freeSkate)mountReleasedAt=f+1;
        if(time>=0){
          const {phase,sourceName,boardScribble}=presentation.skate;
          stateTrace.push({time,state:p.state,grounded:p.grounded,phase,source:sourceName||runtime.activeClipId,
            mounted:p.freeSkate,stance:p.stance,speed:p.speed,standing:p.parkBoardStanding,
            ink:boardScribble.active?boardScribble.frame:-1});
        }
        return;
      }
      if(native&&time>=0){
        const f=Math.floor(time*60+1e-6),edgeFrame=Math.round(time*tickFps)%substeps===0,command=makeInput();
        if(nativeGrind&&f===(id==='darkslide'?2:0)){
          command.grindHeld=command.grindPressed=true;
          [command.moveX,command.moveY]=grindDirections[id]??[1,0];
        }
        if(id==='darkslide'&&f===0)command.moveX=-1;
        if((flatJump||vertSpecial)&&p.state==='air'&&edgeFrame)airFrames++;
        if(flatJump){
          command.jumpHeld=f>=12&&f<42;command.jumpPressed=f===12;command.jumpReleased=f===42;
          if(nativeFootFlip&&p.state==='air'&&edgeFrame){
            if(airFrames===4){command.spinPressed=command.spinHeld=true;command.moveX=id==='heel'||id==='varial-heel'||id==='inward-heel'?1:id==='varial'||id==='hardflip'?-1:0;command.moveY=id==='shove'||id==='varial'||id==='varial-heel'?-1:id==='imposs'||id==='hardflip'||id==='inward-heel'?1:0;}
          }else if(nativeGrab&&p.state==='air'){
            command.grabHeld=airFrames>=3&&airFrames<22;
            if(airFrames===3){command.moveX=(id==='melon'||id==='method'||id==='stalefish')?-1:(id==='nose'||id==='tail')?0:1;command.moveY=(id==='nose'||id==='method'||id==='mute')?1:(id==='tail'||id==='stalefish'||id==='japan')?-1:0;command.grabPressed=true;}
          }
        }else if(vertSpecial){
          command.jumpHeld=landedAt===null;
          if(p.state==='air'&&airFrames===1)command.moveX=nativeTwist?1:-1;
          if(p.state==='air'&&airFrames===3){
            if(nativeTwist){command.moveY=-1;command.grabPressed=command.grabHeld=true;}
            else{command.moveX=1;command.spinPressed=command.spinHeld=true;}
          }
        }else if(nativeRevert){
          if(f===36||f===120){p.revertT=.3;command.transferPressed=true;}
        }else if(nativeLip){
          command.moveY=lipEnteredAt===null?1:lipExitSent?-1:0;command.grindHeld=lipEnteredAt===null;
          if(lipEnteredAt===null&&f>=11){
            command.moveX=id==='nose'?-1:id==='tail'?1:0;
            if(id==='rock')command.moveY=-1;
          }
          if(lipEnteredAt!==null&&!lipExitSent&&time>=lipEnteredAt+1.3){command.jumpPressed=command.jumpHeld=true;lipExitSent=true;}
        }else if(nativeWall){
          command.grindHeld=f<36;command.jumpHeld=f>=30&&f<36;command.jumpPressed=f===30;command.jumpReleased=f===36;
        }else if(nativeManual){
          if(f===30)p.tryManual(id==='Manual'?1:-1);
          command.jumpHeld=f>=108&&f<120;command.jumpPressed=f===108;command.jumpReleased=f===120;
        }else{
          command.jumpHeld=f>=126&&f<138;command.jumpPressed=f===126;command.jumpReleased=f===138;
          // Commit the side hop before release. Post-pop input alone spins
          // along the same rail and correctly ends in a solid-bar impact.
          if(f>=136&&f<154)command.moveX=1;
        }
        // Subsample the tightly coupled Impossible wrap with the same 60 Hz
        // input edges. Held controls persist between those input frames.
        if(edgeFrame)previousCommand={...command};
        else if(previousCommand){
          Object.assign(command,previousCommand);
          for(const key of Object.keys(command))if(/Pressed$|Released$/.test(key))command[key]=false;
        }
        if((pipeStudy||flatJump)&&landedAt!==null&&time>landedAt+.25){p.runTime+=dt;p.syncVisual(makeInput(),dt);}
        else {p.rawInput=command;p.step(dt,command,arena);}
        if(nativeLip&&p.lipStallT>0&&lipEnteredAt===null){lipEnteredAt=time;assert.equal(p.lipStyle,id,'wrong lip-stall entry');}
        if(nativeLip&&lipExitSent&&p.grounded&&p.lipStallT<=0&&landedAt===null)landedAt=time;
        if((flatJump||vertSpecial)&&airFrames>0&&p.grounded&&landedAt===null)landedAt=time;
        stateTrace.push({time,state:p.state,lip:p.lipStallT>0,wall:p.wallriding,manual:p.manualing,grounded:p.grounded,y:p.pos.y,
          ...(nativeGrind?{x:p.pos.x,railLateral:p.grindAirLat}:{}),
          ...(nativeRevert?{stance:p.stance,reverting:p.revertPoseT>0}:{}),
          ...(nativeOllie?{ollie:p.boardOllieAir,velocity:p.vVel,source:presentation.skate.sourceName}:{}),
          ...(nativeTwist?{twist:p.specialGrab?.id===id,completed:p.specialGrabLanding,rotation:p.grabSpinAngle-p.specialGrabStartAngle,stance:p.stance,grabWeight:p.grabPose}:{}),
          ...(nativeBackflip?{backflip:!!p.specialFlip}:{}),
          ...(nativeFootFlip?{flipping:p.flipT>0}:{}),
          ...(nativeGrab?{grabPhase:p.grabPhase,grabWeight:p.grabPose,stance:p.stance,deckYaw:p.deckYawOffset}:{})});
        // The grind input buffers in the air. Read the style at the catch,
        // when the rail actually owns the deck, and throughout the hold.
        if(nativeGrind&&p.state==='grind'){
          assert.equal(p.grindStyle,id==='darkslide'?'board':id,`Wrong entry for ${entry.name}`);
          if(id==='darkslide')assert.equal(p.specialGrind?.id,'darkslide');
        }
        assert.equal(p.isBailing,false,`${entry.name} route bailed at ${time}`);
        return;
      }
      p.rawInput=makeInput();p.runTime=Math.max(0,time);p.balance=0;p.stance=1;p.speed=8;
      p.charging=false;p.chargeTimer=0;
      const flightStart=.35,flightEnd=entry.duration-.55,flight=Math.max(0,Math.min(1,(time-flightStart)/(flightEnd-flightStart)));
      const airborne=!hold&&(category==='flip'||category==='grab'||id==='Ollie'||category==='special')&&time>=flightStart&&time<flightEnd;
      p.state=category==='grind'||id==='darkslide'?'grind':airborne||id==='Wallride'?'air':'ride';p.grounded=p.state==='ride';
      p.airborneT=airborne?time-flightStart:0;p.launchVy=8;p.vVel=airborne?8*(1-2*flight):0;
      p.grindStyle=category==='grind'?id:'board';p.grindRail=p.state==='grind'?rail:null;p.grindT=4;p.grindDir=p.grindCrossDir=p.grindApproachSide=p.grindYawDir=1;
      p.grabKind=category==='grab'?id:'mute';p.grabPhase=category==='grab'&&time>.55&&time<flightEnd-.3?'held':'none';
      p.grabT=p.grabPhase==='held'?1:0;
      p.specialGrind=id==='darkslide'?SPECIAL_TRICKS[2]:null;
      const specialProgress=Math.max(0,Math.min(1,(time-.6)/.9));
      p.specialGrab=id==='the-900'&&time>=.6&&specialProgress<1?SPECIAL_TRICKS[1]:null;
      p.specialGrabLanding=id==='the-900'&&specialProgress===1;
      p.nineHundredPose=id==='the-900'&&time>=.6;
      if(id==='the-900')p.grabKind='mute';
      if(p.specialGrab)p.grabPhase=specialProgress>.12&&specialProgress<.83?'held':'none';
      p.specialFlip=id==='kickflip-mctwist'&&time>=.6&&specialProgress<1?SPECIAL_TRICKS[0]:null;
      const flip=DECK_TRICKS.find(t=>t.kind===id),trickProgress=flip?Math.max(0,Math.min(1,(time-.6)/flip.duration)):0;
      p.flipKind=flip?.kind??'kick';p.flipDuration=p.specialFlip?.duration??flip?.duration??1;
      p.flipT=p.specialFlip?(1-specialProgress)*p.flipDuration:flip&&time>=.6&&trickProgress<1?(1-trickProgress)*flip.duration:0;
      const smooth=specialProgress*specialProgress*(3-2*specialProgress);
      p.grabSpinAngle=id==='the-900'?Math.PI*5*smooth:0;
      p.deckYawOffset=flip&&trickProgress===1?flip.yaw*Math.PI*2:0;
      p.revertPoseT=0;p.revertPoseSign=1;
      p.manualing=id==='Manual'?1:id==='Nose Manual'?-1:0;p.lipStallT=category==='lip'?5:0;p.lipStyle=category==='lip'?id:'axle';
      p.boardOllieAir=(id==='Ollie'||id==='kickflip-mctwist')&&airborne;p.wallriding=id==='Wallride';p.wallridePose=p.wallriding?1:0;p.wallNormal.set(1,0,0);
      p.pos.set(0,p.state==='grind'?.95:category==='lip'?.8:p.wallriding?1:airborne?Math.sin(Math.PI*flight)*1.15:0);p.prevPos.copy(p.pos);
      if(native){p.state='ride';p.grounded=true;p.grindRail=null;p.grindStyle='normal';p.specialGrind=null;p.manualing=0;p.lipStallT=0;p.wallriding=false;p.pos.set(0,0,0);p.prevPos.copy(p.pos);}
      p.syncVisual(makeInput(),dt);
    }
    presentation.skate.setActive(native);
    if(rideStudy)presentation.skate.reset(true);
    for(let i=nativeMount?20:90;i>0;i--)pose(rideStudy?-i/tickFps:-1);
    if(nativeGrind){
      p.state='air';p.grounded=false;p.grindRail=null;p.regrindCd=0;
      p.grindVel=p.speed=12;p.vVel=-1;p.balanceBoostT=60;p.balance=p.balanceVel=0;p.stance=1;
      level.grindRails.length=0;level.rails.length=0;level.grindRails.push(runRail);level.rails.push(runRail);
      // Leave room to approach from this side until the buffered catch.
      p.pos.set(id==='lip'?.12:id==='board'?-.40:0,.8+.25,0);p.prevPos.copy(p.pos);
      p.axisF.set(id==='lip'||id==='board'?.3:0,0,-1).normalize();p.axisL.set(p.axisF.z,0,-p.axisF.x);
      p.visualYaw=Math.atan2(p.axisF.x,p.axisF.z)-Math.PI;
      if(id==='darkslide')p.special.award(1200);
    }else if(pipeStudy){
      p.pos.set(0,.01,2.8);p.prevPos.copy(p.pos);p.speed=20;p.grounded=true;p.state='ride';p.freeSkate=true;p.grindRail=null;p.lipStallT=0;
      p.groundHit=p.queryGround(lipLevel);if(p.groundHit)p.rideNormal.copy(p.groundHit.normal);p.balanceBoostT=60;p.charging=false;p.chargeTimer=0;p.stance=1;
      if(id==='tail'){p.deckYawOffset=Math.PI;p.stance=-1;}
      if(vertSpecial)p.special.award(1200);
    }else if(nativeWall){
      p.pos.set(.2,3,0);p.prevPos.copy(p.pos);p.speed=12;p.vVel=2;p.state='air';p.grounded=false;p.wallriding=false;p.wallridePose=0;p.wallCoolT=0;
      p.axisF.set(-.45,0,-1).normalize();p.axisL.set(p.axisF.z,0,-p.axisF.x);p.airFromSkate=p.freeSkate=true;p.airMomentum=true;p.airGrav='board';
    }else if(nativeManual||nativeRevert||flatJump){
      level.grindRails.length=0;level.rails.length=0;p.pos.set(0,0,0);p.prevPos.copy(p.pos);p.state='ride';p.grounded=true;p.speed=12;p.manualing=0;p.balanceBoostT=60;
      if(flatJump){
        p.groundHit=p.queryGround(level);p.rideNormal.copy(p.groundHit.normal);
        // Park and campaign grabs now share the rider's speed and axis.
        p.charging=false;p.chargeTimer=0;p.speed=8;
      }
    }
    for(let f=0;f<=Math.round(entry.duration*tickFps);f++){
      pose(f/tickFps);if(f%2!==0&&!rideStudy&&!pipeStudy&&!flatJump&&!nativeRevert)continue;
      const live=[...binding.joints.values()].map(node=>node.getWorldPosition(new THREE.Vector3()));
      if(rideStudy&&p.freeSkate&&presentation.skate.phase!=='mount'){
        // Park footwork translates the already proportioned pelvis. A clear
        // preserves externally moved joints, so measure and remove the extra
        // height that would otherwise be added again in the authoring rig.
        const hips=binding.joints.get('hips'),shown=hips.position.clone();
        p.syncCharacterAppearance({upperArmRestAngleWeight:0});
        const extra=hips.position.clone().sub(shown);
        p.clearCharacterAppearance();hips.position.sub(extra);
      }else p.clearCharacterAppearance();
      const scalars=Object.fromEntries(p.animationRig.deformations.map(d=>[d.controlId,p.playerAnimationBridge.deformationValue(d.controlId)]));
      p.playerAnimationBridge.restoreDeformationStates(true);
      const captured=binding.capturePose();captured.scalars=scalars;
      // Round-trip the exact same bone/deformation data used by the Studio.
      binding.applyPose(captured,{resetUnspecified:true});p.playerAnimationBridge.applyDeformations(scalars);p.syncCharacterAppearance({upperArmRestAngleWeight:0});
      let i=0;for(const node of binding.joints.values())maxRoundtrip=Math.max(maxRoundtrip,node.getWorldPosition(new THREE.Vector3()).distanceTo(live[i++]));
      // Keep the real entry/swing/drop orientation, while centering travel
      // along the long rail so it stays reviewable in a small card.
      const canonical=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),Math.PI);
      const outer=canonical.clone().invert().multiply(p.group.quaternion);
      const body=captured.joints.skateBody;
      body.quaternion=outer.clone().multiply(new THREE.Quaternion().fromArray(body.quaternion)).toArray();
      const offset=new THREE.Vector3(native?p.pos.x:0,p.pos.y,pipeStudy?p.pos.z:0).applyQuaternion(canonical.clone().invert());
      body.position=new THREE.Vector3().fromArray(body.position).applyQuaternion(outer).add(offset).toArray();
      frames.push({time:f/tickFps,pose:captured,boardVisible:p.boardG.visible});
    }
    let clip=a.createAnimationClip({id:entry.clipId,name:`Skate · ${entry.number} · ${entry.name}`,rigId:base.id,duration:entry.duration});
    clip.tags=['skate','review',entry.category];clip.loop={mode:'loop',seamless:false};
    clip.metadata={skateReviewId:entry.id,skateReviewRevision:SKATE_REVIEW_REVISION,reviewCapture:true,
      description:'Editable gameplay capture for review. Gameplay retains its procedural source until a repair is accepted.'};
    if(native){
      assert.ok((rideStudy||nativeRevert||stateTrace.some(s=>s.state==='air'))&&stateTrace.at(-1).grounded,`${entry.name} must exit and land`);
      if(rideStudy){
        assert.ok(stateTrace.every(s=>s.grounded&&s.state==='ride'),`${entry.name} left the road`);
        clip.loop.seamless=true;
      }
      if(nativeMount){
        assert.deepEqual(stateTrace.filter((s,i)=>!i||s.phase!==stateTrace[i-1].phase).map(s=>s.phase),
          ['foot','mount','charge','dismount','foot'],'S41 must start and end on foot');
        assert.ok(stateTrace.some(s=>s.source==='BR_RUN_FWD_50_INTO_MOUNT')&&stateTrace.at(-1).source==='player.idle');
        clip.metadata.boardInk=stateTrace.filter((s,i)=>!i||s.ink!==stateTrace[i-1].ink).map(s=>[s.time,s.ink]);
      }
      if(nativeGrind){
        assert.ok(stateTrace.some(s=>s.state==='grind'));
        const catchTime=stateTrace.find(s=>s.state==='grind').time;
        const launch=stateTrace.find(s=>s.state==='air'&&s.time>catchTime),landing=stateTrace.find(s=>s.grounded&&s.time>launch?.time);
        assert.ok(launch&&Math.abs(launch.railLateral)>1,`${entry.name} must use held side-hop intent`);
        assert.ok(landing&&Math.abs(landing.x)>.7,`${entry.name} must land clear of the solid rail`);
      }
      if(nativeLip)assert.ok(stateTrace.some(s=>s.lip)&&lipExitSent,'lip cycle must enter and exit');
      if(nativeWall)assert.ok(stateTrace.some(s=>s.wall),'wallride cycle never attached');
      if(nativeManual)assert.ok(stateTrace.some(s=>s.manual!==0)&&stateTrace.at(-1).manual===0,'manual cycle must load and release');
      if(nativeRevert)assert.ok(stateTrace.some(s=>s.stance===-1)&&stateTrace.at(-1).stance===1,'reverts must alternate normal/fakie');
      if(nativeFootFlip)assert.ok(stateTrace.some(s=>s.flipping)&&landedAt!==null,`${entry.name} must pop, flick and land`);
      if(nativeGrab)assert.ok(stateTrace.some(s=>s.grabPhase==='held')&&landedAt!==null&&stateTrace.at(-1).grabWeight===0,`${entry.name} must grab, release and land: ${JSON.stringify({held:stateTrace.filter(s=>s.grabPhase==='held').length,landedAt,last:stateTrace.at(-1),kind:p.grabKind})}`);
      if(nativeBackflip)assert.ok(stateTrace.some(s=>s.backflip)&&landedAt!==null,'Backflip must launch, rotate and land');
      if(nativeOllie)assert.ok(stateTrace.some(s=>s.ollie)&&landedAt!==null,'Ollie must pop and land');
      if(nativeTwist){
        const complete=stateTrace.find(s=>s.completed);
        assert.ok(stateTrace.some(s=>s.twist&&s.grabWeight>.95)&&complete&&landedAt!==null&&
          Math.abs(complete.rotation-complete.stance*5*Math.PI)<1e-6,'Tornado Twist must grab, complete the 900 and land');
      }
      clip.metadata.transitionCapture='native Player.step inputs';
      clip.metadata.presentation='GameplayAnimationPresentation';
      clip.metadata.transitionEvidence=stateTrace.filter((s,i)=>rideStudy||nativeOllie||nativeTwist||nativeGrab||i===0||s.state!==stateTrace[i-1].state||s.lip!==stateTrace[i-1].lip||s.wall!==stateTrace[i-1].wall||s.manual!==stateTrace[i-1].manual||s.stance!==stateTrace[i-1].stance||s.reverting!==stateTrace[i-1].reverting||s.backflip!==stateTrace[i-1].backflip||s.flipping!==stateTrace[i-1].flipping);
      clip.metadata.reviewRailHeight=pipeStudy?3.05:.8;
      if(pipeStudy){clip.metadata.reviewPipe=true;clip.metadata.captureFps=60;}
      if(flatJump||nativeRevert||rideStudy)clip.metadata.captureFps=tickFps;
      if(denseCapture)clip.metadata.inputFps=60;
    }
    clip.metadata.boardVisibility=frames.filter((f,i)=>i===0||f.boardVisible!==frames[i-1].boardVisible).map(f=>[f.time,f.boardVisible]);
    const track=(kind,target,values)=>{
      // Match the breathing idle across the wrap without touching the first
      // running step, the pickup, or any of the airborne trick captures.
      if(rideStudy)closeLoop(values.length-1,nativeMount?8:14,i=>values[i],(i,v)=>{values[i]=v;},(a,b,t)=>
        kind==='quaternion'?new THREE.Quaternion().fromArray(a).slerp(new THREE.Quaternion().fromArray(b),t).normalize().toArray():
        kind==='scalar'?THREE.MathUtils.lerp(a,b,t):a.map((n,i)=>THREE.MathUtils.lerp(n,b[i],t)));
      const identity=kind==='scale'?[1,1,1]:kind==='quaternion'?[0,0,0,1]:kind==='position'?[0,0,0]:1;
      const distance=(a,b)=>typeof a==='number'?Math.abs(a-b):Math.hypot(...a.map((n,i)=>n-b[i]));
      if(values.every(v=>distance(v,identity)<1e-6))return;
      const constant=values.every(v=>distance(v,values[0])<1e-6);
      const kept=new Set([0,values.length-1]);
      const tolerance=denseCapture?(kind==='quaternion'?.0002:.00005):kind==='quaternion'?.0009:.0002;
      const segments=[[0,values.length-1]];
      while(!constant&&segments.length){
        const [start,end]=segments.pop();let worst=tolerance,index=-1;
        for(let j=start+1;j<end;j++){
          const t=(frames[j].time-frames[start].time)/(frames[end].time-frames[start].time);
          let error;
          if(kind==='quaternion')error=new THREE.Quaternion().fromArray(values[start]).slerp(new THREE.Quaternion().fromArray(values[end]),t).angleTo(new THREE.Quaternion().fromArray(values[j]));
          else {const interpolated=typeof values[start]==='number'?values[start]+(values[end]-values[start])*t:values[start].map((v,i)=>v+(values[end][i]-v)*t);error=distance(interpolated,values[j]);}
          if(error>worst){worst=error;index=j;}
        }
        if(index>=0){kept.add(index);segments.push([start,index],[index,end]);}
      }
      const keys=(constant?[0]:[...kept].sort((a,b)=>a-b)).map(i=>({id:`k${i}`,time:frames[i].time,value:values[i],interpolation:'linear'}));
      clip.tracks.push({id:`${kind}:${target}`,name:kind==='scalar'?`Elasticity · ${target}`:undefined,kind,target,keys});
    };
    for(const id of binding.joints.keys())for(const kind of ['position','quaternion','scale'])
      track(kind,id,frames.map(f=>f.pose.joints[id][kind]));
    // Constant controls still own their channel, preventing a second elastic
    // layer from being added over the captured shared gameplay profiles.
    for(const control of base.controls){
      const values=frames.map(f=>f.pose.scalars[control.id]??control.defaultValue);
      if(values.every(v=>Math.abs(v-1)<1e-6))clip.tracks.push({id:`scalar:${control.id}`,kind:'scalar',target:control.id,keys:[{id:'k0',time:0,value:1,interpolation:'linear'}]});
      else track('scalar',control.id,values);
    }
    clip=withCharacterElasticity(clip,rig);clips.push(clip);
    console.log(`${entry.number} ${entry.name}: ${clip.tracks.length} tracks`);
  }
  const rank=new Map(SKATE_REVIEW_ENTRIES.map((entry,i)=>[entry.clipId,i]));
  clips.sort((a,b)=>rank.get(a.id)-rank.get(b.id));
  presentation.dispose();assets.ink.dispose();runtime.dispose();
  level.dispose();
  lipLevel.dispose();wallLevel.dispose();
  assert.ok(maxRoundtrip<.003,`Capture changed the visible rig by ${maxRoundtrip}m`);
  const source=cp.execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
  await fs.mkdir('public/animations/skate-review',{recursive:true});
  // Six decimal places retain sub-millimetre reconstruction while reducing
  // transfer and parse cost. Each entry remains ordinary editable keys.
  const json=JSON.stringify({revision:SKATE_REVIEW_REVISION,source,fps,maxRoundtrip,previousSignatures,clips},(_k,v)=>typeof v==='number'?Math.round(v*1e6)/1e6:v);
  await fs.writeFile('public/animations/skate-review/catalog.json',json+'\n');
  console.log(`Captured ${clips.length} clips, ${(json.length/1048576).toFixed(2)} MiB, max round-trip ${maxRoundtrip.toFixed(6)}m.`);
},{animationScheme:'native'});
