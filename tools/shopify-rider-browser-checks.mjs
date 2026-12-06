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
      let pinned=0,loose=0,movingBone=0,foliage=0;
      const {color_1:weights,color}=garment.geometry.attributes;
      for(let i=0;i<weights.count;i++){
        const w=weights.getW(i);if(w===0)pinned++;if(w>.3)loose++;
        if(part==='torso' && w>0 && color.getX(i)<=Math.max(color.getY(i),color.getZ(i))*1.3)movingBone++;
      }
      scene.traverse(o=>{
        if(o.isMesh && (o.geometry.hasAttribute('palmSway') || /lea[vf]/i.test(o.name)) && o.material?.positionNode)foliage++;
      });
      return {area:still.reduce((s,n)=>s+n,0),noise:moved(still,again),ahead:moved(still,ahead),back:moved(still,back),
        reversed:moved(ahead,back),flutter:moved(ahead,later),pinned,loose,movingBone,foliage};
    },part);
    assert.ok(metrics.pinned>100 && metrics.loose>100 && metrics.movingBone===0,JSON.stringify({part,metrics}));
    assert.ok(metrics.area>400 && metrics.noise<10 && Math.min(metrics.ahead,metrics.back,metrics.reversed,metrics.flutter)>metrics.noise+30,JSON.stringify({part,metrics}));
    result[part]=metrics;
  }
  return result;
}
