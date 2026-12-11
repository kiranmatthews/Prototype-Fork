import assert from 'node:assert/strict';
import {installShopifyCameraFixture} from './shopify-camera-browser-fixture.mjs';

/** Use the phone's actual two-finger gestures. A checkpoint supplies only a
 * position and bearing. The ordinary controller has to mount, build speed,
 * follow the ramp, set the tail, wait for a fresh input and roll away. */
export async function checkShopifyTouchVerts(page) {
  await page.evaluate(installShopifyCameraFixture);
  const cdp = await page.context().newCDPSession(page);
  let touching=false;
  const send = async (type, touchPoints) => {
    await cdp.send('Input.dispatchTouchEvent', {type, touchPoints});
    touching=touchPoints.length>0;
  };
  const ctx = await page.evaluate(() => {
    const {native, host, controls} = shopifyBoneMan;
    const p = native.player, cam = host.camera();
    // BoneMan moves in rider space. Routes, lips and reported positions are
    // park metres; his speeds and his own reach stay in his metres.
    const R = native.diagnostics.riderScale, K = 1 / R;
    const boardAxis=p.pos.clone(), boardRotation=p.group.quaternion.clone();
    const sole=p.pos.clone();
    const planted=()=>{
      const board=native.renderProxy.objects.get(native.presentation.skate.retarget.board);
      return ['left','right'].some(side=>{
        native.visual.getObjectByName('socket-foot-'+side).getWorldPosition(sole);
        const height=sole.y-p.pos.y*R;
        return height<.05 && Math.abs(board.worldToLocal(sole).x)>.28;
      });
    };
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
        const stock=window.__presentShopifyCamera(draw,host.fixedStep);
        const view=cam.getWorldDirection(p.pos.clone());
        boardAxis.set(0,0,1).applyQuaternion(p.boardG.getWorldQuaternion(boardRotation)).setY(0).normalize();
        const s = {board:p.boardRolling, grounded:p.grounded, air:p.vertAir, perch:p.dropInPerch,
          tipping:p.dropInTipT>=0, seated:p.dropInT>=0, stance:p.dropInStancePose, speed:p.speed,
          bail:p.isBailing, pos:p.pos.clone().multiplyScalar(R).toArray(), mesh:p.groundHit?.mesh?.name, normal:p.groundHit?.normal.y,
          pitch:view.y, view:view.toArray(), heading:p.axisF.toArray(), deck:boardAxis.toArray(), facing:p.visualYaw, stock, swing:native.parkCamera.swing,
          standing:p.parkBoardStanding, planted:p.parkBoardStanding && planted(), crawl:p.crawling, state:p.state, phase:p.ledgePhase,
          vertRun:p.vertRun?.plan.outcome, box:native.clamber.active, stick:controls.input.moveY, cross:controls.input.jumpHeld};
        history.push(s);
        if (s.bail || until?.(s)) break;
      }
    };
    window.__phoneVertCheck = {
      place({pos, heading, coastSpeed}) {
        sim.teleported({x:pos[0],y:pos[1]+host.bodyOffset,z:pos[2],
          yawDeg:Math.atan2(-heading[0],-heading[2])*180/Math.PI});
        frame.call(native,controls.input,0);
        window.__presentShopifyCamera(draw,host.fixedStep); history=[]; tick(4);
        if (coastSpeed !== undefined) {
          p.mountBoardFromFoot(); p.speed=coastSpeed;
        }
      },
      climb({mesh,rollout}) {
        let hang=false, landing=null;
        tick(280*K, s => {
          hang ||= s.air;
          if(hang && s.grounded) landing??=s.mesh;
          return landing && s.grounded && s.normal>.85 && s.pos[1]<rollout;
        });
        return {mounted:history.some(s=>s.board && s.cross && s.stick>.5),
          hang:history.filter(s=>s.air).length, landed:landing===mesh, flat:history.at(-1).normal>.85 && history.at(-1).pos[1]<rollout,
          apex:Math.max(...history.map(s=>s.pos[1])), pitch:Math.min(...history.map(s=>s.pitch)),
          lensError:Math.max(...history.map(s=>Math.abs(s.stock.lens))),
          blends:history.filter(s=>s.swing>.05 && s.swing<.95).length,
          largestBlendStep:Math.max(...history.slice(1).map((s,i)=>Math.abs(s.swing-history[i].swing))),
          bail:history.some(s=>s.bail), last:history.at(-1)};
      },
      arrive() {
        tick(160*K, s=>s.perch || s.seated || s.bail);
        return history.at(-1);
      },
      wait(count) {tick(count); return history.at(-1);},
      // Up a face onto the deck above it: until he stands on it, or hangs from its lip.
      up(top) {
        tick(220*K,s=>!s.vertRun && (s.state==='hang' && s.phase==='grip' ||
          s.state==='ride' && s.grounded && Math.abs(s.pos[1]-top)<.15));
        return {last:history.at(-1), approach:history.find(s=>s.vertRun)?.vertRun, box:history.some(s=>s.box),
          hung:history.filter(s=>s.state==='hang' && s.phase==='grip').length};
      },
      // A lip out of his reach from the ground: until he hangs from it, and from the hang until he stands.
      grip() {
        tick(220*K,s=>s.bail || s.state==='hang' && s.phase==='grip' && !s.vertRun);
        return {last:history.at(-1), approach:history.find(s=>s.vertRun)?.vertRun};
      },
      mantle() {
        tick(150,s=>s.state==='ride' && s.grounded);
        return history.at(-1);
      },
      descend(target) {
        tick(185*K,s=>s.grounded && s.board && s.pos[1]<target);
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
    const button = action => {
      const r=document.querySelector('#boneman-touch [data-action='+action+']').getBoundingClientRect();
      return {id:2,x:r.x+r.width*.5,y:r.y+r.height*.5};
    };
    return {atlantis:host.level()==='atlantis',height,stock,scale:R,
      thumb:{id:1,x:zone.x+zone.width*.45,y:zone.y+zone.height*.70},
      cross:button('jump'),circle:button('grab')};
  });
  // One of BoneMan's own metres, in the park metres positions are reported in.
  const {thumb,cross,scale:own}=ctx, up={...thumb,y:thumb.y-66};
  const turn=async side=>{
    await send('touchStart',[thumb]);await send('touchMove',[{...thumb,x:thumb.x+66*side}]);
  };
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
    // The central riser and the inclined shelf form one climb, the tallest in
    // the park. It takes his top speed: the push starts 17 m out, on the
    // wall's own fall line, and the air comes back onto the shelf.
    {mesh:'rock_quarter',pos:[-2035.032,3.4,-7.181],heading:[-.970855,0,-.239666],lip:11.94,rollout:5.6},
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
    // The warehouse wall stands in front of most of this lip. Start where it ends.
    {pos:[138.95,13.37,-51.3],heading:[.993,0,-.115],lip:13.37},
  ];
  const runs=[],drops=[];
  const flat = {pos:ctx.atlantis?[-1952.7404,5.10,9.4296]:[125.324,7.05,14.6],heading:[0,0,1]};
  const place = v=>page.evaluate(v=>__phoneVertCheck.place(v),v);
  const wait = n=>page.evaluate(n=>__phoneVertCheck.wait(n),n);
  const dotXZ=(a,b)=>a[0]*b[0]+a[2]*b[2];
  const delta=(a,b)=>a.map((v,i)=>v-b[i]);
  const stockShot=s=>s.stock.distance<1e-6 && s.stock.turn<1e-5 && s.stock.lens===0;
  try {
    assert.ok(Math.abs(ctx.height/ctx.stock-1)<.12,JSON.stringify({height:ctx.height,stock:ctx.stock}));
    await place(flat);await turn(-1);const walking=await wait(32);await clear();
    const facing=await wait(60);
    const lookLength=Math.hypot(facing.view[0],facing.view[2]);
    assert.ok(walking.pos[0]>flat.pos[0]+own && !facing.board && stockShot(facing) &&
      dotXZ(facing.view,[-Math.sin(facing.facing),0,-Math.cos(facing.facing)])/lookLength>.96,JSON.stringify(facing));
    for (const [side,button] of [[1,true],[-1,false]]) {
      await place({...flat,coastSpeed:.7});
      const rolling=await wait(18),stopped=await wait(82);
      assert.ok(rolling.board && rolling.speed>0 && rolling.speed<.7 && stockShot(rolling) &&
        stopped.standing && stopped.planted && stopped.speed===0 && stockShot(stopped),JSON.stringify({rolling,stopped}));
      await turn(side); const aimed=await wait(36);await clear();
      assert.ok(aimed.standing && Math.hypot(...delta(aimed.pos,stopped.pos))<.01 &&
        aimed.heading[0]*side<-.65 && dotXZ(aimed.deck,stopped.deck)<.85,JSON.stringify(aimed));
      await send('touchStart',[ctx.circle]);const tapped=await wait(5);await clear();await wait(3);
      assert.ok(tapped.standing && !tapped.crawl,'a tap of Circle keeps the board');
      if(button)await send('touchStart',[cross]);else await push(false);
      await wait(4);await clear();
      const pushed=await wait(20);
      assert.ok(pushed.board && pushed.grounded && !pushed.standing && pushed.speed>3.5 &&
        dotXZ(delta(pushed.pos,aimed.pos),aimed.heading)>.7*own,JSON.stringify(pushed));
    }
    await place({...flat,coastSpeed:.3});await wait(95);
    await send('touchStart',[ctx.circle]);const dismounted=await wait(29);await clear();
    assert.ok(!dismounted.board && !dismounted.crawl && dismounted.grounded,'holding Circle dismounts');
    // The back of the big ramp's deck, from below: a ledge of about 2.4 m in Atlantis, taken
    // with a standing jump, and of 3 m on the Beach, run at from the ground. This used to
    // require a hang from its lip (the Beach's wall run planned as a grab) and a climb out on
    // a second push. Two changes take him up in one move now, so this follows him onto the
    // deck and lets go of the stick there:
    // - Atlantis: since 5e3e10f0 the box clamber takes a hop that will not clear a top within
    //   1.9 of his metres over his feet. It has him before the ledge catch could hang him, and
    //   climbs him out over the lip.
    // - The Beach: since 4fe4d6e8 the wall run climbs out onto a deck 0.45 of his metres deep
    //   or deeper. It had hung him from any deck under 0.9, and this one is 0.65. The strip is
    //   one board wide with the sea past it: held on, the stick has him over its far side 7
    //   ticks after he stands (3 ticks after the old climb out), so it is let go as he stands.
    const ledge = ctx.atlantis ? {pos:[-1988.75,4.25,8.5],heading:[0,0,-1],top:6.569} :
      {pos:[139.64134,15.35,76.2648],heading:[.60212,0,.7984],top:18.35};
    await place(ledge);
    if(ctx.atlantis){await send('touchStart',[cross]);await wait(5);await clear();}
    await push(false);const up=await page.evaluate(top=>__phoneVertCheck.up(top),ledge.top);await clear();
    assert.ok(up.approach==='climb' && up.box===ctx.atlantis && up.hung===0 && up.last.state==='ride' && up.last.grounded &&
      !up.last.board && !up.last.bail && Math.abs(up.last.pos[1]-ledge.top)<.15,JSON.stringify(up));
    const climbed=await wait(30),stood=await wait(10);
    assert.ok(stood.state==='ride' && stood.grounded && !stood.board && !stood.bail && Math.abs(stood.pos[1]-ledge.top)<.15 &&
      Math.hypot(...delta(stood.pos,climbed.pos))<.01 && Math.hypot(...delta(climbed.pos,up.last.pos))<own,
      'with the stick let go he stays on the deck '+JSON.stringify({up:up.last,climbed,stood}));
    if(!ctx.atlantis){
      // The hang and the climb out on a second push, at a lip still out of his reach from the ground: the
      // Beach wall the park case plans as a grab, its lip more than 3 of his metres over where a run up it
      // ends. The park case has no such wall in Atlantis.
      await place({pos:[-13.3154,7.2,33.4751],heading:[.66913,0,-.74314]});
      await push(false);const grip=await page.evaluate(()=>__phoneVertCheck.grip());await clear();
      assert.ok(grip.last.state==='hang' && grip.last.phase==='grip' && !grip.last.board && grip.approach==='grab',JSON.stringify(grip));
      const settled=await wait(21);
      assert.ok(settled.state==='hang' && Math.hypot(...delta(settled.pos,grip.last.pos))<.5*own,JSON.stringify({grip:grip.last,settled}));
      await push(false);const mantled=await page.evaluate(()=>__phoneVertCheck.mantle());await clear();
      assert.ok(mantled.state==='ride' && mantled.grounded && !mantled.board && !mantled.bail &&
        Math.abs(mantled.pos[1]-settled.pos[1]-1.25*own)<.18*own,JSON.stringify({settled,mantled}));
    }
    for(const route of roll){
      await page.evaluate(v=>__phoneVertCheck.place(v),route);await push(true);
      const r=await page.evaluate(route=>__phoneVertCheck.climb(route),route);
      await clear();
      assert.ok(r.mounted && r.hang>8 && r.apex>route.lip && r.pitch<-.85 && r.landed && r.flat && !r.bail &&
        r.lensError<1e-6 && r.blends>5 && r.largestBlendStep<.35,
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
      let aimed;
      if (route.mounted) {
        const side=ctx.atlantis?-1:1;
        await turn(side);aimed=await wait(22);await clear();
        const angle=Math.acos(Math.min(1,dotXZ(aimed.heading,at.heading)));
        assert.ok(aimed.perch && !aimed.tipping && angle>.35 && angle<Math.PI/2 &&
          dotXZ(aimed.deck,held.deck)<.97 && Math.hypot(...delta(aimed.pos,at.pos))<.01,JSON.stringify({at,aimed}));
      }
      if (route.mounted) await push(false);
      else {await send('touchStart',[cross]);await page.evaluate(()=>__phoneVertCheck.wait(3));await clear();}
      const target=at.pos[1]-(route.drop??.8);
      const drop=await page.evaluate(y=>__phoneVertCheck.descend(y),target);await clear();
      assert.ok(drop.tipped && drop.seated && !drop.bail && drop.last.board && drop.last.grounded &&
        drop.last.pos[1]<target,JSON.stringify({route,at,drop}));
      if (aimed) {
        const tangent=[-at.heading[2],0,at.heading[0]];
        assert.ok(dotXZ(delta(drop.last.pos,at.pos),tangent)*Math.sign(dotXZ(aimed.heading,tangent))>.15,
          'departure follows the chosen side '+JSON.stringify({at,aimed,drop}));
        await place(route);await push(true);
        const perch=await page.evaluate(()=>__phoneVertCheck.arrive());await clear();
        await turn(ctx.atlantis?1:-1);const end=await wait(85);await clear();
        assert.ok(end.perch && !end.tipping && Math.abs(dotXZ(perch.heading,end.heading)-Math.cos(75*Math.PI/180))<.02,
          'aim stays on this face '+JSON.stringify(end));
        await send('touchStart',[ctx.circle]);const off=await wait(26);await clear();
        assert.ok(!off.board && !off.perch && off.grounded && !off.crawl && !off.bail,JSON.stringify(off));
      }
      drops.push({mounted:!!route.mounted,lip:at.pos[1],below:drop.last.pos[1]});
    }
    return {height:ctx.height,stock:ctx.stock,ledge:climbed.pos[1],runs,drops};
  } finally {
    await clear();await page.evaluate(()=>window.__phoneVertCheck?.restore());await cdp.detach();
  }
}
