import assert from 'node:assert/strict';

/** Use the phone's actual two-finger gestures. A checkpoint supplies only a
 * position and bearing. The ordinary controller has to mount, build speed,
 * follow the ramp, set the tail, wait for a fresh input and roll away. */
export async function checkShopifyTouchVerts(page) {
  const cdp = await page.context().newCDPSession(page);
  let touching=false;
  const send = async (type, touchPoints) => {
    await cdp.send('Input.dispatchTouchEvent', {type, touchPoints});
    touching=touchPoints.length>0;
  };
  const ctx = await page.evaluate(() => {
    const {native, host, controls} = shopifyBoneMan;
    const p = native.player, cam = host.camera();
    const step = native.step, frame = native.frame, draw = sim.boneManCamera;
    // Make the event boundaries deterministic even on a slow software GPU.
    // Each tick calls the shipped input sampler, physics, presentation and camera.
    native.step = native.frame = sim.boneManCamera = () => {};
    let history = [];
    const tick = (count, until) => {
      for (let i=0; i<count; i++) {
        controls.update(host.touch());
        step.call(native,controls.input);
        frame.call(native,controls.input,0);
        draw(cam,host.fixedStep);
        const s = {board:p.boardRolling, grounded:p.grounded, air:p.vertAir, perch:p.dropInPerch,
          tipping:p.dropInTipT>=0, seated:p.dropInT>=0, stance:p.dropInStancePose, speed:p.speed,
          bail:p.isBailing, pos:p.pos.toArray(), mesh:p.groundHit?.mesh?.name, normal:p.groundHit?.normal.y,
          pitch:cam.getWorldDirection(p.pos.clone()).y, stick:controls.input.moveY, cross:controls.input.jumpHeld};
        history.push(s);
        if (s.bail || until?.(s)) break;
      }
    };
    window.__phoneVertCheck = {
      place({pos, heading}) {
        sim.teleported({x:pos[0],y:pos[1]+host.bodyOffset,z:pos[2],
          yawDeg:Math.atan2(-heading[0],-heading[2])*180/Math.PI});
        frame.call(native,controls.input,0);
        draw(cam,host.fixedStep); history=[]; tick(4);
      },
      climb({mesh,rollout}) {
        let hang=false, landing=null;
        tick(280, s => {
          hang ||= s.air;
          if(hang && s.grounded) landing??=s.mesh;
          return landing && s.grounded && s.normal>.85 && s.pos[1]<rollout;
        });
        return {mounted:history.some(s=>s.board && s.cross && s.stick>.5),
          hang:history.filter(s=>s.air).length, landed:landing===mesh, flat:history.at(-1).normal>.85 && history.at(-1).pos[1]<rollout,
          apex:Math.max(...history.map(s=>s.pos[1])), pitch:Math.min(...history.map(s=>s.pitch)),
          bail:history.some(s=>s.bail), last:history.at(-1)};
      },
      arrive() {
        tick(160, s=>s.perch || s.seated || s.bail);
        return history.at(-1);
      },
      wait(count) {tick(count); return history.at(-1);},
      descend(target) {
        tick(185,s=>s.grounded && s.board && s.pos[1]<target);
        return {tipped:history.some(s=>s.tipping),seated:history.some(s=>s.seated),
          bail:history.some(s=>s.bail),last:history.at(-1)};
      },
      restore() {native.step=step; native.frame=frame; sim.boneManCamera=draw; delete window.__phoneVertCheck;},
    };
    // Measure the game renderer's posed meshes, excluding hidden accessories.
    const bounds = root => {
      root.updateWorldMatrix(true,true); const v=p.pos.clone(); let lo=Infinity,hi=-Infinity;
      function visit(o) {
        if(o!==root && !o.visible)return;
        if(o.isMesh && o.geometry.attributes.position) for(let i=0;i<o.geometry.attributes.position.count;i++){
          o.getVertexPosition(i,v).applyMatrix4(o.matrixWorld); lo=Math.min(lo,v.y);hi=Math.max(hi,v.y);
        }
        for(const child of o.children)visit(child);
      }
      visit(root);return hi-lo;
    };
    const height=bounds(native.renderProxy.objects.get(p.group)), stock=bounds(rider.root);
    const zone=document.querySelector('[data-touch-control=steer]').getBoundingClientRect();
    const cross=document.querySelector('#boneman-touch [data-action=jump]').getBoundingClientRect();
    return {atlantis:host.level()==='atlantis',height,stock,
      thumb:{id:1,x:zone.x+zone.width*.45,y:zone.y+zone.height*.70},
      cross:{id:2,x:cross.x+cross.width*.5,y:cross.y+cross.height*.5}};
  });
  const {thumb,cross}=ctx, up={...thumb,y:thumb.y-66};
  const push = async mounted => {
    await send('touchStart',[thumb]);await send('touchMove',[up]);
    if(mounted)await send('touchStart',[up,cross]);
  };
  const clear = async () => {
    if(touching)await send('touchEnd',[]);
    await page.evaluate(()=>shopifyBoneMan.controls.update(shopifyBoneMan.host.touch()));
  };
  const roll = ctx.atlantis ? [
    {mesh:'atlantis',pos:[-1988.517,5.08,-14.578],heading:[0,0,1],lip:6.57,rollout:3.2},
    // The central riser and the inclined shelf form one climb. This angled
    // line leaves the short coping sideways and comes back onto the shelf.
    {mesh:'rock_quarter',pos:[-2039.758,2.8,-9.067],heading:[-1,0,0],lip:11.94,rollout:5.6,shortAir:true},
  ] : [{mesh:'dock_corner',pos:[125.324,7.05,14.6],heading:[0,0,1],lip:9.45,rollout:7.5}];
  const decks = ctx.atlantis ? [
    {pos:[-1954.432,5.32,-.30],heading:[-1,0,0],lip:5.81,drop:.65},
    {pos:[-1988.517,6.57,4.4],heading:[0,0,-1],lip:6.57,mounted:true},
    {pos:[-2058.430,12.164,-12.957],heading:[.97086,0,.23967],lip:11.91},
    {pos:[-2062.429,13.802,8.494],heading:[.98983,0,.14227],lip:14.14},
  ] : [
    {pos:[-4.99,11.01,31.221],heading:[-.87865,0,.47747],lip:11.03},
    {pos:[125.324,9.46,25.1],heading:[0,0,-1],lip:9.45,mounted:true},
    // These decks are only about one board wide. Start on the actual strip.
    {pos:[122.941,10.919,57.034],heading:[.06795,0,-.99769],lip:10.92},
    {pos:[131.009,11.589,32.474],heading:[.17365,0,.98481],lip:11.59},
    {pos:[143.194,18.350,80.975],heading:[-.60212,0,-.79840],lip:18.35},
    {pos:[138.191,13.398,-56.771],heading:[.99728,0,-.07365],lip:13.48},
  ];
  const runs=[],drops=[];
  try {
    assert.ok(Math.abs(ctx.height/ctx.stock-1)<.12,JSON.stringify({height:ctx.height,stock:ctx.stock}));
    for(const route of roll){
      await page.evaluate(v=>__phoneVertCheck.place(v),route);await push(true);
      const r=await page.evaluate(route=>__phoneVertCheck.climb(route),route);
      await clear();
      assert.ok(r.mounted && r.hang>8 && r.apex>route.lip && r.pitch<(route.shortAir?-.4:-.85) && r.landed && r.flat && !r.bail,
        route.mesh+' '+JSON.stringify(r));
      runs.push({mesh:route.mesh,hang:r.hang,apex:r.apex});
    }
    for(const route of decks){
      await page.evaluate(v=>__phoneVertCheck.place(v),route);await push(route.mounted);
      const at=await page.evaluate(()=>__phoneVertCheck.arrive());
      assert.ok(at.perch && at.board && !at.bail && Math.abs(at.pos[1]-route.lip)<.35,JSON.stringify({route,at}));
      const held=await page.evaluate(()=>__phoneVertCheck.wait(30));
      assert.ok(held.perch && held.speed===0 && held.stance>.85 && !held.tipping,JSON.stringify(held));
      await clear();await page.evaluate(()=>__phoneVertCheck.wait(3));
      if (route.mounted) await push(false);
      else {await send('touchStart',[cross]);await page.evaluate(()=>__phoneVertCheck.wait(3));await clear();}
      const target=at.pos[1]-(route.drop??.8);
      const drop=await page.evaluate(y=>__phoneVertCheck.descend(y),target);await clear();
      assert.ok(drop.tipped && drop.seated && !drop.bail && drop.last.board && drop.last.grounded &&
        drop.last.pos[1]<target,JSON.stringify({route,at,drop}));
      drops.push({mounted:!!route.mounted,lip:at.pos[1],below:drop.last.pos[1]});
    }
    return {height:ctx.height,stock:ctx.stock,runs,drops};
  } finally {
    await clear();await page.evaluate(()=>window.__phoneVertCheck?.restore());await cdp.detach();
  }
}
