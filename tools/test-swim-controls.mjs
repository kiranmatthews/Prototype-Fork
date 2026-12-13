import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { withSkateRuntime, makeInput } from './jungle-cup-harness.mjs';

const fixture = park => ({ id: 'swim-controls', name: 'Swim controls', data: {
  v: 1, name: 'Swim controls', spawn: [0, -1.65, 0], killY: -30, skatepark: park,
  components: [
    { t: 'platform', p: [0, -9, 0], s: [140, 2, 140], edgeGrinding: false },
    { t: 'platform', p: [-30, -1.6, 0], s: [14, 2, 14], edgeGrinding: false },
    { t: 'platform', p: [-45, -3.1, 0], s: [10, 2, 10], edgeGrinding: false },
    { t: 'rail', p: [20, .8, 20], yaw: 90, len: 24 },
    { t: 'mesh', p: [0, 0, 0], vertices: [-60,0,-60, -60,0,60, 60,0,60, 60,0,-60],
      indices: [0,1,2, 0,2,3], solid: false, materialStyle: 'water', swimDepth: 8 },
    // An elevated water sheet has a 2 m limit above the lower pool, with no solid bed.
    { t: 'mesh', p: [39, 1, 0], vertices: [-5,0,-5, -5,0,5, 5,0,5, 5,0,-5],
      indices: [0,1,2, 0,2,3], solid: false, materialStyle: 'water', swimDepth: 2 },
    { t: 'gate', p: [65, -8, 65] },
  ],
} });
const bytes=await readFile(new URL('../public/characters/three-finger-hand/three-finger-hand.glb',import.meta.url));
const hand=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');

