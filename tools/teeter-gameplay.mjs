// The actual default clips, physics and support queries share this fixture.
// All positions below are in world space, including the moving deck.
import assert from 'node:assert/strict';
import { makeInput } from './jungle-cup-harness.mjs';

const top = (x, options = {}) => ({t:'platform',p:[x,-.5,0],s:[10,1,10],edgeGrinding:false,...options});
export const footTeeterLevel = {
  id: 'foot-balance', name: 'Foot balance',
  data: { v:1, name:'Foot balance', spawn:[0,.02,0], killY:-20, components:[
    top(0),
    top(30), top(30,{p:[30,-3.5,0],s:[28,1,28]}),
    top(60,{s:[.48,1,10]}), top(70,{s:[.32,1,.32]}),
    top(80,{slip:true,iceGrip:.08}), top(100,{tex:'goo',groundSpeedLimit:3.5}),
    {t:'ramp',p:[120,0,0],w:10,len:10,rise:3,edgeGrinding:false},
    top(140), top(140,{p:[140,-.5,-10.15]}),
    top(160), top(160,{p:[160,-1,-10]}),
    top(180), top(180,{p:[180,2.25,-10],s:[10,.25,10]}),
    top(200), {t:'wall',p:[200,1,-5.03],s:[10,3,.06]},
    top(220,{t:'mover',axis:'x',amp:3,speed:.5,spin:21}),
    top(240), top(240,{p:[240,-13.5,0],s:[22,1,22]}),
    top(270), top(270,{p:[270,-130.5,0],s:[22,1,22]}),
    top(300,{p:[300,-1.5,0],s:[10,3,10]}),
    top(300,{t:'mover',p:[300,-.3,-11.55],s:[10,3,10],axis:'x',amp:1.5,speed:.7}),
    top(340,{yaw:27}),
    top(390,{s:[.25,1,10]}), top(400,{s:[.32,1,10]}), top(410,{s:[.6,1,10]}),
    {t:'conveyor',p:[360,0,0],s:[10,1,10],axis:'z',speed:-2},
    {t:'gate',p:[40,-3,-10]},
  ]},
};

