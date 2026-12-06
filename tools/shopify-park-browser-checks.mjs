import assert from 'node:assert/strict';
import {installShopifyCameraFixture} from './shopify-camera-browser-fixture.mjs';

/** Start at measured spots on the shipped maps. Each catch, takeoff, landing,
 * combo award and inventory change must be produced by the shared player. */
export async function checkShopifyPark(page) {
  await page.evaluate(installShopifyCameraFixture);
  const result = await page.evaluate(async () => {
    const {native, host, controls} = shopifyBoneMan;
    const p = native.player, level = native.level, V = p.pos.constructor;
    const beach = native.diagnostics.level === 'beach', dt = 1/60;
    // The fixtures are park coordinates. BoneMan moves in rider space, the
    // park enlarged K times, so a wall K times taller needs sqrt(K) the speed.
    const R = native.diagnostics.riderScale, K = 1 / R, climb = Math.sqrt(K);
    const rider = (...park) => new V(...park).multiplyScalar(K);
    const camera = host.camera(), direction = new V();
    const neutral = {moveX:0, moveY:0, lookX:0, lookY:0, jumpHeld:false, jumpPressed:false,
      jumpReleased:false, grindHeld:false, spinHeld:false, grabHeld:false, transferHeld:false, consumeEdges(){}};
    const step = (buttons = {}) => {p.step(dt, {...neutral, ...buttons}, level); level.update(dt);};
    function place(at, heading, speed, mounted, air = false) {
      p.respawn(level, true, true, {position:at, heading});
      p.pos.copy(at); p.axisF.copy(heading); p.axisL.set(heading.z,0,-heading.x); p.camDir.copy(heading);
      p.freeSkate = mounted; p.grounded = !air; p.state = air ? 'air' : 'ride'; p.speed = speed;
      p.groundHit = air ? null : p.queryGround(level,0,0,at.y+1.3*K);
      if (p.groundHit) {p.pos.y = p.groundHit.y; p.rideNormal.copy(p.groundHit.normal);}
      p.prevPos.copy(p.pos); p.resetRenderInterpolation();
      if (air) {
        p.airFromSkate = mounted; p.airGrav = mounted ? 'board' : 'foot';
        p.walkVelocity.copy(heading).multiplyScalar(speed); p.vVel=3; p.launchVy=10;
        p.skateMountT=-1; p.sidePose=p.deckPose=p.skatePose=Number(mounted); p.stance=1;
        p.wallCoolT=p.coyoteTimer=p.coyoteReleaseT=0; p.wallrideLatched=false;
      }
    }

    const ramps = beach ? [
      ['dock_corner',[125.40049,7,18.22496],[.553302,0,.832981],9.4533,19],
      ['dock_corner.001',[123.05912,9,51.16611],[.191737,0,.981446],10.92,19],
      ['roof_scaffold_quarters',[139.6417,15.3503,76.2647],[.602123,0,.798404],18.35,21],
      ['docks_halfpipe',[111.38084,9,62.9539],[.60493,0,.79628],11.708,21],
      ['logistics_quarter',[145.78803,7.428,-59.92584],[-.39453,0,-.918883],11.6932,21],
    ] : [
      ['atlantis',[-1988.5174,2.477,-2.57812],[0,0,1],6.5686,21],
      // The rock quarters are the tallest walls: his roll gives up more on the longer climb.
      ['rock_quarter',[-2051.53689,3.583,-11.25563],[-.970855,0,-.239666],11.9058,35],
      ['rock_quarter.001',[-2055.4017,5.821,9.50409],[-.989828,0,-.142271],14.14385,35],
    ];
    const runs = [];
    for (const [name, start, axis, lip, speed] of ramps) {
      const at = new V(...start), h = new V(...axis).normalize();
      sim.teleported({x:at.x,y:at.y+host.bodyOffset,z:at.z,yawDeg:Math.atan2(-h.x,-h.z)*180/Math.PI});
      controls.input.consumeEdges(); place(rider(...start),h,speed*climb,true);
      camera.quaternion.setFromUnitVectors(new V(0,0,-1),h); camera.updateMatrixWorld();
      const run = {name,frames:0,down:0,apex:-Infinity,lowest:0,recovered:false,landing:null};
      for (let i=0;i<180*climb;i++) {
        native.step(controls.input); native.frame(controls.input,0); window.__presentShopifyCamera(sim.boneManCamera,host.fixedStep);
        const pitch=camera.getWorldDirection(direction).y;
        if (p.vertAir && !run.landing) {
          run.frames++; if(p.vVel<0)run.down++;
          run.apex=Math.max(run.apex,p.pos.y*R-lip); run.lowest=Math.min(run.lowest,pitch);
        } else if (run.frames && p.grounded) {
          run.landing??=p.groundHit?.mesh?.name;
          if (p.rideNormal.y>.85 && pitch>-.75) {run.recovered=true;break;}
        }
      }
      runs.push(run);
    }

    // The approaches are BoneMan's own: his reach from the wall, at his speeds.
    const wall = beach ? rider(246.39,17.1,-145.76) : rider(-1934,9.05,21.89);
    const out = beach ? new V(.9981,0,-.0617).normalize() : new V(1,0,0);
    const along = new V(-out.z,0,out.x);
    function approach(mounted, ride=false) {
      const at=wall.clone().addScaledVector(out,1.22); at.y-=.6;
      place(at,out.clone().negate().addScaledVector(along,ride?1.5:0).normalize(),12,mounted,true);
    }
    const plants=[];
    for (const board of [true,false]) {
      approach(board); let early=false,late=false,planted=false,held=0;
      for(let i=0;i<35;i++) {
        const press=board?i===1:!planted&&p.wallPlantContactT>0;
        step({jumpPressed:press,jumpHeld:press,jumpReleased:board&&i===2});
        early||=p.wallPlantBufferT>0; late||=p.wallPlantContactT>0;
        planted||=p.wallPlantChain>0; if(p.wallPlantStickT>0)held++;
        if(planted&&p.wallPlantStickT<=0)break;
      }
      plants.push({early,late,held,label:p.lastJumpType,up:p.vVel,normal:p.wallPlantNormal.dot(out),double:p.airJumpUsed});
    }
    approach(true);
    p.speed=22;
    for(let i=0;i<20&&!p.isBailing;i++)step();
    const missedPlant=p.isBailing;
    const rides=[];
    for(const [load,back] of [[1,false],[18,false],[1,true]]) {
      approach(true,true); const facing=out.clone().multiplyScalar(back?1:-1), yaw=Math.atan2(facing.x,facing.z);
      // Set the entry torso, as in the native wallride-facing regression. The
      // wallride owns the pose and the tangent through all subsequent frames.
      for(let i=0;i<20&&!p.wallriding;i++) {
        p.visualYaw=yaw-Math.PI-p.stance*Math.PI/2; p.group.position.copy(p.pos);
        p.group.rotation.set(0,Math.PI,0); p.bodyGroup.rotation.set(0,yaw-Math.PI,0); p.riderG.rotation.set(0,0,0);
        step({grindHeld:true});
      }
      const caught=p.wallriding, before=p.pos.dot(along);
      if(caught) {
        for(let i=0;i<load&&p.wallriding;i++)step({grindHeld:true,jumpHeld:true});
        step({grindHeld:true,jumpReleased:true});
      }
      rides.push({caught,travel:p.pos.dot(along)-before,pop:p.vVel,latched:p.wallrideLatched});
    }

    // His reach sorts the lips: one within 3 of his metres of the run-out is
    // climbed, one within 3.9 is leapt for and caught, a higher one is missed.
    const walks = beach ? [
      ['grab',[-12.3786,7.2,32.4347],[.66913,0,-.74314]],
      ['climb',[125.40049,7,18.22496],[.553302,0,.832981]],
      ['miss',[-9.841373,7.05387,36.45298],[.958284,0,-.285818]],
      ['miss',[-35.09557,6.70596,21.84997],[-.533759,0,-.845637]],
    ] : [
      ['climb',[-1951.3404,5.1,9.4296],[1,0,0]],
      ['miss',[-1988.51739,2.477,-2.57812],[0,0,1]],
    ];
    const feet=[];
    for(const [expected,position,axis] of walks) {
      const h=new V(...axis).normalize(),at=new V(...position).addScaledVector(h,-1.4).multiplyScalar(K);
      place(at,h,0,false);
      // Let go first. A stick still held from the last climb keeps its bearing.
      p.camDir.copy(h);step();
      let outcome=null;
      for(let i=0;i<240*K;i++) {
        p.camDir.copy(h);step({moveY:outcome?0:1});
        if(p.vertRun)outcome=p.vertRun.plan.outcome;
        else if(outcome)break;
      }
      let shimmy=0;
      if(p.state==='hang') {
        for(let i=0;i<45;i++){p.camDir.copy(h);step();}
        const before=p.pos.clone();
        for(let i=0;i<24;i++){p.camDir.copy(h);step({moveX:1});}
        shimmy=before.distanceTo(p.pos);
        for(let i=0;i<150&&p.state==='hang';i++){p.camDir.copy(h);step({moveY:1});}
      }
      feet.push({expected,outcome,shimmy,standing:p.grounded});
    }

    const pickup=level.pickups.find(f=>f.alive), before=p.fruit, lives=p.lives;
    const at=pickup.mesh.position.clone(); at.y-=.95;
    sim.teleported({x:at.x*R,y:at.y*R+host.bodyOffset,z:at.z*R,yawDeg:0});
    let flight=false;
    for(let i=0;i<180&&p.fruit===before;i++) {
      native.step(controls.input); p.hudFruitFlights(innerWidth/innerHeight,()=>{flight=true;});
    }
    const collected=p.fruit; native.disable(); native.enable();
    const kept=p.fruit===collected&&!pickup.alive&&p.lives===lives;
    p.pos.y=level.killY-3; p.prevPos.copy(p.pos); p.state='air'; p.grounded=false; p.vVel=-3;
    for(let i=0;i<12&&p.lives===lives;i++)native.step(controls.input);
    await new Promise(requestAnimationFrame); await new Promise(requestAnimationFrame);
    const hud=document.querySelector('#boneman-hud');
    return {runs,plants,missedPlant,rides,feet,inventory:{flight,kept,collected,before,lives,after:p.lives,
      counters:hud.querySelector('.bm-hud-sr').textContent,visible:!hud.hidden&&hud.querySelector('canvas').width>0}};
  });
  for (const r of result.runs) {
    assert.ok(r.frames>10&&r.down>0&&r.apex>.35&&r.landing===r.name,JSON.stringify(r));
    assert.ok(r.lowest<-.85&&r.recovered,'vert and landing camera '+JSON.stringify(r));
  }
  const [board,foot]=result.plants, [quick,loaded,back]=result.rides;
  assert.ok(board.early&&board.label==='Wallplant'&&foot.late&&foot.label==='Wall Kick');
  assert.ok(result.plants.every(p=>p.held>0&&p.up>4&&p.normal>.99&&!p.double));
  assert.ok(result.missedPlant,'a missed high-speed head-on wall plant wipes out');
  assert.ok(quick.caught&&loaded.caught&&quick.latched&&loaded.pop>quick.pop+2&&loaded.travel>2&&!back.caught);
  for(const walk of result.feet) assert.ok(walk.outcome===walk.expected&&walk.standing&&(walk.expected!=='grab'||walk.shimmy>.15),JSON.stringify(walk));
  const inv=result.inventory;
  assert.ok(inv.visible&&inv.flight&&inv.kept&&inv.collected>inv.before&&inv.after===inv.lives-1);
  assert.ok(inv.counters.includes('Lives '+inv.after+'. Fruit '+inv.collected+'.'));
  return result;
}
