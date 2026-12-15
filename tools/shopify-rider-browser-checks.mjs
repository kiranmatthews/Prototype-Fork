import assert from 'node:assert/strict';

/** Read shoes, head, hips and board from the renderer's interpolated copy. */
export async function sampleShopifyRider(page) {
  return page.evaluate(()=>{
    const {native:n,host,controls}=shopifyBoneMan,p=n.player,m=n.presentation.skate;
    const step=n.step.bind(n),frame=n.frame.bind(n),v=()=>p.pos.clone();
    // The drawn rider is measured, in park metres. The player's own position
    // and the rails he rides are in rider space, K times larger.
    const R=n.diagnostics.riderScale,K=1/R;
    const input=Object.assign(Object.create(controls.input),{moveX:0,moveY:0,jumpHeld:false,jumpPressed:false,grabHeld:false});
    const flat=host.level()==='atlantis'?[-1952.7404,5.10,9.4296]:[125.324,7.05,14.6];
    const shoeRay=new p.raycaster.constructor(),down=v().set(0,-1,0);
    const tick=(count)=>{for(let i=0;i<count;i++){step(input);frame(input,0);}};
    function place(speed){
      Object.assign(input,{moveX:0,moveY:0,jumpHeld:false,jumpPressed:false,grabHeld:false,grindPressed:false,grindHeld:false});
      sim.teleported({x:flat[0],y:flat[1]+host.bodyOffset,z:flat[2],yawDeg:180});frame(input,0);tick(5);
      p.mountBoardFromFoot();p.speed=speed;
    }
    function view(){
      const b=n.renderProxy.objects.get(m.retarget.board),side=v().set(p.axisF.z,0,-p.axisF.x);
      const deck=b.getObjectByName('Deck_ContinuousRoundedKick');
      const feet=['left','right'].map(s=>{
        const sole=n.visual.getObjectByName('sole-'+s),positions=sole.geometry.attributes.position;
        let min=Infinity;const point=v();
        for(let i=0;i<positions.count;i++){point.fromBufferAttribute(positions,i).applyMatrix4(sole.matrixWorld);min=Math.min(min,point.y);}
        const socket=n.visual.getObjectByName('socket-foot-'+s).getWorldPosition(v());
        shoeRay.set(socket.clone().addScaledVector(down,-1),down);
        const top=shoeRay.intersectObject(deck,false)[0]?.point.y;
        return {side:s,local:b.worldToLocal(socket.clone()).toArray(),world:socket.toArray(),clearance:min-p.pos.y*R,deckGap:top===undefined?null:min-top};
      });
      const joint=id=>n.renderProxy.objects.get(p.animationRig.jointsById.get(id).node).getWorldPosition(v());
      const middle=v().fromArray(feet[0].world).add(v().fromArray(feet[1].world)).multiplyScalar(.5);
      const cloth=n.visual.getObjectByName('meshy-shorts-surface');
      return {feet,skull:joint('head').sub(middle).dot(side),hips:joint('hips').y-middle.y,
        wind:cloth.userData.clothWind,tilt:b.getWorldDirection(v()).y,standing:p.parkBoardStanding,
        phase:n.groundPose.footwork.current,speed:p.speed,stance:p.stance,grounded:p.grounded,bail:p.isBailing};
    }
    place(.7);tick(110);const idle=view();const held=[];
    for(let i=0;i<16;i++){tick(2);held.push(view());}
    input.moveX=1;tick(24);const pivot=view();
    input.moveX=0;input.moveY=1;tick(12);const stepping=view();
    input.moveY=0;tick(60);const away=view();
    place(.7);p.stance*=-1;tick(115);const switchIdle=view();
    const run=(speed,steer,charge=false)=>{
      const pos=host.level()==='atlantis'?flat:[65,7,-10];
      Object.assign(input,{moveX:0,moveY:0,jumpHeld:false});
      sim.teleported({x:pos[0],y:pos[1]+host.bodyOffset,z:pos[2],yawDeg:180});
      // Join the normal animation overlay already rolling so the pickup
      // animation does not consume the first metres of the measured carve.
      m.setActive(false);p.state='ride';p.skateOn=p.freeSkate=p.grounded=true;p.speed=speed;
      p.axisF.set(0,0,1);p.axisL.set(1,0,0);p.groundHit=p.queryGround(n.level,0,0,(pos[1]+.5)*K);
      p.pos.y=p.groundHit.y;p.rideNormal.copy(p.groundHit.normal);p.resetRenderInterpolation();
      m.setActive(true);input.moveX=steer;input.jumpHeld=charge;tick(23);return view();
    };
    const neutral=run(9,0),left=run(9,-.8),right=run(9,.8),slow=run(2,.8),fast=run(13,.8),low=run(16,0,true),tall=run(16,0);
    const windMoving=tall.wind;p.stance*=-1;tick(30);const windSwitch=view().wind;
    const ropes=n.convertedRails.filter(r=>r.source.isRope);
    let rope=null;
    if(ropes.length){
      const {source,rail}=ropes.find(r=>r.rail.totalLength>10*K)??ropes[0],at=rail.pointAt(rail.totalLength*.45),dir=rail.tangentAt(rail.totalLength*.45);
      sim.teleported({x:at.x*R,y:(at.y+.18)*R+host.bodyOffset,z:at.z*R,yawDeg:Math.atan2(-dir.x,-dir.z)*180/Math.PI});
      frame(input,0);p.mountBoardFromFoot();p.pos.copy(at);p.pos.y+=.18;p.axisF.copy(dir);p.speed=8;
      p.grounded=false;p.state='air';p.airFromSkate=true;p.airGrav='board';p.vVel=-1;
      Object.assign(input,{jumpHeld:false,moveX:0,moveY:0,grindHeld:true,grindPressed:true});
      let caught=false,max=0,lineError=0,reverse=false,last=0;
      for(let i=0;i<40;i++){
        tick(1);caught ||= p.grindRail===rail && p.state==='grind';
        max=Math.max(max,Math.abs(source.u));if(last*source.u<0)reverse=true;
        if(Math.abs(source.u)>.001)last=source.u;
        const index=Math.floor(rail.points.length/2),support=source.pointAt(index/(rail.points.length-1),v(),source.u);
        support.z=-support.z;lineError=Math.max(lineError,support.distanceTo(v().copy(rail.points[index]).multiplyScalar(R)));
      }
      rope={caught,max,lineError,reverse};
    }
    place(.7);tick(120);
    return {idle,held,pivot,stepping,away,switchIdle,neutral,left,right,slow,fast,tall,low,windMoving,windSwitch,rope};
  });
}

