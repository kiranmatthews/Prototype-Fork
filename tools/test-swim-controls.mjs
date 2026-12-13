import assert from 'node:assert/strict';
import { withSkateRuntime, makeInput } from './jungle-cup-harness.mjs';

const fixture = park => ({ id: 'swim-controls', name: 'Swim controls', data: {
  v: 1, name: 'Swim controls', spawn: [0, -1.65, 0], killY: -30, skatepark: park,
  components: [
    { t: 'platform', p: [0, -9, 0], s: [140, 2, 140], edgeGrinding: false },
    { t: 'mesh', p: [0, 0, 0], vertices: [-60,0,-60, -60,0,60, 60,0,60, 60,0,-60],
      indices: [0,1,2, 0,2,3], solid: false, materialStyle: 'water', swimDepth: 8 },
    { t: 'gate', p: [65, -8, 65] },
  ],
} });
await withSkateRuntime(async ({ THREE, server, Level, Player, CONST }) => {
  const { SWIMMING, stepSwimVelocity, legacySwimmingReplay, legacyPaddleboardReplay } = await server.ssrLoadModule('/src/swimming.ts');
  const { Recorder, Replayer, isReplayFile } = await server.ssrLoadModule('/src/replay.ts');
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
      // Enter from a mounted fall with brake and jump already down. Neither
      // a carried grab nor a carried release should spend a water action.
      const enterMounted = () => {
        p.respawn(level,true,true,{position:new THREE.Vector3(0,1,0),heading:forward});
        p.pos.set(0,1,0);p.prevPos.copy(p.pos);p.state='air';p.grounded=false;
        p.freeSkate=p.airFromSkate=true;p.vVel=-7;p.speed=4;p.axisF.copy(forward);p.camDir.copy(forward);
        tick({jumpHeld:true,grabHeld:true},40);tick({jumpReleased:true});
        assert.ok(p.paddleboarding && p.boardG.visible && !p.freeSkate && !p.airFromSkate);
        assert.ok(p.pos.y>-.15 && p.pos.y<0,'board sank below the surface');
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
      tick({jumpPressed:true,jumpHeld:true},10);tick({jumpCancelled:true});tick({jumpReleased:true});
      assert.ok(p.paddleboarding);
      tick({moveX:1,moveAnalog:true},90);
      tick({moveX:1,jumpPressed:true,jumpHeld:true},18);tick({moveX:1,jumpReleased:true});
      assert.ok(p.waterJumping && p.airFromSkate && p.freeSkate && p.boardOllieAir && p.boardG.visible);
      assert.equal(p.lastJumpType,'Paddleboard Ollie');
      assert.ok(p.axisF.x>.99 && p.speed>5.8,'ollie lost lateral paddle momentum');
      for(let i=0;i<120&&!p.swimming;i++){
        tick();
        assert.ok(p.boardG.visible,'deck flashed off during the water ollie');
        if(p.waterJumping)for(const ankle of [p.ankleL,p.ankleR]){
          const point=p.boardG.worldToLocal(ankle.getWorldPosition(wrist));
          if(Math.abs(point.x)<.18 && Math.abs(point.z)<.72)
            assert.ok(point.y>p.boardG.userData.gripTop,'ankle crossed through the deck during the pop-up');
        }
      }
      assert.ok(p.paddleboarding && p.boardG.visible,'ollie lost the board on splashdown');
      tick({},45);tick({grabPressed:true,grabHeld:true});
      assert.ok(p.swimming && !p.paddleboarding && !p.boardG.visible && p.flyBoard?.visible,'discard did not separate the deck');
      tick({},100);assert.ok(!p.paddleboarding && p.pos.y < -1.5);
      tick({jumpPressed:true,jumpHeld:true},3);tick({jumpReleased:true});
      assert.equal(p.lastJumpType,'Water Jump');assert.ok(!p.airFromSkate && !p.freeSkate);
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
  assert.equal(take.paddleboardPolicy,1);assert.ok(!isReplayFile({...take,paddleboardPolicy:2}));
  assert.equal(take.b[1],1<<16);assert.equal(isReplayFile({...take,swimmingControlsPolicy:2}),false);
  const replay=new Replayer(),out=makeInput();replay.begin(take);
  assert.equal(legacyPaddleboardReplay(),false);
  assert.equal(legacySwimmingReplay(),false);replay.feed(out);assert.equal(out.moveAnalog,false);replay.feed(out);assert.equal(out.moveAnalog,true);replay.end();
  delete take.paddleboardPolicy;replay.begin(take);assert.ok(legacyPaddleboardReplay() && !legacySwimmingReplay());
  replay.end();assert.equal(legacyPaddleboardReplay(),false);
  delete take.swimmingControlsPolicy;replay.begin(take);assert.equal(legacySwimmingReplay(),true);
  const old=new THREE.Vector3();for(let i=0;i<240;i++)stepSwimVelocity(old,forward,0,1,false,1/60);
  assert.ok(Math.abs(old.length()-SWIMMING.speed)<1e-6);replay.end();assert.equal(legacySwimmingReplay(),false);
  console.log(JSON.stringify({speeds}));
  console.log('PASS swim controls, water jump/double/rearm, paddle strokes, mounted ollie, discard, pool edge, always-skate pools and replay controls');
}, {levelEntry:fixture(false)});
