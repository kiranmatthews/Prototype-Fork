import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { withSkateRuntime, makeInput } from './jungle-cup-harness.mjs';

// The beach park of the archived Shopify skate build, as a level of the main game: its ground, rails and
// copings arrive from the packed file after the level is built, he starts stood on his board on the receipt
// above the plaza facing the park, as every park starts him, its sea is swum and he walks out of it up the
// beach, and it is a park like any other: no pad to arrive on, no gate or pad to leave by. (The park's picture needs a browser; here it
// fails to load, and is not needed.)

const PACK = new URL('../public/shopify-park/beach.park.gz', import.meta.url);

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

    // ---- The start: stood on the board, one foot down, on the receipt, looking out over the park.
    step(30);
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
    }

    // ---- No way out is built into it: the plaza corner where a pad once stood is plain ground of the park.
    assert.equal(level.gate ?? null, null, 'the level holds no gate');
    put(-110, 23, 26); p.freeSkate = false; p.airFromSkate = false;
    step(120, {}, () => finished || p.state === 'finished');
    step(30);
    assert.ok(!finished && p.state !== 'finished', 'standing in the plaza corner ends nothing');
    assert.ok(p.grounded && p.pos.y > 19 && p.pos.y < 22, `he stands on the plaza there (${p.pos.y.toFixed(2)} m)`);

    // The first replay ends on this bank. Sweep through its recorded
    // headings at the default pitch, then look back across the pool.
    const { ParkChaseCamera } = await server.ssrLoadModule('/src/parkChaseCamera.ts');
    const chase = new ParkChaseCamera(), eye = new THREE.PerspectiveCamera(60, 16 / 9, .1, 500);
    const facing = new THREE.Vector3(Math.sin(-.6332), 0, Math.cos(-.6332));
    p.resetRacePosition(level, new THREE.Vector3(-84.5435, 10.5253, 56.2174), facing, true);
    assert.equal(p.groundHit?.name, 'plaza pool');
    const pivot = p.pos.clone();
    const controls = makeInput({ lookX: 0, lookY: 0 });
    const draw = () => {
      chase.beforeStep(p);
      chase.afterStep(p);
      chase.update(eye, dt, p.pos, p, level, controls, 1);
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
    p.resetRacePosition(level, new THREE.Vector3(152.8991, 17.5998, -94.6305), facing, true);
    for (let i = 0; i < 90; i++) {
      const distance = draw();
      assert.ok(distance > 5.5, `the logistics wall pulled the camera to ${distance} m`);
      const sight = eye.position.clone().sub(pivot).normalize();
      assert.equal(level.raycastGround(new THREE.Raycaster(pivot, sight, .01, distance)).length, 0);
      assert.ok(sight.setY(0).normalize().dot(facing) < -.99, 'the camera turned the controls at the wall');
    }
    console.log(`Shopify Beach passed: ${colliders} colliders, ${faces} faces and ${rails} rails adopted; start on the board, step off, walk, roll-in (${drop.toFixed(1)} m drop ${bailed ? 'bailed' : 'ridden'}), a swim back to the beach, rail grind, and no gate or pad.`);
  } finally {
    globalThis.fetch = ownFetch; console.warn = ownWarn;
    level?.dispose();
  }
});