export async function checkFootTeeter({ server, THREE, level, player:p, CONST, TUNING }) {
  const { Recorder, Replayer } = await server.ssrLoadModule('/src/replay.ts');
  const playback = new Replayer();
  const runtime = p.animationRuntime;
  const dt = CONST.fixedStep, saved = {...TUNING};
  const vec = () => new THREE.Vector3();
  const joint = name => p.animationRig.jointsById.get(name).node.getWorldPosition(vec()).sub(p.pos);
  const draw = () => ['head','wristLeft','wristRight'].map(joint);
  const deltas = before => draw().map((v,i) => v.distanceTo(before[i]));
  const place = (x = 0, z = -4.8, y = 0) => {
    p.competitionMode = false;
    p.enterLevel(footTeeterLevel.id);
    p.respawn(level,true);
    p.pos.set(x,y,z); p.prevPos.copy(p.pos);
    p.grounded = true; p.state = 'ride'; p.freeSkate = false; p.speed = 0;
    p.walkVelocity.set(0,0,0);
    p.groundHit = p.queryGround(level);
    assert.ok(p.groundHit, `fixture needs support at ${x}, ${z}`);
    p.rawInput = makeInput();
    runtime.restart();
  };
  let ticks = 0;
  const step = (options = {}) => {
    p.step(dt, makeInput(options), level);
    p.commitRenderStep(level);
    level.update(dt);
    ticks++;
  };
  const play = (n, input = {}, check) => {
    for(let i=0; i<n; i++) {
      step(typeof input === 'function' ? input(i) : input);
      check?.(i);
    }
  };
  const soles = () => p.proceduralFootwear.map(({side}) =>
    p.group.getObjectByName('socket-toe-'+side).getWorldPosition(vec()).sub(p.pos));
  const drift = before => Math.max(...soles().map((foot,i)=>foot.distanceTo(before[i])));
  const repeatDrawing = (input={}) => {
    const pose=draw(), offset=p.brinkOffset.clone(), phase=p.teeterPhase, feet=soles();
    p.syncVisual(makeInput(input),0);
    assert.equal(p.teeterPhase,phase);
    assert.ok(p.brinkOffset.distanceTo(offset)<1e-5,'support advanced on a redraw');
    assert.ok(Math.max(...deltas(pose))<1e-4,'zero-time redraw advanced the handoff');
    assert.ok(drift(feet)<1e-4,'zero-time redraw advanced a leg');
  };
  const clear = () => {
    assert.equal(p.teeterPose,0,`${runtime.activeClipId} retained teeter at tick ${ticks}`);
    assert.equal(p.teeterPhase,0);
    assert.equal(p.teetering,false);
  };
  // Use the actual outer edges of each shoe as well as the lowest point.
  // The ramp and flat test tops are both ten metres wide and ten deep.
  const shoes = (cx=0, halfWidth=5) => p.proceduralFootwear.map(({sole,side}) => {
    sole.updateWorldMatrix(true,false);
    const points=sole.geometry.getAttribute('position'), normal=p.groundHit.normal;
    const point=vec(), contact=vec();
    let minimum=Infinity, over=-Infinity;
    for(let i=0;i<points.count;i++) {
      point.fromBufferAttribute(points,i).applyMatrix4(sole.matrixWorld);
      over=Math.max(over,Math.abs(point.x-cx)-halfWidth,Math.abs(point.z)-5);
      const h=point.sub(p.pos).dot(normal)/normal.y;
      if(h<minimum){minimum=h;contact.copy(point);}
    }
    return { side, minimum, over, point:contact.add(p.pos) };
  });
  const inside = (cx=0) => {
    const pair=shoes(cx);
    for(const {side,over} of pair)assert.ok(over<-.004,`${side} shoe overhang ${over} at tick ${ticks}`);
    return pair;
  };
  const contacts = () => shoes().map(({minimum,point}) => {
    assert.ok(Math.abs(minimum-.006)<.009,`outsole at ${minimum} on tick ${ticks}`);
    return point;
  });
  const outward = {moveY:1}, away = {moveY:-1};
  try {
    // Preserve the two tuners. Release hysteresis must not move the entry threshold.
    place(0,-4.63); step(); clear();
    p.pos.z=-4.67; step(); assert.equal(p.teetering,true);
    p.pos.z=-4.63; step(); assert.equal(p.teetering,true);
    p.pos.z=-4.59; play(18); clear();
    for(const [x,z,warning,why] of [
      [60,0,false,'balanced beam'],[70,0,false,'isolated top'],[140,-4.89,false,'walkable crack'],
      [160,-4.9,false,'ordinary step down'],[180,-4.9,true,'overhead slab'],[200,-4.7,false,'wall'],
      [30,-4.8,true,'lower landing'],
    ]) {
      place(x,z); step();
      assert.equal(p.teetering,warning,why);
    }
    // A shoe can fit at the near lip while the other heel hangs
    // completely off the back. Check the turned stance on both sides.
    for (const [cx,width,dir,save] of [[60,.48,1,true],[390,.25,-1,false],[400,.32,1,false],[410,.6,-1,true]]) {
      const checkStrip=()=>{
        for(const sole of shoes(cx,width / 2)) {
          assert.ok(sole.over<-.002,`${width} m strip, ${sole.side} overhang ${sole.over} on tick ${ticks}`);
          assert.ok(Math.abs(sole.minimum-.006)<.01,'lifted a foot on a narrow top');
        }
      };
      place(cx+dir*(width/2-.08),0);
      if(save)play(14,{moveX:dir});
      play(58);
      assert.equal(p.teeterVariant,save?'catch':'peek');
      assert.equal(p.teeterPose,1);
      checkStrip(); repeatDrawing();
      const marks=soles();
      play(23,i=>({jumpHeld:true,jumpPressed:i===0}),i=>{
        if(i>=8)checkStrip();
      });
      assert.ok(drift(marks)<.012,'ankle untwisted during the narrow charge');
    }
    // At an offset corner the second edge is outside the first probe
    // ring. A ramp's slanted end cap is not part of the standing deck.
    for(const [x,z,y] of [[4.975,-4.975,0],[4.799,-4.97,0],[124.94,0,1.5],[120,-4.99,2.997]]) {
      place(x,z,y); play(60);
      const start=p.pos.clone(), cx=x>100?120:0;
      play(90,{},()=>{
        assert.equal(p.teeterPose,1);
        assert.ok(p.pos.distanceTo(start)<1e-5);
        for(const {side,minimum,point} of inside(cx)) {
          assert.ok(Math.abs(minimum-.006)<.003,'outsole missed the support plane');
          const floor=p.queryGround(level,point.x-p.pos.x,point.z-p.pos.z);
          assert.ok(floor && Math.abs(floor.y-point.y)<.02,'shoe off actual supporting surface');
          const socket=part=>p.group.getObjectByName('socket-'+part+'-'+side).getWorldPosition(vec());
          assert.ok(Math.abs(socket('toe').sub(socket('heel')).dot(floor.normal))<.004,'sole is not flat on the slope');
        }
      });
      const marks=soles();
      play(27,i=>({jumpPressed:i===0,jumpHeld:true}),()=>{
        clear();
        for (const sole of inside(cx)) {
          assert.ok(Math.abs(sole.minimum-.006)<.016,'charge lost support on the bank');
        }
        assert.ok(drift(marks)<.023,'charge dragged a foot across the bank');
        assert.equal(runtime.activeClipId,'player.jump-charge');
        assert.ok(p.pos.distanceTo(start)<1e-5,'charge moved the physical support');
      });
      contacts();
      assert.ok(drift(marks)<.015,'charge slid back to a neutral stance');
    }
    // The final appearance pass must preserve the hip span that the
    // contact solver measured. Check the actual shoes on both extremes.
    const proportions={...p.characterProportions};
    try {
      for (const changes of [
        {bodyWidth:1.25,bodyDepth:1.15,hipWidth:1.5,footSize:1.62},
        {height:1.3,bodyWidth:1.15,bodyDepth:.95,thighLength:1.48,shinLength:1.54},
        {overallScale:.72,hipWidth:.84,bodyWidth:.83,footSize:1.1,thighLength:.74,shinLength:.89},
      ]) {
        p.setCharacterProportions({...proportions,...changes});
        place(4.785,-4.97); play(54);
        const pair=inside();
        assert.ok(pair.every(sole=>Math.abs(sole.minimum-.006)<.004));
        assert.ok(Math.max(...pair.map(sole=>sole.over))>-.05,'stood too far from the lip');
        const marks=soles();
        play(23,i=>({jumpPressed:i===0,jumpHeld:true}));
        inside(); contacts();
        assert.ok(drift(marks)<.022,'size change lost the stagger during charge');
        for (const {side} of pair) {
          const socket=part=>p.group.getObjectByName('socket-'+part+'-'+side).getWorldPosition(vec());
          assert.ok(Math.abs(socket('heel').y-socket('toe').y)<.005,'charge lifted a heel');
        }
      }
    } finally { p.setCharacterProportions(proportions); }

    // Neither side-running nor crossing the lip at full lateral speed is a standing save.
    place(4.86,3); play(50,outward,clear);
    place(4.98,0); p.walkVelocity.set(9,0,0); p.walkRamp=1;
    step({moveX:1});
    assert.equal(p.state,'air'); assert.equal(p.teeterCaught,false);
    assert.equal(p.teeterVariant,'reach'); assert.ok(p.teeterDirection.x>.99);
    place(0,-4.999); TUNING.teeterCatchSpeed=0; play(3,outward);
    assert.equal(p.state,'air','disabled save caught him');
    TUNING.teeterCatchSpeed=saved.teeterCatchSpeed;

    // Even a drop beyond the short ground ray can have a safe floor.
    // A pit or a tagged hazard above it restores the save. A swimmable
    // pool over a void is a valid exit. Keep the camera probe independent.
    place(240,-4.92);
    const bed=p.terrainBelow(level,'foot').object;
    const deepBed=p.queryShadowGround(level,false);
    assert.equal(deepBed,0);
    play(12,outward); assert.equal(p.state,'air');
    const lower=p.terrainBelow(level,'foot').object;
    assert.notEqual(lower,bed);
    lower.userData.lethal=true;
    try {
      place(240,-4.92); play(12,outward); assert.ok(p.teeterCaught,'missed deep lethal floor');
    } finally { delete lower.userData.lethal; }
    const pit=new THREE.Box3(vec().set(235,-15,-10),vec().set(245,-10,-5));
    level.pitBoxes.push(pit);
    try {
      place(240,-4.92); play(12,outward); assert.ok(p.teeterCaught,'missed pit above a floor');
    } finally { level.pitBoxes.pop(); }
    const killY=level.killY;
    level.killY=-150;
    try {
      place(270,-4.92); play(12,outward);
      assert.equal(p.state,'air','long drop to a safe platform was treated as a void');
    } finally { level.killY=killY; }
    const swim=level.swimmingSurfaceAt;
    level.swimmingSurfaceAt=()=>-4;
    try {
      place(0,-4.92); play(12,outward); assert.equal(p.state,'air','blocked a swimmable exit');
    } finally { level.swimmingSurfaceAt=swim; }
    const hazard=level.lethalWaterSurfaceAt;
    try {
      level.lethalWaterSurfaceAt=()=>-2;
      place(30,-4.92); play(12,outward); assert.ok(p.teeterCaught,'missed water above the landing');
      level.lethalWaterSurfaceAt=()=>-2.94;
      place(30,-4.92); play(12,outward); assert.equal(p.state,'air','blocked a shallow wet landing');
    } finally { level.lethalWaterSurfaceAt=hazard; }

    // The two beats of a turn must alternate, never lift both feet
    // together or leave the rear shoe turning under the held stance.
    for (const [x,z] of [[4.94,0],[-4.94,0],[0,4.96]]) {
      place(x,z);
      const steps=[];
      play(46,{},i=>{
        const pair=shoes();
        const high=pair.find(f=>f.minimum>.043)?.side;
        if(high && steps.at(-1)!==high)steps.push(high);
        assert.ok(Math.abs(Math.min(...pair.map(f=>f.minimum))-.006)<.003,'no pivot foot');
        if(i>=30){inside();contacts();}
      });
      const near=p.teeterLead===1?'left':'right';
      assert.deepEqual(steps,[near,near==='left'?'right':'left'],'turn should change supporting feet once');
    }
    // A slow walk still has nine ordinary movement ticks. The last
    // stride shortens visually so the first contact can take the load.
    for (const leave of [away,{moveX:1}]) {
      place(0,-4.92);
      let last, plant;
      play(60,i=>i<16?outward:{},i=>{
        const hip=joint('hips').add(p.pos);
        if(last)assert.ok(hip.distanceTo(last)<(i<9?.075:.048),'hip snapped into the save');
        last=hip;
        if(i<9) {
          clear();
          assert.equal(p.teeterPushT,0);
          if(i===6)repeatDrawing(outward);
          return;
        }
        inside();
        const side=p.teeterLead===1?'left':'right';
        const toe=p.group.getObjectByName('socket-toe-'+side).getWorldPosition(vec());
        plant??=toe;
        assert.ok(toe.distanceTo(plant)<.012,'support foot slid through the catch');
        if(i===10)repeatDrawing(outward);
      });
      play(18,leave,i=>{
        const hip=joint('hips').add(p.pos);
        assert.ok(hip.distanceTo(last)<.07,'hip snapped out of the save');
        last=hip;
        inside();
        if(i===5)repeatDrawing(leave);
      });
      clear();
    }
    for (const action of ['jump','grab']) {
      place(0,-4.995);step();
      const hip=joint('hips');
      step({[action+'Pressed']:true,[action+'Held']:true});
      assert.ok(joint('hips').distanceTo(hip)<.035,'first-tick interruption skipped the blend');
      play(10,{[action+'Held']:true});
      inside();
    }
    // These runs cross the limit on opposite sides of the drop. The
    // faster one should continue its stride directly into the air.
    for (const [distance,save] of [[.73,true],[1.38,true],[1.9,false]]) {
      place(0,-5+distance);
      for(let i=0;i<50 && p.grounded && !p.teeterCaught;i++){
        step(outward);
        if(!save)assert.equal(p.brinkStep,null,'premature brace during a run-off');
      }
      assert.equal(p.teeterCaught,save);
      assert.equal(p.grounded,save);
      if(save){inside();play(18,{},()=>inside());}
    }
    place(0,-4.92); play(6,outward);
    const from=draw();
    step(away);
    assert.ok(Math.max(...deltas(from))<.2,'reversing the approach whipped the hands round');
    play(15,away);clear();assert.equal(p.brinkStep,null);

    // Walk out from a fully posed look, tap forward, back out halfway,
    // or release a sidestep. Re-enter from the visible weight transfer.
    for (const [distance,sequence] of [
      [.32,[[22,outward],[40,{}]]],
      [.05,[[2,outward],[6,{}],[3,outward],[4,{}],[4,outward],[6,{}],[5,outward],[20,{}]]],
      [.02,[[7,away],[6,{}],[5,away],[5,{}],[6,away],[20,{}]]],
      [.09,[[20,{moveX:1}],[45,{}]]],
    ]) {
      place(0,-5+distance);play(92);
      let previous=joint('hips').add(p.pos);
      for(const [length,buttons] of sequence)play(length,buttons,i=>{
        const hips=joint('hips').add(p.pos);
        assert.ok(hips.distanceTo(previous)<.082,'jump in hip position on repeated input');
        previous=hips;
        inside();
        if(i===1)repeatDrawing(buttons);
      });
      assert.equal(p.teeterPose,1);
      contacts();
    }
    // The incoming walk can spend most of a short sidestep on the tip
    // of the supporting shoe. Check the actual pitch and ground contact
    // through the turn, the walk and the first step back into a look.
    for (const moveX of [-1,1]) {
      place(0,-4.91);play(92);
      let last = joint('hips').add(p.pos);
      play(65,i=>i<20?{moveX}:{},i=>{
        const pair = inside();
        const support = pair[0].minimum < pair[1].minimum ? pair[0] : pair[1];
        assert.ok(Math.abs(support.minimum-.006)<.003,`unsupported sidestep at ${i}`);
        const socket = name => p.group.getObjectByName('socket-'+name+'-'+support.side).getWorldPosition(vec());
        const sole = socket('heel').sub(socket('toe')).normalize();
        assert.ok(Math.abs(sole.dot(p.groundHit.normal))<.19,`sidestep on tiptoe at ${i}`);
        const hip=joint('hips').add(p.pos);
        assert.ok(hip.distanceTo(last)<.082,`hip snapped on the sidestep at ${i}`);
        last=hip;
        if([8,19,27].includes(i)) repeatDrawing(i<20?{moveX}:{});
      });
      assert.ok(p.pos.x*moveX>.3);
      assert.equal(p.teeterPose,1);
    }

    // A slow departure into a void actually stops. Only the component
    // of the stick pointing over the brink banks time toward walking off.
    place(0,-4.92); play(14,outward);
    assert.ok(p.teeterCaught && p.teeterPushT>0);
    assert.equal(p.teeterVariant,'catch'); assert.equal(p.walkVelocity.length(),0);
    const caught=p.pos.clone();
    play(50,{moveY:.3},()=>assert.ok(p.grounded && p.teeterPushT===0 && !p.walkVelocity.lengthSq(),
      'light outward pressure built up to a walk-off'));
    play(45,{},()=>assert.ok(p.pos.distanceTo(caught)<1e-5,'drifted through save'));
    assert.equal(p.teeterPushT,0); contacts();
    const toes=['left','right'].map(side=>p.group.getObjectByName('socket-toe-'+side).getWorldPosition(vec()));
    const lead=p.teeterLead===1?0:1;
    const stride=toes[lead].clone().sub(toes[1-lead]).dot(p.teeterDirection);
    assert.ok(stride>.28 && stride<.38,'checked step needs a wider, staggered brace');
    inside();
    play(10,outward); assert.ok(p.teeterPushT>0);
    step({moveX:1}); assert.equal(p.teeterPushT,0,'side step counted towards walk-off');
    play(18,away); clear(); assert.ok(p.pos.z>caught.z+.1);
    place(0,-4.92);
    for(let i=0;i<30&&!p.teeterCaught;i++)step(outward);
    assert.ok(p.teeterCaught);
    const hold=Math.round(.25/dt);
    play(hold-1,outward,()=>assert.ok(p.grounded && p.walkVelocity.length()===0));
    step(outward); assert.equal(p.state,'air'); assert.equal(p.teeterVariant,'reach');
    assert.ok(p.coyoteTimer>0 && p.teeterPose>0);
    step({jumpPressed:true,jumpHeld:true}); clear();
    step({jumpReleased:true}); clear();
    assert.ok(p.vVel>0,'rescue jump missed the grace window');

    // Repeated presses must not accelerate a stationary player out of
    // the save, including a brisk approach just under the speed limit.
    for(const speed of [1,2.5,4.5,5.4]) {
      place(0,-4.999);
      p.speed=speed; p.walkVelocity.set(0,0,-speed); p.walkRamp=p.walkRampForSpeed(speed);
      play(hold,outward,()=>{
        assert.ok(p.grounded && p.teeterCaught && p.walkVelocity.length()===0);
      });
      step(outward); assert.equal(p.state,'air');
    }
    place(-4,-4.92); play(12,outward);
    play(70,{moveX:.94,moveY:.25},()=>{
      assert.ok(p.grounded && p.teeterPushT===0,'shallow stick drift walked off');
    });
    const x=p.pos.x;
    assert.ok(x>1 && p.teeterPose===0,'outward drift pinned a sidestep');
    play(15,{moveX:1});
    assert.ok(p.pos.x>x+.1 && !p.teetering,'could not move along the lip');

    // Follow the same rotated face in both directions, with enough
    // speed to run off an actual corner. Tiny outward input sometimes
    // leaves a tick of ordinary support between two contacts.
    const yaw=27*Math.PI/180, c=Math.cos(yaw), s=Math.sin(yaw);
    const steer=(side,out)=>({moveX:side*c-out*s,moveY:side*s+out*c});
    for(const [side,drift] of [[1,.25],[-1,.005],[1,.001],[-1,.001]]) {
      place(340-4*side*c-4.92*s,4*side*s-4.92*c);
      play(12,steer(0,1));
      assert.ok(p.teeterCaught);
      const shallow=steer(.94*side,drift);
      play(70,shallow,i=>{
        assert.ok(p.grounded && p.teeterPushT===0 && (i<15 || p.teeterPose===0),'rotated sidestep');
      });
      const along=()=>side*((p.pos.x-340)*c-p.pos.z*s);
      const normal=()=>-(p.pos.x-340)*s-p.pos.z*c;
      assert.ok(along()>1 && Math.abs(normal()-5)<.003,'lost the rotated lip');
      if(drift===.25) {
        for(let i=0;i<40&&p.grounded;i++)step(shallow);
        assert.ok(!p.grounded && along()>5,'edging kept running over a corner');
      } else {
        play(90,{},()=>assert.ok(p.grounded,'coasted off a rotated lip'));
        assert.ok(along()>2.8 && p.teetering,'sidestep did not coast into the warning');
      }
    }

    // A normal skid can finish next to the edge. A skid that would
    // actually go over it is interrupted by the stronger save.
    for (const start of [.55,.14]) {
      place(0,start); play(56); play(51,outward); step();
      assert.equal(runtime.activeClipId,'player.run-stop');
      let caught=false;
      play(100,{},()=>{
        if (runtime.activeClipId==='player.run-stop') clear();
        if (p.teeterCaught) {
          caught=true; assert.equal(p.teeterVariant,'catch'); assert.ok(p.teeterPose>0);
        }
      });
      assert.equal(caught,start===.14);
      assert.ok(p.teetering && p.grounded && p.teeterPose===1);
      contacts();
    }

    // A safe landing does not stop the player, even on a slow approach.
    // Its feet take over on contact while the wrists finish the reach.
    place(30,-4.94); play(10,outward);
    assert.equal(p.state,'air'); assert.equal(p.teeterVariant,'reach');
    let before;
    for(let i=0;i<40&&!p.grounded;i++){before=draw();step(outward);}
    assert.ok(p.grounded && p.pos.y===-3); clear();
    assert.ok(Math.max(...deltas(before).slice(1))<.3,'reach popped at touchdown');
    assert.match(runtime.activeClipId,/land/);

    // An entire charge from a teeter-only spawn. Keep the idle marks
    // independent of the stagger, even if two seconds are spent here.
    place(); play(120); contacts();
    assert.equal(p.teeterVariant,'peek');
    assert.ok(p.idleStanceValid);
    for(const mark of p.idleStance)assert.ok(Math.abs(mark.heel.y-mark.foot.y)<.05,'cached high heel');
    play(27,i=>({jumpHeld:true,jumpPressed:i===0}),i=>{
      clear(); inside(); assert.equal(runtime.activeClipId,'player.jump-charge');
      if(i<9)repeatDrawing({jumpHeld:true});
    });
    contacts(); before=draw(); step({jumpReleased:true}); clear();
    assert.equal(p.state,'air');
    assert.ok(deltas(before)[0]<.06,'head popped from the brink to takeoff');
    play(16,{},()=>repeatDrawing());
    assert.equal(p.brinkOffset.lengthSq(),0,'visual support lingered in the air');

    // Interrupt before the rear foot lands as well as after it settles.
    // A crouch can begin with one crawl tick at the last supported point.
    for(const [ticksIn,action] of [[11,'grab'],[11,'jump'],[42,'jump']]) {
      place(0,-4.92); play(Math.min(14,ticksIn),outward);
      if(ticksIn>14)play(ticksIn-14);
      assert.ok(p.teeterCaught || p.teetering);
      play(24,i=>({[action+'Pressed']:i===0,[action+'Held']:true}),i=>{
        clear();
        if(i>=8 || ticksIn>14)inside();
      });
      if(action==='jump')contacts();
      assert.ok(p.brinkOffset.length()>(ticksIn===11 && action==='jump' ? .1 : .25));
      p.respawn(level,false);
      assert.equal(p.brinkBraced,false);
      assert.equal(p.brinkSupported,false);
      assert.equal(p.brinkOffset.lengthSq(),0,'respawn retained the last edge');
    }

    // Crouch, spin, manual playback and keyed recovery all own their beats.
    for(const action of ['spin','grab']) {
      place(); play(55);
      play(10,i=>({[action+'Pressed']:i===0,[action+'Held']:true}),i=>{
        clear();
        if(i===3)repeatDrawing({[action+'Held']:true});
      });
      assert.equal(runtime.activeClipId,action==='spin'?'player.spin':'player.crouch');
      play(90,{},()=>{if(runtime.transient)clear();});
      assert.ok(p.teetering && p.teeterPose===1,'lost balance cue after recovery');
    }
    // A bank can lift a toe through the sole during a turn, even if the
    // starting and ending poses both clear. Check the intermediate poses.
    for (const action of ['grab','spin']) {
      place(120,-4.99,2.997); play(45);
      let previous=draw();
      play(20,i=>({[action+'Pressed']:i===0,[action+'Held']:true}),()=>{
        for(const sole of inside(120))assert.ok(sole.minimum>.001,'shoe cut through the bank');
        assert.ok(deltas(previous)[0]<.22,'head snapped across the bank');
        previous=draw();
      });
    }
    place(); play(25); runtime.setManualClipOverride('player.idle');
    step(); clear(); runtime.setManualClipOverride(null); play(24); assert.ok(p.teetering);
    p.respawn(level,false); clear(); assert.equal(p.teeterPushT,0);
    place(80,-4.74); play(14,outward,clear); assert.match(runtime.activeClipId,/ice-walk/);
    step(); clear(); assert.match(runtime.activeClipId,/ice-glide/);
    place(100,-4.8); play(45);
    let facing=p.bodyGroup.rotation.y;
    play(8,away,()=>{
      clear(); assert.match(runtime.activeClipId,/sticky/);
      const turn=p.bodyGroup.rotation.y-facing;
      assert.ok(Math.abs(Math.atan2(Math.sin(turn),Math.cos(turn)))<=4*Math.PI*dt+.001,'backpedal snapped out of the save');
      facing=p.bodyGroup.rotation.y;
    });

    // Late collision redraws, map and results screens, and immediate
    // interruption by a wipeout must not advance or leak the pose.
    place(); play(90);
    for(let i=0;i<12;i++)repeatDrawing();
    p.prepareResultsPose(level,p.pos.clone(),p.axisF.clone(),true); clear(); p.endResultsPose();
    place(); play(25); p.setWorldMapPresentationScale(2);
    p.stepWorldMapPresentation(p.pos.clone(),p.axisF.clone(),dt,'idle'); clear();
    p.setWorldMapPresentationScale(null);
    place(); play(25); p.enterAnimationPreview(); p.syncVisual(makeInput(),dt); clear(); p.exitAnimationPreview();
    place(); play(25); p.bail(7); clear();
    for (const key of ['bailRiseAge','ledgePose','tightropePose','wallPlantSeatW',
        'slideRecoverT','slideJumpLandT','slamTailT','starPose','rollLandingT','grabPose',
        'manualPitch','wallridePose','sketchyT','revertPoseT']) {
      place(); play(25);
      assert.ok(p.teetering,'test needs a visible warning before '+key);
      const previous=p[key];
      p[key]=.2; p.syncVisual(makeInput(),dt);
      assert.equal(p.teeterPose,0,key+' did not take over');
      clear(); p[key]=previous;
    }
    place(); play(25); p.die(); clear();
    place(); play(25); p.freeSkate=true; p.skateMountT=0; p.syncVisual(makeInput(),dt); clear();

    // The belt supplies travel, never outward stick pressure. It can
    // carry the player to the end and a real press can still step off.
    place(360,-4.65);
    play(60);
    assert.ok(p.grounded && p.teeterCaught && p.teeterPushT===0 && Math.abs(p.pos.z+5)<.001);
    play(45,away,()=>assert.ok(p.grounded && p.pos.z>=-5.001,'belt backed him onto air'));
    assert.ok(p.pos.z>-4.5 && !p.teetering,'could not outrun the belt');
    place(360,-4.65); play(30); play(35,{moveX:1});
    assert.ok(p.grounded && p.pos.x>360.8 && !p.teetering,'belt pinned a sidestep');
    place(360,-4.65); play(30);
    play(70,{moveY:-.4},()=>assert.ok(p.grounded && p.teeterPushT===0 && Math.abs(p.pos.z+5)<.001));
    play(hold,outward,()=>assert.ok(p.grounded));
    step(outward); assert.equal(p.state,'air');

    // The probe follows a real turning platform at the same fixed tick.
    const mover=level.movers[0];
    place(220,0); level.update(0);
    const local=vec().set(0,.5,-4.88);
    p.pos.copy(local).applyMatrix4(mover.mesh.matrixWorld); p.prevPos.copy(p.pos);
    p.groundHit=p.queryGround(level);
    // The engine consumes last tick's carry at the start of the next step.
    p.pos.applyMatrix4(mover.carry.clone().invert()); p.prevPos.copy(p.pos);
    play(120,{},i=>{
      assert.equal(p.grounded,true);
      assert.ok(p.teetering,'rotation dropped warning');
      assert.ok(Math.abs(p.teeterPhase-(i+1)*dt)<1e-5,'motion restarted while turning');
      const at=p.pos.clone().applyMatrix4(mover.carry).applyMatrix4(mover.mesh.matrixWorld.clone().invert());
      assert.ok(Math.hypot(at.x-local.x,at.z-local.z)<.02,'rotating support drift');
    });
    // A save must roll back just the player's step, preserving the deck's
    // own translation and rotation. Release for a beat right at the lip.
    const offDeck = () => {
      const direction=vec().set(0,0,-1).transformDirection(mover.mesh.matrixWorld);
      return {moveX:direction.x,moveY:-direction.z};
    };
    for(let i=0;i<25&&!p.teeterCaught;i++)step(offDeck());
    assert.ok(p.teeterCaught && p.teeterVariant==='catch');
    play(35,{},()=>{
      const at=p.pos.clone().applyMatrix4(mover.carry).applyMatrix4(mover.mesh.matrixWorld.clone().invert());
      assert.ok(Math.abs(at.z+5)<.002 && Math.abs(at.x)<.002,'save lost the deck carry');
      assert.ok(p.teetering && p.grounded && p.teeterPushT===0);
    });
    // No floor to step back onto. No stale direction from a previous edge.
    const index=level.groundMeshes.indexOf(mover.mesh);
    assert.ok(index>=0);
    level.groundMeshes.splice(index,1);
    try { step(); assert.equal(p.state,'air'); clear(); }
    finally { level.groundMeshes.splice(index,0,mover.mesh); }

    // At some phases the final step lands exactly on the triangle
    // boundary. The next rotating carry must still find that support.
    for (const phase of [0,6,17,33]) {
      place(220,0);
      level.time=phase;
      level.update(0); level.update(0); // start on this pose with no pending carry
      p.pos.copy(local).applyMatrix4(mover.mesh.matrixWorld); p.prevPos.copy(p.pos);
      p.groundHit=p.queryGround(level);
      for(let i=0;i<25&&!p.teeterCaught;i++)step(offDeck());
      assert.ok(p.teeterCaught);
      play(35,{},()=>{
        const at=p.pos.clone().applyMatrix4(mover.carry).applyMatrix4(mover.mesh.matrixWorld.clone().invert());
        assert.ok(at.z>-5 && at.z<-4.999 && p.grounded && p.teetering,'rounded off a turning lip');
      });
    }

    // Walk through the save and actually catch a passing ledge during
    // the airborne reach. The new grip takes the weight of both hands.
    place(300,-4.92);
    let sawSave=false, sawReach=false;
    const worldPose=()=>draw().map(joint=>joint.add(p.pos));
    for(let i=0;i<45 && p.state!=='hang';i++){
      before=worldPose(); step(outward);
      if(p.teeterCaught)sawSave=true;
      if(p.handoverWas==='reach')sawReach=true;
    }
    assert.ok(sawSave && sawReach && p.state==='hang' && p.ledgeMoverId===1,'missed moving grip');
    clear();
    assert.match(runtime.activeClipId,/ledge-catch/);
    assert.ok(worldPose().every((v,i)=>v.distanceTo(before[i])<.4),'snap into grip');
    play(18,{},clear);
    // The wrists can flex. Measure the planted glove sockets instead.
    const grips=()=>[p.gloveLeft,p.gloveRight].map(g=>g.gripSocket.getWorldPosition(vec()));
    const hands=grips(), anchor=p.ledgeAnchor.clone();
    let travel=0;
    play(30,{},()=>{
      clear();
      assert.equal(p.state,'hang');
      const carry=p.ledgeAnchor.clone().sub(anchor);
      travel=Math.max(travel,carry.length());
      assert.ok(p.ledgeGripError<.025,'lost hand contact');
      assert.ok(grips().every((v,i)=>v.sub(hands[i]).distanceTo(carry)<.03),
        'hands slipped on the moving lip');
    });
    assert.ok(travel>.01,'fixture needs a moving ledge');

    // Play the same recorded input with the old and new contact policies.
    // Older takes keep the incoming speed. New ones must reproduce the
    // exact stop and intentional walk-off, including the launch frame.
    const recording=new Recorder(), trace=[];
    place(0,-4.92); recording.start(footTeeterLevel.id);
    const snapshot=()=>[...p.pos.toArray(),p.state,p.teeterVariant,p.teeterLead,p.teeterPose,p.teeterPushT,...p.brinkOffset.toArray()];
    play(27,()=>{
      recording.record(makeInput(outward), p.camDir);
      return outward;
    },()=>trace.push(snapshot()));
    const take=recording.export();
    const {GEOMETRY_POLICY}=await server.ssrLoadModule('/src/footMovementPolicy.ts');
    assert.equal(take.geometryPolicy,GEOMETRY_POLICY);
    assert.ok(take.geometryPolicy>=13);
    const replay=()=>{
      const input=makeInput();
      assert.ok(playback.feed(input,p.camDir));
      return input;
    };
    playback.begin({...take,geometryPolicy:12});
    place(0,-4.92); play(14,replay);
    assert.ok(p.teetering && p.walkVelocity.length()>0 && p.teeterPushT>0);
    playback.end();
    playback.begin(take);
    place(0,-4.92); play(take.frames,replay,i=>assert.deepEqual(snapshot(),trace[i]));
    playback.end();
    console.log(`PASS ${ticks} default gameplay ticks: triggers, real contacts, saves, deliberate exits, action handoffs, movers, floor loss and replay`);
  } finally {
    playback.end();
    Object.assign(TUNING,saved);
  }
}
