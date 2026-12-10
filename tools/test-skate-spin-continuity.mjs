// A stick-spun ollie, frame by frame. The half turn that flips his stance must
// not cut to another pose as the spin starts, whip his head or whirl the deck
// as he lands, or come down any rougher than the same ollie without the spin;
// and the rail it may come down on instead must take him without a cut either.
// A grab or a deck flip begun in that air is the controller's own pose: he must
// come to it by degrees too, with the flipped deck the controller's from its
// first step and the grabbing hand exactly on the deck once the grab is in.
// (The two specials turn the whole of him with his deck under his feet: there
// the deck is eased with him, and his feet stay on it.)
// Nor may a frame drawn between two of those steps show him anywhere but between them.
//   --observe  the measurements behind the summary line
//   --trace    every frame of every run
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
import {withSkateRuntime,makeInput} from './jungle-cup-harness.mjs';

const bank=async name=>JSON.parse(gunzipSync(await readFile(new URL(`../public/motion-study/${name}/motion.json.gz`,import.meta.url))));
const [skate,jak]=await Promise.all([bank('skate'),bank('jak')]);
const observe=process.argv.includes('--observe'),trace=process.argv.includes('--trace');
// A lane of open floor, and beside it one with a rail to come down on.
const RAIL_LANE=40;
await withSkateRuntime(async({server,scene,level,Player,THREE,CONST})=>{
  const {PlayableSkateMotion}=await server.ssrLoadModule('/src/skateReferenceLab/playableMotion.ts');
  const {RigBinding,createPlayerStarterAnimationSuite}=await server.ssrLoadModule('/src/animation/index.ts');
  const {createJakDirectSuite,JAK_DIRECT_PHYSICS}=await server.ssrLoadModule('/tools/jak-direct-motion.ts');
  const {createCharacterAnimationRuntime}=await server.ssrLoadModule('/src/characterAnimationRuntime.ts');
  // The game's rider (the motion library over the controller) and the controller's own pose beside it.
  const players=[new Player(scene),new Player(scene)],[p,native]=players;
  const runtimes=players.map((player,i)=>{
    const binding=RigBinding.fromSculptRuntime(player.animationRig.root),base=createPlayerStarterAnimationSuite(binding.definition);
    return createCharacterAnimationRuntime(player,i===0?createJakDirectSuite(base,binding.definition,jak):base);
  });
  p.onFootJumpStudy={...JAK_DIRECT_PHYSICS,flip:true};
  const source=new PlayableSkateMotion(p,skate,{continuousTransitions:true});
  const deg=THREE.MathUtils.radToDeg,wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),yaw=v=>Math.atan2(v.x,v.z);
  const joint=(player,id)=>player.animationRig.jointsById.get(id).node;
  const column=(node,at)=>new THREE.Vector3().fromArray(node.matrixWorld.elements,at).normalize();
  // A joint's facing and its up, off the drawn matrix (the scaled rig shears a decomposed turn).
  const axes=node=>[column(node,8),column(node,4)];
  const turned=(a,b)=>deg(Math.max(a[0].angleTo(b[0]),a[1].angleTo(b[1])));
  // The joints a pose is told by, for whether two riders are in the same one.
  const POSE=['hips','chest','head','elbowLeft','elbowRight','wristLeft','wristRight','kneeLeft','kneeRight','ankleLeft','ankleRight'];
  const apart=(a,b)=>a.elements.reduce((most,value,i)=>Math.max(most,Math.abs(value-b.elements[i])),0);
  const sample=player=>{
    player.group.updateMatrixWorld(true);
    const travel=yaw(player.axisF)+(player.speed<0?Math.PI:0),deck=player.boardG;
    const nose=column(deck,8),deckAt=deck.getWorldPosition(new THREE.Vector3()),hold=deck.userData.skateGrab;
    // The whole of him is laid onto his board's lie: the ground's while he rides it, and in a board air
    // the line of his flight. His pose is told in his own frame, with that lie taken off him.
    const lie=player.rootSurfaceAlignment.clone(),upright=lie.clone().invert(),headAt=joint(player,'head').getWorldPosition(new THREE.Vector3()).sub(player.pos);
    return {head:axes(joint(player,'head')),hips:axes(joint(player,'hips')),nose,headAt,
      lie,headOwn:axes(joint(player,'head')).map(v=>v.applyQuaternion(upright)),headAtOwn:headAt.clone().applyQuaternion(upright),
      deck:deck.matrixWorld.clone(),pose:POSE.map(id=>joint(player,id).matrixWorld.clone()),
      // How high each sole stands off the deck, in the deck's own frame,
      soles:['left','right'].map(side=>deck.worldToLocal(player.riderG.getObjectByName(`socket-foot-${side}`).getWorldPosition(new THREE.Vector3())).y),
      // and how far the grabbing hand is from its hold on the deck (the controller's own measure of it).
      hold:hold?player.riderG.getObjectByName(hold.hand).getWorldPosition(new THREE.Vector3()).distanceTo(new THREE.Vector3(...hold.target)):null,
      gaze:deg(wrap(yaw(column(player.riderG.getObjectByName('socket-look'),8))-travel)),
      noseYaw:deg(wrap(yaw(nose)-travel)),
      // How high each ankle stands off the deck's own plane.
      feet:['ankleLeft','ankleRight'].map(id=>joint(player,id).getWorldPosition(new THREE.Vector3()).sub(deckAt).dot(column(deck,4))),
      lead:joint(player,'ankleRight').getWorldPosition(new THREE.Vector3()).sub(joint(player,'ankleLeft').getWorldPosition(new THREE.Vector3())).dot(player.axisF)};
  };
  // What is drawn between two steps is each joint part-way from the one to the other. It must lie
  // between them: no further round from either than they are from each other.
  const drawnBetween=(player,before,after)=>{
    let excess=0;
    for(const alpha of [.25,.5,.75]){
      player.applyRenderInterpolation(alpha);const mid=sample(player);player.restoreRenderPose();
      for(const key of ['head','hips'])excess=Math.max(excess,Math.max(turned(mid[key],before[key]),turned(mid[key],after[key]))-turned(after[key],before[key]));
      excess=Math.max(excess,deg(Math.max(mid.nose.angleTo(before.nose),mid.nose.angleTo(after.nose))-after.nose.angleTo(before.nose)));
    }
    return excess;
  };
  let between=0,lies=0;
  /** One ollie off the flat. `stick(airFrame, spun)` is the stick while he is in
   * the air and `press(input, airFrame)` the buttons; `rail` has him reach for
   * the rail beside the open lane; `lift` adds height, for a turn a flat ollie
   * has no time for. */
  const fly=({stance,stick=()=>0,press=null,deckYaw=0,rail=false,lift=0,special=false})=>{
    source.setActive(false);
    players.forEach((player,i)=>{
      player.enterLevel('spin-flow');player.respawn(level,true,true,{position:new THREE.Vector3(rail?RAIL_LANE:0,.02,0),heading:new THREE.Vector3(0,0,-1)});runtimes[i].restart();
      player.freeSkate=player.airFromSkate=true;player.skateMountT=-1;player.sidePose=player.deckPose=player.skatePose=1;
      player.stance=stance;player.deckYawOffset=deckYaw;player.state='ride';player.grounded=true;player.speed=12;player.camDir.set(0,0,-1);
      if(special)player.special.award(1200);
    });
    source.setActive(true);
    const input=makeInput(),frames=[];
    let air=-1,landed=-1,caught=-1,previous=null;
    const step=()=>{
      for(const player of players){player.rawInput=input;player.step(CONST.fixedStep,input,level);player.commitRenderStep(level);}
      level.update(CONST.fixedStep);input.consumeEdges();
      assert.ok(p.pos.distanceTo(native.pos)<1e-8&&p.state===native.state&&p.stance===native.stance&&p.deckYawOffset===native.deckYawOffset,'presentation changed gameplay');
    };
    for(let f=0;f<120;f++)step();
    input.jumpHeld=true;input.jumpPressed=true;for(let f=0;f<18;f++)step();
    input.jumpHeld=false;input.jumpReleased=true;
    for(let f=0;f<320;f++){
      const airborne=p.state==='air'&&!p.grounded,airFrame=air<0?0:frames.length-air;
      input.moveX=airborne?stick(airFrame,Math.abs(p.grabSpinAngle)):0;
      if(press){if(airborne)press(input,airFrame);else input.grabHeld=input.spinHeld=false;}
      const reach=rail&&airborne&&airFrame>=16;
      input.grindPressed=reach&&!input.grindHeld;input.grindHeld=reach||p.state==='grind';
      step();
      if(air<0&&p.state==='air'&&!p.grounded){air=frames.length;if(lift)for(const player of players)player.vVel+=lift;}
      if(air>=0&&landed<0&&p.grounded)landed=frames.length;
      if(caught<0&&p.state==='grind')caught=frames.length;
      const s=[sample(p),sample(native)],[lib,own]=s,d=source.diagnostics;
      frames.push({drawn:previous?drawnBetween(p,previous[0],lib):0,nativeDrawn:previous?drawnBetween(native,previous[1],own):0,spin:p.grabSpinAngle,owner:d.nativeOwner,across:d.across,gaze:lib.gaze,noseYaw:lib.noseYaw,feet:lib.feet,lead:[lib.lead,own.lead],
        // (their decks may tip differently; it is the way each points that must agree)
        noseAgreement:Math.cos(yaw(lib.nose)-yaw(own.nose)),
        head:previous?turned(lib.head,previous[0].head):0,hips:previous?turned(lib.hips,previous[0].hips):0,
        headStep:previous?lib.headAt.distanceTo(previous[0].headAt):0,nose:previous?deg(lib.nose.angleTo(previous[0].nose)):0,
        headOwn:previous?turned(lib.headOwn,previous[0].headOwn):0,headStepOwn:previous?lib.headAtOwn.distanceTo(previous[0].headAtOwn):0,
        lie:previous?deg(lib.lie.angleTo(previous[0].lie)):0,
        nativeHead:previous?turned(own.head,previous[1].head):0,nativeNose:previous?deg(own.nose.angleTo(previous[1].nose)):0,
        nativeHeadStep:previous?own.headAt.distanceTo(previous[1].headAt):0,
        // How unlike the controller's own his deck and his pose are, where the pose is meant to be the controller's.
        grabPose:p.grabPose,flipT:p.flipT,deckGap:apart(lib.deck,own.deck),poseGap:Math.max(...lib.pose.map((matrix,i)=>apart(matrix,own.pose[i]))),
        soles:lib.soles,nativeSoles:own.soles,hold:lib.hold});
      previous=s;
      if(Math.max(landed,caught)>=0&&frames.length-Math.max(landed,caught)>40)break;
    }
    assert.ok(air>=0&&(rail?caught:landed)>air,rail?'the ollie did not come down on the rail':'the ollie did not leave the ground and come back');
    assert.equal(p.isBailing,false,'he bailed');
    // The lie he is laid onto comes round by degrees too: lined up with his flight at no more than the
    // 360 degrees a second the line-up is allowed (6 a step), and never cut to.
    const lie=Math.max(...frames.map(frame=>frame.lie));
    assert.ok(lie<6.5,`stance ${stance}${rail?', rail':''}: the lie he is laid onto turned ${lie.toFixed(1)} deg in a step`);
    lies=Math.max(lies,lie);
    // A flipped stance writes the same rider under a root turned half round: the frame drawn between
    // the last step of the air and the first of the landing had him or his deck part-way about.
    for(const [key,whose] of [['drawn','he'],['nativeDrawn','the controller\'s own pose']]){
      const worst=frames.reduce((a,b)=>a[key]>b[key]?a:b),at=frames.indexOf(worst);
      assert.ok(worst[key]<1,`stance ${stance}${rail?', rail':''}: ${whose} was drawn ${worst[key].toFixed(1)} deg outside the two steps it lay between (frame ${at}, air ${air}, ${rail?`caught ${caught}`:`landed ${landed}`})`);
      between=Math.max(between,worst[key]);
    }
    const run={frames,air,landed,caught,stance:p.stance,deckYaw:p.deckYawOffset,style:p.grindStyle};
    if(trace)console.log(`stance ${stance}${rail?', rail':''}: air ${air}, ${rail?`caught ${caught} (${run.style})`:`landed ${landed}`}\n`+frames.slice(air,(rail?caught:landed)+14).map((f,i)=>
      `${String(air+i).padStart(3)} spin ${f.spin.toFixed(2)} across ${f.across.toFixed(3)} owner ${f.owner} | gaze ${f.gaze.toFixed(1)} nose ${f.noseYaw.toFixed(1)} | head ${f.head.toFixed(1)} hips ${f.hips.toFixed(1)} step ${f.headStep.toFixed(3)} deck ${f.nose.toFixed(1)} drawn ${f.drawn.toFixed(2)} native ${f.nativeDrawn.toFixed(2)} | feet ${f.feet.map(v=>v.toFixed(3)).join(' ')}`).join('\n'));
    return run;
  };
  const peak=(frames,key,from,to)=>Math.max(...frames.slice(from,to).map(frame=>frame[key]));
  const halfTurn=direction=>(airFrame,spun)=>spun<Math.PI-.02?direction:0;
  const grab=(from,to)=>(input,airFrame)=>{input.grabPressed=airFrame===from;input.grabHeld=airFrame>=from&&airFrame<to;};
  const flip=at=>(input,airFrame)=>{input.spinPressed=input.spinHeld=airFrame===at;};
  /** A grab or a deck flip begun in the air of `run`. Its pose is the controller's own, and the library's
   * air is not like it: through an ollie the controller's rider is stretched up off the deck, half a metre
   * and more above the library's. Cut to, as it was, the first step of a grab turned his head 53 degrees
   * and put it 0.64 m from where it had been, and of a flip 58 degrees and 0.69 m. He comes to it by
   * degrees: a grab by the time its hand is on the deck (0.15 s, 9 steps), a flip in 0.25 s (15 steps). */
  const HANDOVER_STEPS={grab:9,flip:15};
  const trick=(label,kind,{frames,air,landed},spun=false)=>{
    const first=frames.findIndex((frame,i)=>i>air&&frame.owner!==null),steps=HANDOVER_STEPS[kind];
    assert.ok(first>air&&first+steps<landed,`${label}: the ${kind} did not begin in the air`);
    assert.equal(frames[first].owner,kind==='grab'?'grab / release':'spin',`${label}: not the ${kind} this case is about`);
    const back=frames.findIndex((frame,i)=>i>first&&frame.owner===null);
    assert.ok(back>first+steps&&back<landed,`${label}: the ${kind} was not over before he landed`);
    // No cut as it begins (the stick, held, turns him 8.6 degrees a step by itself)...
    assert.ok(frames[first].head<(spun?12:6)&&frames[first].headStep<(spun?.1:.08),
      `${label}: cut to the ${kind}'s pose as it began (${frames[first].head.toFixed(1)} deg, ${frames[first].headStep.toFixed(3)} m)`);
    // ...nor a jump in any step on the way. A flip's body is eased over the lean its controller throws
    // in three steps. A grab is a reach of the whole body, and has to be over when the hand is on the
    // deck: the controller's own rider moves his head 0.22 m a step through it, and he no faster.
    // (Spun, his head turns with him and, turning blind, comes round the long way besides: the
    // library's own spun air turns it up to 21 degrees a step.)
    const head=peak(frames,'head',first,first+steps),headStep=peak(frames,'headStep',first,first+steps),hips=peak(frames,'hips',first,first+steps);
    const [headMost,stepMost,hipsMost]=spun?[25,.22,16]:kind==='grab'?[15,.2,10]:[10,.1,6];
    assert.ok(head<headMost&&headStep<stepMost&&hips<hipsMost,
      `${label}: head ${head.toFixed(1)} deg and ${headStep.toFixed(3)} m, hips ${hips.toFixed(1)} deg in a step on the way into the ${kind}`);
    if(kind==='grab'){
      const own=peak(frames,'nativeHeadStep',first,first+steps);
      assert.ok(headStep<own*1.1+.01,`${label}: reached for the grab faster than the controller's own rider (${headStep.toFixed(3)} m a step against ${own.toFixed(3)})`);
      // The deck comes up to his hand with him, and his feet stay stood on it: no deeper into it or
      // higher off it than they were in the air he left or are in the grab.
      const deck=peak(frames,'nose',first,first+steps);
      assert.ok(deck<(spun?14:8),`${label}: the deck turned ${deck.toFixed(1)} deg in a step on the way into the grab`);
      const between=[...frames[first-1].soles,...frames.slice(first,first+steps).flatMap(frame=>frame.nativeSoles)],low=Math.min(...between),high=Math.max(...between);
      const soles=frames.slice(first,first+steps).flatMap(frame=>frame.soles);
      assert.ok(Math.min(...soles)>low-.005&&Math.max(...soles)<high+.005,
        `${label}: feet left the deck on the way into the grab (${Math.min(...soles).toFixed(3)}..${Math.max(...soles).toFixed(3)} m over it, against ${low.toFixed(3)}..${high.toFixed(3)})`);
      // Once the grab is in it is the controller's whole: the hand on its hold, to the controller's own tolerance.
      const held=frames.filter(frame=>frame.grabPose>1-1e-9);
      assert.ok(held.length>0,`${label}: the grab never came in`);
      for(const frame of held)assert.ok(frame.poseGap<1e-6&&frame.deckGap<1e-6&&frame.hold!==null&&frame.hold<.006,
        `${label}: a grab that is in is not the controller's own (pose ${frame.poseGap.toExponential(1)}, deck ${frame.deckGap.toExponential(1)}, hand ${frame.hold===null?'not holding':`${(frame.hold*1000).toFixed(1)} mm off its hold`})`);
    }else{
      // A flipped deck is the controller's from its first step: it is never blended out of the still one he stood on.
      const deck=peak(frames,'deckGap',first,back);
      assert.ok(deck<1e-6,`${label}: the flipping deck is not the controller's own (${deck.toExponential(1)})`);
    }
    // Then the pose is the controller's alone, until the library has it back; and it is handed back as gently as it was.
    const after=peak(frames,'poseGap',first+steps,back);
    assert.ok(after<1e-6,`${label}: still short of the controller's pose after the hand-over (${after.toExponential(1)})`);
    assert.ok(spun||frames[back].head<6&&frames[back].headStep<.09,`${label}: cut back to the library's air (${frames[back].head.toFixed(1)} deg, ${frames[back].headStep.toFixed(3)} m)`);
    tricks.push({label,kind,spun,firstHead:+frames[first].head.toFixed(2),firstStep:+frames[first].headStep.toFixed(3),head:+head.toFixed(2),headStep:+headStep.toFixed(3),hips:+hips.toFixed(2),
      nativeHeadStep:+peak(frames,'nativeHeadStep',first,first+steps).toFixed(3),backHead:+frames[back].head.toFixed(2),backStep:+frames[back].headStep.toFixed(3)});
  };
  /** The two specials (a full meter, two taps of the stick and the button) turn the whole of him: the
   * Backflip over backwards with his deck under his feet, the Tornado Twist two and a half times round
   * with a hand on it. Neither deck is flipped out from under him, so each is eased with him and stood
   * on throughout: eased as a flipped deck's rider is, the Backflip's body came after a deck that had
   * gone, one foot 0.11 m down through it and the other 0.10 m off it. */
  const backflip=(input,airFrame)=>{input.moveX=airFrame>=1&&airFrame<3?-1:airFrame>=3&&airFrame<6?1:0;input.spinPressed=input.spinHeld=airFrame===4;};
  const twist=(input,airFrame)=>{input.moveX=airFrame>=1&&airFrame<3?1:0;input.moveY=airFrame>=3&&airFrame<6?-1:0;input.grabPressed=airFrame===4;input.grabHeld=airFrame>=4;};
  const special=(label,owner,steps,{frames,air,landed})=>{
    const first=frames.findIndex((frame,i)=>i>air&&frame.owner!==null);
    assert.ok(first>air&&first+steps<landed,`${label}: the special did not begin in the air`);
    assert.equal(frames[first].owner,owner,`${label}: not the special this case is about`);
    const back=frames.findIndex((frame,i)=>i>first&&frame.owner===null);
    assert.ok(back>first+steps&&back<landed,`${label}: the special was not over before he landed`);
    // (the stick that calls it turns him 8.6 degrees in the step it begins. It is told in his own frame: these
    // airs are steepened a step after they begin, and his board is brought into line with the steeper flight
    // from the next time its landing is plotted, which is this same step.)
    assert.ok(frames[first].headOwn<12&&frames[first].headStepOwn<.1,
      `${label}: cut to the special's pose as it began (${frames[first].headOwn.toFixed(1)} deg, ${frames[first].headStepOwn.toFixed(3)} m)`);
    const head=peak(frames,'head',first,first+steps),headStep=peak(frames,'headStep',first,first+steps);
    assert.ok(head<25&&headStep<.22,`${label}: head ${head.toFixed(1)} deg and ${headStep.toFixed(3)} m in a step on the way into the special`);
    const between=[...frames[first-1].soles,...frames.slice(first,first+steps).flatMap(frame=>frame.nativeSoles)],low=Math.min(...between),high=Math.max(...between);
    const soles=frames.slice(first,first+steps).flatMap(frame=>frame.soles);
    assert.ok(Math.min(...soles)>low-.005&&Math.max(...soles)<high+.005,
      `${label}: feet left the deck on the way into the special (${Math.min(...soles).toFixed(3)}..${Math.max(...soles).toFixed(3)} m over it, against ${low.toFixed(3)}..${high.toFixed(3)})`);
    const after=Math.max(peak(frames,'poseGap',first+steps,back),peak(frames,'deckGap',first+steps,back));
    assert.ok(after<1e-6,`${label}: still short of the controller's pose after the hand-over (${after.toExponential(1)})`);
    specials.push({label,firstHead:+frames[first].head.toFixed(2),firstStep:+frames[first].headStep.toFixed(3),head:+head.toFixed(2),headStep:+headStep.toFixed(3),
      nativeHeadStep:+peak(frames,'nativeHeadStep',first,first+steps).toFixed(3),soles:[+Math.min(...soles).toFixed(3),+Math.max(...soles).toFixed(3)]});
  };
  const results=[],rails=[],tricks=[],specials=[];
  for(const stance of [-1,1]){
    const plain=fly({stance});
    assert.equal(plain.stance,stance);assert.equal(plain.deckYaw,0);
    const settle=[plain.landed,plain.landed+14];
    const standing=plain.frames.slice(plain.air,plain.landed+14).flatMap(frame=>frame.feet),low=Math.min(...standing),high=Math.max(...standing);
    for(const direction of [-1,1]){
      const run=fly({stance,stick:halfTurn(direction)}),{frames,air,landed}=run,label=`stance ${stance}, stick ${direction}`;
      const first=frames.findIndex(frame=>frame.spin!==0),open=Math.sign(frames[first].spin)===-stance;
      // The controller: a landed half turn is switch, on a deck that stays turned under him.
      assert.equal(run.stance,-stance,`${label}: the half turn did not land switch`);
      assert.ok(Math.cos(run.deckYaw)<-.999,`${label}: the deck was put back the other way round at the landing`);
      // The library keeps the pose the whole way: no other owner is cut to for the spin.
      assert.ok(frames.slice(air+1,landed+14).every(frame=>frame.owner===null),`${label}: the spin was handed to another pose`);
      assert.ok(frames[first].headStep<.08&&frames[first].head<6,
        `${label}: cut to another pose as the spin began (${frames[first].headStep.toFixed(3)} m, ${frames[first].head.toFixed(1)} deg)`);
      // He is across to his landing stance by the half turn...
      assert.ok(frames[landed-1].across>.999,`${label}: not yet in his landing stance at touchdown`);
      // ...so touching down changes nothing, and what follows is the plain ollie's own landing.
      for(const key of ['head','hips','nose'])
        assert.ok(frames[landed][key]<1,`${label}: ${key} jumped ${frames[landed][key].toFixed(2)} deg in the touchdown frame`);
      for(const key of ['head','hips','headStep']){
        const mine=peak(frames,key,landed,landed+14),usual=peak(plain.frames,key,...settle);
        assert.ok(mine<usual*1.1+.01,`${label}: ${key} comes down rougher than a plain ollie (${mine.toFixed(3)} against ${usual.toFixed(3)})`);
      }
      // Through the air his head comes round with the turn (the long way, turning blind)...
      const headPeak=peak(frames,'head',air,landed);
      assert.ok(headPeak<(open?12:21),`${label}: head whipped ${headPeak.toFixed(1)} deg in a frame`);
      // ...and lands looking where his new stance looks: the plain ollie's look, mirrored.
      const mirrored=deg(wrap(THREE.MathUtils.degToRad(frames[landed].gaze+plain.frames[plain.landed].gaze)));
      assert.ok(Math.abs(mirrored)<3,`${label}: landed looking ${mirrored.toFixed(1)} deg off his new stance's line`);
      // The deck goes round with him and stays there, pointing where the controller's own has it,
      const deckPeak=peak(frames,'nose',air,landed+30);
      assert.ok(deckPeak<18,`${label}: the deck whirled ${deckPeak.toFixed(1)} deg in a frame`);
      assert.ok(Math.abs(frames[landed+30].noseYaw)>170,`${label}: the deck did not stay turned`);
      assert.ok(frames.every(frame=>frame.noseAgreement>.8),`${label}: the deck turned around under the rider`);
      // his feet no further off it, or into it, than a plain ollie has them,
      const feet=frames.slice(air,landed+14).flatMap(frame=>frame.feet);
      assert.ok(Math.min(...feet)>low-.03&&Math.max(...feet)<high+.03,
        `${label}: feet left the deck (${Math.min(...feet).toFixed(3)}..${Math.max(...feet).toFixed(3)} m over it, against ${low.toFixed(3)}..${high.toFixed(3)})`);
      // and the same foot leading as the controller's pose has.
      for(const at of [air,landed+20])assert.ok(frames[at].lead[0]*frames[at].lead[1]>0,`${label}: lead foot inverted`);
      // The controller's own pose (grabs, flips, the other schemes) lands the same turn without a whip either.
      assert.ok(frames[landed].nativeHead<6,`${label}: native head whipped ${frames[landed].nativeHead.toFixed(1)} deg at touchdown`);
      assert.ok(peak(frames,'nativeNose',air,landed+10)<12,`${label}: native deck flipped at touchdown`);
      results.push({stance,direction,side:open?'open':'blind',firstSpinHead:+frames[first].head.toFixed(2),firstSpinStep:+frames[first].headStep.toFixed(3),
        airHeadPeak:+headPeak.toFixed(2),touchdownHead:+frames[landed].head.toFixed(3),landingHeadPeak:+peak(frames,'head',landed,landed+14).toFixed(2),
        plainLandingHeadPeak:+peak(plain.frames,'head',...settle).toFixed(2),deckPeak:+deckPeak.toFixed(2),nativeTouchdownHead:+frames[landed].nativeHead.toFixed(2)});
    }
    // The stick let go early: the spin runs on to the half turn by itself, faster, and lands the same.
    // Begun late, with the take-off's own blend done: he is turned from the frame it starts, and lands the same.
    for(const [name,stick] of [['flicked',f=>f<12?1:0],['late',(f,spun)=>f>=8&&spun<Math.PI-.02?1:0]]){
      const {frames,air,landed,stance:after}=fly({stance,stick});
      assert.equal(after,-stance,`${name} half turn did not land switch`);
      assert.ok(frames.slice(air+1,landed+14).every(frame=>frame.owner===null),`${name} half turn was handed to another pose`);
      for(const key of ['head','hips','nose'])assert.ok(frames[landed][key]<1.5,`${name} half turn: ${key} jumped ${frames[landed][key].toFixed(2)} deg at touchdown`);
      assert.ok(peak(frames,'head',air,landed)<21&&peak(frames,'nose',air,landed)<20,`${name} half turn whipped in the air`);
    }
    // A full turn brings him back to his own stance, his deck as it was.
    for(const deckYaw of [0,Math.PI]){
      const full=fly({stance,stick:(f,spun)=>spun<Math.PI*2-.02?1:0,deckYaw,lift:4.5}),{frames,landed}=full;
      assert.equal(full.stance,stance,'a full turn changed his stance');
      assert.ok(Math.abs(Math.cos(full.deckYaw)-Math.cos(deckYaw))<1e-9,'a full turn turned his deck');
      assert.ok(frames.some(frame=>frame.across>.999),'a full turn never passed through his other stance');
      assert.ok(frames[landed-1].across<.01,'a full turn did not bring him back to his own stance');
      assert.ok(frames[landed].head<1&&frames[landed].nose<1,'a full turn jumped at touchdown');
      assert.ok(frames.every(frame=>frame.noseAgreement>.8),'the deck turned around under a full turn');
    }
    // A grab and a deck flip out of the plain ollie: early, while the take-off's own blend is still
    // running, and late. Then with the stick held, which turns him under the hand-over; and after a
    // half turn, where his root is written the other way round under his new stance.
    for(const [from,to] of [[8,19],[2,13],[14,23]])trick(`stance ${stance}, grab from ${from}`,'grab',fly({stance,press:grab(from,to)}));
    for(const at of [6,11])trick(`stance ${stance}, flip at ${at}`,'flip',fly({stance,press:flip(at)}));
    trick(`stance ${stance}, grab part-way round a half turn`,'grab',fly({stance,stick:halfTurn(1),press:grab(8,19),lift:2}),true);
    trick(`stance ${stance}, flip part-way round a half turn`,'flip',fly({stance,stick:halfTurn(-1),press:flip(6),lift:2}),true);
    trick(`stance ${stance}, grab after a half turn`,'grab',fly({stance,stick:halfTurn(1),press:grab(24,34),lift:4.5}));
    special(`stance ${stance}, Backflip`,'deck trick',HANDOVER_STEPS.flip,fly({stance,press:backflip,special:true,lift:7}));
    special(`stance ${stance}, Tornado Twist`,'grab / release',HANDOVER_STEPS.grab,fly({stance,press:twist,special:true,lift:9}));
    // Down on a rail instead. Straight on to it, turned or not, he is taken as he
    // comes: no cut to the grind's pose, and the deck left the way round it was.
    for(const direction of [0,-1,1]){
      const {frames,caught,stance:after,deckYaw,style}=fly({stance,stick:direction?halfTurn(direction):undefined,rail:true}),label=`stance ${stance}, stick ${direction}, rail`;
      assert.equal(style,'normal',`${label}: not the plain grind this case is about`);
      assert.equal(after,direction?-stance:stance,`${label}: wrong stance on the rail`);
      assert.ok(direction?Math.cos(deckYaw)<-.999:deckYaw===0,`${label}: the deck was turned round under him on the catch`);
      assert.ok(frames[caught].head<8&&frames[caught].headStep<.1,`${label}: cut to the grind's pose (${frames[caught].head.toFixed(1)} deg, ${frames[caught].headStep.toFixed(3)} m)`);
      const head=peak(frames,'head',caught,caught+14),hips=peak(frames,'hips',caught,caught+14),deck=peak(frames,'nose',caught,caught+14);
      assert.ok(head<18&&hips<8&&deck<3,`${label}: head ${head.toFixed(1)}, hips ${hips.toFixed(1)}, deck ${deck.toFixed(1)} deg in a frame as he was taken`);
      rails.push({stance,direction,catchHead:+frames[caught].head.toFixed(2),head:+head.toFixed(2),hips:+hips.toFixed(2),deck:+deck.toFixed(2)});
    }
    // Reaching across it for a slide part-way through the turn, the rail has to bring him round
    // a long way. He is brought round: never thrown the other way about in a frame.
    for(const direction of [-1,1])for(const from of [15,11]){
      const {frames,caught,style}=fly({stance,stick:f=>f>=from?direction:0,rail:true}),label=`stance ${stance}, stick ${direction} from ${from}, rail`;
      assert.ok(style==='board'||style==='lip',`${label}: not the slide this case is about (${style})`);
      assert.ok(frames[caught].head<14&&frames[caught].hips<14&&frames[caught].nose<14,`${label}: thrown round on the catch`);
      const head=peak(frames,'head',caught,caught+14),hips=peak(frames,'hips',caught,caught+14),deck=peak(frames,'nose',caught,caught+14);
      assert.ok(head<60&&hips<45&&deck<45,`${label}: head ${head.toFixed(1)}, hips ${hips.toFixed(1)}, deck ${deck.toFixed(1)} deg in a frame as he was brought round`);
      rails.push({stance,direction,from,style,catchHead:+frames[caught].head.toFixed(2),head:+head.toFixed(2),hips:+hips.toFixed(2),deck:+deck.toFixed(2)});
    }
  }
  source.dispose();runtimes.forEach(r=>r.dispose());
  if(observe)console.log(JSON.stringify({results,rails,tricks,specials},null,2));
  const most=(rows,key)=>Math.max(...rows.map(row=>row[key]));
  console.log(`PASS ${results.length} landed half turns (both stances, both ways), 4 flicked or late, 4 full turns: no cut as the spin starts (head <= ${most(results,'firstSpinHead')} deg, ${most(results,'firstSpinStep')} m), head <= ${most(results,'airHeadPeak')} deg/step through the air, touchdown <= ${most(results,'touchdownHead')} deg, landing no rougher than a plain ollie, deck <= ${most(results,'deckPeak')} deg/step and left turned, native touchdown <= ${most(results,'nativeTouchdownHead')} deg. ${rails.length} rail catches: head <= ${most(rails.filter(r=>!r.style),'catchHead')} deg on the catch of a plain grind, deck <= ${most(rails.filter(r=>!r.style),'deck')} deg/step; slides brought round at hips <= ${most(rails.filter(r=>r.style),'hips')} deg/step. ${tricks.length} grabs and flips out of the ollie: no cut as one begins (head <= ${most(tricks.filter(t=>!t.spun),'firstHead')} deg, ${most(tricks.filter(t=>!t.spun),'firstStep')} m), a flip's body eased in at head <= ${most(tricks.filter(t=>t.kind==='flip'&&!t.spun),'headStep')} m/step under the controller's own deck, a grab reached at head <= ${most(tricks.filter(t=>t.kind==='grab'&&!t.spun),'headStep')} m/step (the controller's own rider ${most(tricks.filter(t=>t.kind==='grab'&&!t.spun),'nativeHeadStep')}) and the controller's whole once it is in. ${specials.length} specials: begun at head <= ${most(specials,'firstHead')} deg, ${most(specials,'firstStep')} m, feet on the deck throughout. Every frame drawn between two steps lies between them (within ${between.toFixed(2)} deg).`);
  console.log(`The lie he is laid onto turned ${lies.toFixed(1)} deg in a step at most.`);
},{levelEntry:{id:'spin-flow',name:'Spin continuity',data:{v:1,name:'Spin continuity',spawn:[0,.02,0],killY:-30,
  components:[{t:'platform',p:[0,-.5,0],s:[400,1,2000],edgeGrinding:false},{t:'rail',p:[RAIL_LANE,.8,-50],len:40,yaw:0},{t:'gate',p:[0,0,-900]}]}}});
