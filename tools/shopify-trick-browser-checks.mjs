import assert from 'node:assert/strict';

/** Real imported Beach ramps. Only the approaches are placed; all takeoffs,
 * catches, perches, transfers and landings go through the mounted controller. */
export async function checkShopifyTricks(page) {
  const result = await page.evaluate(() => {
    const {native, controls, host} = window.shopifyBoneMan;
    const p = native.player, level = native.level, V = p.pos.constructor;
    // BoneMan moves in rider space, the park enlarged to his size. Fixtures
    // are park coordinates; K takes them to his. A launch up the same wall
    // needs sqrt(K) times the speed under his own gravity, and the same
    // stretch of park takes him proportionally longer to cross.
    const K = 1 / native.diagnostics.riderScale, climb = Math.sqrt(K);
    const neutral = [0,0], pressed = new Set();
    const pad = {id:'Standard Wireless Controller',index:0,mapping:'standard',connected:true,
      axes:[.7,0,0,0],buttons:Array.from({length:18},()=>({pressed:false,value:0,touched:false}))};
    const oldPads = window.__testPads;
    window.__testPads = [pad];
    for (let i=0;i<5;i++) controls.update();
    const poll = (direction=neutral, buttons=[]) => {
      pad.axes[0]=direction[0]; pad.axes[1]=-direction[1];
      pad.buttons.forEach((b,i)=>{b.pressed=buttons.includes(i);b.value=Number(b.pressed);});
      controls.update();
    };
    const key = (code, down) => {
      if (down) pressed.add(code); else pressed.delete(code);
      dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code,bubbles:true,cancelable:true}));
    };
    const step = (direction=neutral,buttons=[]) => {poll(direction,buttons);native.step(controls.input);};
    const expect = (value,message) => {if(!value)throw new Error(message);};
    const place = (at,heading,speed,mounted=true) => {
      for (const code of [...pressed]) key(code,false);
      poll(); controls.input.consumeEdges();
      sim.teleported({x:at.x,y:at.y+host.bodyOffset,z:at.z,yawDeg:0});
      p.pos.copy(at).multiplyScalar(K);p.axisF.copy(heading).setY(0).normalize();p.axisL.set(p.axisF.z,0,-p.axisF.x);
      p.freeSkate=mounted;p.grounded=true;p.state='ride';p.speed=speed;
      p.groundHit=p.queryGround(level,0,0,at.y*K+.5);
      expect(p.groundHit,'fixture has no physical support');
      p.pos.y=p.groundHit.y;p.rideNormal.copy(p.groundHit.normal);p.prevPos.copy(p.pos);
      p.resetRenderInterpolation();
      const camera=host.camera();
      camera.quaternion.setFromUnitVectors(new V(0,0,-1),heading);camera.updateMatrixWorld(true);
      p.camDir.copy(heading);
    };
    const approach=new V(42.8148706442,7.0101424011,48.5344340225), forward=new V(-.01904416464,0,.99981864345);
    const launch = () => {
      place(approach,forward,19*climb);
      for(let i=0;i<110*climb&&!p.vertAir;i++)step();
      expect(p.vertAir&&!p.grounded,'actual plaza transition did not launch');
    };
    try {
      const flips=[];
      for(const [x,y,name] of [[-1,0,'Kickflip'],[1,0,'Heelflip'],[0,1,'Impossible'],[0,-1,'Pop Shove-It'],
        [-1,1,'Hardflip'],[1,1,'Inward Heelflip'],[-1,-1,'Varial Kickflip'],[1,-1,'Varial Heelflip']]){
        launch();
        // A cooling-down on-foot attack cannot swallow an airborne deck chord.
        // With the attack available, the shared hybrid player also runs its attack timer.
        const cooling = flips.length % 2 === 0;
        if (cooling) p.spinCd=2;
        step([x,y],[2]);
        expect(p.flipName===name&&p.flipT>0&&(!cooling||p.spinTimer===0),'wrong directional flip: '+name+' / '+p.flipName);
        expect(p.comboHudPreview?.labels.includes(name),'missing trick feedback for '+name);
        expect(document.querySelector('[data-board-guide]').textContent.includes(name),'missing control recipe for '+name);
        const proxy=native.renderProxy, sync=proxy.sync;
        let poseCopied=false;
        proxy.sync=function(wind) {
          sync.call(this,wind);
          const prop=this.objects.get(p.boardG);
          poseCopied=prop?.matrix.elements.every((v,i)=>Math.abs(v-p.boardG.matrix.elements[i])<1e-4);
        };
        try {native.frame(controls.input,0);} finally {proxy.sync=sync;}
        expect(poseCopied,'deck pose failed to cross the render bridge');
        for(let f=0;f<180*climb&&!p.grounded;f++)step(neutral,[2]);
        expect(p.grounded&&!p.isBailing&&p.flipT===0&&p.comboLabels.includes(name)&&p.comboMult===1,
          'uncaught or repeated '+name+' '+JSON.stringify([p.state,p.comboLabels,p.comboMult]));
        flips.push(name);
      }
      // Circle is held through a queued flip, then the thumb returns to grab
      // during its catch. Releasing the direction cannot rename either trick.
      launch();step([1,0],[1]);
      for(let i=0;i<5;i++)step(neutral,[1]);
      expect(p.grabTrickName==='Indy','grab did not latch');
      step([0,-1],[1,2]);expect(p.grabPhase==='exit','Square failed to release Indy');
      for(let i=0;i<20&&p.flipT===0;i++)step(neutral,[1]);
      expect(p.flipName==='Pop Shove-It'&&p.flipT>0&&p.grabPhase==='none','grab-to-flip handoff');
      while(p.flipT>.08)step();
      step([0,-1],[1]);
      for(let i=0;i<12&&p.grabPhase==='none';i++)step(neutral,[1]);
      expect(p.grabTrickName==='Tailgrab'&&p.grabPhase!=='none','buffered flip-to-grab handoff');
      launch();p.special.award(1200);
      step([-1,0]);step();step([1,0],[2]);
      expect(p.activeSpecialName==='Backflip','SPECIAL command was lost');
      // A real keyboard chord before releasing a charged ollie on flat ground.
      place(new V(65,7,-10),new V(0,0,1),10);
      key('Space',true);for(let f=0;f<13;f++)step();
      key('KeyW',true);key('KeyA',true);key('KeyF',true);step();
      key('KeyA',false);key('KeyW',false);key('KeyF',false);key('Space',false);
      for(let f=0;f<4&&!p.flipT;f++)step();
      expect(p.flipT>0&&p.flipName==='Hardflip','keyboard pre-ollie chord lost its direction');

      const deckCenter=new V(-8.93798828125,11.02734375,33.3681640625);
      const into=new V(-.8786485022989988,0,.4774691711594859);
      const startDeck=(mounted,speed,offset)=>place(deckCenter.clone().addScaledVector(into,-offset),into,speed,mounted);
      const arrive=(mounted,speed,offset)=>{
        startDeck(mounted,speed,offset);
        for(let i=0;i<180*K&&!p.dropInPerch&&p.dropInT<0&&p.grounded;i++)step(mounted?neutral:[0,1]);
        return {perched:p.dropInPerch,seated:p.dropInT>=0,air:!p.grounded,y:p.pos.y,speed:p.speed};
      };
      const walk=arrive(false,0,1.45);
      expect(walk.perched&&p.freeSkate&&p.speed===0,'walker missed coping '+JSON.stringify(walk));
      for(let i=0;i<12;i++)step([0,1]);
      expect(p.dropInPerch,'arrival direction triggered the drop');
      step();step([0,-1]);step([0,-1]);
      expect(!p.dropInPerch&&!p.freeSkate,'backing out did not return to foot');
      const slow=arrive(true,5,1.2);
      expect(slow.perched,'slow roll did not set the tail '+JSON.stringify(slow));
      step(neutral,[0]);
      for(let i=0;i<18&&p.dropInPerch;i++)step(neutral,[0]);
      expect(!p.dropInPerch&&p.freeSkate&&p.grounded&&p.dropInT>=0,'Cross did not tip onto the measured wall');
      const medium=arrive(true,13,1.7), fast=arrive(true,23,.85);
      expect(medium.seated&&!medium.perched,'medium roll '+JSON.stringify(medium));
      expect(fast.air&&!fast.perched,'fast entry '+JSON.stringify(fast));
      expect(arrive(true,23,1.9).air,'fast entry reattached on a different tick at the same coping');

      // Walk up a real transition from below. The native run-up samples the
      // slope, lip and available ledge to select its authored outcome.
      place(approach,forward,0,false);
      for(let f=0;f<180*K&&!p.vertRun;f++)step([0,1]);
      expect(p.vertRun&&!p.freeSkate,'on-foot vert approach missed the wall run');
      const onFootWall=p.vertRun.plan.outcome;

      // Start from a fresh real vert launch for each release sequence.
      const release=(aim)=>{step(aim,[0]);step(aim);};
      launch();release(neutral);
      expect(p.vertBoardRelease.stage===2&&p.vertAir,'neutral second release escaped the bowl');
      release(neutral);expect(!p.freeSkate&&!p.vertAir,'third fresh release did not abandon the board');
      launch();for(let i=0;i<6;i++)step();
      release([0,1]);step([0,1]);
      const deckExit = !p.vertAir&&p.airFromSkate&&p.vertBoardRelease.stage===2;
      expect(deckExit,'aimed deck release did not leave the plaza coping');
      for(let f=0;f<180*climb&&!p.grounded;f++)step();
      expect(p.grounded&&p.freeSkate&&!p.isBailing,'deck exit did not land on board');
      return {flips,handoff:['Indy','Pop Shove-It','Tailgrab'],special:'Backflip',
        keyboard:'buffered Hardflip',walk,slow,medium,fast,onFootWall,deckExit};
    } finally {
      for(const code of [...pressed])key(code,false);
      poll();controls.input.consumeEdges();window.__testPads=oldPads;
      sim.teleported({x:65,y:7+host.bodyOffset,z:-10,yawDeg:90});
    }
  });
  assert.equal(result.flips.length,8);
  return result;
}