export async function checkShopifyRider(page) {
  const r=await sampleShopifyRider(page),road=s=>s.feet.reduce((a,b)=>Math.abs(a.local[0])>Math.abs(b.local[0])?a:b);
  const plant=road(r.idle);
  assert.ok(r.idle.standing && r.idle.tilt>.12 && Math.abs(plant.local[0])>.28,JSON.stringify(r.idle));
  for(const s of [r.idle,...r.held]){
    const foot=road(s);
    assert.ok(foot.clearance>-.015 && foot.clearance<.025,JSON.stringify(foot));
    assert.ok(Math.hypot(foot.world[0]-plant.world[0],foot.world[2]-plant.world[2])<.025,JSON.stringify(foot));
    const lead=s.feet.find(f=>f.side!==foot.side);
    assert.ok(Math.abs(lead.local[0])<.22 && Math.abs(lead.local[2])>.55 && Math.abs(lead.local[2])<1.07,JSON.stringify(lead));
  }
  assert.equal(r.pivot.phase,'Stand Pivot');assert.equal(r.stepping.phase,'Jump on Board');
  assert.ok(r.switchIdle.standing && road(r.switchIdle).side!==plant.side && road(r.switchIdle).clearance<.025,JSON.stringify(r.switchIdle));
  assert.ok(!r.away.standing && r.away.speed>3 && r.away.feet.every(f=>Math.abs(f.local[0])<.24),JSON.stringify(r.away));
  assert.ok(r.left.skull>r.neutral.skull+.08 && r.right.skull<r.neutral.skull-.08,JSON.stringify([r.left.skull,r.neutral.skull,r.right.skull]));
  assert.ok(Math.abs(r.fast.skull-r.neutral.skull)>Math.abs(r.slow.skull-r.neutral.skull)+.025);
  assert.ok(r.low.hips<r.tall.hips-.055,JSON.stringify([r.low,r.tall]));
  for(const pose of [r.left,r.right,r.low]){
    assert.ok(pose.grounded && !pose.bail && pose.feet.every(f=>f.deckGap!==null && Math.abs(f.deckGap)<.035),JSON.stringify(pose));
  }
  assert.ok(r.windMoving>.5 && r.windSwitch<-.3 && Math.abs(r.idle.wind)<.03);
  if(r.rope)assert.ok(r.rope.caught && r.rope.max>.035 && r.rope.reverse && r.rope.lineError<.003,JSON.stringify(r.rope));
  return {plant:plant.clearance,lean:[r.left.skull,r.neutral.skull,r.right.skull],crouch:r.tall.hips-r.low.hips,wind:[r.windMoving,r.windSwitch],rope:r.rope};
}

