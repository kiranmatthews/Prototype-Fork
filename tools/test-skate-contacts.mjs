import assert from 'node:assert/strict';
import { withSkateRuntime, makeInput } from './jungle-cup-harness.mjs';

await withSkateRuntime(async ({player:p,level,THREE,server,step})=>{
  const {Rail}=await server.ssrLoadModule('/src/rails.ts');
  const {DECK_TRICKS,GRAB_TRICKS,GRIND_TRICKS,sampleBackflip,skateContactBounce}=await server.ssrLoadModule('/src/skateTricks.ts');
  const v=(...xyz)=>new THREE.Vector3(...xyz),up=v(0,1,0);
  let frames=0,maxFoot=0,maxHand=0;
  const tick=()=>{p.runTime+=1/60;p.syncVisual(makeInput(),1/60);frames++;};
  const settle=(count=65)=>{for(let f=0;f<count;f++)tick();};
  function reset(stance=1,heading=v(0,0,-1)){
    p.respawn(level,true,true,{position:v(0,5,0),heading});
    p.freeSkate=p.airFromSkate=true;p.visualYaw=Math.atan2(heading.x,heading.z)-Math.PI;
    p.sidePose=p.deckPose=p.skatePose=1;p.speed=10;p.stance=stance;p.skateMountT=-1;
    p.state='air';p.grounded=false;p.balance=0;p.wallridePose=0;p.grabPose=0;
    p.grindPoseX=p.grindPoseZ=p.grindYawPose=p.grindCrossPose=0;
    p.alignPose=p.slopePose=p.slopeRoll=0;p.specialGrind=p.specialFlip=p.specialGrab=null;
  }
  const world=(x,y,z)=>p.boardG.localToWorld(v(x,y,z));
  const contact=()=>p.boardG.userData.skateContact;
  const checkFeet=(label,tolerance=.006)=>{
    const error=contact()?.footError;maxFoot=Math.max(maxFoot,error);
    assert.ok(error<tolerance,`${label}: feet detached by ${error}m`);
  };
  // Charge deepens a natural standing-height skate posture, not a low squat.
  // Both stances must keep the soles on the same unmoving deck throughout.
  for(const stance of [-1,1]){
    reset(stance);p.state='ride';p.grounded=true;p.speed=0;p.charging=false;p.chargeTimer=0;
    const hips=()=>p.riderG.getObjectByName('hips').getWorldPosition(v());
    const foot=side=>p.riderG.getObjectByName(`socket-foot-${side}`).getWorldPosition(v());
    const height=()=>hips().y-(foot('left').y+foot('right').y)/2;
    const bend=side=>{
      const at=joint=>p.riderG.getObjectByName(`${joint}-${side}`).getWorldPosition(v());
      return at('knee').sub(at('hip')).angleTo(at('ankle').sub(at('knee')));
    };
    settle(100);const idleHeight=height(),idleBend=bend('left')+bend('right');
    assert.ok(idleHeight>.85&&idleHeight<1.05,'relaxed skate height should resemble standing idle');
    for(const side of ['left','right'])assert.ok(bend(side)>.10&&bend(side)<.62,'relaxed knees must be lightly bent, not locked or squatting');
    checkFeet('skate idle');
    const board=p.boardG.getWorldPosition(v());let previous=idleHeight;
    p.charging=true;p.chargeTimer=999;
    for(let frame=0;frame<100;frame++){
      tick();checkFeet('idle-to-charge');const current=height();
      assert.ok(Math.abs(current-previous)<.10,'charge transition snapped');previous=current;
      assert.ok(p.boardG.getWorldPosition(v()).distanceTo(board)<.001,'pose lift moved the board');
    }
    assert.ok(height()>idleHeight*.8&&height()<idleHeight-.035,'charge must load the legs without collapsing into a squat');
    for(const side of ['left','right'])assert.ok(bend(side)>.55&&bend(side)<1.15,'full-charge knees must stay in a natural, moderate bend');
    console.log(`Stance ${stance}: idle ${idleHeight.toFixed(3)} m, charge ${height().toFixed(3)} m; knees ${['left','right'].map(s=>(bend(s)*180/Math.PI).toFixed(1)).join('/')}°`);
    assert.ok(bend('left')+bend('right')>idleBend+.15,'charging needs visibly more knee bend');
    p.charging=false;p.chargeTimer=0;settle(100);
    assert.ok(Math.abs(height()-idleHeight)<.03,'released charge did not return within the relaxed breathing band');
  }
  let grinds=0;
  // Independent geometric requirements in both stances and rail directions,
  // on a horizontal rail and a sloped rail crossing the world axes.
  for(const slope of [false,true])for(const dir of [-1,1])for(const stance of [-1,1])for(const style of Object.keys(GRIND_TRICKS)){
    const rail=slope?new Rail([v(-30,9,14),v(30,3,-14)],false):new Rail([v(0,5,40),v(0,5,-40)],false);
    const t=rail.totalLength/2,tangent=rail.tangentAt(t).multiplyScalar(dir),right=v().crossVectors(up,tangent).normalize(),normal=v().crossVectors(tangent,right).normalize();
    reset(stance,tangent);p.state='grind';p.grindRail=rail;p.grindT=t;p.grindDir=dir;p.grindStyle=style;
    p.grindApproachSide=stance;p.grindCrossDir=dir;p.grindYawDir=stance;p.pos.copy(rail.pointAt(t)).addScaledVector(up,.15);p.prevPos.copy(p.pos);
    settle();
    const s=p.boardG.userData.settings,sc=s.overallScale,top=rail.pointAt(t).addScaledVector(normal,.09),hy=(s.wheelRadius-s.truckHangerRadius)*sc;
    const front=world(0,hy,s.frontTruckLocalZ*sc),rear=world(0,hy,s.rearTruckLocalZ*sc);
    const height=point=>point.clone().sub(top).dot(normal);
    const locked=point=>{assert.ok(Math.abs(height(point))<.002,`${style}: wrong hanger height`);assert.ok(Math.abs(point.clone().sub(top).dot(right))<.002,`${style}: hanger off rail`);};
    if(style==='normal'){locked(front);locked(rear);}
    if(style==='nose'||style==='crook'){locked(front);assert.ok(height(rear)>.15,'nose grind did not lift the rear truck');}
    if(style==='five0'){locked(rear);assert.ok(height(front)>.15,'5-0 did not lift the front truck');}
    if(style==='smith'||style==='feeble'){
      locked(rear);assert.ok(height(front)<-.15,'Smith/Feeble nose must hang below rail');
      assert.ok(front.clone().sub(rear).dot(right)*stance*(style==='smith'?1:-1)>.2,'Smith/Feeble must use approach/opposite sides');
    }
    if(style==='board'||style==='lip'){
      const belly=world(0,(s.boardToGroundDistance-s.deckThickness)*sc,0);assert.ok(belly.distanceTo(top)<.002,'slide must contact the deck belly');
      const forward=front.clone().sub(rear).normalize().dot(tangent);
      assert.ok(Math.abs(forward-(style==='board'?1:-1)*Math.sin(Math.PI/18))<.002,'slide deck must sit 10 degrees off crosswise with the correct end leading');
    }
    if(style==='crook')assert.ok(Math.abs(front.clone().sub(rear).normalize().dot(right))>.3,'crooked grind must be crooked');
    checkFeet(`${style}/${slope}/${dir}/${stance}`);grinds++;
    if(style==='board'||style==='lip'){
      p.deckYawOffset=Math.PI;settle();
      const noseDirection=world(0,0,1).sub(world(0,0,0)).normalize();
      assert.ok(Math.abs(noseDirection.dot(tangent)-(style==='board'?-1:1)*Math.sin(Math.PI/18))<.002,'reversed deck lost its opposing leading end');
      assert.ok(world(0,(s.boardToGroundDistance-s.deckThickness)*sc,0).distanceTo(top)<.002,'reversed slide lost its belly contact');
      checkFeet(`${style} reversed deck`);
    }
  }
  let grabs=0;
  const expected={indy:['trailing','toe'],melon:['leading','heel'],nose:['leading','nose'],tail:['trailing','tail'],method:['leading','heel'],mute:['leading','toe'],stalefish:['trailing','heel'],japan:['leading','toe']};
  for(const stance of [-1,1])for(const heading of [v(0,0,-1),v(1,0,0)])for(const grab of GRAB_TRICKS){
    reset(stance,heading);p.grabKind=grab.kind;p.grabPhase='held';settle();
    const info=p.boardG.userData.skateGrab;assert.ok(info,grab.kind);
    const leading=stance>0?'right':'left',trailing=stance>0?'left':'right';
    assert.equal(info.hand,`socket-grip-${expected[grab.kind][0]==='leading'?leading:trailing}`);
    const palm=p.riderG.getObjectByName(info.hand).getWorldPosition(v());
    const local=p.boardG.worldToLocal(palm.clone()),s=p.boardG.userData.settings,sc=s.overallScale;
    const edge=expected[grab.kind][1];
    if(edge==='nose')assert.ok(local.z>s.deckNoseLength*sc*.9,'nosegrab misses nose');
    else if(edge==='tail')assert.ok(local.z<-s.deckTailLength*sc*.9,'tailgrab misses tail');
    else {assert.ok(local.x*stance*(edge==='toe'?1:-1)>s.deckHalfWidth*sc*.9,`${grab.kind}: wrong edge`);assert.ok(Math.abs(local.z)<.3,'edge grab must be between feet');}
    const err=palm.distanceTo(v(...info.target));maxHand=Math.max(maxHand,err);assert.ok(err<.006,`${grab.kind}/${stance}: hand gap ${err}`);
    checkFeet(grab.kind);grabs++;
    p.grabPhase='none';settle(24);assert.equal(p.boardG.userData.skateGrab,undefined,'release keeps holding');checkFeet('released grab');
  }
  for(const stance of [-1,1])for(const type of [-1,1])for(const bal of [-.8,0,.8]){
    reset(stance);p.state='ride';p.grounded=true;p.manualing=type;p.balance=bal;settle();
    const s=p.boardG.userData.settings,sc=s.overallScale;
    const front=world(0,s.wheelRadius*sc,s.frontTruckLocalZ*sc).y-s.wheelRadius*sc-p.pos.y;
    const rear=world(0,s.wheelRadius*sc,s.rearTruckLocalZ*sc).y-s.wheelRadius*sc-p.pos.y;
    assert.ok(Math.abs(type>0?rear:front)<.009,'manual wheels lost ground');
    assert.ok((type>0?front:rear)>.10,'manual changed into the opposite trick');checkFeet('manual');
    const joint=name=>p.riderG.getObjectByName(name).getWorldPosition(v());
    const pelvisHeight=joint('hips').y-(joint('socket-foot-left').y+joint('socket-foot-right').y)/2;
    assert.ok(pelvisHeight>.80,'manual dropped the groin into the old trick squat');
    const bends=['left','right'].map(side=>joint('knee-'+side).sub(joint('hip-'+side)).angleTo(joint('ankle-'+side).sub(joint('knee-'+side))));
    assert.ok(Math.max(...bends)<1.30&&(bends[0]+bends[1])/2<.88,'manual knees are too deeply bent');
    if(bal===0){
      const arms=['shoulder-left','shoulder-right','wrist-left','wrist-right'].map(n=>p.riderG.getObjectByName(n));
      // Nonuniform segment scales can leave decomposed world quaternions non-unit.
      const before=arms.map(n=>n.getWorldQuaternion(new THREE.Quaternion()).normalize());
      const excursion=arms.map(()=>0);
      for(let f=0;f<48;f++){
        tick();checkFeet('manual balance motion');
        for(let i=0;i<arms.length;i++)excursion[i]=Math.max(excursion[i],before[i].angleTo(arms[i].getWorldQuaternion(new THREE.Quaternion()).normalize()));
      }
      for(let i=0;i<arms.length;i++)assert.ok(excursion[i]>.08,`${arms[i].name} does not make visible manual balance corrections: ${excursion[i]}`);
    }
  }
  for(const stance of [-1,1]){
    reset(stance);const rail=new Rail([v(0,5,10),v(0,5,-10)],false);
    p.state='grind';p.grindRail=rail;p.grindT=10;p.grindDir=1;p.grindStyle='board';p.grindCrossDir=1;p.specialGrind={id:'darkslide'};settle();
    const s=p.boardG.userData.settings,normal=world(0,1,0).sub(world(0,0,0)).normalize();
    assert.ok(normal.y<-.999,'Darkslide must be grip down');
    assert.ok(Math.abs(world(0,s.boardToGroundDistance*s.overallScale,0).y-5.09)<.002,'griptape must contact rail');checkFeet('Darkslide');
  }
  for(const lip of ['axle','rock','nose','tail']){
    reset();p.state='ride';p.grounded=true;p.lipStyle=lip;p.lipStallT=5;settle();
    const s=p.boardG.userData.settings,sc=s.overallScale,c=contact();
    assert.ok(world(...c.local).y>=p.pos.y+.088,`${lip} stall sinks through the coping`);
    if(lip==='axle')assert.ok(Math.abs(world(0,0,1).sub(world(0,0,0)).normalize().z)<.002,'axle stall must turn along coping');
    if(lip==='nose')assert.ok(c.local[2]>.9*s.deckNoseLength*sc);
    if(lip==='tail')assert.ok(c.local[2]<-.9*s.deckTailLength*sc);checkFeet(`${lip} stall`);
  }
  for(const stance of [-1,1])for(const normal of [v(1,0,0),v(-1,0,0)]){
    reset(stance);p.wallNormal.copy(normal);p.wallriding=true;p.wallridePose=1;settle();
    const gripNormal=world(0,1,0).sub(world(0,0,0)).normalize();
    assert.ok(gripNormal.dot(normal)>.999,'wallride wheels face away from wall');checkFeet('wallride');
  }
  // The drawn pose does not depend on which way he faces. One settled instant,
  // then the rider turned on the spot and drawn again at that same instant: in
  // his own frame every leg joint is where it was, and each sole sits against
  // the deck exactly as it did. Under his cartoon proportions a bone's world
  // matrix is sheared and has no one rotation to give, so a pose that reads
  // one back out of it changes with the heading, by whichever branch of the
  // conversion that heading lands on: a centimetre and ten degrees at a time.
  let facings=0,maxLegDrift=0,maxSoleTurn=0,maxHandDrift=0,maxHandTurn=0;
  {
    const within=(frame,name)=>new THREE.Matrix4().copy(frame.matrixWorld).invert().multiply(p.riderG.getObjectByName(name).matrixWorld).elements;
    // (read off the matrices: where a joint is in his frame, and a joint's own axes against the deck)
    const place=name=>{const e=within(p.bodyGroup,name);return v(e[12],e[13],e[14]);};
    const against=name=>{const e=within(p.boardG,name);return [0,4,8].map(i=>v(e[i],e[i+1],e[i+2]).normalize());};
    const apart=(a,b)=>Math.max(...a.map((point,i)=>point.distanceTo(b[i])));
    const turned=(a,b)=>Math.max(...a.flatMap((axes,i)=>axes.map((axis,j)=>axis.angleTo(b[i][j]))));
    const LEGS=['hips','knee-left','knee-right','ankle-left','ankle-right','socket-foot-left','socket-foot-right'];
    const SOLES=['ankle-left','ankle-right'];
    const start=v(Math.sin(.13),0,Math.cos(.13)),STEPS=24;
    /** Draw the settled instant facing each way in turn; `each` gets the first drawing and this one. */
    const faceEveryWay=(joints,contacts,each)=>{
      const yaw=p.visualYaw,draw=()=>{p.syncVisual(makeInput(),0);p.group.updateMatrixWorld(true);frames++;
        return {at:joints.map(place),on:contacts.map(against)};};
      const first=draw();
      for(let k=1;k<STEPS;k++){p.visualYaw=yaw+k*2*Math.PI/STEPS;each(first,draw(),Math.round(k*360/STEPS));facings++;}
    };
    const poses={
      air(){},
      ride(){p.state='ride';p.grounded=true;p.speed=0;},
      charge(){p.state='ride';p.grounded=true;p.speed=0;p.charging=true;p.chargeTimer=999;},
      manual(){p.state='ride';p.grounded=true;p.manualing=1;p.balance=.4;},
    };
    for(const stance of [-1,1])for(const [name,pose] of Object.entries(poses)){
      reset(stance,start);pose();settle();
      faceEveryWay(LEGS,SOLES,(first,now,degrees)=>{
        const drift=apart(now.at,first.at),turn=turned(now.on,first.on);
        maxLegDrift=Math.max(maxLegDrift,drift);maxSoleTurn=Math.max(maxSoleTurn,turn);
        assert.ok(drift<.0002,`${name}/${stance}: turned ${degrees}° on the spot, a leg joint is ${(drift*1000).toFixed(2)} mm from where it was in his own frame`);
        assert.ok(turn<.001,`${name}/${stance}: turned ${degrees}° on the spot, a sole sits ${turn.toFixed(4)} rad differently against the deck`);
        checkFeet(`${name} turned ${degrees}°`,.003);
      });
    }
    // In a grab the same holds for the hand that has the deck: the palm keeps
    // its hold and the wrist its attitude whichever way he faces. (The elbow
    // is free to swivel about the line from shoulder to wrist; it is not held to this.)
    for(const stance of [-1,1])for(const grab of GRAB_TRICKS){
      reset(stance,start);p.grabKind=grab.kind;p.grabPhase='held';settle();
      const side=p.boardG.userData.skateGrab.hand.replace('socket-grip-','');
      faceEveryWay([`wrist-${side}`,`socket-grip-${side}`],[...SOLES,`wrist-${side}`,`socket-grip-${side}`],(first,now,degrees)=>{
        const drift=apart(now.at,first.at),turn=turned(now.on,first.on);
        maxHandDrift=Math.max(maxHandDrift,drift);maxHandTurn=Math.max(maxHandTurn,turn);
        assert.ok(turn<.001,`${grab.kind}/${stance}: turned ${degrees}° on the spot, the grabbing hand (or a sole) sits ${turn.toFixed(4)} rad differently against the deck`);
        assert.ok(drift<.001,`${grab.kind}/${stance}: turned ${degrees}° on the spot, the grabbing hand is ${(drift*1000).toFixed(2)} mm from where it was in his own frame`);
        const info=p.boardG.userData.skateGrab,err=p.riderG.getObjectByName(info.hand).getWorldPosition(v()).distanceTo(v(...info.target));
        assert.ok(err<.006,`${grab.kind}/${stance}: turned ${degrees}° on the spot, the palm is ${(err*1000).toFixed(2)} mm off its hold`);
        checkFeet(`${grab.kind} turned ${degrees}°`,.003);
      });
    }
    if(process.env.SKATE_CONTACT_TRACE)console.log('TRACE facings',JSON.stringify({facings,maxLegDrift,maxSoleTurn,maxHandDrift,maxHandTurn}));
  }
  // Every flip is finite through its complete cycle and returns upright.
  // The Impossible rolls its contact around the moving trailing shoe.
  for(const stance of [-1,1])for(const trick of DECK_TRICKS){
    reset(stance);p.flipKind=trick.kind;p.flipDuration=1;let pivot=null;
    for(let f=0;f<=60;f++){
      p.flipT=Math.max(.000001,1-f/60);tick();
      assert.ok(p.boardG.matrixWorld.elements.every(Number.isFinite),`${trick.kind}: non-finite pose`);
      assert.deepEqual(p.pos.toArray(),[0,5,0],'animation changed physics');
      if(trick.kind==='imposs'){
        const wrap=v(...p.boardG.userData.skateWrapPivot);pivot??=wrap.clone();
        const side=stance>0?'left':'right';assert.ok(p.riderG.getObjectByName(`socket-foot-${side}`).getWorldPosition(v()).distanceTo(wrap)<.55,'Impossible loses its moving shoe contact');
        if(f===30)assert.ok(wrap.distanceTo(pivot)>.15,'Impossible still uses a fixed hinge');
      }
    }
    assert.ok(world(0,1,0).sub(world(0,0,0)).normalize().y>.999,'flip never catches upright');
  }
  assert.equal(sampleBackflip(1).rotation,-2*Math.PI);
  assert.equal(Math.abs(sampleBackflip(0).rotation),0);assert.ok(sampleBackflip(.08).nosePitch<-.5);
  assert.ok(sampleBackflip(.02).rotation<0,'Backflip must rotate during the ollie launch');
  assert.equal(Math.abs(sampleBackflip(1).nosePitch),0);
  assert.ok(skateContactBounce(.08)>0&&skateContactBounce(.26)<0,'cartoon contact must compress then rebound');assert.equal(skateContactBounce(.7),0);
  reset();p.pos.set(0,.1,10);p.prevPos.copy(p.pos);p.state='ride';p.grounded=true;p.revertT=.4;p.speed=10;
  step(makeInput({transferPressed:true}));assert.ok(p.comboLabels.includes('Revert'));assert.ok(p.revertPoseT>0);assert.ok(Math.abs(p.deckYawOffset)>3);
  console.log(`PASS ${grinds} mirrored/sloped grind contacts, ${grabs} grab contacts/releases, 12 manuals, both Darkslides, 4 lip stalls, 16 complete flip cycles, Backflip definition and live revert. `+
    `${facings} poses turned on the spot: legs within ${(maxLegDrift*1000).toFixed(3)} mm and soles within ${maxSoleTurn.toExponential(1)} rad of themselves, `+
    `a grabbing hand within ${(maxHandDrift*1000).toFixed(3)} mm and ${maxHandTurn.toExponential(1)} rad. `+
    `${frames} pose frames; worst sole ${(maxFoot*1000).toFixed(2)} mm, palm ${(maxHand*1000).toFixed(2)} mm.`);
});
