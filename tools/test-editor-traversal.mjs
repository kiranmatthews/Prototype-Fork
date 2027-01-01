// Author through the same placement code the player camera uses. Re-open
// each course through the normal file reader before testing its contacts.
import assert from 'node:assert/strict';
import { withSkateRuntime, makeInput } from './jungle-cup-harness.mjs';

const base = {v:1, name:'Traversal lab', spawn:[2,.1,0], killY:-60, components:[
  {t:'platform',p:[0,-.5,0],s:[20,1,40]}, {t:'gate',p:[0,0,-16]},
]};
const entry = data => ({id:'__traversal',name:data.name,data});
await withSkateRuntime(async ({server, THREE, Level, player, level, CONST}) => {
  const { PlaytestTargets } = await server.ssrLoadModule('/src/editorPlaytest.ts');
  const { elementPresets, elementType, elementAliases } = await server.ssrLoadModule('/src/editorElements.ts');
  const { parseCustomLevelJson, CUSTOM_COMPONENT_TYPES } = await server.ssrLoadModule('/src/level.ts');
  const { platformPresets } = await server.ssrLoadModule('/src/editorPlatforms.ts');
  const { drawPath, inspectPath, planPath } = await server.ssrLoadModule('/src/editorPaths.ts');
  const { sampleLoop } = await server.ssrLoadModule('/src/loopRide.ts');
  const { cameraViewAt, cameraViewDirection, CameraViewFraming } = await server.ssrLoadModule('/src/cameraViews.ts');
  const targets = new PlaytestTargets(level, player);
  const place = (type,x,y,z) => targets.placement({type,x,y,z}).piece;
  const load = data => {
    const parsed = parseCustomLevelJson(JSON.stringify(data));
    assert.ok(parsed, 'course must survive import');
    const world = new Level(new THREE.Scene(),entry(parsed));
    world.pickRoot.updateMatrixWorld(true);
    return world;
  };
  const fixture = (...components) => ({...structuredClone(base),components:[...structuredClone(base.components), ...components]});
  const moveWorld = (old,next) => player.rebindPlaytestDecks(old,next,next.inheritPlaytestProgress(old));
  const step = (world, input = {}) => {
    player.step(CONST.fixedStep, makeInput(input), world);
    world.update(CONST.fixedStep);
    player.commitRenderStep(world);
  };
  const shifted = {t:'platform',p:[-55,0,0],s:[4,1,4]};
  {
    const {railForkDraft,readRailForks,railForkProblem}=await server.ssrLoadModule('/src/editorRailForks.ts');
    const {railForkGuide}=await server.ssrLoadModule('/src/editorPlatformGuide.ts');
    // The default +Z bar runs backwards relative to this course. The other
    // side of the fork uses two shorter rails authored the other way.
    const raw={...fixture(
      place('rail',-3,2,-8),
      {...place('rail',3,2,-5),yaw:180,len:6,nm:'Upper right'},
      {...place('rail',3,2,-11),yaw:180,len:6}),
      spawn:[0,.05,4],startWarpPad:false,alwaysSkate:true};
    const before=JSON.stringify(raw);
    const change={paths:[[2],[3,4]]};
    const author=(patch,d=raw)=>railForkDraft(d,patch,i=>!!d.components[i]?.lk);
    const data=author(change);
    assert.equal(JSON.stringify(raw),before);
    assert.equal(data.components[3].nm,'Upper right');
    assert.deepEqual(readRailForks(data).forks[0].paths,change.paths);
    assert.equal(railForkProblem(data),undefined);
    const snapshot=readRailForks(data);
    snapshot.line[0][0]=91;
    snapshot.forks[0].paths[0][0]=0;
    assert.equal(data.railNavigation.line[0][0],0);
    for (const patch of [{paths:[[0],[3]]},{paths:[[2],[2]]},{paths:[[3]]},{...change,extra:true},
      {index:0,from:[0,0,-16],to:[0,0,2]}, {index:1,remove:true},{index:0,remove:true,fit:true},
      {index:0,line:[[0,0,10,4],[0,0,-10,0]]}]) assert.throws(()=>author(patch,data));
    for (const values of [{lk:true},{amp:3},{closed:true},{turning:{axis:[0,1,0],speed:60}}]) {
      const other=structuredClone(raw);
      Object.assign(other.components[2],values);
      assert.throws(()=>author(change,other));
    }
    const broken=structuredClone(data);
    broken.components.pop();
    assert.match(railForkProblem(broken),/Unlink/);
    assert.equal(readRailForks(author({index:0,remove:true},data)),null);
    const course=load(data),after=load({...data,components:[shifted,...data.components]});
    try {
      assert.equal(course.railChoices.paths.length,2);
      assert.equal(course.laneActive,true);
      const overlay=railForkGuide(course.railChoices);
      assert.ok(overlay.geometry.getAttribute('position').count>16);
      overlay.geometry.dispose(); overlay.material.dispose();
      for (const [route,index] of [[0,2],[1,3],[1,4]]) {
        const rail=course.rails.find(r=>r.object.userData.editorIdx===index);
        const at=rail.pointAt(rail.totalLength/2),cursor={s:-1};
        const dir=course.laneDirAt(at.x,at.y,at.z,cursor);
        assert.equal(cursor.route,route);
        assert.ok(dir.z<-.999,'steer forward on either rail direction');
        const ahead=course.cameraLanePointAhead(cursor,1,new THREE.Vector3());
        assert.ok(Math.abs(ahead.x-at.x)<.01 && Math.abs(ahead.z-at.z+1)<.01);
        player.respawn(course,true,true,{position:at.clone().add(new THREE.Vector3(0,.15,0)),heading:new THREE.Vector3(0,0,-1)});
        player.freeSkate=player.airFromSkate=true;
        player.state='air';player.grounded=false;player.speed=8;player.vVel=0;
        step(course,{grindHeld:true,grindPressed:true,moveY:1});
        assert.equal(player.state,'grind');
        assert.equal(new PlaytestTargets(course,player).here,index);
        moveWorld(course,after);
        assert.equal(new PlaytestTargets(after,player).here,index+1);
        step(after,{grindHeld:true,moveY:1});
        assert.equal(player.state,'grind');
        assert.ok(player.pos.z<at.z);
        moveWorld(after,level);
      }
      console.log('PASS rail forks, opposite authored directions, live camera and steering, catches and grind transfer');
    } finally {course.dispose();after.dispose();}
  }
  {
    const {downhillDraft,writeDownhill} = await server.ssrLoadModule('/src/editorDownhill.ts');
    const {downhillGuide} = await server.ssrLoadModule('/src/editorPlatformGuide.ts');
    const {ROAD_TRAFFIC} = await server.ssrLoadModule('/src/downhill/traffic.ts');
    const course = {...fixture(),startWarpPad:false,alwaysSkate:true,components:[
      {t:'platform',p:[2,-.5,-130],s:[20,1,310]}, {t:'gate',p:[2,0,-240]},
    ]};
    const path=[[2,0,0],[2,0,-260]];
    const traffic=[{kind:'cart',at:54,way:'up',speed:7,lane:-2},
      {kind:'stones',at:155,from:-1},{kind:'cones',at:194,side:1,length:17}];
    const bare = load(course);
    assert.equal(bare.downhillRoad,null);
    const road = downhillDraft(course,{fromSelection:true,halfWidth:6,manuals:true,surface:'dirt',
      forgiving:[15,80],freeSkate:[[5,1,8,5]],traffic},()=>structuredClone(path));
    assert.deepEqual(road.nodes.map(c=>c.p),[[2,0,0],[2,0,-130],[2,0,-260]]);
    road.nodes[1].w=16;
    writeDownhill(course,road);
    const kept=structuredClone(course);
    for (const bad of [{fromSelection:true},{halfWidth:.5},{traffic:[{...traffic[0],speed:0}]},
      {traffic:[{...traffic[1],from:0}]},{traffic:[{...traffic[2],length:500}]},
      {manuals:9},{traffic:[{...traffic[1],side:1}]},{freeSkate:[[0,0,0,1]]},{remove:true,traffic:null},{surface:'sand'}]) {
      assert.throws(()=>downhillDraft(course,bad,()=>structuredClone(path)));
      assert.deepEqual(course,kept);
    }
    const first=load(course);
    const edited=structuredClone(course);
    edited.components.unshift(shifted);
    writeDownhill(edited,downhillDraft(edited,{frameLaunches:true,traffic:[
      {kind:'cones',at:222,side:-1,length:13},...traffic]},()=>undefined));
    const next=load(edited);
    writeDownhill(edited,downhillDraft(edited,{remove:true},()=>undefined));
    const plain=load(edited);
    try {
      const active=first.roadTraffic, other=next.roadTraffic;
      await Promise.all([active.ready,other.ready]);
      const road=first.downhillRoad;
      assert.ok(road && first.finishOnRoad);
      assert.ok(!road.ridesAt(6,2));
      assert.equal(road.halfWidthAt(130),8);
      assert.equal(road.halfWidthAt(0),6);
      assert.equal(road.length,260);
      const lines=downhillGuide(road,active.rules);
      assert.ok(lines.geometry.attributes.position.count>100 && lines.geometry.attributes.position.array.every(Number.isFinite));
      lines.geometry.dispose(); lines.material.dispose();
      player.respawn(bare,true);
      moveWorld(bare,first);
      assert.equal(player.downhill.road,road);
      const run=player.downhill;
      for (let i=0;i<25;i++) step(first,{moveY:1});
      assert.ok(player.pos.z<0 && player.freeSkate);
      const dt=CONST.fixedStep;
      const meet=(view,s,u=0,v=14) => view.step(dt,{s,u,v,lift:0,up:true,down:false,afoot:false,swinging:false}).map(e=>e.kind);
      const {carts,cones,stones}=active.rules;
      meet(active,8);
      assert.equal(carts[0].phase,'driving');
      other.inheritPlaytestState(active);
      assert.equal(other.rules.carts[0].s,carts[0].s);
      assert.equal(other.rules.carts[0].phase,'driving');
      const firstCone=cones[0];
      assert.ok(meet(active,firstCone.s0,firstCone.u0).includes('cone'));
      const roll=stones[0].at-14*(ROAD_TRAFFIC.roll+ROAD_TRAFFIC.still*.5);
      meet(active,roll);
      assert.ok(stones[0].rolling>=0);
      active.update(dt);
      const distance=run.spot.s;
      moveWorld(first,next);
      assert.equal(player.downhill,run);
      assert.equal(run.road,next.downhillRoad);
      assert.equal(run.spot.s,distance);
      assert.ok(run.road.data.frameLaunches);
      assert.equal(other.rules.stones[0].rolling,stones[0].rolling);
      const cone=other.rules.cones.find(c=>c.s0===firstCone.s0 && c.u0===firstCone.u0);
      assert.ok(cone.flung>=0);
      assert.ok(!meet(other,cone.s0,cone.u0).includes('cone'));
      other.reset(0);
      meet(other,5);
      const cart=other.rules.carts[0];
      assert.equal(cart.phase,'driving');
      assert.ok(meet(other,cart.s-1,cart.u).includes('hit'),'live cart contact');
      for (let i=0;i<600;i++) meet(other,roll);
      const stone=other.rules.stones[0].stones[0];
      assert.ok(meet(other,stone.s,stone.u).includes('stone'));
      next.reset(true);
      assert.equal(cone.flung,-1);
      moveWorld(next,plain);
      assert.equal(player.downhill,null);
      assert.equal(plain.roadTraffic,null);
      assert.equal(plain.lanePts.length,3);
      console.log('PASS downhill road, variable width, free skating, traffic contacts, live reorder and restart');
    } finally { for (const world of [bare,first,next,plain]) world.dispose(); }
  }
  {
    const {CRATE_SIZE:size}=await server.ssrLoadModule('/src/crateDimensions.ts');
    const crate=(x,y,kind)=>({t:'crate',p:[x,y,0],kind});
    const course={...fixture(crate(0,0,'bouncy'),crate(0,size,'wood'),crate(0,2*size,'metal'),
      place('conveyor',14,1,0),crate(14,1,'metal'),crate(14,1+size,'wood')),crateLayoutRevision:1};
    const first = load(course);
    const copy = structuredClone(course);
    copy.components.unshift(shifted,place('conveyor',30,4,0));
    const next = load(copy);
    try {
      const [arrow,wood,lid,belt,box]=first.crates, dt=CONST.fixedStep;
      player.respawn(first,true);
      first.breakCrate(wood);
      for (let i=0;i<150 && !lid.arrowHop;i++) first.update(dt);
      assert.ok(lid.arrowHop && lid.fallVel<0,'lid should be rising');
      first.breakCrate(arrow);
      assert.ok(belt.chute && box.chute);
      assert.notEqual(belt.mesh.position.x,14);
      // Ride the rising lid even after its launch crate has broken.
      player.pos.set(0,lid.box.max.y,0);
      player.grounded=true;
      player.standOnCrate(lid);
      moveWorld(first,next);
      assert.equal(player.groundHit.crate,next.crates[2]);
      assert.equal(player.crateFloor,next.crates[2]);
      const compare = () => {
        for (let i=0;i<5;i++) {
          const a=first.crates[i],b=next.crates[i];
          assert.equal(b.alive,a.alive);
          if (!a.alive) continue;
          assert.ok(a.mesh.position.distanceTo(b.mesh.position)<1e-7,'crate pose '+i);
          assert.ok(a.box.min.distanceTo(b.box.min)<1e-7,'crate collider '+i);
          assert.equal(a.arrowHop,b.arrowHop);
          assert.equal(a.fallVel,b.fallVel);
          if (a.chute) {
            assert.equal(b.chute.belt,next.conveyors[1]);
            assert.equal(b.chute.inside,a.chute.inside);
          }
        }
        assert.equal(next.conveyors[1].uvOffset,first.conveyors[0].uvOffset);
      };
      compare();
      for (let i=0;i<200;i++) { first.update(dt); next.update(dt); compare(); }
      next.reset(true);
      assert.equal(next.crates[2].arrowHop,undefined);
      assert.equal(next.crates[4].mesh.position.x,14);
      console.log('PASS rising metal support, arrow gravity and moving crate stacks on reindexed conveyors');
    } finally {first.dispose();next.dispose();}
  }
  {
    const {kiteDraft,readKite,writeKite} = await server.ssrLoadModule('/src/editorKite.ts');
    const {kiteGuide} = await server.ssrLoadModule('/src/editorPlatformGuide.ts');
    const course = {...fixture(),startWarpPad:false,components:[
      {t:'platform',p:[2,-.5,-4],s:[14,1,28]},
      {t:'platform',p:[2,-.5,-59],s:[14,1,42]},
      {t:'gate',p:[2,0,-75]},
    ]};
    const path = [[2,0,0],[2,0,-25],[2,0,-66]];
    const flight = {at:[5,44],rope:8,swing:45};
    const empty = load(course);
    writeKite(course,kiteDraft(course,{fromSelection:true,pickup:7,release:56,speeds:[[0,14],[46,12]],wind:0,
      flights:[flight], setPieces:[{id:'moving',grp:1,trigger:10,pivot:[0,20,-20],keys:[{t:3,p:[0,-4,0]}]}]},()=>structuredClone(path)));
    const snapshot = structuredClone(course);
    assert.deepEqual(readKite(course).path,path);
    readKite(course).path[0][1]=20;
    for (const bad of [{fromSelection:true},{path:[[0,1,0],[0,2,0]]},{path:[null,0]},{path:[[],[]]},
      {pickup:56},{release:222},{speeds:[[0,9],[0,7]]},{pulse:[3,4]},{flights:[{at:[12,54],swing:90}]},
      {flights:[{at:[12,54],free:{}}]},{wind:NaN},{straight:true,speeds:null},{remove:true,fall:4},{other:null}]) {
      assert.throws(()=>kiteDraft(course,bad,()=>undefined));
      assert.deepEqual(course,snapshot);
    }
    const before = load(course);
    const later = structuredClone(course);
    later.components.unshift(shifted);
    const after = load(later);
    writeKite(later,kiteDraft(later,{wind:.1,speeds:[[0,17]],shots:null},()=>undefined));
    const faster = load(later);
    writeKite(later,kiteDraft(later,{remove:true},()=>undefined));
    assert.equal(readKite(later),null);
    const removed = load(later);
    try {
      const guide = kiteGuide(before.kiteRoute);
      assert.ok(guide.geometry.attributes.position.count > 60);
      assert.ok(guide.geometry.attributes.position.array.every(Number.isFinite));
      guide.geometry.dispose(); guide.material.dispose();
      player.respawn(empty,true);
      for (let i=0;i<8;i++) step(empty);
      moveWorld(empty,before);
      step(before);
      assert.ok(!player.kiteTowing && player.kiteVisual.moored);
      for (let i=0;i<420 && !player.kiteFlying;i++) step(before,{moveY:1});
      assert.ok(player.kiteFlying && player.kiteTowing && player.freeSkate);
      for (let i=0;i<420 && player.kiteRouteDistance<22;i++) step(before);
      const d = player.kiteRouteDistance, v = player.speed, pos = player.pos.clone();
      assert.ok(d>=22 && d<25 && player.kiteFlying);
      const scenery=before.kiteSetPieces.pieces[0];
      assert.ok(scenery.age>0 && scenery.age<3);
      moveWorld(before,after);
      assert.ok(player.kiteFlying && player.kiteTowing && player.pos.equals(pos));
      assert.equal(player.speed,v);
      assert.equal(player.kiteRouteDistance,d);
      assert.equal(after.kiteDistance,before.kiteDistance);
      assert.equal(after.kiteSetPieces.pieces[0].age,scenery.age);
      assert.ok(after.kiteSetPieces.pieces[0].pivot.position.equals(scenery.pivot.position));
      step(after);
      assert.ok(player.kiteRouteDistance>d && player.kiteFlying);
      moveWorld(after,faster);
      step(faster);
      assert.ok(player.kiteFlying && player.kiteRouteDistance>d);
      for (let i=0;i<600 && player.kiteTowing;i++) step(faster);
      assert.ok(!player.kiteTowing && player.pos.z<=-55 && player.state!=='dead');
      player.respawn(faster,true);
      step(faster);
      assert.ok(!player.kiteTowing && player.kiteVisual.moored);
      for (let i=0;i<420 && !player.kiteFlying;i++) step(faster,{moveY:1});
      assert.ok(player.kiteFlying);
      moveWorld(faster,removed);
      step(removed);
      assert.ok(!player.kiteTowing && !player.kiteFlying && !player.kiteVisual.root.visible);
      console.log('PASS kite pickup, airborne gap, live edit, keyed scenery, cruise change, release, restart and removal');
    } finally { for (const world of [empty,before,after,faster,removed]) world.dispose(); }
  }
  {
    const {chaseDraft,starterChase} = await server.ssrLoadModule('/src/editorChase.ts');
    const {chaseGuide} = await server.ssrLoadModule('/src/editorPlatformGuide.ts');
    const {validBoulderChase} = await server.ssrLoadModule('/src/boulderChase.ts');
    const course = fixture();
    const route = [[2,0,14],[2,0,-60],[2,0,-150]];
    assert.ok(validBoulderChase(starterChase(course)));
    const copy = chaseDraft(course,{fromSelection:true,radius:3,speed:9},()=>structuredClone(route));
    assert.deepEqual(copy.path,route);
    course.boulderChase=copy;
    const before = structuredClone(course);
    for (const bad of [{speed:44},{radius:9},{path:[[0,0,0],[0,0,1]]},{path:[[0,0,0],[0,77,0]]},
      {shelters:[{entry:route[0],exit:route[1]}]},{unknown:null},{paceKeys:[{}]},{remove:true,speed:5},
      {fromSelection:true,path:route},{fromSelection:true}]) {
      assert.throws(()=>chaseDraft(course,bad,()=>undefined));
      assert.deepEqual(course,before);
    }
    const patch = {shelters:[{entry:[2,0,-48],exit:[2,0,-72]}],paces:[9,11]};
    course.boulderChase=chaseDraft(course,patch,()=>undefined);
    patch.paces[0]=33;
    assert.equal(course.boulderChase.paces[0],9);
    const active = load(course), next = load({...course,components:[shifted,...course.components]});
    const again = load(course);
    try {
      const old=active.boulder.course, resumed=next.boulder.course;
      assert.equal(old.actors.length,2);
      assert.equal(old.actors[0].phase,'waiting');
      const lines=chaseGuide(old);
      assert.ok(lines.geometry.attributes.position.count>100);
      assert.ok(lines.geometry.attributes.position.array.every(Number.isFinite));
      assert.equal(lines.geometry.attributes.position.count, lines.geometry.attributes.color.count);
      lines.material.dispose(); lines.geometry.dispose();
      active.playerPos.set(2,0,-20);
      for(let i=0;i<125;i++) active.update(CONST.fixedStep);
      assert.equal(old.actors[0].phase,'chasing');
      assert.ok(old.active && old.progress>0 && old.stone.speed>0 && !old.stone.box.isEmpty());
      next.inheritPlaytestProgress(active);
      next.playerPos.copy(active.playerPos);
      for(let i=0;i<60;i++){
        assert.equal(old.progress,resumed.progress);
        assert.ok(resumed.stone.mesh.position.equals(old.stone.mesh.position));
        assert.ok(resumed.stone.box.equals(old.stone.box));
        active.update(CONST.fixedStep);next.update(CONST.fixedStep);
      }
      next.playerPos.set(2,0,-60);
      for(let i=0;i<490;i++) next.update(CONST.fixedStep);
      assert.ok(resumed.sheltered);
      assert.equal(resumed.actors[0].phase,'jammed');
      assert.equal(resumed.actors[1].phase,'waiting');
      again.inheritPlaytestProgress(next);
      const restarted = again.boulder.course;
      assert.equal(restarted.stage,1);
      assert.ok(!restarted.actors[0].jamBox.isEmpty());
      assert.ok(again.walls.includes(restarted.actors[0].jamBox));
      assert.notEqual(restarted.actors[0].jamBox,resumed.actors[0].jamBox);
      assert.equal(again.boulder.st,restarted.actors[1].stone);
      again.playerPos.set(2,0,-115);
      for(let i=0;i<170;i++) again.update(CONST.fixedStep);
      assert.equal(restarted.actors[1].phase,'chasing');
      assert.equal(restarted.actors[1].pace,11);
      again.reset(true);
      assert.equal(restarted.stage,0);
      assert.equal(restarted.actors[0].phase,'waiting');
      assert.ok(restarted.actors[0].jamBox.isEmpty());
    } finally {active.dispose();next.dispose();again.dispose();}
    const cleared=chaseDraft(course,{paces:null,shelters:null},()=>undefined);
    assert.ok(!cleared.paces&&!cleared.shelters);
    assert.equal(chaseDraft(course,{remove:true},()=>undefined),undefined);
    console.log('PASS continuous pursuit, refuge contacts, per-run speeds, editing mid-chase and restart');
  }
  {
    const { minefieldGuide } = await server.ssrLoadModule('/src/editorPlatformGuide.ts');
    const { planMinefieldChange } = await server.ssrLoadModule('/src/editorMinefields.ts');
    const data = fixture({...place('rail',-5,1,0),minefieldTrap:1},{...place('rail',5,1,0),minefieldTrap:2});
    const change = patch => { data.minefields = planMinefieldChange(data,patch).fields; };
    change({p:[-5,0,0],s:[8,10],spots:[[-7,0,1]],rectangles:[[-3,0,2,3]]});
    const tnt = {p:[5,0,0],plate:[2,3],cover:'hatch',patch:2,show:.35};
    const link = {p:[8,0,0],patch:2};
    const nitro = {p:[0,0,10],kind:'nitro',plate:[2,2],cover:'leaves'};
    change({p:[4,0,0],s:[10,30],charges:[tnt,link,nitro],fuse:.5,ripple:.2,blast:1.7});
    const before = load(data);
    const p = (x,y=0,z=0) => new THREE.Vector3(x,y,z);
    const fields = before.minefields;
    const after = [];
    try {
      assert.equal(fields.trappedRails.length,2);
      assert.ok(before.chargeArt, 'real buried charge art missing');
      const guide = minefieldGuide(fields);
      const vertices = guide.geometry.attributes.position;
      assert.ok(vertices.count > 90);
      assert.equal(vertices.count, guide.geometry.attributes.color.count);
      assert.ok(vertices.array.every(Number.isFinite));
      const hits = [];
      guide.raycast(new THREE.Raycaster(),hits);
      assert.equal(hits.length,0);
      guide.geometry.dispose(); guide.material.dispose();
      assert.equal(fields.contact(p(-7),p(-7),true,null),false);
      assert.equal(fields.contact(p(-3),p(-7),false,null),false);
      assert.equal(fields.contact(p(-3),p(-3),true,null),false);
      assert.equal(fields.contact(p(-3),p(-7),true,null),true,'swept step missed unsafe strip');
      before.reset(true);
      fields.contact(p(-5,1),p(-5,1),false,fields.trappedRails[0].rail);
      assert.equal(fields.fields[0].detonated,true);
      fields.contact(p(5,1),p(5,1),false,fields.trappedRails[1].rail);
      assert.equal(fields.buried.list[0].state,'lit');
      before.reset(true);
      fields.contact(p(-5),p(-5),true,null);
      fields.contact(p(5),p(5),true,null);
      fields.update(.2,before.explosions);
      assert.deepEqual(fields.buried.list.map(c=>c.state),['lit','lit','set']);
      const newcomer = {p:[8,0,9],plate:[2,2],kind:'dud'};
      change({id:2,charges:[newcomer,tnt,link,nitro]});
      data.components.unshift(shifted);
      const rebuilt = load(data); after.push(rebuilt);
      rebuilt.inheritPlaytestProgress(before);
      const live = rebuilt.minefields, list = live.buried.list;
      assert.deepEqual(list.map(c=>c.state),['set','lit','lit','set']);
      assert.equal(live.fields[0].age,.2);
      assert.equal(live.fields[0].detonated,true);
      live.update(.29,rebuilt.explosions);
      assert.equal(rebuilt.explosions.length,0);
      live.update(.02,rebuilt.explosions);
      assert.equal(rebuilt.explosions.length,2);
      assert.equal(fields.buried.list[0].state,'lit','rebuild shared a fuse');
      rebuilt.activateBonusCheckpoint(p(0),0,0,0);
      change({id:2,charges:[nitro,link,newcomer,tnt]});
      const banked = load(data); after.push(banked);
      banked.inheritPlaytestProgress(rebuilt);
      assert.equal(banked.explosions.length,2);
      assert.notEqual(banked.explosions[0].center,rebuilt.explosions[0].center);
      banked.reset(false);
      const mines = banked.minefields;
      assert.deepEqual(mines.buried.list.map(c=>c.state),['set','spent','set','spent']);
      mines.contact(p(0,0,10),p(0,0,10),true,null);
      assert.equal(mines.buried.touched, mines.buried.list[0]);
      mines.update(CONST.fixedStep,banked.explosions);
      assert.equal(banked.explosions.length,1);
      banked.reset(true);
      assert.ok(mines.buried.list.every(c=>c.state==='set'));
      assert.equal(mines.fields[0].detonated,false);
      console.log('PASS mined ground and plates, swept safe lanes, wires, blast timing, live reorder and restart');
    } finally { before.dispose(); for (const world of after) world.dispose(); }
  }
  {
    const data = {...fixture(),killY:-15,landingMark:'pool',fallRecoveryDrop:12,
      verticalLoop:{minY:-18,height:36,launchCamera:true,twist:{degrees:30,center:[1,-1]}}};
    const wrap = load(data), flat = load({...data,verticalLoop:undefined});
    try {
      assert.equal(wrap.landingPool,true);
      player.respawn(wrap,true);
      const offset = player.verticalLoopOffset;
      const cross = (course,y,speed) => {
        player.state = 'air'; player.grounded = false; player.vVel = speed;
        player.pos.y = y; player.prevPos.copy(player.pos);
        step(course);
      };
      player.pos.set(5,0,-1);
      cross(wrap,-18.1,-2);
      assert.ok(player.pos.y > 17 && player.pos.y < 18 && player.vVel < 0);
      assert.ok(Math.abs(player.pos.x - (1 + Math.sqrt(12))) < .02 && Math.abs(player.pos.z-1)<.02);
      assert.equal(player.verticalLoopOffset,offset+36);
      assert.equal(player.groundHit,null);
      cross(wrap,18.1,3);
      assert.equal(player.verticalLoopOffset,offset);
      assert.ok(Math.abs(player.pos.x - 5) < .02 && Math.abs(player.pos.z+1)<.02);
      assert.ok(player.pos.y < -17 && player.pos.y > -18 && player.vVel > 0);
      player.respawn(flat,true);
      cross(flat,-18.1,-2);
      assert.equal(player.state,'dead');
      console.log('PASS twisting vertical wrap, inverse crossing, airborne momentum and restoration of normal falls');
    } finally { wrap.dispose(); flat.dispose(); }
  }
  // Compare actual placement with the native file contract. A new gameplay
  // piece needs a route into the palette, even if its type differs from its
  // preset name. Art, the campaign map and historical saves have other paths.
  const placed = new Set(['crate', ...Object.keys(elementPresets), ...Object.keys(platformPresets)]
    .map(type => place(type,10,2,3).t));
  const separate = new Set(['decor','worldmap','pipe','outline','rock']);
  assert.deepEqual([...CUSTOM_COMPONENT_TYPES].filter(t => !placed.has(t) && !separate.has(t)), [],
    'native gameplay components missing from the live editor');
  console.log('PASS placement coverage of ' + placed.size + ' native types');
  {
    for (const type of ['rail','trickrail','turningRail','movingRail','quarterpipe','halfpipe','wallpath',
        'coastwall','bowl','slopedWall','woodpath','terrain','pit','platform','wall']) {
      const c = place(type,20,4,30), before = structuredClone(c);
      if (!c.pts) c.yaw = before.yaw = 37;
      const path = inspectPath(c);
      assert.ok(path?.nodes.length >= 2, type);
      assert.equal(planPath(c, path), c, type + ' readback is a no-op');
      if (!c.pts) assert.deepEqual(inspectPath(drawPath(c)),path,type + ' preserves its geometry');
      assert.deepEqual(c,before,'inspecting and drawing preserve the original');
    }
    for (const type of ['sidePipe','liftPipe','suspensionBridge','raisedStep','crawlRoof','loop','ladder'])
      assert.equal(inspectPath(place(type,0,0,0)),undefined,type);
    const rail = { ...place('rail',30,4,1), yaw:90 };
    const straight = inspectPath(rail);
    const [a,b] = straight.nodes;
    assert.ok(Math.abs(a.x-24)<1e-6 && Math.abs(b.x-36)<1e-6);
    const bent = planPath(rail,{nodes:[a,{x:30,y:8,z:8,radius:1},b]});
    assert.equal(bent.yaw,undefined);
    assert.deepEqual(bent.pts[1],[0,7,1,4]);
    assert.equal(rail.pts,undefined);
    const path = inspectPath(bent);
    path.nodes[1].y = 10;
    assert.equal(inspectPath(bent).nodes[1].y,8,'no shared references');
    for (const bad of [{}, {nodes:[]}, {closed:true}, {curve:'spline'}, {nodes:[a,a]},
        {nodes:[a,{...b,radius:-2}]}, {nodes:[a,{...b,bank:2}]}, {nodes:[a,{...b,y:NaN}]},
        {nodes:[a,{...b,x:'2'}]}, {nodes:[a,{...b,z:1e9}]}, {nodes:[a,,b]}])
      assert.throws(()=>planPath(rail,bad));
    const wood = planPath(place('woodpath',80,2,0),{curve:'spline',nodes:[
      {x:80,y:2,z:0,width:3},{x:77,y:4,z:-10,bank:5,width:6},{x:80,y:2,z:-22,width:8},
    ]});
    assert.deepEqual(wood.pts[1],[-3,-10,0,2,5]);
    assert.deepEqual(wood.widths,[3,6,8]);
    const wall = planPath(place('wall',50,0,0),{nodes:[
      {x:44,z:-6},{x:56,z:-6},{x:44,z:6},
    ]});
    const pipe = planPath({...place('quarterpipe',100,1,0),yaw:90},{nodes:[
      {x:90,y:1,z:0},{x:100,y:3,z:7,bank:9,radius:5},{x:110,y:4,z:0},
    ]});
    const mid = inspectPath(pipe).nodes[1];
    assert.ok(Math.abs(mid.x-100)<1e-6 && Math.abs(mid.z-7)<1e-6 && mid.y===3 && mid.bank===9);
    const routes = load(fixture(bent,wood,wall,pipe));
    try {
      const line = routes.rails.find(r=>r.points.some(p=>Math.abs(p.x-24)<1e-5));
      assert.ok(line.points.length>3 && line.points.some(p=>p.y>7),'real grind line follows the bend');
      const down = x=>new THREE.Raycaster(new THREE.Vector3(x,10,0),new THREE.Vector3(0,-1,0))
        .intersectObjects(routes.groundMeshes,false)[0]?.point.y;
      assert.ok(Math.abs(down(46)-4)<1e-5 && down(54)===undefined,'wall follows the drawn triangle');
    } finally { routes.dispose(); }
    console.log('PASS rotated lines, path widths, node editing, real grind bends and polygon cap');
  }
  {
    const follow = place('cameraView',0,3,0), turn = place('cameraTurn',30,3,0);
    const views = load(fixture(follow,turn));
    try {
      const forward = {x:0,z:-1};
      assert.deepEqual(cameraViewDirection(views.cameraViews,0,0,0,forward),forward);
      assert.ok(cameraViewDirection(views.cameraViews,30,0,0,forward).x>.99);
      assert.deepEqual(cameraViewDirection(views.cameraViews,30,0,30,forward),forward);
      const live = cameraViewAt(views.cameraPresentationViews,0,0,0);
      assert.equal(live.weight,1);
      assert.ok(Math.abs(cameraViewAt(views.cameraPresentationViews,7,0,0).weight-.5)<1e-5);
      const lens = new THREE.PerspectiveCamera(60,16/9,.1,250);
      const frame = new CameraViewFraming();
      frame.apply(lens,live,new THREE.Vector3(),true);
      assert.ok(Math.abs(lens.position.distanceTo(new THREE.Vector3(0,2,0))-13)<1e-5);
      assert.equal(lens.fov,46);
      frame.restore(lens);
      assert.equal(lens.fov,60);
      assert.equal(lens.position.length(),0);
      console.log('PASS camera volume blending, follow lens, restoration and independent steering');
    } finally { views.dispose(); }
  }
  {
    const start = place('routedStone',-5,0,0);
    const nodes = [{x:-5,y:0,z:0},{x:0,y:0,z:0},{x:6,y:-1,z:-6}];
    const path = planPath(start,{nodes});
    assert.deepEqual(inspectPath(path),{nodes});
    assert.throws(()=>planPath(path,{nodes:[nodes[1],nodes[1]]}));
    const spark = place('bolt',0,0,-4);
    spark.cue = {by:'runner',zone:[0,1,6,4,4,2,90],delay:.15};
    const torch = {...place('torch',2,0,0),cold:true,cue:{by:'boulder',zone:[0,1,0,2,4,2]}};
    const active = load(fixture(path,spark,torch));
    try {
      const b = active.setPieces.stones[0], hit = active.storm.bolts[0], fire = active.torches.find(t=>t.cue);
      const tick = n=>{for(let i=0;i<n;i++) active.update(CONST.fixedStep);};
      active.playerPos.set(9,0,10);
      tick(4);
      assert.equal(b.phase,'ready');
      assert.equal(fire.wantBurn,0);
      active.playerPos.set(0,0,6);
      tick(2);
      assert.equal(b.phase,'rolling');
      assert.equal(hit.phase,'waiting');
      tick(Math.ceil(.8/CONST.fixedStep));
      assert.equal(hit.strikes,1);
      assert.equal(fire.wantBurn,1,'a routed boulder lights the torch on its way through');
      const rebound = load(fixture(shifted,path,spark,torch));
      try {
        rebound.inheritPlaytestProgress(active);
        const moving = rebound.setPieces.stones[0];
        assert.equal(moving.phase,'rolling');
        assert.equal(moving.travelled,b.travelled);
        assert.deepEqual(moving.stone.box,b.stone.box);
        assert.equal(rebound.torches.find(t=>t.cue).wantBurn,1);
        assert.equal(rebound.storm.bolts[0].strikes,1);
        rebound.playerPos.set(0,0,6);
        for(let i=0;i<40;i++) rebound.update(CONST.fixedStep);
        assert.equal(rebound.storm.bolts[0].strikes,1,'a fired trigger stays spent');
      } finally { rebound.dispose(); }
      tick(Math.ceil(2/CONST.fixedStep));
      assert.equal(b.phase,'done');
      assert.equal(hit.strikes,1);
      console.log('PASS rider triggers, routed boulder, delayed lightning and boulder-triggered torch');
    } finally { active.dispose(); }
  }
  {
    // The complete deck belongs to the world at its solid stop only.
    const V = THREE.Vector3;
    const checkSolid = (world,body,expected,label) => {
      world.prepareWorldSolids();
      world.meshSideCollisions.resetMotion();
      const center = body.home.position, [w,h,d] = body.mesh.scale.toArray();
      const top = center.y+h/2, bottom=center.y-h/2;
      const down = new THREE.Raycaster(center.clone().setY(top+1),new V(0,-1,0),0,2);
      assert.equal(world.raycastGround(down).some(hit=>hit.object===body.mesh),expected,label+' landing');
      assert.equal(world.deckCeiling(center.clone().setY(bottom-1.6),bottom-2.4,2),
        expected?bottom:Infinity,label+' underside');
      for(const axis of ['x','z']) for(const sign of [1,-1]) {
        const dir = new V();
        dir[axis] = sign;
        dir.applyQuaternion(body.home.quaternion);
        const rim = center.clone().addScaledVector(dir,(axis==='x'?w:d)/2);
        const from = rim.clone().addScaledVector(dir,2);
        const to = rim.clone().addScaledVector(dir,-.65);
        const hit = world.meshSideCollisions.resolve(from,to,{x:.4,y:.38,z:.4},new V());
        assert.equal(hit,expected,label+' '+axis+sign);
        if(hit) assert.ok(to.sub(rim).dot(dir)>.25,label+' inside side wall');
      }
    };
    for (const type of ['arrivalPlatform','withdrawWall','temporaryPlatform','burstFloor']) {
      const block = place(type,0,5,0);
      block.yaw = 32;
      const cp = place('checkpoint',-8,0,5);
      const live = load(fixture(block,cp));
      const other = place('arrivalPlatform',50,3,0);
      const replay = load(fixture(other,block,cp));
      try {
        const body = live.setPieces.bodies[0];
        const tick = seconds=>{for(let n=0;n<Math.ceil(seconds/CONST.fixedStep);n++) live.update(CONST.fixedStep);};
        checkSolid(live,body,!block.cue.from,type+' before');
        live.playerPos.fromArray(block.cue.zone);
        tick(.1);
        checkSolid(live,body,type==='burstFloor',type+' moving');
        tick(1);
        const present = !!block.cue.from;
        checkSolid(live,body,present,type+' settled');
        live.activateCheckpoint(live.checkpoints[0],0,0,0,'silent');
        replay.inheritPlaytestProgress(live);
        assert.deepEqual(replay.activeCheckpoint.savedSetPieces,[false,true]);
        assert.equal(replay.setPieces.bodies[1].phase,body.phase);
        checkSolid(replay,replay.setPieces.bodies[1],present,type+' after unrelated edit');
        if(type==='temporaryPlatform') {
          tick(4);
          checkSolid(live,body,false,type+' left');
        }
        live.reset(true);
        checkSolid(live,body,!block.cue.from,type+' restarted');
      } finally { live.dispose(); replay.dispose(); }
    }
    console.log('PASS triggered mesh decks on all six faces, phase changes, checkpoint remap and reset');

    const grouped = (c,grp=1) => ({...c,grp});
    const yellow = grouped(place('switchCrate',-8,0,0));
    const loose = place('switchCrate',8,0,0);
    const sticky = grouped({...place('switchPlatform',0,5,0),yaw:32,tex:'goo',groundSpeedLimit:1.5,feetOnly:true},2);
    const ice = {...place('switchPlatform',20,5,0),yaw:72,tex:'ice',slip:true,iceGrip:.37};
    const wood = {t:'crate',p:[-5,0,7],kind:'wood',strapped:true};
    const target = {...wood,p:[6,0,8],strapped:false,outline:true};
    const nitro = {t:'crate',p:[-30,-1,10],kind:'nitro',invisible:true};
    const green = place('nitroSwitch',-4,0,-8);
    assert.deepEqual(targets.placement({type:'crate',kind:'bang',x:8,y:0,z:0}).piece,loose);
    assert.deepEqual(targets.placement({type:'crate',kind:'nitrobang',x:-4,y:0,z:-8}).piece,green);
    const course = fixture(yellow,loose,sticky,ice,grouped(wood),target,green,nitro,place('checkpoint',0,.5,9));
    // An editor-authored course already uses today's crate dimensions.
    // Old imports deliberately lower a buried crate to retain its top.
    course.crateLayoutRevision = 1;
    course.groups = [{id:1},{id:2,parent:1}];
    const live = load(course), next = load({...course,components:[shifted,...course.components,grouped({...target,p:[4,0,8]})]});
    const inspect = (world,index,expected,label) => {
      const surface = world.outlinedSurfaces[index], mesh = surface.mesh;
      assert.equal(surface.active,expected,label+' state');
      assert.equal(mesh.material.wireframe,!expected,label+' artwork');
      assert.equal(world.groundMeshes.filter(m=>m===mesh).length,expected?1:0,label+' ground list');
      const edges = world.surfaceEdgeRails.filter(rail=>world.surfaceEdgeOwners.get(rail)===mesh);
      assert.ok(edges.length && edges.every(rail=>rail.grindable===expected),label+' edges');
      checkSolid(world,{mesh,home:mesh},expected,label);
      return mesh;
    };
    try {
      const find = (world,x)=>world.crates.find(c=>c.homeX===x);
      const one = inspect(live,0,false,'grouped dormant');
      const two = inspect(live,1,false,'loose dormant');
      assert.equal(find(live,-5).pending,true,'ordinary grouped crate should be outlined automatically');
      assert.ok(find(live,-5).strapped);
      assert.ok(find(live,-30).concealed);
      assert.equal(find(live,-30).box.min.y,-1);
      assert.ok(one.userData.feetOnly && one.userData.sticky && one.userData.groundSpeedLimit===1.5);
      assert.ok(two.userData.slippy && two.userData.iceGrip===.37 && two.material.userData.iceSurface);
      const button = find(live,-8);
      player.respawn(live,true,false,{position:new V(-8,button.box.max.y+1,0),heading:new V(0,0,-1)});
      player.state='air'; player.grounded=false; player.vVel=-4;
      for (let i=0;i<90 && !button.bangUsed;i++) step(live);
      assert.ok(button.bangUsed && player.vVel>0,'a real stomp fires the switch and rebounds');
      inspect(live,0,true,'nested group activated');
      inspect(live,1,false,'loose still dormant');
      assert.equal(find(live,-5).pending,false);
      assert.equal(find(live,6).pending,true);
      live.activateCheckpoint(live.checkpoints[0],0,0,0,'silent');
      const map = next.inheritPlaytestProgress(live);
      assert.equal(map.get(one),inspect(next,0,true,'preserved after unrelated edit'));
      assert.equal(find(next,4).pending,false,'newly wired crate follows its switch');
      next.triggerBang(find(next,8));
      next.triggerBang(find(next,8));
      inspect(next,1,true,'ungrouped activated once');
      assert.equal(find(next,6).pending,false);
      next.triggerBang(find(next,-4));
      assert.equal(find(next,-30).alive,false,'green switch detonates concealed Nitro');
      next.reset(false);
      inspect(next,0,true,'checkpoint restores active group');
      inspect(next,1,false,'checkpoint restores dormant group');
      assert.equal(find(next,4).pending,false);
      assert.equal(find(next,6).pending,true);
      next.reset(true);
      inspect(next,0,false,'restart rearms group');
      inspect(next,1,false,'restart rearms loose');
      assert.equal(find(next,4).pending,true);
      assert.equal(find(next,-8).bangUsed,false);
      next.triggerBang(find(next,-4));
      inspect(next,0,false,'Nitro cannot reveal grouped platforms');
      inspect(next,1,false,'Nitro cannot reveal loose platforms');
      console.log('PASS independent ! switches, automatic crate wiring, Nitro, traction, six faces, rails, live rebuild, checkpoint and restart');
    } finally { live.dispose(); next.dispose(); }
  }
  for (const [alias,type] of Object.entries(elementAliases))
    assert.deepEqual(place(alias,1,2,3),place(type,1,2,3),alias);
  const draft = structuredClone(base), ids = {};
  const preview = new THREE.Mesh(new THREE.BoxGeometry());
  const bounds = new THREE.Box3();
  for (const [i,[type,preset]] of Object.entries(elementPresets).entries()) {
    const x = 50*(i+1);
    const {piece} = targets.placement({type,at:'pointer'},[x,3,0]);
    assert.ok(Math.abs(piece.p[1] - 3 - preset.offset)<1e-6,type+' anchor');
    assert.equal(elementType(piece),type);
    assert.deepEqual(piece,place(type,x,piece.p[1],0));
    targets.posePreview(preview,piece);
    bounds.setFromObject(preview);
    assert.ok(!bounds.isEmpty() && [...bounds.min,...bounds.max].every(Number.isFinite),type+' preview');
    if (['ladder','ropeladder','rigging'].includes(type)) assert.ok(Math.abs(bounds.min.y-3)<.1);
    const copy = structuredClone(piece);
    if (piece.s) piece.s[0] += 1;
    if (piece.vertices) piece.vertices[0] += 1;
    if (piece.pts) piece.pts[0][0] += 1;
    assert.deepEqual(copy,place(type,x,piece.p[1],0),type+' shares mutable data');
    if (type === 'gate') { ids[type]=1; continue; }
    if (type === 'comboorb') draft.secretComboGem = true;
    ids[type] = draft.components.push(copy)-1;
  }
  targets.posePreview(preview,place('platform',0,1,0));
  assert.equal(preview.geometry.type,'BoxGeometry');
  preview.geometry.dispose();
  preview.material.dispose();
  const all = load(draft);
  try {
    const live = new PlaytestTargets(all,player);
    for (const [type,i] of Object.entries(ids)) {
      const box = live.box(i);
      assert.ok(box && !box.isEmpty() && [...box.min,...box.max].every(Number.isFinite),type+' bounds');
      assert.ok(live.nearby(draft,100,elementPresets[type].label).some(c=>c.index===i),type+' search');
    }
    for (const [query,keys] of [['ladders',['ladder','ropeladder']],['ropes',['rope','ropeswing']],
        ['sticky floors',['sticky']],['loops',['loop','sideLoop','wallLoop']]]) {
      const found = live.nearby(draft,100,query).map(item => item.index);
      for (const key of keys) assert.ok(found.includes(ids[key]),query+' should find '+key);
    }
    assert.equal(all.ladders.length,3);
    assert.equal(all.ropeSwings.length,2);
    assert.equal(all.ropes.length,1);
    assert.equal(all.swimmingPools[0].depth,4);
    assert.equal(all.loopMeshes.length,3);
    for (const m of all.loopMeshes) {
      const c = draft.components[m.userData.editorIdx];
      const pos = m.geometry.getAttribute('position');
      for (const t of [0,.25,.5,.75,1]) {
        const xyz = sampleLoop({radius:c.loopRadius,offset:c.loopOffset,width:c.w,kind:c.loopKind},t*2*Math.PI,-c.w/2).point;
        assert.ok(new THREE.Vector3().fromBufferAttribute(pos,(pos.count-2)*t).distanceTo(new THREE.Vector3(...xyz))<1e-4);
      }
    }
    for (const key of ['sticky','slowFloor']) {
      const mesh = all.groundMeshes.find(m => m.userData.editorIdx === ids[key]);
      assert.equal(mesh.userData.groundSpeedLimit,draft.components[ids[key]].groundSpeedLimit);
      assert.equal(!!mesh.userData.sticky,key==='sticky');
    }
    console.log('PASS '+Object.keys(ids).length+' isolated previews, native placement, search, bounds, geometry and JSON reload');
  } finally { all.dispose(); }

  // An earlier level or an editor preview must not advance the initial
  // eyelid pose of the next carrier. Their clocks still differ in a crowd.
  const carriers = fixture(...Array.from({length:12},(_,i) =>
    ({...place('enemy',0,0,16-i*3),foe:'carrier',carry:'tnt'})));
  const faces = () => {
    const world = load(carriers);
    try {
      return world.enemies.map(e=>e.visual.joints.happyL.matrixWorld.elements[5]);
    } finally { world.dispose(); }
  };
  const initialFaces = faces();
  assert.ok(new Set(initialFaces).size>1,'carrier blinks are staggered');
  assert.deepEqual(faces(),initialFaces,'loading a course twice starts the same animation');

  // A course may have many independent goals. A rebuild must not turn
  // already collected markers back on or confuse a new marker for an old one.
  {
    const {parkCopy, setCourseGoal} = await server.ssrLoadModule('/src/editorGoals.ts');
    for (const goal of ['tokens','challenge','archive']) {
      const park = goal==='tokens', item = park ? 'wumpa' : 'crystal', height = park ? 1.2 : 0;
      const source = fixture({...place(item,2,height,0),nm:'Start'}, {...place(item,2,height,-8),nm:'Finish'},
        place('clock',6,0,5),place('comboorb',6,0,7));
      const data = park ? parkCopy(source) : source;
      if (park) {
        assert.equal(source.skatepark,undefined);
        assert.ok(source.components.some(c=>c.t==='clock'));
        assert.ok(source.components.some(c=>c.t==='comboorb'));
        assert.ok(!data.components.some(c=>c.t==='clock'||c.t==='comboorb'));
      }
      setCourseGoal(data,goal);
      const first = load(data), next = load({...data,components:[shifted,...data.components]});
      try {
        const old = first.skateCollectathon, goals = next.skateCollectathon;
        assert.equal(first.skatepark,park);
        assert.equal(old.tokens.length,2);
        assert.equal(old.exitReady,goal==='archive');
        player.respawn(first,true);
        for (let i=0;i<8;i++) step(first);
        assert.equal(old.collected,1,goal+' collects the starting marker');
        moveWorld(first,next);
        assert.equal(goals.collected,1,goal+' progress after insertion');
        assert.equal(goals.tokens[0].group.visible,false);
        assert.equal(goals.tokens[1].group.visible,true);
        next.reset(false);
        assert.equal(goals.collected,1);
        const target = goals.tokens[1];
        assert.deepEqual(goals.collect(target.box),['Finish']);
        assert.equal(goals.exitReady,true);
        next.reset(true);
        assert.equal(goals.collected,0);
        assert.equal(goals.exitReady,goal==='archive');
      } finally {first.dispose(); next.dispose();}
    }
    const gentle = load({...fixture(place('clock',5,0,0)),gentle:true});
    try {
      assert.ok(gentle.gentle && !gentle.clockPickup,'beginner rules suppress trials');
    } finally {gentle.dispose();}
    console.log('PASS park copy, independent crystals, exit locks, goal progress, checkpoint, fresh start and beginner rules');
  }
  const threats = fixture(place('grindosaurus',0,0,-12),place('colouredgem',6,0,5),
    {...place('enemy',0,0,12),foe:'carrier',carry:'tnt'},place('enemy',0,0,6));
  const shiftedThreats = {...threats,components:[shifted,...threats.components]};
  const oldThreats = load(threats), newThreats = load(shiftedThreats), defeated = load(threats);
  try {
    oldThreats.collectColouredGem(oldThreats.colouredGemPickups[0]);
    for (let i=0;i<60;i++) oldThreats.update(CONST.fixedStep);
    const spine = oldThreats.grindosauri[0];
    assert.ok(spine.position.distanceTo(spine.home)>.1);
    assert.ok(oldThreats.enemies[0].group.position.length() > 0);
    oldThreats.killEnemy(oldThreats.enemies[1]);
    const binding = newThreats.inheritPlaytestProgress(oldThreats);
    const moved = newThreats.grindosauri[0];
    assert.equal(binding.get(spine.rail.object),moved.rail.object);
    assert.deepEqual(moved.rail.points,spine.rail.points);
    assert.equal(moved.stateT,spine.stateT);
    assert.ok(newThreats.colouredGemPickups[0].collectedThisRun);
    assert.equal(newThreats.colouredGemPickups[0].group.visible,false);
    assert.deepEqual(newThreats.enemies[0].group.position,oldThreats.enemies[0].group.position);
    assert.deepEqual(newThreats.enemies[0].cargo.box,oldThreats.enemies[0].cargo.box);
    assert.equal(newThreats.enemies[1].alive,false);
    moved.defeat();
    defeated.inheritPlaytestProgress(newThreats);
    assert.equal(defeated.grindosauri[0].rail.grindable,false);
    console.log('PASS moving spines, patrols, cargo, defeated enemies and gem discoveries after reindex');
  } finally { oldThreats.dispose(); newThreats.dispose(); defeated.dispose(); }

  const padded = load({...base,startWarpPad:true});
  const plain = load({...base,startWarpPad:false});
  try {
    assert.ok(padded.startWarpPosition && padded.groundMeshes.some(mesh=>mesh.userData.startWarpPad));
    assert.equal(plain.startWarpPosition,null);
    assert.ok(!plain.groundMeshes.some(mesh=>mesh.userData.startWarpPad));
    assert.deepEqual(plain.spawnPos.toArray(),base.spawn);
    assert.ok(padded.spawnPos.y>plain.spawnPos.y);
    assert.deepEqual(padded.captureData().spawn,base.spawn);
    console.log('PASS arrival pad adds support while preserving the authored custom spawn');
  } finally { padded.dispose(); plain.dispose(); }

  const line = {...place('boardTrip',0,2,0), yaw:-90, s:[7,4,3]};
  const crossing = load(fixture(line));
  try {
    assert.equal(crossing.tumbleBoxes.length,0);
    assert.equal(crossing.checkpointTrips.length,1);
    const direction = crossing.checkpointTrips[0].forward;
    assert.ok(direction.x>.999 && Math.abs(direction.z)<.001);
    const ghost = new PlaytestTargets(crossing,player).box(2).getSize(new THREE.Vector3());
    assert.ok(ghost.x<.13 && Math.abs(ghost.z-7)<.01,'guide should match the rotated crossing plane');
    for (const [state,forward,z,expected] of [
      ['foot',true,0,false],['ride',false,0,false],['ride',true,4,false],
      ['ride',true,0,true],['air',true,0,true],
    ]) {
      player.respawn(crossing,true);
      player.prevPos.set(forward?-.5:.5,state==='air'?2:.05,z);
      player.pos.set(forward ? .5 : -.5,player.prevPos.y,z);
      player.speed=18;
      player.axisF.set(1,0,0); player.axisL.set(0,0,1);
      player.state=state==='air'?'air':'ride';
      player.freeSkate=state==='ride'; player.airFromSkate=state==='air';
      assert.equal(player.checkpointTrip(crossing),expected,state+' '+forward+' '+z);
      assert.equal(!!player.isBailing,expected);
    }
    console.log('PASS rotated trip line ejects boards on forward crossings only, including in the air');
  } finally { crossing.dispose(); }

  const mounted = load({...base,alwaysSkate:true,ledgeGrabs:false,wallPlants:false,ledgeAssist:.4});
  try {
    player.competitionMode = false;
    player.respawn(mounted,true);
    assert.ok(mounted.mountedStart && player.freeSkate,'mounted start');
    assert.ok(!mounted.ledgeGrabs && !mounted.wallPlants);
    assert.equal(mounted.ledgeAssist,.4);
    console.log('PASS authored board start and level traversal rules');
  } finally { mounted.dispose(); }

  const hunt = {
    ...fixture({...place('checkpoint',0,0,6),boards:true}),
    lostBoard:[2,0,-6],alwaysSkate:true,hugeDropBail:false,
  };
  const foot = load(hunt), rebuiltHunt = load({...hunt,components:[shifted,...hunt.components]});
  try {
    player.respawn(foot,true);
    assert.ok(!foot.mountedStart && !player.freeSkate && player.boardMountBlocked);
    assert.equal(foot.hugeDropBail,false);
    assert.equal(player.fallBails(foot),true,'ordinary drops keep the normal rules');
    player.trampolineAir = true;
    assert.equal(player.fallBails(foot),false,'authored spring route allows a long drop');
    player.trampolineAir = false;
    foot.activateCheckpoint(foot.checkpoints[0],0,0,0,'silent');
    player.respawn(foot,false);
    assert.ok(!player.freeSkate && player.boardMountBlocked,'board checkpoint cannot bypass a pickup');
    player.pos.fromArray(hunt.lostBoard);
    for(let i=0;i<3;i++) step(foot);
    assert.ok(!foot.lostBoard.waiting && !player.boardMountBlocked,'walking into the light allows mounting');
    rebuiltHunt.inheritPlaytestProgress(foot);
    assert.equal(rebuiltHunt.lostBoard.waiting,false,'unrelated edits keep the unlocked board');
    player.respawn(foot,false);
    assert.equal(player.freeSkate,true,'board checkpoint works after collecting the board');
    player.respawn(foot,true);
    assert.ok(foot.lostBoard.waiting && player.boardMountBlocked && !player.freeSkate);
    console.log('PASS board pickup, checkpoint, rebuild, fresh start and spring landing rules');
  } finally { foot.dispose(); rebuiltHunt.dispose(); }

  const trudge = load({...base,components:[place('sticky',0,-.15,0),base.components[1]]});
  try {
    player.competitionMode = false;
    player.respawn(trudge,true);
    for (let i=0;i<30;i++) step(trudge);
    assert.equal(player.groundHit?.sticky,true);
    assert.equal(player.groundHit.groundSpeedLimit,1.4);
    const start=player.pos.clone();
    for (let i=0;i<60;i++) step(trudge,{moveY:1});
    assert.ok(start.distanceTo(player.pos)>.3 && start.distanceTo(player.pos)<=60*CONST.fixedStep*1.4+.02);
    console.log('PASS actual walking speed on sticky goo');
  } finally { trudge.dispose(); }

  {
    const floor={...place('sticky',0,-.5,4),s:[12,1,18],groundSpeedLimit:2.5};
    const rungs={...place('ropeladder',0,4,.3),len:4};
    const exit={...place('platform',0,3.5,-4.8),s:[6,1,9]};
    const first=load({...base,startWarpPad:false,spawn:[0,.05,5],components:[floor,rungs,exit,{t:'gate',p:[0,4,-8]}]});
    try {
      player.respawn(first,true);
      let climbing=false,sticky=false;
      for(let i=0;i<550;i++) {
        step(first,{moveY:1});
        sticky ||= !!player.groundHit?.sticky;
        climbing ||= !!player.heldLadder;
        if (climbing && !player.heldLadder && player.grounded && player.pos.z< -1) break;
      }
      assert.ok(sticky && climbing && player.grounded && !player.heldLadder && player.pos.z< -1);
      assert.ok(Math.abs(player.pos.y-4)<.05);
      console.log('PASS sticky approach, grip a swinging ladder and walk onto its upper landing');
    } finally {first.dispose();}
  }

  const ladder = {...place('ladder',0,4,0),len:4,yaw:90};
  const course = load(fixture(ladder));
  const after = load(fixture(shifted,ladder));
  try {
    player.respawn(course,true);
    for (let i=0;i<30;i++) step(course);
    for (let i=0;i<80;i++) step(course,{moveX:-1});
    for (let i=0;i<90;i++) step(course,{moveY:1});
    assert.ok(player.heldLadder === course.ladders[0],'the walker should be climbing the fixed ladder');
    assert.equal(new PlaytestTargets(course,player).here,2);
    moveWorld(course,after);
    assert.ok(player.heldLadder === after.ladders[0]);
    assert.equal(new PlaytestTargets(after,player).here,3);
    const y=player.pos.y;
    for (let i=0;i<20;i++) step(after,{moveY:1});
    assert.ok(player.pos.y>y,'the grip should keep climbing');
    moveWorld(after,level);
    assert.equal(player.state,'air');
    assert.equal(player.heldLadder,null);
    assert.equal(player.playtestSupport(level),undefined);
    console.log('PASS mount, climb, reindex, resume and release the ladder on removal');
  } finally { course.dispose(); after.dispose(); }

  const pieces = ['ferryRope','pendulum','rope','movingRail','turningRail','sideLoop','wumpa']
    .map((type,i)=>place(type,30*(i+1),6,0));
  const a = load(fixture(...pieces)), b = load(fixture(shifted,...pieces));
  try {
    player.respawn(a,true);
    for(let i=0;i<90;i++) a.update(CONST.fixedStep);
    a.pickups[0].alive=false;
    a.ropes[0].state='sag';
    a.ropes[0].t=.75;
    const contacts = b.inheritPlaytestProgress(a);
    assert.equal(b.pickups[0].alive,false);
    assert.equal(b.ropes[0].t,.75);
    assert.equal(b.ropes[0].state,'sag');
    for (const [old,next,index] of [[a.ropeSwings[0],b.ropeSwings[0],2],[a.chainGrabs[0],b.chainGrabs[0],3]]) {
      player.beginRopeHold(a,old,1.5);
      assert.equal(new PlaytestTargets(a,player).here,index);
      player.rebindPlaytestDecks(a,b,contacts);
      assert.ok(player.ropeObj === next,'transfer actual hanging grip');
      assert.equal(new PlaytestTargets(b,player).here,index+1);
      assert.ok(old.anchor.distanceTo(next.anchor)<1e-6 && Math.abs(old.theta-next.theta)<1e-6,'preserve swing pose');
      moveWorld(b,level);
      assert.equal(player.state,'air');
      assert.equal(player.ropeObj,null);
    }
    for (const index of [4,5,6]) {
      const rail = (world,id) => index===4 ? world.ropes[0].rail : world.rails.find(r=>r.object.userData.editorIdx===id);
      const old=rail(a,index), next=rail(b,index+1);
      assert.ok(old && next);
      player.state='grind'; player.grindRail=old; player.grindT=1;
      assert.equal(new PlaytestTargets(a,player).here,index);
      player.rebindPlaytestDecks(a,b,contacts);
      assert.ok(player.grindRail===next,'transfer active rail '+index);
      assert.ok(old.points[0].distanceTo(next.points[0])<1e-6,'preserve rail pose');
      assert.equal(new PlaytestTargets(b,player).here,index+1);
      moveWorld(b,level);
      assert.notEqual(player.state,'grind');
    }
    console.log('PASS hanging ropes and chains, sag, moving and turning grinds, pickup state and removal');
  } finally { a.dispose(); b.dispose(); }

  const hidden = {...place('rail',30,5,-4),invisible:true};
  const hiddenWorld = load(fixture(hidden));
  try {
    const live = new PlaytestTargets(hiddenWorld,player);
    const rail=hiddenWorld.rails.find(r=>r.object.userData.editorIdx===2);
    assert.ok(rail && !rail.object.getObjectByProperty('isMesh',true));
    const box=live.box(2);
    assert.ok(box && rail.points.every(p => box.containsPoint(p)));
    assert.equal(live.nearby(fixture(hidden),10,'rail')[0].index,2);
    player.respawn(hiddenWorld,true);
    player.state='grind'; player.grindRail=rail;
    assert.equal(live.here,2);
    moveWorld(hiddenWorld,level);
    assert.notEqual(player.state,'grind');
    console.log('PASS invisible grind line bounds, search and contact ownership');
  } finally { hiddenWorld.dispose(); }

  {
    const block = targets.placement({type:'raisedStep',at:'pointer'},[0,0,0]).piece;
    assert.equal(block.p[1],block.s[1]/2);
    for (const invalid of [{stepDepth:-1},{stepDepth:'1'},{crawlUnder:true},{yaw:45},{t:'wall'},{s:[6,.25,5]}])
      assert.equal(parseCustomLevelJson(JSON.stringify(fixture({...block,...invalid}))),null);
    const { platformGuide } = await server.ssrLoadModule('/src/editorPlatformGuide.ts');
    const guide = platformGuide(block);
    guide.geometry.computeBoundingBox();
    assert.equal(guide.geometry.boundingBox.min.y,-block.stepDepth);
    guide.geometry.dispose(); guide.material.dispose();
    const data = fixture(block), world = load(data);
    try {
      const bounds = () => world.walls.find(b => world.wallSupport(b)?.stepDepth !== undefined);
      assert.equal(bounds().min.y,-block.stepDepth);
      assert.ok(Math.abs(bounds().max.y-(block.s[1]-.2))<1e-6);
      player.respawn(world,true,false,{position:new THREE.Vector3(0,block.s[1]+1,0),heading:new THREE.Vector3(0,0,-1)});
      for(let i=0;i<60;i++) step(world);
      assert.ok(player.grounded && Math.abs(player.pos.y-block.s[1])<.01);
      const live = new PlaytestTargets(world,player);
      assert.ok(live.fields(2).includes('stepDepth'));
      block.stepDepth = .5;
      block.yaw = 90;
      assert.ok(live.apply(data,2));
      assert.ok(Math.abs(bounds().min.y+.5)<1e-6);
      assert.equal(bounds().max.x,block.s[2]/2);
      assert.equal(bounds().max.z,block.s[0]/2);
      assert.equal(world.captureData().components[2].stepDepth,.5);
      console.log('PASS raised step landing, foundation, yaw, guide, live edits and import safeguards');
    } finally {world.dispose();}
  }

  const cover = targets.placement({type:'crawlRoof',at:'pointer'},[0,0,0]).piece;
  for (const block of [cover,{...cover,p:[0,2,0],s:[8,.6,5]}]) {
    const roof = load({...fixture(block),spawn:[0,.1,4]});
    try {
      assert.equal(roof.crawlRoofs.length,1);
      player.respawn(roof,true);
      for(let i=0;i<60;i++) step(roof,{moveY:1});
      assert.ok(player.pos.z > 2.5,'an upright player must stop against the roof');
      player.respawn(roof,true);
      for(let i=0;i<15;i++) step(roof,{grabHeld:true});
      for(let i=0;i<200 && player.pos.z>1;i++) step(roof,{moveY:1,grabHeld:true});
      assert.ok(player.pos.z < 2 && player.crawling,'a crawling player must fit through the opening');
      for(let i=0;i<5;i++) step(roof);
      assert.ok(player.crawling,'releasing crouch must not stand up inside a roof');
      const top = block.p[1]+block.s[1]/2;
      player.respawn(roof,true,false,{position:new THREE.Vector3(0,top+1,0),heading:new THREE.Vector3(0,0,-1)});
      for(let i=0;i<60;i++) step(roof);
      assert.ok(player.grounded && Math.abs(player.pos.y-top)<.01,'the roof must also work as a landing');
    } finally { roof.dispose(); }
  }
  console.log('PASS thick and thin crawl roofs, standing collision, safe button release and landing on top');

  // A fall onto the authored sheet must resolve through the normal rider,
  // including the distinction between burns, drowning and a safe return.
  for (const type of ['deathFloor','deepWater','lava','returnFloor']) {
    const solid = type === 'returnFloor' || type === 'deathFloor';
    const hazard = targets.placement({type, at:'pointer'},[0,0,0]).piece;
    if (solid) assert.ok(hazard.p[1]>0 && hazard.p[1]<.1);
    if (type === 'returnFloor') Object.assign(hazard,{to:[9,0,0],exitYaw:90});
    const room = load({...base,spawn:[9,.05,0],components:solid ? [...structuredClone(base.components),hazard] :
      [hazard,base.components[1],{t:'platform',p:[9,-.5,0],s:[4,1,8]}]});
    const original = player.die;
    let cause;
    try {
      player.respawn(room,true,false,{position:new THREE.Vector3(0,2,0),heading:new THREE.Vector3(0,0,-1)});
      player.die = function(kind = 'contact', ...args) {
        cause ??= kind;
        return original.call(this,kind,...args);
      };
      const deaths = player.totalDeaths;
      for (let i=0; i<120 && !cause && player.pos.x<8; i++) step(room);
      if (type === 'returnFloor') {
        assert.equal(cause,undefined);
        assert.equal(player.totalDeaths,deaths);
        assert.ok(Math.abs(player.pos.x-9)<.1 && player.axisF.x>.99,'named recovery position and heading');
      } else {
        assert.equal(cause,type === 'deepWater' ? 'water' : 'contact',type);
        if (type !== 'deathFloor') {
          assert.equal(room.lethalWaterSurfaceAt(0,0),0);
          assert.equal(room.lethalWaterBurns,type === 'lava');
          assert.equal(room.lethalWaterSurfaceAt(7,0),null);
        }
      }
    } finally { player.die = original; room.dispose(); }
  }
  console.log('PASS deadly ground, lava, drowning and return to the chosen safe landing');

  const pane = {...place('glass',0,0,0),yaw:45};
  const sign = place('breakableSign',0,0,-5);
  const panels = load(fixture(pane,sign)), freshPanels = load(fixture(shifted,pane,sign));
  try {
    const scene = panels.breakableScenery;
    const v = (x,z) => new THREE.Vector3(x,1,z);
    const touch = (from,to) => scene.touch(new THREE.Box3().setFromCenterAndSize(to,v(.25,.25)),from,to);
    touch(v(1.8,4),v(1.8,.75));
    assert.equal(scene.brokenCount,0,'an empty corner of a rotated pane must stay clear');
    touch(v(1.8,.75),v(1.8,-4));
    assert.equal(scene.brokenCount,1);
    assert.ok(scene.fragmentCount>0);
    touch(v(0,-8),v(0,-4));
    assert.equal(scene.brokenCount,2,'the sign also breaks from behind');
    freshPanels.inheritPlaytestProgress(panels);
    assert.equal(freshPanels.breakableScenery.brokenCount,2);
    for (const item of freshPanels.breakableScenery.objects)
      assert.ok(item.members.every(m => !m.mesh.visible));
    freshPanels.breakableScenery.reset(true);
    assert.equal(freshPanels.breakableScenery.brokenCount,0);
    player.respawn(freshPanels,true,false,{position:new THREE.Vector3(0,.05,4),heading:new THREE.Vector3(0,0,-1)});
    for(let i=0; i<200 && player.pos.z>-7; i++) step(freshPanels,{moveY:1});
    assert.ok(player.pos.z<-5 && freshPanels.breakableScenery.brokenCount===2,'run straight through both obstacles');
    console.log('PASS swept glass and sign contacts, rotated near-miss, reindexing and fresh start');
  } finally { panels.dispose(); freshPanels.dispose(); }

  const slope = place('slopedWall',0,0,5);
  slope.wallHeights = [0,4];
  const wedge = load(fixture(slope));
  try {
    const box = wedge.walls.find(b => wedge.wallSupport(b)?.t === 'wallpath');
    const path = wedge.wallPathForBox(box);
    const ray = new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(0,-1,0));
    for (let i=1;i<20;i++) {
      const sample = wedge.wallPathSample(path,path.length*i/20);
      ray.ray.origin.set(sample.x,7,sample.z);
      const hit = ray.intersectObjects(wedge.groundMeshes,false)[0];
      assert.ok(Math.abs(hit.point.y-4*i/20)<.002 && Math.abs(hit.point.y-sample.height)<.002,'native cap follows the visible taper');
    }
    for (const sign of [-1,1]) {
      player.respawn(wedge,true,false,{position:new THREE.Vector3(sign*3,.03,-3),heading:new THREE.Vector3(0,0,-1)});
      for(let i=0;i<45;i++) step(wedge,{moveX:-sign});
      assert.ok(player.pos.x*sign>=1+player.hitboxHalf.x-.03 && player.pos.x*sign<2,'both sides of the wedge block');
    }
    console.log('PASS triangular wall ramp, tapered walkable cap and both side contacts');
  } finally { wedge.dispose(); }

  const pool = load({...base,spawn:[0,.5,0],components:[place('water',0,0,0),base.components[1]]});
  try {
    player.respawn(pool,true);
    for(let i=0;i<60;i++) step(pool);
    assert.equal(player.state,'swim');
    for(let i=0;i<45;i++) step(pool,{moveX:1});
    assert.ok(player.pos.x>.5 && player.state==='swim','the water must support real swimming');
    console.log('PASS water entry and swimming');
  } finally { pool.dispose(); }

  const water = place('tidalPool',0,0,0);
  const raft = {...place('crate',0,0,0),drift:{pool:water.tide.id,stops:[[3,0]]}};
  const tide = load(fixture(water,raft)), tideNext = load(fixture(shifted,water,raft));
  try {
    const surface = tide.swimmingPools[0];
    const lowWater = surface.bounds.max.y;
    tide.update(CONST.fixedStep);
    assert.equal(surface.bounds.max.y, lowWater, 'tide waits for the rider to approach');
    player.respawn(tide,true);
    for(let i=0;i<Math.round((water.tide.low+water.tide.travel*.5)/CONST.fixedStep);i++) tide.update(CONST.fixedStep);
    assert.ok(Math.abs(surface.bounds.max.y-lowWater-water.tide.rise/2)<.02,'mid-rise waterline');
    const floating = tide.crates[0];
    assert.ok(floating.afloat && floating.box.min.y > 0);
    const floatingTargets = new PlaytestTargets(tide,player);
    assert.equal(floatingTargets.canChangeCrate(3,true),true);
    assert.equal(floatingTargets.canChangeCrate(3),false);
    assert.ok(floatingTargets.box(3).containsPoint(floating.mesh.position));
    tideNext.inheritPlaytestProgress(tide);
    tideNext.playerPos.copy(player.pos);
    assert.ok(Math.abs(tideNext.swimmingPools[0].bounds.max.y-surface.bounds.max.y)<1e-6);
    const box = tideNext.crates[0];
    assert.ok(floating.mesh.position.distanceTo(box.mesh.position)<1e-6);
    const {low,high,travel} = water.tide;
    for (const [duration,x] of [[high+1.5*travel+.1,3],[low+high+2*travel,0]]) {
      for (let i=0;i<Math.round(duration/CONST.fixedStep);i++) tideNext.update(CONST.fixedStep);
      assert.ok(!box.afloat && Math.abs(box.mesh.position.x-x)<1e-5 && Math.abs(box.box.min.y)<1e-5,
        'drift ends at the dry stop with the collision box attached');
    }
    console.log('PASS floating crate crossings, tidal waterline height and clock after structural edit');
  } finally { tide.dispose(); tideNext.dispose(); }

  const span = place('suspensionBridge',0,-.2,0);
  const overGap = (...extra) => load({...base,spawn:[0,.2,0],components:[...extra,span,base.components[1]]});
  const bridge = overGap(), rebuilt = overGap(shifted);
  try {
    player.respawn(bridge,true);
    for(let i=0;i<90;i++) step(bridge);
    assert.equal(bridge.ropeBridges.diagnostics.decks,1);
    assert.ok(player.grounded && player.pos.y<-.05,'the walking surface must respond to weight');
    assert.equal(new PlaytestTargets(bridge,player).here,0);
    const y=player.pos.y;
    moveWorld(bridge,rebuilt);
    assert.equal(new PlaytestTargets(rebuilt,player).here,1);
    step(rebuilt);
    assert.ok(player.grounded && Math.abs(y-player.pos.y)<.05,'suspended boards must not spring upright during rebuild');
    console.log('PASS suspended bridge load, contact and reindex');
  } finally { bridge.dispose(); rebuilt.dispose(); }

  for (const type of ['halfpipe','sidePipe','liftPipe']) {
    const piece = place(type,0,type === 'liftPipe' ? 2 : 0,0);
    const course = (...extra) => load({...base,spawn:[0,piece.p[1]+.04,0],
      components:[...extra,piece,base.components[1],...(piece.sideOn?[place('sideZone',0,0,0)]:[])]});
    const first = course(), next = course(shifted), back = course();
    try {
      player.respawn(first,true);
      for (let i=0;i<24;i++) step(first);
      const old = first.halfpipes[0], pipe = next.halfpipes[0];
      assert.ok(old && player.grounded && player.groundHit?.halfpipe===old,type+' floor');
      assert.equal(new PlaytestTargets(first,player).here,0);
      moveWorld(first,next);
      assert.ok(player.groundHit?.halfpipe===pipe,type+' transferred floor');
      assert.equal(new PlaytestTargets(next,player).here,1);
      assert.equal(pipe.baseY,old.baseY);
      if (type==='liftPipe') {
        const start=player.pos.y;
        for (let i=0;i<15;i++) step(next);
        assert.ok(player.grounded && player.pos.y>start+.1,'the resumed pipe must still carry');
      }
      player.freeSkate=player.skateOn=true;
      player.enterLipStall(pipe);
      const y=player.pos.y;
      moveWorld(next,back);
      assert.ok(player.lipPipe===back.halfpipes[0] && player.lipStallT>0);
      assert.equal(player.pos.y,y);
      assert.equal(new PlaytestTargets(back,player).here,0);
      moveWorld(back,level);
      assert.ok(!player.lipPipe && !player.lipStallT && !player.grounded);
      assert.equal(player.playtestSupport(level),undefined);
      console.log('PASS '+type+' contact, lip stall, reindex and release');
    } finally { first.dispose(); next.dispose(); back.dispose(); }
  }

  const ledge = place('liftPipe',0,2,0);
  const ledges = (...extra) => load({...base,spawn:[0,2,0],components:[...extra,ledge,base.components[1],place('sideZone',0,0,0)]});
  const perch = ledges(), perchNext = ledges(shifted);
  try {
    player.respawn(perch,true);
    const deck = perch.halfpipes[0].decks[0];
    assert.ok(deck);
    deck.getWorldPosition(player.pos);
    player.pos.y+=.05;
    player.state='ride';
    player.freeSkate=player.skateOn=player.grounded=true;
    player.groundHit=player.queryGround(perch,0,0,player.pos.y+.1);
    assert.ok(player.groundHit?.mesh===deck,'contact on the deck behind coping');
    player.dropInDeck=player.deckContact(perch);
    assert.ok(player.dropInDeck?.pipe===perch.halfpipes[0]);
    moveWorld(perch,perchNext);
    assert.equal(new PlaytestTargets(perchNext,player).here,1);
    assert.ok(player.dropInDeck?.pipe===perchNext.halfpipes[0]);
    assert.ok(player.groundHit?.mesh===perchNext.halfpipes[0].decks[0]);
    console.log('PASS lifting deck and drop-in target after reindex');
  } finally { perch.dispose(); perchNext.dispose(); }

  for (const type of ['loop','sideLoop','wallLoop']) {
    const side = type==='sideLoop';
    const wall = type==='wallLoop', shape = place(type,0,0,0);
    const input = side ? {moveX:1} : {moveY:1};
    // Start from rest on a real approach. The pad is proud of the
    // entrance by 5.5 cm so contact with it wins the ground query.
    const data = {...fixture(), startWarpPad:false, alwaysSkate:true,
      spawn:side ? [-16,.06,0] : [0,.06,16],
      components:[
        {t:'platform',p:side?[-10,-.5,0]:[0,-.5,10],s:side?[20,1,6]:[6,1,20]},
        {...place('speedpad',side?-7:0,.055,side?0:7),yaw:side?-90:0},
        shape,
        {t:'platform',p:side?[17,-.5,shape.loopOffset]:wall?[0,shape.loopOffset-.5,-17]:[shape.loopOffset,-.5,-17],
          s:side?[36,1,5]:[6,1,36]},
        ...(side?[place('sideZone',0,0,shape.loopOffset/2)]:[]),
        {t:'gate',p:side?[30,0,shape.loopOffset]:wall?[0,shape.loopOffset,-30]:[shape.loopOffset,0,-30]}
      ]};
    const first=load(data),next=load({...data,components:[shifted,...data.components]});
    try {
      player.respawn(first,true);
      for (let i=0;i<300 && player.loopStatus.progress<.2;i++) step(first,input);
      assert.ok(player.loopRide?.mesh===first.loopMeshes[0]);
      assert.equal(!!player.loopRide.side,side);
      const angle=player.loopRide.angle;
      moveWorld(first,next);
      assert.equal(player.loopRide?.angle,angle);
      assert.ok(player.loopRide?.mesh===next.loopMeshes[0]);
      assert.equal(new PlaytestTargets(next,player).here,3);
      let maxAngle=angle;
      for(let i=0;i<300 && player.loopRide;i++) {
        step(next,input);
        maxAngle=Math.max(maxAngle,player.loopRide?.angle??0);
      }
      assert.ok(maxAngle>5.9 && !player.loopRide,type+' should finish riding the rebuilt loop');
      for (let i=0;i<10;i++) step(next,input);
      assert.equal(player.loopStatus.completed,1);
      assert.ok(player.grounded && !player.isBailing,'ride onto the offset exit');
      assert.ok((side ? player.pos.x : -player.pos.z)>3);
      assert.ok(Math.abs(player.pos.y - (wall ? shape.loopOffset : 0))<.1);
      console.log('PASS '+type+' speed pad approach, live rebind, full turn and landing');
    } finally { first.dispose(); next.dispose(); }
  }
  {
    const { platformGuide } = await server.ssrLoadModule('/src/editorPlatformGuide.ts');
    player.competitionMode = false;
    for (const yaw of [0,45,90]) for (const width of [undefined,4,8]) {
      const gate = { ...place('gate',0,0,0), invisible:true, w:width, yaw };
      const world = load({...base,components:[base.components[0],gate]});
      const guide = platformGuide(gate);
      try {
        guide.geometry.computeBoundingBox();
        for (const bound of ['min','max'])
          assert.ok(world.finishGlow[bound].distanceTo(guide.geometry.boundingBox[bound])<1e-5,'goal guide matches the game');
        if (width) {
          for (const [x,z,inside] of [[width/2-.05,0,true],[width/2+.5,0,false],[0,.35,true],[0,1.2,false]]) {
            const pos = new THREE.Vector3(x,1,z).applyAxisAngle(new THREE.Vector3(0,1,0),yaw*Math.PI/180);
            const box = new THREE.Box3().setFromCenterAndSize(pos,new THREE.Vector3(.1,.1,.1));
            assert.equal(world.intersectsFinishGlow(box),inside,'doorway at '+yaw+' should follow its local axes');
          }
        }
        const across = new THREE.Vector3(3,.02,0).applyAxisAngle(new THREE.Vector3(0,1,0),yaw*Math.PI/180);
        player.respawn(world,true,false,{position:across,heading:new THREE.Vector3(0,0,-1)});
        for(let i=0;i<4 && player.state!=='finished';i++) step(world);
        assert.equal(player.state==='finished',width===8,'finish from the flank, yaw '+yaw+' width '+width);
      } finally {guide.geometry.dispose();guide.material.dispose();world.dispose();}
    }
    console.log('PASS hidden pads and doorway finishes, trigger widths, turns and guide bounds');
  }
}, { levelEntry: entry(base) });