/** Cross-test regular/fakie (both deck orientations) x momentum/pull-back/L2/Circle
 * stops x relaunch/early-relaunch/step-off-relaunch/pivot/put-away/remount at
 * 60 Hz per native tick, asserting no jarring one-tick pose or deck snaps. */
export async function checkShopifyStopTransitions(page) {
  const rows = await page.evaluate(() => {
    const {native: n, host, controls} = shopifyBoneMan;
    const p = n.player, m = n.presentation.skate, gp = n.groundPose;
    const R = n.diagnostics.riderScale, K = 1 / R;
    const V = p.pos.constructor, Q = p.animationRig.root.quaternion.constructor;
    const flat = host.level() === 'atlantis'
      ? {x: -1952.7404, y: 5.10, z: 9.4296, yawDeg: 180}
      : {x: 125.324, y: 7.05, z: 14.6, yawDeg: 67.5};
    const input = Object.assign(Object.create(controls.input), {
      moveX: 0, moveY: 0, jumpHeld: false, jumpPressed: false, jumpReleased: false,
      grabHeld: false, grabPressed: false, grindHeld: false, grindPressed: false,
      spinHeld: false, spinPressed: false, transferHeld: false, transferPressed: false,
      inventoryHeld: false, brakeHeld: false, lookX: 0, lookY: 0,
    });
    const hipNode = p.animationRig.jointsById.get('hips').node;
    const ankleL = p.animationRig.jointsById.get('ankleLeft').node;
    const ankleR = p.animationRig.jointsById.get('ankleRight').node;
    const legJoints = ['hipLeft', 'hipRight', 'kneeLeft', 'kneeRight'].map(id => [id, p.animationRig.jointsById.get(id).node]);
    const board = m.retarget.board;
    const inv = new p.group.matrixWorld.constructor();
    const snap = () => {
      inv.copy(p.group.matrixWorld).invert();
      const pt = obj => obj.getWorldPosition(new V()).applyMatrix4(inv);
      return {
        legs: legJoints.map(([, node]) => node.quaternion.clone()),
        hipQ: hipNode.getWorldQuaternion(new Q()).normalize(),
        hipP: pt(hipNode), L: pt(ankleL), R: pt(ankleR),
        bPos: pt(board), bQ: board.getWorldQuaternion(new Q()).normalize(), bVis: board.visible,
        phase: m.phase, fw: gp.footwork.current, st: p.stance,
      };
    };

    const origCommit = p.commitRenderStep.bind(p);
    let recording = false, prev = null, rec = null;
    p.commitRenderStep = function (lvl) {
      origCommit(lvl);
      if (!recording) return;
      const cur = snap();
      if (prev) {
        let maxLeg = 0, maxLegId = '';
        for (let i = 0; i < prev.legs.length; i++) {
          const d = prev.legs[i].angleTo(cur.legs[i]);
          if (d > maxLeg) { maxLeg = d; maxLegId = legJoints[i][0]; }
        }
        const hipQ = prev.hipQ.angleTo(cur.hipQ);
        const foot = Math.max(prev.L.distanceTo(cur.L), prev.R.distanceTo(cur.R));
        const hipP = prev.hipP.distanceTo(cur.hipP);
        const bPos = prev.bVis && cur.bVis ? prev.bPos.distanceTo(cur.bPos) : 0;
        const bQ = prev.bVis && cur.bVis ? prev.bQ.angleTo(cur.bQ) : 0;
        if (cur.hipP.y < rec.minHipsY) rec.minHipsY = +cur.hipP.y.toFixed(3);
        const at = `${prev.phase}/${prev.fw}(st${prev.st})->${cur.phase}/${cur.fw}(st${cur.st})`;
        if (hipQ > rec.hipQ) { rec.hipQ = +hipQ.toFixed(3); rec.hipQAt = at; }
        if (maxLeg > rec.maxLeg) { rec.maxLeg = +maxLeg.toFixed(3); rec.maxLegId = maxLegId; rec.maxLegAt = at; }
        if (foot > rec.foot) { rec.foot = +foot.toFixed(3); rec.footAt = at; }
        if (hipP > rec.hipP) { rec.hipP = +hipP.toFixed(3); rec.hipPAt = at; }
        if (bPos > rec.bPos) { rec.bPos = +bPos.toFixed(3); rec.bPosAt = at; }
        if (bQ > rec.bQ) { rec.bQ = +bQ.toFixed(3); rec.bQAt = at; }
      }
      prev = cur;
    };

    const clearIn = () => Object.assign(input, {
      moveX: 0, moveY: 0, jumpHeld: false, jumpPressed: false, jumpReleased: false,
      grabHeld: false, grabPressed: false, inventoryHeld: false, brakeHeld: false,
    });
    const tick = () => { n.step(input); n.frame(input, 0); input.jumpPressed = input.jumpReleased = input.grabPressed = false; };
    const resetAt = (stance, deckYaw, speedPark) => {
      recording = false; clearIn();
      sim.teleported({x: flat.x, y: flat.y + host.bodyOffset, z: flat.z, yawDeg: flat.yawDeg});
      n.frame(input, 0);
      for (let i = 0; i < 4; i++) tick();
      const yaw = flat.yawDeg * Math.PI / 180;
      const h = new V(-Math.sin(yaw), 0, -Math.cos(yaw)), at = p.pos.clone();
      p.respawn(n.level, true, true, {position: at, heading: h});
      p.pos.copy(at); p.axisF.copy(h); p.axisL.set(h.z, 0, -h.x); p.camDir.copy(h);
      p.freeSkate = true; p.grounded = true; p.state = 'ride'; p.speed = speedPark * K;
      p.stance = stance; p.deckYawOffset = deckYaw;
      p.groundHit = p.queryGround(n.level, 0, 0, at.y + 1.3 * K);
      if (p.groundHit) { p.pos.y = p.groundHit.y; p.rideNormal.copy(p.groundHit.normal); }
      p.prevPos.copy(p.pos); p.resetRenderInterpolation();
      p.skateMountT = -1; p.sidePose = p.deckPose = p.skatePose = 1;
      p.parkRestTime = 0; p.parkPushTime = -1; p.parkSteerHold = 0; p.brakeT = 0;
      m.setActive(false); m.setActive(true); gp.reset();
      // Align Shopify's camera to the respawned heading so n.frame() feeds parkCamera the real travel view.
      n.syncSource(false); sim.cam.snap();
      sim.cam.update(1 / 60, n.cameraBody, p.rideNormal, n.cameraRotation); sim.cam.snap();
      const cam = host.camera();
      if (cam) { cam.position.copy(sim.cam.position); cam.quaternion.copy(sim.cam.rotation); cam.updateMatrixWorld(true); }
      n.parkCamera.reset();
      for (let i = 0; i < 10; i++) tick();
    };

    const cases = [];
    for (const [label, stance, deckYaw] of [['reg', -1, 0], ['fakie', 1, 0], ['regFlip', -1, Math.PI], ['fakieFlip', 1, Math.PI]]) {
      for (const stop of ['momentum', 'pullback', 'l2', 'circle-brake', 'circle-dismount']) {
        if (stop === 'circle-dismount') {
          cases.push([label, stance, deckYaw, stop, 'putaway']);
          if (!label.endsWith('Flip')) cases.push([label, stance, deckYaw, stop, 'putaway-remount']);
          continue;
        }
        cases.push([label, stance, deckYaw, stop, 'relaunch-fwd']);
        cases.push([label, stance, deckYaw, stop, 'putaway']);
        if (!label.endsWith('Flip') && stop !== 'circle-brake') {
          cases.push([label, stance, deckYaw, stop, 'relaunch-jump']);
          cases.push([label, stance, deckYaw, stop, 'early-relaunch']);
          cases.push([label, stance, deckYaw, stop, 'stepoff-flat-relaunch']);
          cases.push([label, stance, deckYaw, stop, 'stepoff-tilt-relaunch']);
          cases.push([label, stance, deckYaw, stop, 'pivot-relaunch']);
          cases.push([label, stance, deckYaw, stop, 'relaunch-then-brake']);
          cases.push([label, stance, deckYaw, stop, 'early-putaway']);
          cases.push([label, stance, deckYaw, stop, 'putaway-remount']);
        }
      }
    }

    const out = [];
    for (const [label, stance, deckYaw, stop, action] of cases) {
      resetAt(stance, deckYaw, stop === 'momentum' ? 1.0 : 4.2);
      rec = {name: `${label}/${stop}/${action}`, minHipsY: 99, hipQ: 0, maxLeg: 0, maxLegId: '', foot: 0, hipP: 0, bPos: 0, bQ: 0};
      prev = snap(); recording = true;

      const wantEarly = action.startsWith('early-');
      const wantFlat = action === 'stepoff-flat-relaunch';
      const wantTilt = action === 'stepoff-tilt-relaunch';
      let stoppedAt = -1;
      for (let i = 0; i < 150; i++) {
        clearIn();
        if (stop === 'pullback') input.moveY = -1;
        else if (stop === 'l2') input.brakeHeld = true;
        else if (stop === 'circle-brake' && Math.abs(p.speed) * R > 0.7) input.grabHeld = true;
        else if (stop === 'circle-dismount') input.grabHeld = true;
        tick();
        if (stoppedAt < 0 && Math.abs(p.speed) < 0.15) stoppedAt = i;
        if (stop === 'circle-dismount' && !p.freeSkate) break;
        if (wantEarly && gp.footwork.current === 'Brake Frontside' && p.parkRestTime >= 0.28) break;
        if (wantFlat && gp.footwork.current === 'Step Off' && gp.footwork.pitch < 0.12 && i - stoppedAt >= 28) break;
        if (wantTilt && gp.footwork.current === 'Step Off' && gp.footwork.pitch >= 0.30) break;
        if (!wantEarly && !wantFlat && !wantTilt && gp.footwork.current === 'Stand Idle' && i - stoppedAt >= 60) break;
      }

      if (action === 'relaunch-fwd' || action === 'early-relaunch' || action === 'stepoff-flat-relaunch' || action === 'stepoff-tilt-relaunch') {
        clearIn(); input.moveY = 1;
        for (let i = 0; i < 65; i++) tick();
      } else if (action === 'relaunch-jump') {
        clearIn(); input.jumpHeld = true; input.jumpPressed = true;
        for (let i = 0; i < 65; i++) tick();
      } else if (action === 'pivot-relaunch') {
        clearIn(); input.moveX = -1;
        for (let i = 0; i < 20; i++) tick();
        clearIn(); input.moveY = 1;
        for (let i = 0; i < 65; i++) tick();
      } else if (action === 'relaunch-then-brake') {
        clearIn(); input.moveY = 1;
        // Hold past the 0.30 s up->down manual flick window while still inside Jump on Board.
        for (let i = 0; i < 18; i++) tick();
        clearIn(); input.moveY = -1;
        for (let i = 0; i < 85; i++) tick();
      } else if (action === 'putaway' || action === 'early-putaway') {
        clearIn();
        if (p.freeSkate) { input.grabHeld = true; for (let i = 0; i < 30 && p.freeSkate; i++) tick(); }
        clearIn();
        for (let i = 0; i < 65; i++) tick();
      } else if (action === 'putaway-remount') {
        clearIn();
        if (p.freeSkate) { input.grabHeld = true; for (let i = 0; i < 30 && p.freeSkate; i++) tick(); }
        clearIn();
        for (let i = 0; i < 55; i++) tick();
        input.moveY = 1; input.jumpHeld = true; input.jumpPressed = true;
        for (let i = 0; i < 60; i++) tick();
      }

      recording = false;
      rec.endFree = p.freeSkate;
      rec.endSt = p.stance;
      rec.endSpd = +(Math.abs(p.speed) * R).toFixed(2);
      rec.endFw = gp.footwork.current;
      out.push(rec);
    }
    p.commitRenderStep = origCommit;
    return out;
  });

  for (const r of rows) {
    assert.ok(r.minHipsY > 0.58, `hip collapsed in ${r.name}: ${JSON.stringify(r)}`);
    assert.ok(r.bPos < 0.20, `board jumped in ${r.name}: ${JSON.stringify(r)}`);
    assert.ok(r.bQ < 0.30, `board snapped angle in ${r.name}: ${JSON.stringify(r)}`);
    assert.ok(r.hipP < 0.20, `hips popped in ${r.name}: ${JSON.stringify(r)}`);
    assert.ok(r.foot < 0.25, `foot teleported in ${r.name}: ${JSON.stringify(r)}`);
    assert.ok(r.maxLeg < 1.1, `leg IK flipped in ${r.name}: ${JSON.stringify(r)}`);
    if (r.name.includes('putaway')) {
      assert.equal(r.endSt, -1, `stance did not reset after putaway in ${r.name}: ${JSON.stringify(r)}`);
    }
    if (r.name.endsWith('/putaway') || r.name.endsWith('/early-putaway')) {
      assert.equal(r.endFree, false, `board did not put away in ${r.name}: ${JSON.stringify(r)}`);
    } else if (r.name.endsWith('/putaway-remount')) {
      assert.equal(r.endFree, true, `rider did not remount in ${r.name}: ${JSON.stringify(r)}`);
    } else if (r.name.endsWith('/relaunch-then-brake')) {
      assert.equal(r.endFw, 'Stand Idle', `braked relaunch did not settle in ${r.name}: ${JSON.stringify(r)}`);
    } else {
      assert.ok(r.endFree && r.endSpd > 2, `relaunch did not roll away in ${r.name}: ${JSON.stringify(r)}`);
    }
  }
  return {
    count: rows.length,
    minHipsY: Math.min(...rows.map(r => r.minHipsY)),
    maxBPos: Math.max(...rows.map(r => r.bPos)),
    maxBQ: Math.max(...rows.map(r => r.bQ)),
    maxHipP: Math.max(...rows.map(r => r.hipP)),
    maxFoot: Math.max(...rows.map(r => r.foot)),
    maxLeg: Math.max(...rows.map(r => r.maxLeg)),
  };
}

