// Real palette -> native level -> live edits -> export/reload, with no campaign dependency.
import assert from 'node:assert/strict';
import { withSkateRuntime, makeInput } from './jungle-cup-harness.mjs';

const base = { v: 1, name: 'Deck lab', spawn: [0, .05, 0], killY: -60, components: [
  { t: 'platform', p: [0, -.5, 0], s: [10, 1, 10] }, { t: 'gate', p: [0, 0, -40] },
] };
const entry = data => ({ id: '__deck_lab', name: data.name, data });
await withSkateRuntime(async ({ server, THREE, Level, player, level, CONST }) => {
  const { PlaytestTargets } = await server.ssrLoadModule('/src/editorPlaytest.ts');
  const { platformPresets, placementOffset, mechanismOffset } = await server.ssrLoadModule('/src/editorPlatforms.ts');
  const { parseCustomLevelJson, setEditorBuild } = await server.ssrLoadModule('/src/level.ts');
  const test = new PlaytestTargets(level, player);
  const V = THREE.Vector3;
  const close = (a, b, message) => assert.ok(Math.abs(a - b) < .0001, message + ': ' + a + ' vs ' + b);
  const data = structuredClone(base), ids = {};
  const add = (name, c) => {
    ids[name] = data.components.length;
    data.components.push(c);
  };
  for (const [i, type] of Object.keys(platformPresets).entries()) {
    const x = (i + 1) * 20;
    const { piece } = test.placement({ type, at: 'pointer' }, [x, 5, 0]);
    close(piece.p[1], 5 + placementOffset(type), type + ' floor anchor');
    const preview = new THREE.Mesh(new THREE.BoxGeometry());
    test.posePreview(preview, piece);
    const low = new THREE.Box3().setFromObject(preview).min.y - (piece.axis === 'y' ? piece.amp : 0);
    if (type !== 'ramp') close(low, 5, type + ' lowest pose on marked floor');
    const copy = test.placement({ type, x, y: 5, z: 0 }).piece;
    if (piece.s) piece.s[0] += 1;
    assert.deepEqual(copy, test.placement({ type, x, y: 5, z: 0 }).piece, 'isolated preset');
    add(type, copy);
    preview.geometry.dispose(); preview.material.dispose();
  }
  for (const [axis, expected] of [['x', 2],['y', 4],['z', 3]]) {
    const moving = {t:'mover',axis,orbit:[2,3],amp:4,s:[6,.8,6]};
    close(mechanismOffset(moving),expected+.8,'lowest orbit pose on '+axis);
  }
  const pts = [[-3, -2], [3, -2], [3, 2], [-3, 2]];
  add('polygon', { t: 'platform', p: [-20, 5, 0], pts, s: [6, 2, 4] });
  add('polyWall', { t: 'wall', p: [-40, 5, 0], pts, s: [6, 2, 4] });
  add('slant', { t: 'wall', p: [-60, 5, 0], s: [8, 4, .15], yaw: 39, invisible: true });
  add('ceiling', { t: 'platform', p: [-80, 5, 0], s: [7, 4, 7], yaw: 26 });
  add('path', { t: 'wallpath', p: [-100, 5, 0], pts: [[-4,0],[4,0]], rise: 2, w: 1.2, walkableTop: true });
  add('thin', { t: 'platform', p: [-120, 5, 0], s: [7, .1, 7] });
  add('thinBoost', { t: 'speedpad', p: [-140, 5, 0], s: [6, .08, 3] });
  add('slopedBounce', { t: 'trampoline', p: [-160, 5, 0], s: [4, .4, 6], yaw: -36 });
  add('backing', { t: 'wall', p: [-180, 5, 0], s: [8, 4, 1], invisible: true, fullWallContact: true });
  add('masonry', { t: 'platform', p: [-200, 5, 0], s: [8, 4, 5], invisible: true, fullWallContact: true, stepDepth: 1 });
  add('guide', { t: 'wall', p: [-220, 5, 0], s: [8, 4, 1], containment: true });
  const reload = d => {
    const parsed = parseCustomLevelJson(JSON.stringify(d));
    assert.ok(parsed, 'import rejected');
    return new Level(new THREE.Scene(), entry(parsed));
  };
  for (const bad of [
    { t: 'wall', fullWallContact: true }, {t:'wall',invisible:true,fullWallContact:1},
    { t: 'rail', invisible: true, fullWallContact: true },
    { t: 'wall', walkableTop: 1 }, { t: 'platform', walkableTop: true },
    { t: 'mover', pathYaw: '30' }, { t: 'wall', pathYaw: 30 },
  ]) {
    const invalid = structuredClone(base);
    invalid.components.push({ ...bad, p: [0, 0, -8] });
    assert.equal(parseCustomLevelJson(JSON.stringify(invalid)), null, 'invalid field ' + JSON.stringify(bad));
  }
  const l = reload(data);
  try {
    const draft = l.captureData(), live = new PlaytestTargets(l, player);
    const component = key => draft.components[ids[key]];
    const native = key => l.pickRoot.children.find(o => o.userData.editorIdx === ids[key]);
    const down = (x, z = 0) => l.raycastGround(new THREE.Raycaster(new V(x, 16, z), new V(0,-1,0), 0, 20))[0]?.point.y;
    const sides = (mesh, active = true) => {
      mesh.updateWorldMatrix(true, false);
      mesh.geometry.computeBoundingBox();
      const box = mesh.geometry.boundingBox;
      for (const axis of ['x','z']) for (const dir of [-1,1]) {
        const rim = dir > 0 ? box.max[axis] : box.min[axis];
        const point = box.getCenter(new V());
        point.y = box.max.y - 1;
        point[axis] = rim + 1.8 * dir;
        const from = mesh.localToWorld(point.clone());
        point[axis] = rim - dir;
        const to = mesh.localToWorld(point.clone());
        const hit = l.meshSideCollisions.resolve(from, to, { x: .42, y: .8, z: .36 }, new V());
        assert.equal(hit, active, [mesh.name, mesh.userData.editorIdx, axis, dir].join(' '));
        if (active) assert.ok((mesh.worldToLocal(to)[axis] - rim) * dir > .25, 'penetrated ' + mesh.name);
      }
    };
    const at = time => { l.time = time; l.update(0); l.prepareWorldSolids(); l.meshSideCollisions.resetMotion(); };
    // Keep the current support across renumbering, then remove exactly
    // that support. Neither a stale array slot nor an old rail may carry us.
    const reindex = (key, mesh, state) => {
      const altered = structuredClone(draft);
      const other = structuredClone(component(key));
      other.p[0] += 1000;
      altered.components.unshift(other);
      const shifted = reload(altered);
      try {
        const decks = shifted.inheritPlaytestProgress(l);
        player.rebindPlaytestDecks(l, shifted, decks);
        const now = decks.get(mesh) ?? shifted.groundMeshes.find(m => m.userData.editorIdx === ids[key]+1);
        assert.equal(now?.userData.editorIdx,ids[key]+1,'owner index after insertion');
        assert.equal(player.state,state);
        if (state === 'hang') assert.equal(player.ledgeMoverId,now.userData.moverId);
        else assert.equal(player.playtestSupport(shifted),now,key+' support after insertion');
        altered.components.splice(ids[key]+1,1);
        const removed = reload(altered);
        try {
          player.rebindPlaytestDecks(shifted,removed,removed.inheritPlaytestProgress(shifted));
          if (state === 'hang' || state === 'grind') assert.equal(player.state,'air','deleted '+state+' support');
          else {
            assert.equal(player.playtestSupport(removed),undefined,'deleted surface must release immediately');
            player.step(CONST.fixedStep,makeInput(),removed);
            assert.equal(player.grounded,false,'deleted floor');
          }
        } finally { removed.dispose(); }
      } finally { shifted.dispose(); }
    };
    at(1.5);
    for (const key of ['mover','lift','pickupLift','fireLift','fireFerry','orbit','turntable','movingWall','phasepad','crumble','conveyor','polygon','polyWall','slant','ceiling','thin','thinBoost','slopedBounce'])
      sides(native(key));
    const slot = l.slotSteps[0];
    sides(slot.mesh);
    close(down(-20), 6, 'drawn cap');
    close(down(-40), 7, 'drawn wall');
    close(down(-100), 7, 'wall path');
    close(down(component('wall').p[0]), 9, 'box wall');
    assert.equal(down(-60), undefined, 'invisible barrier is not ground');
    close(l.deckCeiling(new V(-80, 2, 0), 1.9, 2), 3, 'deep underside');
    close(l.deckCeiling(new V(-120, 4, 0), 3.9, 2), 4.95, 'thin underside');
    const phase = native('phasepad'), x = component('phasepad').p[0];
    at(2.5);
    sides(phase, false);
    assert.equal(down(x), undefined);
    assert.equal(l.deckCeiling(new V(x,4,0), 3.9, 2), Infinity);
    assert.equal(down(component('slotstep').p[0], -3), undefined, 'no collision behind slot');
    close(down(component('slotstep').p[0], -1), 5, 'extended lip');
    at(3.5);
    sides(slot.mesh, false);
    l.touchCrumble(0);
    l.update(1);
    sides(native('crumble'), false);
    assert.equal(down(component('crumble').p[0]), undefined);
    // Run the player's normal air controller into each face. A ledge
    // catch deliberately brings the body closer than free movement does,
    // but it must still keep the rider on the approach side of the rim.
    player.competitionMode = false;
    for (const key of ['backing','masonry','invisibleWall']) {
      const support = native(key);
      const b = l.walls.find(box => box.containsPoint(support.position));
      assert.ok(b, key);
      assert.equal(support.visible,false);
      assert.equal(l.wallPlantSurface(b),key !== 'invisibleWall');
      assert.equal(l.isInvisibleWall(b),key === 'invisibleWall');
    }
    const guide = component('guide');
    guide.p[0] -= 4;
    assert.ok(live.apply(draft,ids.guide));
    const stop = l.walls.find(b => b.containsPoint(native('guide').position));
    assert.ok(stop && !l.wallRideSurface(stop),'live transforms preserve wallride restrictions');
    const barriers = ['wall', 'invisibleWall', 'backing', 'masonry', 'guide', 'movingWall', 'slant', 'thin', 'polyWall', 'polygon',
      'phasepad', 'conveyor', 'slotstep', 'mover', 'turntable', 'crumble', 'trampoline', 'speedpad',
      'thinBoost', 'slopedBounce'];
    for (const key of barriers) {
      const mesh = key === 'slotstep' ? slot.mesh : native(key);
      for (const axis of ['x','z']) for (const dir of [-1,1]) {
        player.respawn(l,true);
        at(1.5); at(1.5);
        mesh.updateWorldMatrix(true, false);
        mesh.geometry.computeBoundingBox();
        const box = mesh.geometry.boundingBox;
        const rim = box.getCenter(new V());
        rim[axis] = dir > 0 ? box.max[axis] : box.min[axis];
        rim.y = box.max.y - 1.1;
        mesh.localToWorld(rim);
        const normal = new V(); normal[axis] = dir;
        normal.transformDirection(mesh.matrixWorld);
        player.pos.copy(rim).addScaledVector(normal, .68);
        player.prevPos.copy(player.pos);
        player.state = 'air'; player.grounded = false;
        player.freeSkate = player.airFromSkate = false;
        player.vVel = 4; player.speed = 6;
        player.walkVelocity.copy(normal).multiplyScalar(-6);
        player.axisF.set(0,0,-1); player.axisL.set(1,0,0);
        const input = makeInput({moveX:-normal.x,moveY:normal.z});
        const reach = Math.hypot(normal.x * player.hitboxHalf.x, normal.z * player.hitboxHalf.z);
        const label = [key,axis,dir].join(' ');
        let closest = Infinity;
        for (let frame = 0; frame < 9; frame++) {
          player.step(CONST.fixedStep,input,l);
          const distance = player.pos.clone().sub(rim).dot(normal);
          closest = Math.min(closest, distance);
          assert.ok(distance >= (player.state === 'hang' ? .1 : reach - .04), label + ' crossed face at ' + frame + ', clearance ' + distance);
        }
        assert.ok(closest < .65, label + ' never approached the side');
        if (key === 'mover' && axis === 'x' && dir === 1) reindex(key,mesh,'hang');
        if (key === 'phasepad' || (key === 'slotstep' && axis === 'z' && dir === -1)) {
          assert.equal(player.state,'hang',label + ' did not catch');
          at(3.5);
          player.step(CONST.fixedStep,makeInput(),l);
          assert.equal(player.state,'air',label + ' hung from absent ground');
          assert.ok(player.pos.clone().sub(rim).dot(normal) > 0, label + ' released on wrong side');
        }
      }
    }
    console.log('PASS player approaching ' + barriers.length*4 + ' faces of native decks and barriers');
    const wall = l.walls.find(box=>l.wallSupport(box)?.t === 'wallpath' &&
      l.wallSupport(box).p[0] === component('wallpath').p[0]);
    const path = l.wallPathForBox(wall);
    assert.ok(path && !path.closed);
    // On the inside of a bend two faces can touch at once. Measure
    // clearance from the rendered bevel, not an extended straight segment.
    const wallMesh = native('wallpath');
    wallMesh.updateWorldMatrix(true, false);
    const geometry = wallMesh.geometry, idx = geometry.index;
    const vertex = i => new V().fromBufferAttribute(geometry.attributes.position, idx ? idx.getX(i) : i)
      .applyMatrix4(wallMesh.matrixWorld);
    const triangles = Array.from({length:(idx?.count ?? geometry.attributes.position.count) / 3},
      (_,i) => new THREE.Triangle(vertex(3*i), vertex(3*i+1), vertex(3*i+2)));
    const probe = new V(), contact = new V();
    let probes = 0;
    const approach = (p,n,offset) => {
      const face = new V(p.x,p.y+1,p.z).addScaledVector(n,offset);
      player.respawn(l,true);
      player.pos.copy(face).addScaledVector(n,.8);
      player.prevPos.copy(player.pos);
      player.state='air'; player.grounded=false; player.freeSkate=player.airFromSkate=false;
      player.vVel=0; player.speed=6; player.walkVelocity.copy(n).multiplyScalar(-6);
      player.axisF.set(0,0,-1); player.axisL.set(1,0,0);
      const input=makeInput({moveX:-n.x,moveY:n.z});
      let min = Infinity;
      for (let i=0; i<10; i++) {
        player.step(CONST.fixedStep,input,l);
        probe.copy(player.pos);
        probe.y += player.hitboxHalf.y;
        for (const t of triangles) min = Math.min(min, t.closestPointToPoint(probe,contact).distanceTo(probe));
      }
      assert.ok(min >= player.hitboxHalf.x - .001 && min < player.hitboxHalf.x + .04,
        'curved wall clearance at ' + p.s + ' got ' + min);
      probes++;
    };
    for (let i=1; i<100; i++) {
      const p=l.wallPathSample(path,path.length*i/100);
      close(down(p.x,p.z),p.y+p.height,'curved wall cap');
      for(const sign of [-1,1]) approach(p,new V(p.nx,0,p.nz).multiplyScalar(sign),path.halfThickness);
    }
    for (const sign of [-1,1]) {
      const p=l.wallPathSample(path,sign<0?0:path.length);
      approach(p,new V(p.tx,0,p.tz).multiplyScalar(sign),0);
    }
    const ramp=component('ramp'), [rx,ry,rz]=ramp.p;
    for (const t of [.15,.5,.85]) {
      const z=rz+ramp.len*(.5-t), top=ry+ramp.rise*t;
      const bottom=top-Math.hypot(1,ramp.rise/ramp.len);
      close(down(rx,z),top,'ramp surface');
      close(l.deckCeiling(new V(rx,bottom-1,z),bottom-1.1,2),bottom,'ramp belly');
    }
    sides(native('ramp'));
    console.log('PASS '+probes+' curved wall and end-cap approaches, cap landings and sloping ramp thickness');
    // Drop onto the modelled face, then rise into it from below. Work in
    // world space for the lift, rotating deck, hinge and nested slot mesh.
    const decks = ['platform','masonry','wall','path','ice','mover','lift','orbit','turntable','movingWall',
      'phasepad','slotstep','crumble','conveyor','spinbridge','trampoline','speedpad','polygon','polyWall','ceiling','thin','thinBoost','slopedBounce'];
    for (const key of decks) {
      for (const above of [true,false]) {
        player.respawn(l,true);
        if (key === 'spinbridge') l.spinBridges[0].restore(true);
        at(1.5); at(1.5);
        const mesh = key === 'slotstep' ? slot.mesh : key === 'spinbridge' ? l.spinBridges[0].mesh : native(key);
        mesh.geometry.computeBoundingBox();
        const box = mesh.geometry.boundingBox.clone().applyMatrix4(mesh.matrixWorld);
        const centre = box.getCenter(new V()), height = player.hitboxHalf.y * 2;
        player.pos.set(centre.x, above ? box.max.y + .04 : box.min.y - height - .02, centre.z);
        player.prevPos.copy(player.pos);
        player.state = 'air'; player.grounded = false;
        player.freeSkate = player.airFromSkate = false;
        player.vVel = above ? -9 : 9; player.speed = 0;
        player.walkVelocity.set(0,0,0);
        player.step(CONST.fixedStep,makeInput(),l);
        if (above) {
          if (mesh.userData.trampolineBounce) assert.ok(player.vVel > 0,key + ' no bounce on contact');
          else {
            assert.ok(player.grounded, key + ' missed the top');
            close(player.pos.y,box.max.y,key + ' landing');
            if (['platform','wall','path','mover'].includes(key)) reindex(key,mesh,player.state);
            if (key === 'phasepad') {
              const start = player.pos.clone();
              component(key).p[0] += 3;
              component(key).phase = .5;
              assert.ok(live.apply(draft,ids[key]));
              assert.ok(!l.phasePads[0].on);
              close(player.pos.distanceTo(start),0,'a moved ghost cannot carry a rider');
              player.step(CONST.fixedStep,makeInput(),l);
              assert.ok(!player.grounded,'a ghost cannot support the rider');
              live.restore(draft,'[]');
              assert.ok(l.phasePads[0].on);
            }
          }
        } else {
          assert.ok(player.vVel <= 0,key + ' did not stop the jump');
          close(player.pos.y + height,box.min.y,key + ' underside');
        }
      }
    }
    console.log('PASS player landings and underside contact on ' + decks.length + ' decks and wall caps');
    player.respawn(l,true);
    at(1.5); at(1.5);
    const edge = l.surfaceEdgeRails.find(r => l.edgeSupport(r) === native('mover'));
    const mid = edge.totalLength/2, position = edge.pointAt(mid);
    position.y += .15;
    player.pos.copy(position); player.settle(l,edge.tangentAt(mid));
    player.pos.copy(position); player.prevPos.copy(position);
    player.state='air'; player.grounded=false; player.freeSkate=player.airFromSkate=true;
    player.speed=8; player.vVel=0;
    player.step(CONST.fixedStep,makeInput({grindPressed:true, grindHeld:true}),l);
    assert.equal(player.state,'grind');
    reindex('mover', native('mover'),'grind');
    console.log('PASS reindex and removal while riding, hanging and grinding');
    player.respawn(l,true);
    at(3.5);
    l.touchCrumble(0);
    l.update(1);
    const before = structuredClone(draft);
    Object.assign(component('phasepad'), { cycle: 8, beat: 0, beats: 2, phase: .75, yaw: 33, s: [8,.35,3] });
    Object.assign(component('mover'), { spin: -45, yaw: 15, pathYaw: 30, amp: 3, speed: .9, phase: 1 });
    const patch = live.apply(draft, [ids.mover,ids.phasepad]);
    assert.ok(patch);
    assert.ok(l.phasePads[0].on);
    sides(phase);
    close(down(x), 5, 'reappeared');
    close(native('mover').rotation.y, (15 - 45 * l.platformTime) * Math.PI / 180, 'spin now');
    const delta = 3 * Math.sin(.9 * l.platformTime + 1);
    close(native('mover').position.x, component('mover').p[0] + Math.cos(Math.PI / 6) * delta, 'diagonal x');
    close(native('mover').position.z, component('mover').p[2] - .5 * delta, 'diagonal z');
    live.restore(draft,'[]');
    assert.deepEqual(draft,before);
    live.restore(draft,patch);
    const bridge = l.spinBridges[0];
    assert.ok(bridge.trigger(bridge.hitBox.clone()));
    bridge.update(.25);
    const fresh = reload(draft);
    try {
      fresh.inheritPlaytestProgress(l);
      for (const [i, m] of fresh.movers.entries()) {
        close(m.mesh.position.distanceTo(l.movers[i].mesh.position), 0, 'clock preserved ' + i);
        close(m.lastDelta.length(), 0, 'no artificial carry');
      }
      assert.equal(fresh.crumbles[0].state, 'fall');
      assert.ok(!fresh.groundMeshes.includes(fresh.crumbles[0].mesh));
      assert.equal(fresh.spinBridges[0].state, 'opening');
      close(fresh.spinBridges[0].hitBox.max.y, bridge.hitBox.max.y, 'opening angle preserved');
      assert.equal(fresh.phasePads[0].on, l.phasePads[0].on);
      close(fresh.slotSteps[0].out, slot.out, 'same slot clock');
    } finally { fresh.dispose(); }
    for (const key of ['phasepad','slotstep','conveyor','spinbridge','crumble','orbit','lift','trampoline','speedpad'])
      assert.ok(live.nearby(draft,100).some(p => p.index === ids[key]), 'missing from search ' + key);
    for (const [query,key] of [['moving platforms','mover'],['withdrawing platforms','slotstep'],['vanishing platforms','phasepad']])
      assert.ok(live.nearby(draft,100,query).some(p => p.index === ids[key]),'missing from search ' + query);
    // The plate must remain the only support even with the work view's
    // pickable panels. Build the actual pointer placement on a solid floor.
    const pickup = test.placement({ type:'pickupLift', at:'pointer' }, [0, 0, 0]).piece;
    const course = structuredClone(base);
    course.components.push(pickup);
    setEditorBuild(true);
    try {
      const proxy = reload(course);
      try {
        assert.equal(proxy.pickupLifts.length,1);
        const plate = proxy.pickupLifts[0].deck;
        assert.equal(plate.children.filter(c => c.name === 'Pickup lift panel').length,2);
        const liftParts = new Set();
        plate.traverse(child => liftParts.add(child));
        assert.deepEqual(proxy.groundMeshes.filter(mesh => liftParts.has(mesh)), [plate]);
      } finally { proxy.dispose(); }
    } finally { setEditorBuild(false); }
    const elevator = reload(course);
    try {
      player.respawn(elevator, true, false, {position:new V(0,.02,0),heading:new V(0,0,-1)});
      elevator.time = Math.PI / pickup.speed;
      elevator.update(0);
      const {deck} = elevator.pickupLifts[0];
      const panels = deck.children.filter(c => c.name === 'Pickup lift panel');
      let open = false, carried = false;
      for (let i=0; i<200; i++) {
        player.beginFixedStep();
        player.step(CONST.fixedStep,makeInput(),elevator);
        elevator.update(CONST.fixedStep);
        player.commitRenderStep(elevator);
        player.applyRenderInterpolation(.5);
        const opening = pickup.s[0] - panels[0].scale.x - panels[1].scale.x;
        if (opening > 2.6) open = true;
        player.restoreRenderPose();
        assert.ok(player.grounded, 'lost support under the lift at ' + i);
        if (player.playtestSupport(elevator) === deck && player.pos.y > 1 && opening < .001) carried = true;
      }
      assert.ok(open && carried, 'panels must open around the player, close and lift the rider');
    } finally { elevator.dispose(); }
    console.log('PASS pickup panels and collection from a solid floor');
    console.log('PASS native platform presets, exposed slot, switched sides, wall caps, underside jumps, live timing, spin, history and reload');
  } finally { l.dispose(); }
}, { levelEntry: entry(base) });
