import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readParkGeometry } from './park-model-solids.mjs';
import { withSkateRuntime, makeInput } from './jungle-cup-harness.mjs';

// The beach park of the archived Shopify skate build, as a level of the main game: its ground, rails and
// copings arrive from the packed file after the level is built, he starts stood on his board on the receipt
// above the plaza facing the park, as every park starts him, its sea is swum and he walks out of it up the
// beach, it has a relay of six toon springs, and it is a park like any other: no pad to arrive on, no gate or pad to leave by. (The park's picture needs a browser; here it
// fails to load, and is not needed.)

const PACK = new URL('../public/shopify-park/beach.park.gz', import.meta.url);

// Decode before the harness installs its minimal DOM and navigator.
const { scene: model, parser } = await readParkGeometry('beach');
await withSkateRuntime(async ({ THREE, server, scene, level: stock, CONST, TUNING, Level, Player }) => {
  const { findLevel, parseCustomLevelJson } = await server.ssrLoadModule('/src/level.ts');
  const { SHOPIFY_BEACH_SPAWN, SHOPIFY_BEACH_LEVEL } = await server.ssrLoadModule('/src/levels/shopify-beach.ts');
  stock.dispose();
  const dt = CONST.fixedStep;

  // The game fetches the pack beside its page. Here it is read from the repository, and nothing else is served.
  const ownFetch = globalThis.fetch, ownWarn = console.warn;
  globalThis.fetch = async request => {
    const url = String(request?.url ?? request);
    return url.endsWith('shopify-park/beach.park.gz') ? new Response(readFileSync(PACK)) : new Response(null, { status: 404 });
  };
  console.warn = (...a) => { if (!/has no picture/.test(String(a[0]))) ownWarn(...a); };
  let level;
  try {
    const entry = findLevel('shopify-beach');
    assert.ok(entry, 'the beach is one of the game\'s own levels');
    assert.equal(entry.data.shopifyPark, 'beach');
    assert.equal(parseCustomLevelJson(JSON.stringify(SHOPIFY_BEACH_LEVEL))?.shopifyPark, 'beach', 'the park survives the level data check');
    assert.equal(parseCustomLevelJson(JSON.stringify({ ...SHOPIFY_BEACH_LEVEL, shopifyPark: 'no such park' })), null, 'a park the game does not have is refused');
    assert.equal(entry.data.skatepark, true, 'it is a park');
    assert.equal(entry.data.components.filter(c => c.t === 'gate').length, 0, 'a park has no gate or exit pad');
    assert.equal(entry.data.startWarpPad, false, 'and no pad to arrive on');

    level = new Level(scene, entry); scene.updateMatrixWorld(true);
    assert.equal(level.parkPending, true, 'the park is still on its way when the level is built');
    await level.shopifyPark.ready;
    assert.equal(level.shopifyPark.failed, null, `the park loads (${level.shopifyPark.failed})`);
    assert.equal(level.parkPending, false);
    assert.equal(level.shopifyPark.consumeArrival(), true, 'its arrival is told once');
    assert.equal(level.shopifyPark.consumeArrival(), false);
    const { colliders, faces, rails } = level.shopifyPark.diagnostics;
    assert.ok(colliders > 1000 && faces > 190000 && rails >= 170, `the whole park is there (${colliders} colliders, ${faces} faces, ${rails} rails)`);
    assert.ok(level.parkSurfaces, 'its ground is the level\'s ground');
    assert.equal(level.boardRules, true, 'the Shopify park\'s board rules hold in it');
    assert.equal(level.parkCamera, true, 'it is seen from the park camera');
    assert.equal(level.mountedStart, true, 'he starts on the board, as every park starts him');
    assert.equal(level.hasOutOfBoundsSurfaces, false, 'nothing in it is out of bounds');
    assert.equal(level.hasSwimmableWater, true, 'its sea is swum');
    assert.ok(level.rails.length >= 170, 'its rails are the level\'s rails');
    scene.updateMatrixWorld(true);

    const p = new Player(scene); p.rawInput = makeInput();
    const hints = []; p.onCourseHint = title => hints.push(title);
    let finished = false; p.onFinish = () => { finished = true; };
    p.respawn(level, true, true);
    const input = makeInput();
    const step = (n, over = {}, until = null) => {
      for (let i = 0; i < n; i++) {
        Object.assign(input, { moveX: 0, moveY: 0, grabHeld: false, brakeHeld: false, jumpHeld: false, grindHeld: false }, over);
        // (the park camera sits behind him: the stick's up is the way he faces or rides)
        const yaw = p.visualYaw; p.camDir.set(-Math.sin(yaw), 0, -Math.cos(yaw));
        p.step(dt, input, level); level.update(dt); input.consumeEdges?.();
        input.jumpPressed = false; input.jumpReleased = false; input.grindPressed = false;
        if (until?.()) return i + 1;
      }
      return n;
    };
    const put = (x, y, z) => { p.pos.set(x, y, z); p.prevPos.copy(p.pos); p.vVel = 0; p.speed = 0; p.walkVelocity.set(0, 0, 0);
      p.state = 'air'; p.grounded = false; p.groundHit = null; };

    // The hedge guides do not block the rider, even if no foliage loads.
    function checkHedges(park, solid) {
      for (const [x, z, floor] of [[-31, -15, 21.54], [166, 51, 11.934]]) {
        const ray = new THREE.Raycaster(new THREE.Vector3(x, floor + 6, z), new THREE.Vector3(0, -1, 0), 0, 6.1);
        const hits = park.raycastGround(ray);
        assert.equal(hits.some(hit => hit.object.name.startsWith('bush')), solid, `hedge at ${x}, ${z}`);
        assert.ok(hits.some(hit => hit.object.name.startsWith('planter') && Math.abs(hit.point.y - floor) < .05), 'planters stay solid');
      }
    }
    checkHedges(level, false);

    // Read the actual model without textures. All guide volumes should
    // have foliage and an effects field, independent of gameplay collision.
    const { buildHedges } = await server.ssrLoadModule('/src/shopifyParkHedges.ts');
    const { HedgeEffects } = await server.ssrLoadModule('/src/shopifyHedgeEffects.ts');
    const data = model.userData.bfcm_hedges;
    const foliage = buildHedges(data, await parser.getDependency('bufferView', data.view), model);
    assert.equal(foliage.guides.size, 22);
    assert.equal(foliage.fields.length, data.hedges);
    assert.equal(foliage.cards.index.count, 57576);
    assert.equal(foliage.cores.index.count, 66906);
    for (const geometry of [foliage.cards, foliage.cores]) {
      for (const attribute of Object.values(geometry.attributes)) assert.ok(attribute.array.every(Number.isFinite));
      assert.ok(geometry.index.array.every(i => i < geometry.attributes.position.count));
      geometry.dispose();
    }
    const leaves = new HedgeEffects(foliage.fields, new THREE.Texture());
    const rider = {pos: new THREE.Vector3(163, 12, 50.7), skateCameraHeading: new THREE.Vector3(1,0,0),
      skateCameraUp: new THREE.Vector3(0,1,0), grounded: true, renderSnapVersion: 0};
    const cross = () => {
      for (let i = 0; i <= 70; i++) {
        rider.pos.x = 163 + i * .1;
        leaves.step(dt, rider);
      }
    };
    leaves.step(dt, rider);
    assert.equal(leaves.mesh.visible, false);
    cross();
    assert.ok(leaves.slot >= 64 && leaves.level > 0, 'entry and exit throw leaves and raise the rustle');
    const emitted = leaves.slot;
    for (let i = 0; i < 240; i++) leaves.step(dt, rider);
    assert.equal(leaves.mesh.visible, false);
    assert.equal(leaves.level, 0);
    rider.renderSnapVersion++;
    rider.pos.x = 166;
    leaves.step(dt, rider);
    assert.equal(leaves.slot, emitted, 'a respawn inside a hedge does not throw leaves');
    leaves.dispose();

    // A held direction on the very first tick now pivots on the planted
    // foot. Older recordings rolled before the first floor contact.
    const { Recorder, Replayer, isReplayFile } = await server.ssrLoadModule('/src/replay.ts');
    const recording = new Recorder(), playback = new Replayer();
    recording.start(entry.id);
    recording.record(makeInput({ moveX: 1 }), p.camDir);
    const start = recording.export();
    const {legacyGeometryReplay} = await server.ssrLoadModule('/src/footMovementPolicy.ts');
    assert.equal(start.geometryPolicy, 12);
    assert.ok(isReplayFile({...start, geometryPolicy: 2}));
    assert.ok(isReplayFile({...start, geometryPolicy: 3}));
    assert.ok(isReplayFile({...start, geometryPolicy: 4}));
    assert.ok(isReplayFile({...start, geometryPolicy: 5}));
    assert.ok(isReplayFile({...start, geometryPolicy: 6}));
    assert.ok(isReplayFile({...start, geometryPolicy: 7}));
    assert.ok(isReplayFile({...start, geometryPolicy: 8}));
    assert.ok(isReplayFile({...start, geometryPolicy: 9}));
    assert.ok(isReplayFile({...start, geometryPolicy: 10}));
    assert.ok(isReplayFile({...start, geometryPolicy: 11}));
    assert.ok(!isReplayFile({...start, geometryPolicy: 13}));
    const guideTake = {...start, geometryPolicy: 1};
    assert.ok(isReplayFile(guideTake));
    playback.begin(guideTake);
    const oldPark = new Level(scene, entry);
    await oldPark.shopifyPark.ready;
    scene.updateMatrixWorld(true);
    checkHedges(oldPark, true);
    // The globe's lower bank and LED wall are separate, unnamed colliders.
    // Keep the old split for recordings. The flat cap must stay ordinary ground.
    const globeX = 26.854, globeZ = 43.593;
    const globeSurface = (park, radius) => park.raycastGround(new THREE.Raycaster(
      new THREE.Vector3(globeX + radius, 19, globeZ + .32), new THREE.Vector3(0, -1, 0), 0, 6,
    ))[0].object;
    assert.ok(!globeSurface(oldPark, 18.8).userData.vert);
    assert.ok(!globeSurface(oldPark, 17.4).userData.vert);
    oldPark.dispose();
    playback.end();
    const globeWall = globeSurface(level, 17.4);
    assert.ok(globeSurface(level, 18.8).userData.vert && globeWall.userData.vert);
    assert.ok(!globeSurface(level, 16).userData.vert);
    // The cylinder remains solid outside a mounted approach on this vert.
    const outward = new THREE.Vector3(1, 0, 0);
    const insideLip = new THREE.Raycaster(new THREE.Vector3(globeX + 18, 20, globeZ), outward.clone().negate(), 0, 2);
    const proxy = insideLip.intersectObjects(level.parkSurfaces.nearby(globeX + 17, globeZ), false)
      .find(hit => hit.object.name === 'collider_server_roof');
    assert.ok(proxy, 'globe cylinder is still present');
    const proxyTop = new THREE.Box3().setFromObject(proxy.object).max.y;
    const shielded = (normal, support) => level.parkSurfaces.shieldsRamp(proxy.object, proxy.point, normal, proxyTop, support);
    assert.ok(shielded(outward, globeWall));
    assert.ok(!shielded(outward) && !shielded(outward.clone().negate(), globeWall));
    const previous = {...start}; delete previous.geometryPolicy;
    playback.begin(previous);
    assert.equal(legacyGeometryReplay(), true);
    playback.end();
    assert.equal(legacyGeometryReplay(), false);
    assert.equal(start.parkStartPolicy, 1);
    assert.ok(isReplayFile(start) && !isReplayFile({ ...start, parkStartPolicy: 2 }));
    for (const legacy of [true, false]) {
      const file = { ...start };
      if (legacy) delete file.parkStartPolicy;
      playback.begin(file);
      const facing = p.axisF.clone();
      assert.ok(playback.feed(input, p.camDir));
      p.step(dt, input, level);
      if (legacy) assert.ok(p.speed > .15, 'old take lost its first rolling step');
      else assert.ok(p.speed === 0 && p.axisF.distanceTo(facing) > .01, 'the first input should turn in place');
      playback.end();
      p.respawn(level, true, true);
    }

    // On the rising pool edge the upright clearance box overlaps the
    // uphill half of the same walkable triangle. Use the packed park BVH.
    const poolApproach = new THREE.Vector3(82.30954, 15.7539, 30.50150);
    const inward = new THREE.Vector3(-.49854, 0, .86687).normalize();
    p.resetPosition(level, poolApproach, inward, true);
    put(...poolApproach.toArray());
    p.vVel = -1; p.lastVelX = 4 * inward.x; p.lastVelZ = 4 * inward.z;
    assert.ok(p.tryLedgeGrabMesh(level), 'catch the sloping pool rim');
    step(18);
    step(1, { spinPressed: true });
    assert.ok(p.spinning && p.ledgePhase === 'climb', 'spin pulls the rider onto the bank');
    step(70);
    assert.ok(p.grounded && !p.freeSkate && p.groundHit?.name === 'plaza pool', 'stand on the pool rim');
    p.respawn(level, true, true);

    // ---- The start: stood on the board, one foot down, on the receipt, looking out over the park.
    assert.ok(p.parkBoardStanding, 'the park reveal starts with a foot down');
    step(1);
    assert.ok(p.parkBoardStanding && p.groundHit?.name === 'reciept', 'still standing on the first input frame');
    step(29);
    assert.ok(p.grounded && p.state === 'ride', 'he stands at the start');
    assert.equal(p.groundHit?.name, 'reciept', 'on the receipt');
    assert.ok(Math.abs(p.pos.x - SHOPIFY_BEACH_SPAWN[0]) < .05 && Math.abs(p.pos.z - SHOPIFY_BEACH_SPAWN[2]) < .05 &&
      Math.abs(p.pos.y - 51) < .1, `where the archive starts its rider (${p.pos.toArray().map(v => v.toFixed(2))})`);
    assert.ok(p.freeSkate && p.parkBoardStanding && Math.abs(p.speed) < .05, 'stood on the stopped board');
    assert.ok(Math.abs(p.visualYaw + Math.PI / 2) < .02, `facing the park (${(p.visualYaw * 180 / Math.PI).toFixed(1)} degrees)`);
    assert.equal(p.travelDir, 'S', 'his frame is the camera\'s, not a turned stretch\'s');

    // ---- Circle held steps him off, and on foot the stick's up walks the way the camera looks.
    step(40, { grabHeld: true });
    assert.equal(p.freeSkate, false, 'Circle held steps him off the board');
    step(30);
    const from = p.pos.clone();
    step(60, { moveY: 1 });
    assert.ok(p.pos.x - from.x > 1.5 && Math.abs(p.pos.z - from.z) < .6, `up on the stick walks out along the receipt (${(p.pos.x - from.x).toFixed(2)} m)`);
    assert.equal(p.freeSkate, false, 'still on foot');

    // ---- Onto the board and down the receipt, off its end to the plaza. The drop there bails him as the same
    // drop would on any level: only if it is past the tuner's huge-drop distance and impact.
    const top = p.pos.y;
    step(1, { jumpHeld: true, jumpPressed: true, moveY: 1 }); step(34, { jumpHeld: true, moveY: 1 }); step(1, { jumpReleased: true, moveY: 1 });
    assert.equal(p.freeSkate, true, 'X held with the stick gets him on the board');
    let peak = -Infinity, falling = 0, bailed = false, landed = null;
    step(480, { moveY: 1 }, () => {
      if (landed === null) {
        // (up to the moment he lands: a wipeout's own bounces are not the drop)
        if (!p.grounded) { peak = Math.max(peak, p.pos.y); falling = Math.min(falling, p.vVel); }
        if (p.isBailing || (p.grounded && p.pos.y < top - 25)) landed = p.pos.y;
      }
      bailed ||= p.isBailing;
      return p.grounded && p.pos.y < top - 25;
    });
    assert.ok(p.pos.y < top - 25, `it carries him down to the plaza (${top.toFixed(1)} to ${p.pos.y.toFixed(1)} m)`);
    const drop = peak - landed, huge = drop >= TUNING.hugeDropDistance && -falling >= TUNING.hugeDropImpact;
    assert.equal(bailed, huge, `the ${drop.toFixed(1)} m drop at ${(-falling).toFixed(1)} m/s ${huge ? 'bails him' : 'is ridden'}, ` +
      `as on any level (huge drop ${TUNING.hugeDropDistance} m at ${TUNING.hugeDropImpact} m/s)`);
    if (bailed) step(900, {}, () => !p.isBailing && p.bailDownT <= 0);

    // ---- The sea is swum: ridden off into it, he swims back to the beach and walks out up it, and it takes no life.
    const lives = p.lives;
    const sea = level.parkRideSources.sea(-60, 230);
    assert.ok(sea !== null && Math.abs(sea + 2.88) < .02, `the sea lies off the beach (${sea})`);
    assert.equal(level.parkRideSources.sea(-60, -230), null, 'and not behind the park');
    assert.ok(Math.abs(level.swimmingSurfaceAt(-60, 230) - sea) < .02, 'its surface is the surface he swims');
    put(20, 2, 200);
    Object.assign(p, { freeSkate: true, airFromSkate: true, speed: 6, visualYaw: 0 });
    p.axisF.set(0, 0, -1); p.axisL.set(-1, 0, 0);
    hints.length = 0;
    step(240, {}, () => p.state === 'swim');
    assert.equal(p.state, 'swim', 'come down in the sea, he swims');
    assert.equal(p.freeSkate, false, 'without his board');
    // (the camera behind him: up on the stick swims the way he faces, back to the beach)
    const swum = step(3600, { moveY: 1 }, () => p.state === 'ride' && p.grounded);
    assert.ok(p.state === 'ride' && p.grounded && p.pos.z < 160 && p.pos.y > sea - 1.1,
      `he swims back to the beach and walks out up it (${(swum * dt).toFixed(1)} s, at ${p.pos.toArray().map(v => v.toFixed(1))})`);
    step(60, { moveY: 1 });
    assert.ok(p.grounded && p.state === 'ride' && p.pos.y > sea, `on up the sand (${p.pos.y.toFixed(2)} m)`);
    assert.deepEqual(hints, [], 'the sea is not out of bounds');
    assert.equal(p.lives, lives, 'and it cost him no life');

    // ---- A rail of the park is ground like any rail.
    const rail = level.rails.find(r => { const a = r.points[0], b = r.points[r.points.length - 1], span = a.distanceTo(b);
      return !r.closed && r.grindable && !r.coping && Math.abs(a.y - b.y) < .3 && span > 12 && span < 40 && span > r.totalLength * .98 && a.y > 15; });
    assert.ok(rail, 'the park has a level rail to try');
    {
      const at = rail.pointAt(rail.totalLength * .2), along = rail.tangentAt(rail.totalLength * .2);
      put(at.x, at.y + .7, at.z);
      p.freeSkate = true; p.airFromSkate = true; p.speed = 9;
      p.axisF.set(along.x, 0, along.z).normalize(); p.axisL.set(p.axisF.z, 0, -p.axisF.x);
      step(1, { grindHeld: true, grindPressed: true });
      step(60, { grindHeld: true }, () => p.state === 'grind');
      assert.equal(p.state, 'grind', 'Triangle over a rail grinds it');
      step(20, { grindHeld: true });
      assert.equal(p.state, 'grind', 'and stays on it');
      // Pressing Circle while grinding no longer drops underneath the rail.
      const grindY = p.pos.y;
      step(15, { grabPressed: true, grabHeld: true });
      assert.equal(p.state, 'grind', 'Circle on a Beach rail keeps grinding on top');
      assert.ok(Math.abs(p.pos.y - grindY) < .2, 'Circle on a Beach rail does not drop underneath');
    }

    // ---- Shopify Beach rope lines support on-foot tightrope walking & rope sway, and dt=0 updates stay finite.
    {
      const ropeRail = level.rails.find(r => level.isRopeRail(r) && r.totalLength > 8);
      assert.ok(ropeRail, 'Shopify Beach has rope rails');
      assert.equal(ropeRail.bar, false, 'rope rails are excluded from freestanding bar overrides');
      const mid = ropeRail.pointAt(ropeRail.totalLength * .5);
      const press = level.pressTightropeRope(ropeRail, mid, 4);
      assert.equal(press.isRope, true, 'pressTightropeRope recognizes Shopify Beach ropes');
      assert.equal(press.moving, true, 'landing impact sets the Shopify Beach rope swaying');
      level.update(0);
      assert.ok(Number.isFinite(level.shopifyPark.scene.motion.maxSwing), 'dt=0 motion update stays finite');
    }

    // ---- No way out is built into it: the plaza corner where a pad once stood is plain ground of the park.
    assert.equal(level.gate ?? null, null, 'the level holds no gate');
    put(-110, 23, 26); p.freeSkate = false; p.airFromSkate = false;
    step(120, {}, () => finished || p.state === 'finished');
    step(30);
    assert.ok(!finished && p.state !== 'finished', 'standing in the plaza corner ends nothing');
    assert.ok(p.grounded && p.pos.y > 19 && p.pos.y < 22, `he stands on the plaza there (${p.pos.y.toFixed(2)} m)`);

    // On foot at the boardwalk, the input layer has already normalised the
    // two held directions to .71 each. Compare actual horizontal travel.
    const walk = (x, y, z, yaw) => {
      p.camDir.set(Math.sin(yaw), 0, Math.cos(yaw));
      p.resetPosition(level, new THREE.Vector3(x, y, z), p.camDir.clone(), true);
    };
    const stride = (sample) => {
      const { x, z } = p.pos;
      p.step(dt, sample, level);
      level.update(dt);
      return Math.hypot(p.pos.x - x, p.pos.z - z) / dt;
    };
    // Two climbs on the receipt. A buried wall at the joint between
    // colliders used to rebound the board even at full speed.
    const onReceipt = (x, y, z, degrees, speed, stance) => {
      p.respawn(level, true, true);
      const yaw = degrees * Math.PI / 180;
      const dir = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
      p.resetPosition(level, new THREE.Vector3(x, y, z), dir);
      p.camDir.copy(dir);
      p.invulnTimer = 0; p.standOnArrival = false; p.speed = speed; p.stance = stance;
      assert.equal(p.groundHit?.name, 'reciept');
      return dir;
    };
    for (const stance of [-1, 1]) {
      const dir = onReceipt(-73.56, 23.734, 5.733, -101.566, 10.31, stance);
      const coast = makeInput({moveY: stance === 1 ? .2 : 0});
      const before = p.rideRulesView.rollBack.count;
      for (let i = 0; i < 60 && p.stance === stance; i++) {
        stride(coast);
        if (p.stance === stance) assert.ok(p.axisF.dot(dir) > .999, 'the seam cannot turn the board');
      }
      assert.equal(p.stance, -stance, 'a stall changes stance once');
      const peak = p.pos.y;
      for (let i = 0; i < 18; i++) stride(coast);
      assert.equal(p.rideRulesView.rollBack.count, before + 1);
      assert.ok(p.freeSkate && p.grounded && p.axisF.dot(dir) < -.999 && p.pos.y < peak - .4,
        'roll back along the angled approach in the opposite stance');
    }

    // Feed the chase heading back into steering, as the game does. Holding
    // forward on the upper bank must not amplify a sideways slip each tick.
    const { ParkChaseCamera } = await server.ssrLoadModule('/src/parkChaseCamera.ts');
    for (const charge of [false, true]) {
      const dir = onReceipt(-108.768, 27.45, 7.583, -82.391, 15.51, charge ? 1 : -1);
      const camera = new ParkChaseCamera(), lens = new THREE.PerspectiveCamera(60, 16 / 9, .1, 500);
      const push = makeInput({ moveY: 1, jumpHeld: charge, lookX: 0, lookY: 0 });
      p.charging = charge; p.chargeTimer = charge ? .35 : 0;
      const stance = p.stance;
      for (let i = 0; i < 750 && p.pos.y < 50.45; i++) {
        camera.beforeStep(p);
        stride(push);
        camera.afterStep(p);
        camera.update(lens, dt, p.pos, p, level, push, 1);
        p.camDir.copy(camera.heading);
        assert.ok(p.freeSkate && p.grounded && p.stance === stance && p.axisF.dot(dir) > .9,
          `lost the uphill line at ${p.pos.toArray()} with X held = ${charge}`);
      }
      assert.ok(p.pos.y >= 50.45, 'a sustained push reaches the top of the receipt');
    }

    // Landing alongside a curved handrail. Its top is a steep bevel at
    // chest height, and its changing tangent used to let the board cross
    // the line before throwing it sideways from a standstill.
    const besideRail = () => {
      p.respawn(level, true, true);
      const dir = new THREE.Vector3(.979, 0, -.206).normalize();
      p.resetPosition(level, new THREE.Vector3(-15.56, 17.444, -18.09), dir);
      p.camDir.copy(dir);
      p.invulnTimer = 0; p.standOnArrival = false; p.speed = 14.98;
      let rise = 0, push = 0;
      for (let i = 0; i < 36; i++) {
        stride(makeInput({}));
        rise = Math.max(rise, p.pos.y - 17.444);
        push = Math.max(push, p.cameraContactShift.length());
      }
      return {rise, push, speed: p.speed};
    };
    playback.begin({ ...start, geometryPolicy: 5 });
    try {
      const old = besideRail();
      assert.ok(old.rise > .3 && old.push > .5, JSON.stringify(old));
    } finally { playback.end(); }
    const skim = besideRail();
    assert.ok(skim.rise < .1 && skim.push < .2 && skim.speed > 9 && p.grounded && !p.isBailing, JSON.stringify(skim));

    // Approach both the corners and the flats of the cylinder behind the
    // globe's coping. The wheels should return down the same curved face.
    for (const [angle, offset] of [[0, 0], [30, 0], [90, 0], [180, 15], [270, -15]]) {
      const a = angle * Math.PI / 180, heading = a + offset * Math.PI / 180;
      const dir = new THREE.Vector3(-Math.cos(heading), 0, -Math.sin(heading));
      p.respawn(level, true, true);
      p.resetPosition(level, new THREE.Vector3(globeX + 24 * Math.cos(a), 13.85, globeZ + 24 * Math.sin(a)), dir);
      p.camDir.copy(dir);
      p.invulnTimer = 0; p.standOnArrival = false; p.speed = 21;
      p.charging = true; p.chargeTimer = .35;
      let peak = 0, hang = 0, landed = false;
      for (let i = 0; i < 160; i++) {
        stride(makeInput({ jumpHeld: true }));
        assert.ok(!p.isBailing && p.freeSkate, `globe ${angle}° lost the board`);
        if (p.vertAir && p.pipeHang) {
          hang++;
          peak = Math.max(peak, p.pos.y);
        }
        if (hang && p.grounded && p.groundHit?.vert) landed = true;
        if (landed && p.grounded && Math.hypot(p.pos.x - globeX, p.pos.z - globeZ) > 21) break;
      }
      assert.ok(hang > 45 && peak > 21, `globe ${angle}° stopped before a vert air`);
      assert.ok(landed && p.grounded && p.pos.y < 14 && p.speed > 0, `globe ${angle}° failed to roll out`);
    }

    // The plaza pool and spiral bowl cross with a live landing forecast.
    // The same turn must work on release near the lip and late in the fall.
    const { PARK_SCALE } = await server.ssrLoadModule('/src/shopifySkate/riderScale.ts');
    for (const [x, z, dx, dz, late] of [[13.7, 47.39, .09, -.95, false], [142.86, -39.57, .57, -.77, true]]) {
      const dir = new THREE.Vector3(dx, 0, dz).normalize();
      const position = new THREE.Vector3(x, 7, z).addScaledVector(dir, -6).multiplyScalar(PARK_SCALE);
      p.respawn(level, true, true, {position, heading: dir});
      // Place the rider as in the browser's transfer fixture, six park
      // metres behind the lip, rolling along its actual fall line.
      p.axisF.copy(dir); p.axisL.set(dir.z, 0, -dir.x); p.camDir.copy(dir);
      p.groundHit = p.queryGround(level, 0, 0, position.y + 1.3 * PARK_SCALE);
      p.pos.y = p.groundHit.y; p.rideNormal.copy(p.groundHit.normal); p.prevPos.copy(p.pos);
      p.skateMountT = -1; p.sidePose = p.deckPose = p.skatePose = 1;
      p.speed = 16 * PARK_SCALE;
      let hang = 0, pressed = -1, crossing = 0, flip = 0, high = 0, lastGrip = 0;
      const prev = new THREE.Vector3();
      for (let i = 0; i < 180; i++) {
        if (p.vertAir) {
          hang++;
          if (pressed < 0 && (late ? p.vVel < -5 : hang === 3)) pressed = i;
        }
        prev.copy(p.alignNormal);
        const tap = pressed === i, release = pressed >= 0 && i === pressed + 1;
        stride(makeInput({moveY: tap || release ? 1 : 0, jumpPressed: tap, jumpHeld: tap, jumpReleased: release}));
        const transfer = p.spineTransferDiagnostics;
        if (transfer.duration > 0) {
          const step = p.alignNormal.angleTo(prev);
          assert.ok(step < (crossing ? .16 : .01), 'the projected turn eases out of the hang and keeps its rate limit');
          assert.ok(transfer.flipped >= flip && p.alignNormal.y >= -1e-6, 'a new forecast never rewinds a flip or takes the board through inverted');
          flip = transfer.flipped; lastGrip = transfer.grabDrawn;
          high = Math.max(high, p.alignNormal.y);
          crossing++;
        }
        if (hang && p.grounded) break;
      }
      assert.ok(crossing > 20 && high > .98 && lastGrip < .05,
        `wheels down over the spine and free of the grip before landing ${JSON.stringify({late, hang, pressed, crossing, high, lastGrip})}`);
      assert.ok(late ? flip === 0 : Math.abs(flip - 2 * Math.PI) < .001, 'only the longer flight adds a flip');
      assert.ok(p.grounded && p.freeSkate && !p.isBailing && p.points + p.comboPoints === CONST.ptsSpine,
        'the turn lands riding and earns just the transfer');
    }

    // Two approaches from the same take. On the short quarter the grind
    // line runs through the chest sweep. On the long curved wall, a ray
    // along the takeoff tangent predicts a flat landing inside the bowl.
    const quarter = (low, spin = false) => {
      p.respawn(level, true, true);
      const dir = (low ? new THREE.Vector3(.573, 0, .82) : new THREE.Vector3(-.905, 0, -.425)).normalize();
      p.resetPosition(level, low ? new THREE.Vector3(12.40, 11.2, 91.35) : new THREE.Vector3(20.64, 13.745, 14.41), dir);
      p.camDir.copy(dir);
      p.invulnTimer = 0;
      p.standOnArrival = false;
      p.charging = true;
      p.chargeTimer = low ? .116 : .35;
      p.speed = low ? 20.63 : 24.25;
      let air = 0, peak = 0, tilt = 0;
      for (let i = 0; i < 126; i++) {
        const spinNow = spin && air === 18;
        const moveX = spinNow ? -1 : !air && (low || i >= 6) ? 1 : 0;
        stride(makeInput({ jumpHeld: true, moveX, grabPressed: air === 5, grabHeld: air >= 5 }));
        if (spinNow) assert.ok(Math.abs(p.grabSpinAngle - dt * TUNING.grabSpinRate) < 1e-6,
          'sideways drift added rotation to the first manual spin step');
        if (p.isBailing || (air && p.grounded)) break;
        if (p.vertAir) {
          air++;
          peak = Math.max(peak, p.vVel);
          if (air > 8) tilt = Math.max(tilt, Math.abs(p.alignNormal.y));
        }
      }
      return { air, peak, tilt };
    };
    for (const low of [true, false]) {
      const { air, peak, tilt } = quarter(low);
      assert.ok(air > (low ? 30 : 70) && peak > 12, 'the coping stopped the climb');
      assert.ok(tilt < .02, 'the deck turned towards the floor in a wall hang');
      assert.ok(p.grounded && !p.isBailing && p.sketchyT > 0 && p.speed > 0, 'a held grab should scrub speed on touchdown');
    }
    assert.ok(quarter(false, true).air > 70 && !p.isBailing, 'manual spin interrupted the hang');
    playback.begin({ ...start, boardRulesPolicy: 2 });
    try {
      assert.equal(quarter(true).air, 0);
      assert.ok(p.isBailing, 'earlier recordings still hit the grind line');
      assert.ok(quarter(false).tilt > .75, 'earlier recordings keep their predicted landing plane');
    } finally { playback.end(); }
    p.respawn(level, true, true);

    const startRun = () => {
      walk(137, 11.2, 51, .66);
      p.walkRamp = 1;
    };
    startRun();
    recording.start(entry.id);
    for (let i = 0; i < 34; i++) {
      const sample = makeInput({ moveX: -.71, moveY: .71, jumpPressed: i === 20, jumpHeld: i >= 20 && i < 27, jumpReleased: i === 27 });
      recording.record(sample, p.camDir);
      const pace = stride(sample);
      if (i === 19) assert.ok(p.grounded && Math.abs(pace - TUNING.walkSpeed) < .05, 'expected a full-speed approach');
      if (i >= 28) {
        assert.ok(!p.grounded && !p.freeSkate, 'expected an on-foot jump');
        assert.ok(Math.abs(pace - TUNING.walkSpeed) < .01, `diagonal jump moved at ${pace} m/s`);
      }
    }
    const take = recording.export();
    assert.equal(take.footMovementPolicy, 1);
    assert.ok(isReplayFile(take) && !isReplayFile({ ...take, footMovementPolicy: 2 }));
    for (const legacy of [true, false]) {
      const file = { ...take };
      if (legacy) delete file.footMovementPolicy;
      playback.begin(file);
      startRun();
      const sample = makeInput();
      let pace;
      while (playback.feed(sample, p.camDir)) pace = stride(sample);
      assert.ok(Math.abs(pace - TUNING.walkSpeed * (legacy ? .71 : 1)) < .01, 'replay lost its jump speed');
    }
    assert.ok(Math.abs(stride(makeInput({ moveX: .3, moveY: .4, moveAnalog: true })) - TUNING.walkSpeed * .5) < .01,
      'a partial stick should keep its magnitude in the air');

    // Turning across the plaza exposes the tilted side of the bowl at a
    // glancing angle. Keep travelling along it without crossing through it.
    walk(100.70017, 17.59984, -33.8086, -2.5716);
    p.walkVelocity.set(7.18452, 0, -5.42058);
    p.walkRamp = 1;
    const approach = p.pos.clone();
    for (const yaw of [-2.5917, -2.6126, -2.6344, -2.6567, -2.6799, -2.7038, -2.7287, -2.7528, -2.7804,
      -2.8058, -2.8329, -2.8607, -2.8901, -2.9183, -2.9464, -2.9748, -3.003, -3.0315]) {
      p.camDir.set(Math.sin(yaw), 0, Math.cos(yaw));
      stride(makeInput({ moveX: 1 }));
    }
    const travel = p.pos.clone().sub(approach);
    assert.ok(.75 * travel.x + .66 * travel.z < .3, 'walked through the tilted side of the bowl');
    assert.ok(.66 * travel.x - .75 * travel.z > 2, 'lost sideways travel along the bowl');

    // The plaza also runs under the back of a nearly upright pool wall.
    // A walker already underneath must be able to leave on the lower floor.
    walk(106.83087, 17.59984, -40.16482, 2.9993);
    p.walkVelocity.set(-1.60029, 0, -6.01456);
    p.walkRamp = 1;
    const deckY = p.pos.y;
    for (let i = 0; i < 22; i++) {
      const y = p.pos.y;
      stride(makeInput({ moveX: -.71, moveY: .71 }));
      assert.ok(Math.abs(p.pos.y - y) <= .8, `stepped from ${y} to ${p.pos.y} beside the pool`);
    }
    assert.ok(p.grounded && !p.freeSkate && Math.abs(p.pos.y - deckY) < .05 && p.pos.z < -41.65,
      'walking past the pool should come out on the plaza');

    // The bench meets the mall glass at a right angle. Hold into the
    // corner, then walk back out without releasing the direction first.
    walk(102.46538, 17.59984, -63.87446, .3423);
    p.walkVelocity.set(2.89449, 0, -5.15467);
    p.walkRamp = 1;
    // With round shoulders the centre is .504 m from both planes.
    // The old axis-aligned box stopped .68 m away at this heading.
    const corner = new THREE.Vector3(102.402, 17.59984, -64.129);
    for (let i = 0; i < 60; i++) {
      stride(makeInput({ moveY: -1 }));
      if (i > 5) {
        assert.ok(p.pos.distanceTo(corner) < .03, `the walker left the corner at ${p.pos.toArray()}`);
        assert.equal(p.animationClipHint, 'player.idle', 'ran in place between the bench and glass');
        assert.ok(p.walkVelocity.length() < .08, 'kept moving into the other wall');
      }
    }
    for (let i = 0; i < 20; i++) stride(makeInput({ moveY: 1 }));
    assert.ok(p.pos.distanceTo(corner) > 1 && p.animationClipHint === 'player.run', 'could not leave the corner');

    // 08-02-05 at 0:47. Hold the same approach for the whole flight.
    // Losing contact used to turn each crawl step into a run-speed fall.
    const wood = Math.atan2(.857, .515);
    const crawl = makeInput({ moveY: 1, grabHeld: true });
    const descend = () => {
      walk(77.315, 18.4, 20.84, wood);
      let drops = 0, airborne = 0, peak = 0, drawnStep = 0, tilt = 0;
      for (let i = 0; i < 870; i++) {
        const y = p.pos.y, drawn = y + p.stepRenderOffsetY;
        peak = Math.max(peak, stride(crawl));
        p.commitRenderStep(level);
        if (y - p.pos.y > .65) drops++;
        if (!p.grounded || !p.crawling) airborne++;
        drawnStep = Math.max(drawnStep, Math.abs(p.pos.y + p.stepRenderOffsetY - drawn));
        tilt = Math.max(tilt, 1 - p.crawlStepUp.y);
        if (p.pos.y < 11.3) break;
      }
      return { drops, airborne, peak, drawnStep, tilt };
    };
    const stairs = descend();
    assert.ok(stairs.drops === 10 && !stairs.airborne && stairs.peak < TUNING.crawlSpeed + .01 &&
      stairs.drawnStep < .08 && stairs.tilt > .05, JSON.stringify(stairs));
    for (let i = 0; i < 80; i++) { stride(crawl); p.commitRenderStep(level); }
    assert.ok(p.crawlStepUp.y > .999 && Math.abs(p.stepRenderOffsetY) < .01, 'level out on the plaza');

    // 1:35. The high corner of the pool skirt is at 19.93 m, but here
    // the top of that face runs out at his soles. Cross at two speeds.
    const leavePool = running => {
      walk(80.70183, 17.27, 30.76418, Math.atan2(-.305, -.952));
      if (running) p.walkRamp = 1;
      let air = 0, peak = 0;
      for (let i = 0; i < 55; i++) {
        peak = Math.max(peak, stride(makeInput({ moveY: 1 })));
        if (!p.grounded) air++;
        else if (air) break;
      }
      return {air, peak, on: p.groundHit?.name};
    };
    for (const running of [false, true]) {
      const exit = leavePool(running);
      assert.ok(exit.air && exit.on === 'world_stairs_wood' && p.grounded && !p.isBailing &&
        exit.peak < TUNING.walkSpeed + .05, JSON.stringify(exit));
    }
    playback.begin({ ...start, geometryPolicy: 3 });
    try {
      assert.ok(descend().airborne > 0, 'an older take keeps its airborne stair ticks');
      assert.equal(leavePool(false).air, 0, 'an older take still meets the skirt');
    } finally { playback.end(); }
    assert.ok(leavePool(false).air, 'the live controller resumes after playback');

    // The first replay ends on this bank. Sweep through its recorded
    // headings at the default pitch, then look back across the pool.
    const { CarlisleSceneryCamera } = await server.ssrLoadModule('/src/carlisleSceneryCollision.ts');
    const chase = new ParkChaseCamera(), eye = new THREE.PerspectiveCamera(60, 16 / 9, .1, 500);
    const sceneryCamera = new CarlisleSceneryCamera();
    const facing = new THREE.Vector3(Math.sin(-.6332), 0, Math.cos(-.6332));
    p.resetPosition(level, new THREE.Vector3(-84.5435, 10.5253, 56.2174), facing, true);
    assert.equal(p.groundHit?.name, 'plaza pool');
    const pivot = p.pos.clone();
    const controls = makeInput({ lookX: 0, lookY: 0 });
    const draw = () => {
      sceneryCamera.restore(eye);
      chase.beforeStep(p);
      chase.afterStep(p);
      chase.update(eye, dt, p.pos, p, level, controls, 1);
      sceneryCamera.apply(eye, level.carlisleScenery, p.pos, dt, false, false, TUNING.parkCamAim);
      pivot.copy(p.pos).setY(p.pos.y + TUNING.parkCamAim);
      return eye.position.distanceTo(pivot);
    };
    const radius = draw(), startY = eye.position.y;
    for (const drag of [632, -632]) {
      chase.pointer(drag, 0);
      for (let i = 0; i < 75; i++) {
        assert.ok(Math.abs(draw() - radius) < .05, 'looking across the bank zoomed in on the rider');
        const ray = new THREE.Raycaster(pivot, eye.position.clone().sub(pivot).normalize(), .01, radius);
        assert.equal(level.raycastGround(ray).length, 0, 'the pool wall blocked the rider');
      }
      if (drag > 0) assert.ok(eye.position.y > startY + .5, 'the eye did not rise over the pool bank');
      else assert.ok(Math.abs(eye.position.y - startY) < .05, 'the eye stayed raised after looking away');
    }

    // The second run finishes obliquely against the logistics building.
    // The chase should keep its heading and use the available space above.
    facing.set(Math.sin(-.8042), 0, Math.cos(-.8042));
    p.resetPosition(level, new THREE.Vector3(152.8991, 17.5998, -94.6305), facing, true);
    for (let i = 0; i < 90; i++) {
      const distance = draw();
      assert.ok(distance > 5.5, `the logistics wall pulled the camera to ${distance} m`);
      const sight = eye.position.clone().sub(pivot).normalize();
      assert.equal(level.raycastGround(new THREE.Raycaster(pivot, sight, .01, distance)).length, 0);
      assert.ok(sight.setY(0).normalize().dot(facing) < -.99, 'the camera turned the controls at the wall');
    }

    // After a fall beside the logistics rail the third replay turns across
    // the bar. The chase shot is clear, but the scenery sweep from his legs
    // used to put the final eye inside him even after he stood up.
    facing.set(Math.sin(1.71), 0, Math.cos(1.71));
    p.resetPosition(level, new THREE.Vector3(131.88463, 17.59984, -46.53125), facing, true);
    assert.equal(p.groundHit?.name, 'globe plaza');
    for (const drag of [0, 36, -304, 304]) {
      chase.pointer(drag, 0);
      for (let i = 0; i < 45; i++) {
        const distance = draw();
        assert.ok(distance > 6, `the rail pulled the rendered camera to ${distance} m`);
        eye.updateMatrixWorld();
        for (const height of [0, 2.72]) {
          const point = p.pos.clone().setY(p.pos.y + height).project(eye);
          assert.ok(Math.abs(point.x) < 1 && Math.abs(point.y) < 1 && point.z < 1, 'rider cropped beside rail');
        }
      }
    }
    // Six springs stand in a relay across the lower plaza. They throw as high as Carlisle Coast's relay, in the
    // park's own toon look rather than rope nets. Each throws at its bounce, a held Jump a quarter higher,
    // the launch camera takes the flight, and he comes down from any of them without a bail.
    const springs = entry.data.components.filter(c => c.t === 'trampoline');
    assert.equal(springs.length, 6, 'six springs on the beach');
    for (const c of springs) assert.ok(c.nm.startsWith('Spring relay · ') && c.bounce >= 39 && c.amp === 1.25,
      `${c.nm} throws as high as Carlisle's springs`);
    // Each is a hop from another: no farther apart than the 17 m Carlisle's spring solver rates at 43.6 m/s.
    for (const c of springs) assert.ok(springs.some(k => k !== c && Math.hypot(k.p[0] - c.p[0], k.p[2] - c.p[2]) <= 17.5),
      `${c.nm} is out of reach of the others`);
    // They keep clear of the park's lines. 15 m past the low end of each rail or coping, the way it leaves, is open
    // floor 3 m either side of its line: a rider off a grind rolls out where he did before the springs.
    const plaza = springs[0].p[1] - .5;
    for (const rail of level.rails) {
      if (rail.closed) continue;
      const pts = rail.points;
      for (const [end, from] of [[pts.at(-1), pts.at(-2)], [pts[0], pts[1]]]) {
        if (end.y < plaza - .5 || end.y > plaza + 4) continue;
        // (a spring's own grindable edges end at its corners)
        if (springs.some(c => Math.abs(end.x - c.p[0]) <= c.s[0] / 2 + .5 && Math.abs(end.z - c.p[2]) <= c.s[2] / 2 + .5)) continue;
        const out = end.clone().sub(from).setY(0);
        if (out.lengthSq() < 1e-6) continue;
        out.normalize();
        for (let s = 0; s <= 15; s += .5) for (const c of springs) {
          const x = end.x + out.x * s, z = end.z + out.z * s;
          assert.ok(Math.abs(x - c.p[0]) > c.s[0] / 2 + 3 || Math.abs(z - c.p[2]) > c.s[2] / 2 + 3,
            `${c.nm} stands ${s} m into the run-out of the rail ending at ${end.toArray().map(v => v.toFixed(1))}`);
        }
      }
    }
    assert.equal(level.ropeTrampolineDiagnostics, null, 'the springs are not dressed as rope nets');
    assert.equal(level.shopifyTrampolineDiagnostics?.pads, 6, 'every spring is drawn in the park\'s toon look');
    assert.equal(level.hugeDropBail, false, 'a spring\'s flight lands in a roll');
    const pads = level.groundMeshes.filter(m => m.userData.trampolineBounce !== undefined);
    const springOf = pad => entry.data.components[pad.userData.editorIdx];
    assert.equal(pads.length, 6);
    for (const pad of pads) assert.ok(Math.abs(pad.userData.toonTrampolineClearance - .5) < .05,
      `${springOf(pad).nm}: the bed gives ${pad.userData.toonTrampolineClearance} m over the plaza`);

    const { LaunchCamera } = await server.ssrLoadModule('/src/launchCamera.ts');
    const shot = new LaunchCamera(), lens = new THREE.PerspectiveCamera(60, 16 / 9, .1, 1000);
    const film = launch => { shot.restore(lens); lens.position.copy(p.pos).add(new THREE.Vector3(0, 3, 6)); lens.lookAt(p.pos);
      shot.apply(lens, p.pos, launch, dt, false); };
    const heading = new THREE.Vector3();
    const fly = (over = {}) => {
      Object.assign(input, { moveX: 0, moveY: 0, grabHeld: false, brakeHeld: false, jumpHeld: false, grindHeld: false }, over);
      p.camDir.copy(heading); p.step(dt, input, level); level.update(dt); input.consumeEdges?.();
      input.jumpPressed = false; input.jumpReleased = false; input.grindPressed = false;
      film(p.launchCameraPresentation);
    };
    // (he steps off the board as a player does, by holding Circle, rather than by a flag)
    const ready = mounted => {
      p.respawn(level, true, true); for (let i = 0; i < 30; i++) fly();
      if (!mounted) { for (let i = 0; i < 40; i++) fly({ grabHeld: true }); for (let i = 0; i < 20; i++) fly(); }
      assert.equal(!!p.freeSkate, mounted, mounted ? 'he is on the board' : 'he stepped off the board');
    };
    // (he starts above a spring as if he had jumped there: the receipt he was set down on stands far above the
    // plaza, and being lifted off it is no fall from it, nor is it the rest of the last spring's flight)
    const perch = (x, y, z) => { put(x, y, z); p.airPeakY = y; p.trampolineAir = false; p.bounceJump = false; };
    const apexes = [];
    for (const mounted of [false, true]) {
      ready(mounted);
      for (const pad of pads) for (const held of [false, true]) {
        const c = springOf(pad);
        perch(c.p[0] + 1.2, c.p[1] + 3, c.p[2] - .8);
        shot.restore(lens); shot.apply(lens, p.pos, null, dt, true);
        let launch = 0, top = -Infinity, bail = 0, weight = 0; const deaths = p.totalDeaths;
        for (let n = 0; n < 60 * 8; n++) {
          fly({ jumpHeld: held && (launch === 0 || p.vVel > 0) });
          bail = Math.max(bail, p.bailDownT);
          if (!launch && p.vVel > 20) launch = p.vVel;
          if (launch) weight = Math.max(weight, shot.diagnostics.weight);
          if (launch) { top = Math.max(top, p.pos.y); if (p.vVel < 0 && p.pos.y < top - 1) break; }
        }
        const how = `${c.nm} ${mounted ? 'on the board' : 'on foot'}${held ? ', Jump held' : ''}`;
        const want = c.bounce * (held ? c.amp : 1), apex = top - c.p[1], rise = launch ** 2 / (2 * TUNING.riseGravity);
        assert.ok(Math.abs(launch - want) < .5, `${how} threw at ${launch.toFixed(2)} m/s, not ${want}`);
        assert.ok(Math.abs(apex - rise) < rise * .04 + .5, `${how} rose ${apex.toFixed(1)} m, not ${rise.toFixed(1)}`);
        // (the launch camera climbs over him as far as the throw is high, as on Carlisle Coast)
        const shotWeight = Math.max(.12, THREE.MathUtils.smoothstep(rise, 12, 55));
        assert.ok(weight > shotWeight * .95, `${how}: the launch camera reached ${weight.toFixed(2)}, not ${shotWeight.toFixed(2)}`);
        assert.equal(bail, 0, `${how} bailed in the air`); assert.equal(p.totalDeaths, deaths, `${how} died`);
        apexes.push(apex);
      }
    }

    // The relay is reached as it stands: walk up and jump on, or roll up and ollie on with a tap of Jump.
    const junction = springs.find(k => k.nm === 'Spring relay · junction'), face = junction.p[2] + junction.s[2] / 2;
    for (const mounted of [false, true]) {
      ready(mounted); heading.set(0, 0, -1);
      p.resetPosition(level, new THREE.Vector3(junction.p[0], plaza + .05, face + (mounted ? 14 : 3)), heading, !mounted);
      for (let i = 0; i < 20; i++) fly();
      assert.equal(!!p.freeSkate, mounted, mounted ? 'he rides up to the junction' : 'he walks up to the junction');
      let launch = 0, jumped = -1; const deaths = p.totalDeaths;
      for (let n = 0; n < 60 * 8 && !launch; n++) {
        const press = jumped < 0 && p.pos.z < face + (mounted ? 4.5 : 1.6); if (press) jumped = n;
        const since = jumped < 0 ? -1 : n - jumped;
        fly({ moveY: 1, jumpPressed: press, jumpHeld: since >= 0 && since < 6, jumpReleased: since === 6 });
        if (p.vVel > 30) launch = p.vVel;
      }
      assert.ok(Math.abs(launch - junction.bounce) < .5, `${mounted ? 'an ollie' : 'a jump'} onto the junction threw at ${launch.toFixed(2)} m/s`);
      assert.ok(!p.isBailing && p.totalDeaths === deaths);
    }

    // Steered off the top of the flight he lands on the plaza around it, on foot or on the board.
    for (const [name, to] of [['north', [-1, 0, 0]], ['south-east', [1, 0, 0]]]) for (const mounted of [false, true]) {
      const c = springs.find(k => k.nm === `Spring relay · ${name}`), how = `off the ${name} ${mounted ? 'on the board' : 'on foot'}`;
      ready(mounted); perch(c.p[0], c.p[1] + 3, c.p[2]);
      heading.set(...to); p.visualYaw = Math.atan2(-to[0], -to[2]);
      let last = -1, bail = 0, landed = false; const deaths = p.totalDeaths;
      for (let n = 0; n < 60 * 30 && !landed; n++) {
        fly({ moveY: last >= 0 ? 1 : 0, jumpHeld: last < 0 || p.vVel > 0 });
        bail = Math.max(bail, p.bailDownT);
        if (p.vVel > 20) last = n;
        landed = last >= 0 && n - last > 20 && p.grounded;
      }
      for (let i = 0; i < 120; i++) { fly(); bail = Math.max(bail, p.bailDownT); }
      assert.ok(landed, `never came down ${how}`);
      assert.equal(bail, 0, `bailed landing ${how}`); assert.equal(p.totalDeaths, deaths, `died landing ${how}`);
    }
    console.log(`Shopify Beach passed: ${colliders} colliders, ${faces} faces and ${rails} rails adopted; start on the board, step off, walk, roll-in (${drop.toFixed(1)} m drop ${bailed ? 'bailed' : 'ridden'}), a swim back to the beach, rail grind, a relay of six toon springs throwing ${Math.min(...apexes).toFixed(0)}–${Math.max(...apexes).toFixed(0)} m under the launch camera and landed, and no gate or pad.`);
  } finally {
    globalThis.fetch = ownFetch; console.warn = ownWarn;
    level?.dispose();
  }
});
