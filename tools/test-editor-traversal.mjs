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
  const { parseCustomLevelJson } = await server.ssrLoadModule('/src/level.ts');
  const { sampleLoop } = await server.ssrLoadModule('/src/loopRide.ts');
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
  const tide = load(fixture(water)), tideNext = load(fixture(shifted,water));
  try {
    const surface = tide.swimmingPools[0];
    for(let i=0;i<Math.round((water.tide.low+water.tide.travel*.5)/CONST.fixedStep);i++) tide.update(CONST.fixedStep);
    assert.ok(surface.bounds.max.y>0 && surface.bounds.max.y<water.tide.rise,'active waterline should rise');
    tideNext.inheritPlaytestProgress(tide);
    assert.ok(Math.abs(tideNext.swimmingPools[0].bounds.max.y-surface.bounds.max.y)<1e-6);
    console.log('PASS tidal waterline height and clock after structural edit');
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
    const shape = place(type,0,.02,0);
    const extras = side ? [place('sideZone',0,0,shape.loopOffset/2)] : [];
    const first = load(fixture(shape,...extras)), next = load(fixture(shifted,shape,...extras));
    try {
      first.update(0);
      player.respawn(first,true);
      player.pos.set(0,.02,0);
      player.axisF.set(side?1:0,0,side?0:-1);
      player.speed=55;
      player.state='ride';
      player.freeSkate=player.skateOn=player.grounded=true;
      const steer=makeInput({jumpHeld:true});
      for (let i=0;i<5;i++) assert.ok(player.stepLoopRide(CONST.fixedStep,steer,first),type+' entry');
      assert.ok(player.loopRide?.mesh===first.loopMeshes[0]);
      assert.equal(!!player.loopRide.side,side);
      const angle=player.loopRide.angle;
      moveWorld(first,next);
      assert.equal(player.loopRide?.angle,angle);
      assert.ok(player.loopRide?.mesh===next.loopMeshes[0]);
      assert.equal(new PlaytestTargets(next,player).here,3);
      let maxAngle=angle;
      for(let i=0;i<300 && player.loopRide;i++) {
        player.stepLoopRide(CONST.fixedStep,steer,next);
        maxAngle=Math.max(maxAngle,player.loopRide?.angle??0);
      }
      assert.ok(maxAngle>5.9 && !player.loopRide,type+' should finish riding the rebuilt loop');
      console.log('PASS '+type+' board entry, live rebind and full turn');
    } finally { first.dispose(); next.dispose(); }
  }
}, { levelEntry: entry(base) });