/** Compare each garment on a frozen skeleton under still, regular and switch
 * wind. Time advances on the live park clock between the two regular draws. */
export async function checkShopifyWindPixels(page) {
  await page.waitForFunction(()=>shopifyBoneMan.native.renderProxy.pendingColourMeshes===0);
  const result={};
  for(const part of ['shorts','torso']){
    const metrics=await page.evaluate(async part=>{
      const n=shopifyBoneMan.native,scene=n.host.scene(),renderer=scene.__r3f.root.getState().gl;
      const original=n.visual.getObjectByName('meshy-'+part+'-surface'),garment=original.clone(false);
      const isolated=new scene.constructor(),cam=n.host.camera().clone(),p=n.player;
      isolated.background=original.material.color.clone().setHex(0xff00ff);
      garment.matrixAutoUpdate=false;garment.matrix.copy(original.matrixWorld);garment.visible=true;
      const bones=original.skeleton.bones.map(source=>{
        const bone=new source.constructor();bone.matrixAutoUpdate=false;bone.matrix.copy(source.matrixWorld);bone.updateMatrixWorld(true);return bone;
      });
      garment.skeleton=new original.skeleton.constructor(bones,original.skeleton.boneInverses);
      garment.userData={...original.userData};isolated.add(garment);isolated.updateMatrixWorld(true);
      garment.computeBoundingBox();const centre=garment.boundingBox.getCenter(p.pos.clone()).applyMatrix4(garment.matrixWorld);
      cam.position.copy(centre).add(p.pos.clone().set(.55,.14,1.15));cam.near=.05;cam.far=8;
      cam.fov=35;cam.lookAt(centre);cam.updateProjectionMatrix();cam.updateMatrixWorld();
      const canvas=document.createElement('canvas');canvas.width=renderer.domElement.width;canvas.height=renderer.domElement.height;
      const ctx=canvas.getContext('2d',{willReadFrequently:true});
      const outline=(wind)=>{
        garment.userData.clothWind=wind;renderer.render(isolated,cam);
        ctx.drawImage(renderer.domElement,0,0);const pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data;
        const mask=new Uint8Array(pixels.length/4);
        const r=pixels[0],g=pixels[1],b=pixels[2];
        for(let i=0;i<mask.length;i++)mask[i]=Math.abs(pixels[i*4]-r)+Math.abs(pixels[i*4+1]-g)+Math.abs(pixels[i*4+2]-b)>80?1:0;
        return mask;
      };
      const still=outline(0),ahead=outline(1),back=outline(-1);
      for(let i=0;i<5;i++)await new Promise(requestAnimationFrame);
      const again=outline(0),later=outline(1);
      const moved=(a,b)=>a.reduce((s,n,i)=>s+(n!==b[i]),0);
      let pinned=0,loose=0,moving=0,most=0,movingBone=0,foliage=0;
      const {color_1:weights,color}=garment.geometry.attributes;
      for(let i=0;i<weights.count;i++){
        const w=weights.getW(i);if(w===0)pinned++;else moving++;if(w>.3)loose++;most=Math.max(most,w);
        if(part==='torso' && w>0 && color.getX(i)<=Math.max(color.getY(i),color.getZ(i))*1.3)movingBone++;
      }
      scene.traverse(o=>{
        if(o.isMesh && (o.geometry.hasAttribute('palmSway') || /lea[vf]/i.test(o.name)) && o.material?.positionNode)foliage++;
      });
      return {area:still.reduce((s,n)=>s+n,0),noise:moved(still,again),ahead:moved(still,ahead),back:moved(still,back),
        reversed:moved(ahead,back),flutter:moved(ahead,later),pinned,loose,moving,most,movingBone,foliage};
    },part);
    // The tank hangs loose below its pinned straps. The shorts did too, until 4fe4d6e8 (9 December 2026) made
    // them heavy denim: the wind now has their bottom cuff alone, at no more than 12 % of the tank's weight
    // (renderProxy.weightCloth), stored in a byte of 127 for full weight. So no vertex of theirs can pass the
    // .3 this check had counted as loose on both garments. The pixels below still show the cuff moving.
    const denim=Math.round(127*.12)/255;
    assert.ok(metrics.pinned>100 && metrics.movingBone===0 && (part==='torso' ? metrics.loose>100 :
      metrics.moving>100 && metrics.loose===0 && metrics.most<=denim+1e-6),JSON.stringify({part,metrics}));
    assert.ok(metrics.area>400 && metrics.noise<10 && Math.min(metrics.ahead,metrics.back,metrics.reversed,metrics.flutter)>metrics.noise+30,JSON.stringify({part,metrics}));
    result[part]=metrics;
  }
  return result;
}
