import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {withSkateRuntime} from './jungle-cup-harness.mjs';

await withSkateRuntime(async ({player:p,server,THREE})=>{
  const a=await server.ssrLoadModule('/src/animation/index.ts');
  const {SKATE_REVIEW_ENTRIES,SKATE_REVIEW_REVISION,withSkatePresentationRig,addSkateReviewClips,skateReviewSignature,skateBoardVisibleAt}=await server.ssrLoadModule('/src/animation/skateCatalog.ts');
  const data=JSON.parse(await readFile(new URL('../public/animations/skate-review/catalog.json',import.meta.url),'utf8'));
  const rig=withSkatePresentationRig(a.RigBinding.fromSculptRuntime(p.animationRig.root).definition);
  assert.equal(a.validateRigDefinition(rig).valid,true,JSON.stringify(a.validateRigDefinition(rig)));
  assert.equal(data.revision,SKATE_REVIEW_REVISION);assert.equal(data.clips.length,SKATE_REVIEW_ENTRIES.length);
  assert.equal(new Set(data.clips.map(c=>c.id)).size,data.clips.length);
  const original=a.createPlayerStarterAnimationSuite(rig),merged=addSkateReviewClips(original,data);
  for(const clip of original.clips)assert.deepEqual(merged.clips.find(c=>c.id===clip.id),clip,'review import replaced gameplay clip');
  const parsed=a.parseAnimationSuite(a.stringifyAnimationSuite(merged));
  const edited=structuredClone(parsed),target=edited.clips.find(c=>c.id===SKATE_REVIEW_ENTRIES[26].clipId);
  target.playbackSpeed=.37;target.tracks[0].keys[0].value=[.2,.3,.4];
  edited.clips=edited.clips.filter(c=>c.id!==SKATE_REVIEW_ENTRIES[0].clipId);
  assert.equal(addSkateReviewClips(edited,data),edited,'reimport must preserve edits and intentional deletions');
  for(const source of data.clips)assert.equal(skateReviewSignature(source),skateReviewSignature(parsed.clips.find(c=>c.id===source.id)),'draft normalization must not look like a pose edit');
  const legacy=structuredClone(parsed);legacy.metadata.skateReviewRevision=data.revision-1;
  const untouched=legacy.clips.find(c=>c.id===SKATE_REVIEW_ENTRIES[26].clipId);
  untouched.tracks.find(t=>t.kind==='position').keys[0].value[1]+=.03;
  const previousSignatures=Object.fromEntries(legacy.clips.filter(c=>c.metadata?.reviewCapture).map(c=>[c.id,[skateReviewSignature(c)]]));
  untouched.name='My nosegrind review';untouched.playbackSpeed=.37;
  const repaired=legacy.clips.find(c=>c.id===SKATE_REVIEW_ENTRIES[27].clipId);
  repaired.tracks.find(t=>t.kind==='position').keys[0].value[1]+=.4;
  legacy.clips=legacy.clips.filter(c=>c.id!==SKATE_REVIEW_ENTRIES[0].clipId);
  const upgraded=addSkateReviewClips(legacy,{...data,previousSignatures});
  const refreshed=upgraded.clips.find(c=>c.id===untouched.id);
  assert.equal(skateReviewSignature(refreshed),skateReviewSignature(data.clips.find(c=>c.id===untouched.id)),'untouched old captures must receive the new transitions');
  assert.equal(refreshed.playbackSpeed,.37);assert.equal(refreshed.name,'My nosegrind review');
  assert.deepEqual(upgraded.clips.find(c=>c.id===repaired.id),repaired,'source upgrade overwrote a repaired pose');
  assert.ok(!upgraded.clips.some(c=>c.id===SKATE_REVIEW_ENTRIES[0].clipId),'source upgrade resurrected a deleted study');
  // S41 grew from a short loop into a full on-foot round trip. Refresh
  // untouched source, retaining preferences, edits and intentional removal.
  const mount=data.clips.find(c=>c.metadata.skateReviewId==='basic:Skate mount');
  const oldMount={...structuredClone(mount),duration:3.2,name:'My step-on',playbackSpeed:.4};
  const mountCatalog={...data,clips:[mount],previousSignatures:{[mount.id]:[skateReviewSignature(oldMount)]}};
  const upgradeMount=clips=>addSkateReviewClips({...legacy,clips},mountCatalog).clips;
  const [replaced]=upgradeMount([oldMount]);
  assert.equal(replaced.duration,5);assert.equal(replaced.name,oldMount.name);assert.equal(replaced.playbackSpeed,.4);
  oldMount.tracks.find(t=>t.kind==='position').keys[0].value[1]+=.1;
  assert.deepEqual(upgradeMount([oldMount]),[oldMount]);assert.deepEqual(upgradeMount([]),[]);
  const oldName=structuredClone(parsed);oldName.metadata.skateReviewRevision=data.revision-1;
  const renamed=oldName.clips.find(c=>c.id==='player.skate-study.special-the-900');
  renamed.name='Skate · S39 · The 900';renamed.tracks.find(t=>t.kind==='position').keys[0].value[1]+=.13;
  const migratedName=addSkateReviewClips(oldName,data).clips.find(c=>c.id===renamed.id);
  assert.equal(migratedName.name,'Skate · S39 · Tornado Twist');assert.deepEqual(migratedName.tracks,renamed.tracks,'rename replaced user-authored motion');
  renamed.name='My spinning grab';
  assert.equal(addSkateReviewClips(oldName,data).clips.find(c=>c.id===renamed.id).name,'My spinning grab','rename overwrote a custom study name');
  const oldBackflip=oldName.clips.find(c=>c.id==='player.skate-study.special-kickflip-mctwist');
  oldBackflip.name='Skate · S38 · Kickflip McTwist';oldBackflip.tracks.find(t=>t.kind==='position').keys[0].value[1]+=.13;
  const newBackflip=addSkateReviewClips(oldName,data).clips.find(c=>c.id===oldBackflip.id);
  assert.equal(newBackflip.name,'Skate · S38 · Backflip');assert.deepEqual(newBackflip.tracks,oldBackflip.tracks);
  const visibility={metadata:{boardVisibility:[[0,false],[.5,true],[2,false]]}};
  assert.equal(skateBoardVisibleAt(visibility,.49),false);assert.equal(skateBoardVisibleAt(visibility,.5),true);assert.equal(skateBoardVisibleAt(visibility,2),false);

  const before=[];p.group.traverse(node=>before.push({node,p:node.position.clone(),q:node.quaternion.clone(),s:node.scale.clone(),visible:node.visible}));
  p.enterAnimationPreview();
  const binding=a.RigBinding.fromDefinition(p.animationRig.root,rig),motion=a.createProceduralMotionContext();
  const {boardGroundClearance}=await server.ssrLoadModule('/src/skateReferenceLab/boardGrounding.ts');
  const {evaluateSkateboardHalfWidth,evaluateSkateboardSurfaceHeight}=await server.ssrLoadModule('/src/skateboard/model.ts');
  const ridePhases={
    'basic:Skate idle':['ride'],'basic:Rolling':['ride'],'basic:Charge idle':['charge'],
    'basic:Idle to charge':['ride','charge','ride'],'basic:Skate mount':['foot','mount','charge','dismount','foot'],
  };
  const board=binding.joints.get('skateBoard'),settings=board.userData.settings,scale=settings.overallScale;
  const up=new THREE.Vector3(0,1,0),support=new THREE.Plane().setFromNormalAndCoplanarPoint(up,p.group.position);
  const shoes=['Left','Right'].flatMap(side=>['sole','shoe','shoe-foxing'].map(name=>
    binding.joints.get('ankle'+side).getObjectByName(name+'-'+side.toLowerCase())));
  function checkDeck(at){
    assert.ok(boardGroundClearance(board,support)>-.001,`${at} wheels penetrated the ground`);
    // The board tilts past a shoe at pickup. Test the actual curved tail,
    // which an ankle point or rectangular footprint cannot represent.
    const inverse=board.matrixWorld.clone().invert(),point=new THREE.Vector3();
    let gap=Infinity;
    for(const mesh of shoes){
      const transform=inverse.clone().multiply(mesh.matrixWorld),positions=mesh.geometry.attributes.position;
      for(let i=0;i<positions.count;i++){
        point.fromBufferAttribute(positions,i).applyMatrix4(transform).divideScalar(scale);
        if(point.z< -settings.deckTailLength||point.z>settings.deckNoseLength)continue;
        const u=2*point.z/(settings.deckNoseLength+settings.deckTailLength);
        if(Math.abs(point.x)>evaluateSkateboardHalfWidth(settings,u))continue;
        gap=Math.min(gap,scale*(point.y-settings.boardToGroundDistance-evaluateSkateboardSurfaceHeight(settings,point.x,point.z)));
      }
    }
    assert.ok(gap>=-.001,`${at} shoe penetrated the deck (${gap} m)`);
    return gap;
  }
  let frames=0;
  for(const entry of SKATE_REVIEW_ENTRIES){
    const clip=parsed.clips.find(c=>c.id===entry.clipId);assert.ok(clip,entry.name);
    assert.ok(clip.tracks.some(t=>t.kind==='quaternion'&&t.keys.length>1),`${entry.name} is a static placeholder`);
    assert.ok(clip.tracks.some(t=>t.kind==='scalar'),'captured elasticity is missing');
    assert.ok(clip.tracks.some(t=>t.target==='skateBoard'),'board was omitted from capture');
    assert.equal(clip.metadata.reviewCapture,true);
    const trace=clip.metadata.transitionEvidence;
    const ride=ridePhases[entry.id];
    if(ride){
      assert.equal(clip.metadata.transitionCapture,'native Player.step inputs');
      assert.equal(clip.metadata.captureFps,60);assert.equal(clip.loop.seamless,true);
      assert.deepEqual(trace.filter((s,i)=>!i||s.phase!==trace[i-1].phase).map(s=>s.phase),ride);
      assert.ok(trace.every(s=>s.grounded&&s.state==='ride'&&s.stance===-1));
      if(entry.id==='basic:Skate idle')assert.ok(trace.every(s=>s.standing&&s.speed===0));
      if(entry.id==='basic:Rolling')assert.ok(trace.every(s=>!s.standing&&s.speed>0));
      if(entry.id==='basic:Skate mount'){
        assert.deepEqual(clip.metadata.boardVisibility.map(e=>e[1]),[false,true,false]);
        assert.equal(clip.metadata.boardInk.filter(e=>e[1]===0).length,2);
        for(const [time,visible] of clip.metadata.boardVisibility)
          assert.equal(skateBoardVisibleAt(clip,Math.round(time*60)/60),visible,'missed a board cue when scrubbing by frame');
        assert.equal(trace[0].source,'player.idle');assert.equal(trace.at(-1).source,'player.idle');
        assert.ok(trace.some(s=>s.source==='BR_RUN_FWD_50_INTO_MOUNT'));
        assert.ok(trace.some(s=>s.source==='BR_DISMOUNT_LO_INTO_STAND_0'));
      }
    }
    if(trace)assert.equal(clip.metadata.presentation,'GameplayAnimationPresentation',`${entry.name} lacks the final gameplay layer`);
    if(entry.id==='basic:Ollie'||entry.id==='special:the-900'){
      assert.equal(clip.metadata.transitionCapture,'native Player.step inputs');
      assert.equal(clip.metadata.captureFps,60);
      const flight=trace.filter(s=>s.state==='air');
      assert.ok(flight.length>10&&trace[0].grounded&&trace.at(-1).grounded,`${entry.name} must show takeoff and landing`);
      if(entry.id==='basic:Ollie'){
        assert.ok(flight.every(s=>s.ollie)&&flight[0].velocity>0&&flight.at(-1).velocity<0,
          'S05 lost its rising or falling ollie phase');
        assert.ok(flight.some(s=>/^OLLIE_(LOW|HIGH)_A$/.test(s.source)),'S05 must show the playable hang');
      }else{
        const finish=flight.find(s=>s.completed);
        assert.ok(clip.metadata.reviewPipe&&flight.some(s=>s.twist&&s.grabWeight>.95)&&finish,
          'S39 needs a vert approach, sustained grip and release before landing');
        assert.ok(Math.abs(finish.rotation-finish.stance*5*Math.PI)<1e-5,'S39 must finish the full 900 degrees');
      }
    }
    if(['grab:indy','grab:melon','grab:nose','grab:tail','grab:method','grab:mute','grab:stalefish','grab:japan'].includes(entry.id)){
      assert.equal(clip.metadata.transitionCapture,'native Player.step inputs');assert.equal(clip.metadata.captureFps,60);
      assert.ok(trace.some(s=>s.grabPhase==='held')&&trace.at(-1).grounded&&trace.at(-1).grabWeight===0,`${entry.name} must enter, grab, release and land`);
    }
    if(entry.id==='basic:Revert'){
      assert.equal(clip.metadata.captureFps,60);
      assert.equal(clip.metadata.transitionCapture,'native Player.step inputs');
      const switches=trace.filter((s,i)=>s.reverting&&!trace[i-1]?.reverting).map(s=>s.stance);
      assert.deepEqual(switches,[-1,1],'S09 must show two separated 180-degree stance switches');
    }
    if(['flip:kick','flip:heel','flip:shove','flip:imposs','flip:varial','flip:varial-heel','flip:hardflip','flip:inward-heel'].includes(entry.id)){
      assert.equal(clip.metadata.transitionCapture,'native Player.step inputs');
      assert.equal(clip.metadata.captureFps,240);
      assert.equal(clip.metadata.inputFps,60);
      assert.ok(trace.some(s=>s.flipping)&&trace.at(-1).grounded,`${entry.number} must show a real pop, flick and landing`);
    }
    if(entry.id==='special:kickflip-mctwist'){
      assert.equal(clip.metadata.transitionCapture,'native Player.step inputs');
      const launch=trace.find(s=>s.state==='air'),flip=trace.find(s=>s.backflip);
      assert.ok(launch&&flip&&flip.time-launch.time<.10,'S38 delays the flip until after the ollie');
      assert.ok(trace.at(-1).grounded,'S38 must show its landing');
    }
    if(['Grinds','Lip stalls'].includes(entry.category)||['basic:Manual','basic:Nose Manual','basic:Wallride','special:darkslide'].includes(entry.id)){
      assert.equal(clip.metadata.transitionCapture,'native Player.step inputs');
      assert.ok(trace.some(s=>s.state==='air')&&trace.at(-1).grounded,`${entry.name} does not show an exit and landing`);
    }
    if(entry.id.startsWith('grind:')||entry.id==='special:darkslide'){
      const caught=trace.find(s=>s.state==='grind');
      const launch=trace.find(s=>s.state==='air'&&s.time>caught?.time);
      const landing=trace.find(s=>s.grounded&&s.time>launch?.time);
      assert.ok(launch&&Math.abs(launch.railLateral)>1,`${entry.name} lost its native side-hop exit`);
      assert.ok(landing&&Math.abs(landing.x)>.7,`${entry.name} does not land clear of the rail`);
    }
    const samples=ride?Math.round(clip.duration*120):45;
    let first,previous;
    for(let f=0;f<samples+(ride?1:0);f++){
      p.applyAnimationDeformations({});
      const time=clip.duration*f/samples,pose=a.sampleComposedClip(clip,time,motion);
      binding.applyPose(pose,{resetUnspecified:true});p.applyAnimationDeformations(pose.scalars);p.syncCharacterAppearance({upperArmRestAngleWeight:0});
      p.group.updateMatrixWorld(true);
      if(ride){
        const at=`${entry.number} at ${time}s`,visible=skateBoardVisibleAt(clip,time);
        if(visible){
          const gap=checkDeck(at);
          if(entry.id!=='basic:Skate mount')assert.ok(gap<.025,`${at} rider floats above the deck`);
        }
        const frame={visible};
        for(const [id,maxStep] of Object.entries({skateBody:.06,head:.08,chest:.08,hips:.05,ankleLeft:.14,ankleRight:.14,skateBoard:.09})){
          const node=binding.joints.get(id);
          const current=frame[id]={p:node.getWorldPosition(new THREE.Vector3()),q:node.quaternion.clone()};
          if(previous&&(id!=='skateBoard'||visible&&previous.visible)){
            assert.ok(current.p.distanceTo(previous[id].p)<maxStep,`${at} ${id} jumped`);
            assert.ok(current.q.angleTo(previous[id].q)<.4,`${at} ${id} flipped`);
          }
          if(f===samples)assert.ok(current.p.distanceTo(first[id].p)<1e-4&&current.q.angleTo(first[id].q)<.001,`${entry.number} ${id} snapped on wrap`);
        }
        first??=frame;previous=frame;
      }
      for(const node of binding.joints.values())assert.ok(node.matrixWorld.elements.every(Number.isFinite),`${entry.name} produced invalid transforms`);
      for(const [key,value] of Object.entries(pose.scalars))assert.ok(value>=(rig.controls.find(c=>c.id===key)?.min??.55)-.01&&value<=(rig.controls.find(c=>c.id===key)?.max??1.75)+.01,`${entry.name} ${key} exceeds deformation bounds`);
      assert.ok(p.bodyGroup.scale.distanceTo(new THREE.Vector3(1.18,1.36,1.18))<1e-6,'capture scales the entire skeleton');
      frames++;
    }
  }
  p.exitAnimationPreview();
  for(const state of before){assert.ok(state.node.position.distanceTo(state.p)<1e-8);assert.ok(state.node.quaternion.angleTo(state.q)<1e-6);assert.ok(state.node.scale.distanceTo(state.s)<1e-8,`${state.node.name} scale after preview ${state.node.scale.toArray()} != ${state.s.toArray()}`);assert.equal(state.node.visible,state.visible);}
  const html=await readFile(new URL('../skate-pose-review.html',import.meta.url),'utf8');
  const { siteEntries } = await import('./site-entries.mjs');
  assert.ok(html.includes("location.protocol === 'file:'")&&html.includes('location.replace'));
  assert.equal(siteEntries.skatePoseReview, 'skate-pose-review.html', 'contact sheet is absent from production build');
  console.log(`PASS ${data.clips.length} editable skate captures; ${frames} finite playback frames, native entries/exits, independent elasticity, board tracks/visibility, safe source upgrades, saved edits/deletions, complete preview restoration and published/file-link entry.`);
});