await withSkateRuntime(async ({ THREE, server, Level, Player, CONST }) => {
  const { SWIMMING, stepSwimVelocity, legacySwimmingReplay, legacyPaddleboardReplay, originalPaddleboardReplay, deepWaterPhysics, legacyShoreReplay, legacyWaterRailReplay } = await server.ssrLoadModule('/src/swimming.ts');
  const { Recorder, Replayer, isReplayFile } = await server.ssrLoadModule('/src/replay.ts');
  const { paddleSpring } = await server.ssrLoadModule('/src/paddleboardMotion.ts');
  const { evaluateSkateboardHalfWidth, evaluateSkateboardSurfaceHeight } = await server.ssrLoadModule('/src/skateboard/model.ts');
  const { createRiggedCartoonHandPairFromScene, attachAndSyncRiggedCartoonHandPair } =
    await server.ssrLoadModule('/src/character/riggedCartoonHand.ts');
  // A grip socket can be on target with the palm completely through the deck.
  // Check the skinned surface against both faces of the curved plywood.
  function checkHands(p) {
    p.group.updateMatrixWorld(true);
    const {settings:s,gripTop}=p.boardG.userData,scale=s.overallScale;
    const inv=p.boardG.matrixWorld.clone().invert(),v=new THREE.Vector3();
    for(const side of ['left','right']){
      let above=false,below=false,clearance=Infinity;
      for(const mesh of p.riggedCartoonHands[side].meshes){
        const toDeck=inv.clone().multiply(mesh.matrixWorld);
        for(let i=0;i<mesh.geometry.attributes.position.count;i++){
          const {x,y,z}=mesh.getVertexPosition(i,v).applyMatrix4(toDeck);
          const u=2*z/(scale*(s.deckNoseLength+s.deckTailLength));
          if(Math.abs(u)>1 || Math.abs(x)>scale*evaluateSkateboardHalfWidth(s,u))continue;
          const top=gripTop+scale*evaluateSkateboardSurfaceHeight(s,x/scale,z/scale);
          const bottom=top-scale*s.deckThickness;
          clearance=Math.min(clearance,Math.max(y-top,bottom-y));
          above ||= y>=top; below ||= y<=bottom;
        }
      }
      assert.ok(clearance>=0,`${side} glove entered the deck at carry ${p.paddle.carry}`);
      if(side==='right' && p.paddle.carry===1)
        assert.ok(above && below && clearance<.015,'fingers and thumb lost the rail');
    }
  }
  const expected = paddleSpring(-.2,-3,-.17,.3,11.5,.34);
  for (const hz of [30,60,120]) {
    let f = {position:-.2, velocity:-3};
    for (let i=0;i<.3*hz;i++) f=paddleSpring(f.position,f.velocity,-.17,1/hz,11.5,.34);
    assert.ok(Math.abs(f.position-expected.position)<1e-10 && Math.abs(f.velocity-expected.velocity)<1e-10);
  }
  const forward = new THREE.Vector3(0,0,-1), speeds=[];
  const accelerate = (analog, strength, seconds, hz=60, x=0) => {
    const velocity = new THREE.Vector3();
    for (let frame=0; frame<seconds*hz; frame++) stepSwimVelocity(velocity,forward,x,strength,analog,1/hz);
    return velocity;
  };
  for (const analog of [false,true]) {
    const initial=accelerate(analog,1,.25).length(), middle=accelerate(analog,1,.5).length();
    const full=accelerate(analog,1,4).length();
    assert.ok(initial>0 && initial<middle && middle<full && full>SWIMMING.fastSpeed*.999);
    speeds.push({analog,quarterSecond:initial,halfSecond:middle,full});
    for (const hz of [30,120,240]) assert.ok(accelerate(analog,1,2,hz).distanceTo(accelerate(analog,1,2))<1e-9);
    assert.ok(accelerate(analog,1,4,60,1).length()<=SWIMMING.fastSpeed+1e-9,'diagonal speed boost');
    const stopped=accelerate(analog,1,4);
    for(let frame=0;frame<120;frame++)stepSwimVelocity(stopped,forward,0,0,analog,1/60);
    assert.ok(stopped.length()<.003,'neutral did not settle');
    const reversal=accelerate(analog,1,4);
    for(let frame=0;frame<180;frame++)stepSwimVelocity(reversal,forward,0,-1,analog,1/60);
    assert.ok(reversal.z>SWIMMING.fastSpeed*.99,'opposite direction did not rebuild speed');
  }
  assert.ok(speeds[0].quarterSecond<speeds[1].quarterSecond*.65,'digital ramp is not noticeably slower');
  for(const strength of [.25,.5,.75])assert.ok(Math.abs(accelerate(true,strength,4).length()/accelerate(true,1,4).length()-strength)<1e-9);

  for(const park of [false,true]) {
    const scene=new THREE.Scene(), level=new Level(scene,fixture(park)), p=new Player(scene);
    scene.updateMatrixWorld(true);p.enterLevel('swim-controls');p.endlessDeaths=true;
    const tick = (values={},frames=1) => {
      const input=makeInput(values);
      for(let i=0;i<frames;i++){p.step(CONST.fixedStep,input,level);level.update(CONST.fixedStep);input.consumeEdges();
        assert.equal(p.isBailing,false);assert.notEqual(p.state,'dead');assert.ok(p.pos.toArray().every(Number.isFinite));}
    };
    const reset = () => {
      p.respawn(level,true,true,{position:new THREE.Vector3(0,-1.65,0),heading:forward});
      p.pos.set(0,-1.65,0);p.prevPos.copy(p.pos);p.state='air';p.grounded=false;p.vVel=0;
      p.camDir.copy(forward);tick({},120);assert.equal(p.state,'swim');
    };
    try {
      reset();tick({moveY:1,moveAnalog:true},30);const ordinary=p.swimVelocity.length();
      reset();tick({moveY:1,moveAnalog:true,jumpPressed:true,jumpHeld:true},30);
      assert.equal(p.state,'swim');assert.ok(Math.abs(p.swimVelocity.length()-ordinary)<1e-9,'X still accelerates swimming');
      tick({jumpCancelled:true});tick({jumpReleased:true});assert.equal(p.state,'swim','cancelled press jumped');
      reset();tick({jumpHeld:true},12);tick({jumpReleased:true});assert.equal(p.state,'swim','carried held X created a new jump');
      for(const holdFrames of [1,24]) {
        reset();tick({jumpPressed:true,jumpHeld:true},holdFrames);tick({jumpReleased:true});
        assert.equal(p.state,'air');assert.equal(p.airFromSkate,false);assert.equal(p.freeSkate,false);
        const launch=p.vVel;assert.ok(launch>=12);assert.equal(p.lastJumpType,'Water Jump');assert.equal(p.waterJumping,true);
        for(let i=0;i<8;i++){tick();assert.equal(p.state,'air','water swallowed rising jump');assert.equal(p.freeSkate,false);}
        tick({jumpPressed:true,jumpHeld:true},2);tick({jumpReleased:true});
        assert.equal(p.doubleJumpAir,true,'water jump lost double jump');assert.equal(p.airJumpUsed,true);
        const double=p.vVel;assert.ok(double>9);
        tick({jumpPressed:true,jumpHeld:true},2);tick({jumpReleased:true});assert.ok(p.vVel<double,'third jump was allowed');
        let peak=p.pos.y,landed=false;
        for(let i=0;i<180;i++){tick();peak=Math.max(peak,p.pos.y);if(p.swimming){landed=true;break;}}
        assert.ok(peak>.5,'jump did not clear the surface');assert.ok(landed,'did not return to water');
        assert.equal(p.airJumpUsed,false,'water contact did not rearm jump');assert.equal(p.waterJumping,false);
        tick({jumpPressed:true,jumpHeld:true},2);tick({jumpReleased:true});assert.equal(p.state,'air','cannot jump after splashdown');
        console.log(JSON.stringify({park,holdFrames,launch,double,peak}));
      }
      const drop = (x,height,mounted) => {
        p.respawn(level,true,true,{position:new THREE.Vector3(x,height,0),heading:forward});
        p.pos.set(x,height,0);p.prevPos.copy(p.pos);p.state='air';p.grounded=false;
        p.freeSkate=p.airFromSkate=mounted;p.airGrav=mounted?'board':'foot';p.speed=0;p.vVel=-1;
        p.axisF.copy(forward);p.camDir.copy(forward);
      };
      const waterRailJump = () => {
        drop(20,-.5,true);
        p.pos.z=p.prevPos.z=20;
        tick({},60);
        tick({jumpPressed:true,jumpHeld:true,grindPressed:true,grindHeld:true},18);
        assert.ok(p.paddleboarding,'Grind caught the rail while afloat');
        tick({jumpReleased:true});
        assert.ok(p.waterJumping && p.carryingPaddleboard);
      };
      waterRailJump();
      const deck=new THREE.Vector3();
      for(let i=0;i<60 && p.waterJumping;i++){
        p.boardG.getWorldPosition(deck);
        tick();
      }
      assert.ok(p.tightropeWalking && p.flyBoard?.visible && !p.boardG.visible && !p.carryingPaddleboard);
      assert.ok(p.flyBoard.position.distanceTo(deck)<.2,'drop did not start at the carried board');
      for(let i=0;i<24;i++){
        tick();
        assert.ok(p.tightropeWalking && !p.freeSkate && !p.boardG.visible,'remounted on the tightrope');
      }
      assert.ok(!p.paddle.exit && p.flyBoard.position.y<deck.y-1,'board did not fall away');
      tick({jumpPressed:true,jumpHeld:true},3);tick({jumpReleased:true});
      assert.ok(p.state==='air' && !p.freeSkate && !p.waterJumping);

      // Discard takes priority even if an earlier tap already reserved this rail.
      waterRailJump();
      for(let i=0;i<40 && p.vVel>0;i++)tick();
      tick({grindPressed:true,grindHeld:true});
      assert.ok(p.naturalGrindGrace>0);
      tick({grabPressed:true,grabHeld:true,grindHeld:true});
      assert.ok(!p.naturalGrindGrace && !p.carryingPaddleboard && p.flyBoard?.visible);
      for(let i=0;i<30 && p.waterJumping;i++)tick();
      assert.ok(p.tightropeWalking && !p.boardG.visible);

      for(const moveX of [-1,1]){
        waterRailJump();
        const along={moveX,moveAnalog:true};
        for(let i=0;i<40 && p.vVel>0;i++)tick(along);
        tick({...along,grindPressed:true,grindHeld:true});
        assert.ok(p.waterJumping && p.naturalGrindGrace>0,'Grind skipped the jump arc');
        const initialHeight=p.boardG.getWorldPosition(deck).y-p.pos.y;
        for(let i=0;i<30 && p.waterJumping;i++){
          p.boardG.getWorldPosition(deck).sub(p.pos);
          tick({...along,grindHeld:moveX>0});
        }
        assert.ok(p.state==='grind' && p.freeSkate && !p.waterJumping && !p.looseBoard);
        assert.ok(deck.y<initialHeight-.15,'did not lower the board on approach');
        assert.ok(p.grindEntryPlanar>4 && p.grindRail.tangentAt(p.grindT).x*p.grindDir*moveX>.9,
          'lost sideways travel on the catch');
        assert.ok(!p.grindSparkRail,'sparks started with the board in hand');
        for(let i=0;i<14;i++){
          const offset=p.boardG.getWorldPosition(new THREE.Vector3()).sub(p.pos);
          assert.ok(p.boardG.visible && offset.distanceTo(deck)<.45,'board popped onto the rail');
          deck.copy(offset);
          tick();
        }
        const contact=p.boardG.userData.skateContact;
        assert.ok(p.grindSparkRail && !p.paddle.exit && p.state==='grind');
        assert.ok(p.boardG.localToWorld(new THREE.Vector3(...contact.local)).distanceTo(new THREE.Vector3(...contact.world))<.01);
        tick({jumpPressed:true,jumpHeld:true},3);tick({jumpReleased:true});
        assert.ok(p.state==='air' && p.airFromSkate && !p.waterJumping);
      }
      drop(-30,.5,true);
      for(let i=0;i<60;i++){
        tick();assert.ok(!p.swimming && !p.paddle.exit,'wet sand started a paddle transition');
      }
      assert.ok(p.grounded && p.freeSkate);
      const plunge = (height,mounted,slam=false,x=0) => {
        const surface=level.swimmingSurfaceAt(x,0);
        drop(x,surface+height,mounted);
        if(slam){tick({grabHeld:true,grabPressed:true});assert.ok(p.slamActive);}
        for(let i=0;i<100&&!p.swimming;i++)tick();
        let bottom=0,submerged=0;
        for(let i=0;i<130;i++){
          assert.ok(p.swimming && p.paddleboarding===mounted);
          bottom=Math.min(bottom,p.pos.y-surface);
          if(p.pos.y-surface<(mounted ? -.8 : -2.12))submerged++;
          tick();
        }
        assert.ok(Math.abs(p.pos.y-surface+(mounted ? .35 : SWIMMING.idleImmersion))<.06,'failed to rise and settle');
        return {bottom,submerged};
      };
      const light=plunge(1,false),high=plunge(9,false),skate=plunge(9,true);
      assert.ok(high.bottom<light.bottom-.6 && high.submerged>light.submerged+30);
      assert.ok(skate.bottom < -1.2 && skate.submerged>30,'high board fall skimmed the surface');
      if(!park){
        const slam=plunge(1,false,true);
        assert.ok(slam.bottom < -2.5 && slam.submerged>35,'body slam missed its plunge');
        const pool=plunge(1,false,true,39);
        assert.ok(pool.bottom>=-2 && pool.bottom < -1.9,'slam fell through the selected pool');
        const shelf=plunge(1,false,true,-45);
        assert.ok(shelf.bottom>=-2.08 && shelf.bottom < -2,'dive missed the submerged shelf');
      }
      // Enter from a mounted fall with brake and jump already down. Neither
      // a carried grab nor a carried release should spend a water action.
      const enterMounted = () => {
        drop(0,1,true);p.vVel=-7;p.speed=4;
        tick({jumpHeld:true,grabHeld:true},40);tick({jumpReleased:true});
        assert.ok(p.paddleboarding && p.boardG.visible && !p.freeSkate && !p.airFromSkate);
        assert.ok(p.pos.y>-.48 && p.pos.y<-.16,'board did not resurface');
        tick({},60);
        const deck=p.boardG,top=deck.userData.gripTop;
        const gripHeight=z=>deck.localToWorld(new THREE.Vector3(0,top,z)).y;
        assert.ok(gripHeight(0)<-.16 && gripHeight(0)>-.25,'idle deck should settle lower');
        assert.ok(gripHeight(-.55)<-.44 && gripHeight(.55)>.045,'idle tail should sink well below the nose');
        assert.ok(p.paddle.pitch<-.49 && p.paddle.pitch>-.64,'idle deck lost its steep trim');
        assert.ok(deck.localToWorld(new THREE.Vector3(0,0,.36)).y<0,'front wheels should be submerged');
      };
      enterMounted();
      const wrist = new THREE.Vector3();
      let left=false,right=false;
      for(let i=0;i<112;i++){
        tick({moveY:1,moveAnalog:true});
        const ly=p.wristL.getWorldPosition(wrist).y,ry=p.wristR.getWorldPosition(wrist).y;
        left ||= ly<0 && ry>.2;right ||= ry<0 && ly>.2;
        assert.ok(p.headM.getWorldPosition(wrist).y>.2 && p.boardG.visible,'paddle lost head or board clearance');
      }
      assert.ok(left && right,'paddle strokes did not alternate across the waterline');
      assert.ok(p.paddle.pitch<-.20 && p.paddle.pitch>-.34,'paddling did not level the deck');
      const movingGrip=p.boardG.localToWorld(new THREE.Vector3(0,p.boardG.userData.gripTop,0)).y;
      assert.ok(movingGrip>-.125 && movingGrip<.01,'moving board should skim just below the water');
      tick({},95);
      assert.ok(p.paddle.pitch<-.49 && p.pos.y<-.29,'did not sink back into idle trim');
      const held={jumpHeld:true};
      const forwardKick={...held,moveY:1,moveAnalog:true};
      const onDeck=node=>p.boardG.worldToLocal(node.getWorldPosition(new THREE.Vector3()));
      const checkKick=input=>{
        tick(input,24);
        const plants=[onDeck(p.wristL),onDeck(p.wristR)];
        let highLeft=false,highRight=false;
        for(let i=0;i<45;i++){
          tick(input);
          assert.ok(p.paddleboarding && p.boardG.visible);
          const a=onDeck(p.ankleL),b=onDeck(p.ankleR);
          highLeft ||= a.y-b.y>.4; highRight ||= b.y-a.y>.4;
          assert.ok(a.z<-.55 && b.z<-.55,'kick brought a shoe onto the tail');
          assert.ok(onDeck(p.wristL).distanceTo(plants[0])<.025 && onDeck(p.wristR).distanceTo(plants[1])<.025,
            'a planted palm drifted during the kick');
        }
        assert.ok(highLeft && highRight,'expected alternating kicks behind the board');
      };
      tick({...held,jumpPressed:true},20);
      assert.equal(p.paddle.kick,0,'stationary charge kicked');
      checkKick(forwardKick);
      tick({...held,moveY:-1},10);
      assert.ok(p.paddle.kick>.95,'reversal cut off the kick');
      tick(held,22);
      assert.ok(p.paddle.kick===0 && p.charging,'letting go of the stick should settle without jumping');
      checkKick({...held,moveX:.35,moveY:.35,moveAnalog:true});
      tick({jumpCancelled:true});tick({jumpReleased:true,moveY:1});tick({moveY:1},30);
      assert.ok(p.paddleboarding && !p.paddle.kick && p.paddle.armStroke>.95,'cancel did not resume arm strokes');
      drop(0,1,true);
      tick(forwardKick,60);checkKick(forwardKick);tick({jumpReleased:true});
      assert.ok(p.paddleboarding && !p.charging,'kicking with X held through entry armed a jump');
      p.riggedCartoonHands=createRiggedCartoonHandPairFromScene(hand.scene);
      attachAndSyncRiggedCartoonHandPair(p.riggedCartoonHands,p.gloveLeft,p.gloveRight);
      p.riggedCartoonHandState='ready';
      tick({moveX:1,moveAnalog:true},90);
      tick({moveX:1,jumpPressed:true,jumpHeld:true},18);
      assert.ok(p.pos.y<-.21,'two-hand push failed to submerge the deck');
      tick({moveX:1,jumpReleased:true});
      assert.ok(p.carryingPaddleboard && !p.airFromSkate && !p.freeSkate && !p.boardOllieAir && p.boardG.visible);
      assert.equal(p.lastJumpType,'Paddleboard Jump');
      assert.ok(p.walkVelocity.x>5.8,'water jump lost lateral paddle momentum');
      let carried=0;
      for(let i=0;i<120&&!p.swimming;i++){
        checkHands(p);
        tick();
        assert.ok(p.boardG.visible,'deck flashed off during the water jump');
        if(p.carryingPaddleboard && p.paddle.carry===1){
          carried++;
          const boardHeight=p.boardG.getWorldPosition(wrist).y;
          for(const ankle of [p.ankleL,p.ankleR])
            assert.ok(boardHeight-ankle.getWorldPosition(wrist).y>.3,'deck drifted under the feet');
        }
      }
      assert.ok(carried>12 && p.paddleboarding && p.boardG.visible,'jump lost the board on splashdown');
      let dip=0,rebound=-1;
      for(let i=0;i<45;i++){
        if(p.paddle.carry>0)checkHands(p);
        tick();dip=Math.min(dip,p.pos.y);
        if(i>12)rebound=Math.max(rebound,p.pos.y);
      }
      assert.ok(dip<-.42 && rebound>-.31 && p.paddleboarding,'splash missed the dip or rebound');
      tick({...forwardKick,jumpPressed:true},32);
      const before=p.ankleL.getWorldPosition(new THREE.Vector3()).sub(p.pos);
      tick({grabPressed:true,grabHeld:true});
      assert.ok(p.ankleL.getWorldPosition(wrist).sub(p.pos).distanceTo(before)<.12,'discard snapped out of a kick');
      assert.ok(p.swimming && !p.paddleboarding && !p.boardG.visible && p.flyBoard?.visible,'discard did not separate the deck');
      tick({},100);assert.ok(!p.paddleboarding && p.pos.y < -1.5);
      tick({jumpPressed:true,jumpHeld:true},3);tick({jumpReleased:true});
      assert.equal(p.lastJumpType,'Water Jump');assert.ok(!p.airFromSkate && !p.freeSkate);
      enterMounted();
      tick({jumpPressed:true,jumpHeld:true},park?5:1);tick({jumpReleased:true});
      for(let i=0;i<14;i++){checkHands(p);tick();}
      assert.ok(p.carryingPaddleboard);
      for(let i=0;i<100&&!p.paddleboarding;i++)tick();
      assert.ok(p.paddleboarding);
      tick({},3);tick({jumpPressed:true,jumpHeld:true});
      const returning=p.boardG.getWorldPosition(new THREE.Vector3()).sub(p.pos);
      tick({jumpReleased:true});
      assert.ok(p.carryingPaddleboard && p.boardG.getWorldPosition(wrist).sub(p.pos).distanceTo(returning)<.1,
        'immediate re-jump dropped the carried board to the feet');
      tick({},14);
      tick({grabPressed:true,grabHeld:true});
      assert.ok(!p.carryingPaddleboard && p.flyBoard?.visible && !p.boardG.visible,'air discard failed');
      tick({},90);assert.ok(p.swimming && !p.paddleboarding && !p.boardG.visible,'discarded deck returned');
      enterMounted();
      p.pos.z=-59.98;p.prevPos.copy(p.pos);p.swimVelocity.copy(forward).multiplyScalar(4);
      tick({moveY:1},2);
      assert.ok(p.state==='air' && p.freeSkate && p.airFromSkate,'hard pool edge lost the deck');
      reset();assert.ok(!p.paddleboarding && !p.boardG.visible,'reset kept the paddleboard');
    } finally {level.dispose();}
  }
  const recorder=new Recorder();recorder.start('swim-controls');
  for(const analog of [false,true])recorder.record(makeInput({moveY:.5,moveAnalog:analog}));
  const take=recorder.export();assert.equal(take.swimmingControlsPolicy,1);assert.ok(isReplayFile(take));
  assert.equal(take.paddleboardPolicy,5);assert.ok(!isReplayFile({...take,paddleboardPolicy:6}));
  assert.equal(take.b[1],1<<16);assert.equal(isReplayFile({...take,swimmingControlsPolicy:2}),false);
  const replay=new Replayer(),out=makeInput();replay.begin(take);
  assert.equal(legacyPaddleboardReplay(),false);
  assert.equal(legacySwimmingReplay(),false);replay.feed(out);assert.equal(out.moveAnalog,false);replay.feed(out);assert.equal(out.moveAnalog,true);replay.end();
  assert.ok(deepWaterPhysics() && !legacyWaterRailReplay());
  take.paddleboardPolicy=4;assert.ok(isReplayFile(take));replay.begin(take);
  assert.ok(!legacyShoreReplay() && legacyWaterRailReplay());replay.end();
  assert.ok(!legacyWaterRailReplay());
  take.paddleboardPolicy=3;assert.ok(isReplayFile(take));replay.begin(take);
  assert.ok(deepWaterPhysics() && legacyShoreReplay());replay.end();
  assert.ok(!legacyShoreReplay());
  take.paddleboardPolicy=2;assert.ok(isReplayFile(take));replay.begin(take);
  assert.ok(!deepWaterPhysics() && !originalPaddleboardReplay() && !legacyPaddleboardReplay());replay.end();
  assert.ok(deepWaterPhysics());
  take.paddleboardPolicy=1;assert.ok(isReplayFile(take));replay.begin(take);
  assert.ok(originalPaddleboardReplay() && !legacyPaddleboardReplay());
  replay.end();assert.equal(originalPaddleboardReplay(),false);
  delete take.paddleboardPolicy;replay.begin(take);assert.ok(legacyPaddleboardReplay() && !legacySwimmingReplay());
  replay.end();assert.equal(legacyPaddleboardReplay(),false);
  delete take.swimmingControlsPolicy;replay.begin(take);assert.equal(legacySwimmingReplay(),true);
  const old=new THREE.Vector3();for(let i=0;i<240;i++)stepSwimVelocity(old,forward,0,1,false,1/60);
  assert.ok(Math.abs(old.length()-SWIMMING.speed)<1e-6);replay.end();assert.equal(legacySwimmingReplay(),false);
  console.log(JSON.stringify({speeds}));
  console.log('PASS swim controls, water jump/double/rearm, paddle strokes, held-X kicks, shallow water, tail trim, plunges, buoyancy, arm carry, tightrope drop, grind tap/hold, air and surface discard, pool edge, always-skate pools and replay controls');
}, {levelEntry:fixture(false)});
