import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { withSkateRuntime, makeInput } from './jungle-cup-harness.mjs';

// The beach park of the archived Shopify skate build, as a level of the main game: its ground, rails and
// copings arrive from the packed file after the level is built, he starts on foot on the receipt above
// the plaza facing the park, the sea hands him back to the last ground he stood on, and it is a park like
// any other: no pad to arrive on, no gate or pad to leave by. (The park's picture needs a browser; here it
// fails to load, and is not needed.)

const PACK = new URL('../public/shopify-park/beach.park.gz', import.meta.url);

await withSkateRuntime(async ({ server, scene, level: stock, CONST, Level, Player }) => {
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
    assert.equal(level.mountedStart, false, 'he starts on foot, as in the archive');
    assert.equal(level.hasOutOfBoundsSurfaces, true, 'its sea is out of bounds');
    assert.ok(level.rails.length >= 170, 'its rails are the level\'s rails');
    scene.updateMatrixWorld(true);

    const p = new Player(scene); p.rawInput = makeInput();
    const hints = []; p.onCourseHint = title => hints.push(title);
    let finished = false; p.onFinish = () => { finished = true; };
    p.respawn(level, true, true);
    const input = makeInput();
    const step = (n, over = {}, until = null) => {
      for (let i = 0; i < n; i++) {
        Object.assign(input, { moveX: 0, moveY: 0, grabHeld: false, inventoryHeld: false, jumpHeld: false, grindHeld: false }, over);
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

    // ---- The start: on foot, on the receipt, looking out over the park.
    step(30);
    assert.ok(p.grounded && p.state === 'ride', 'he stands at the start');
    assert.equal(p.groundHit?.name, 'reciept', 'on the receipt');
    assert.ok(Math.abs(p.pos.x - SHOPIFY_BEACH_SPAWN[0]) < .05 && Math.abs(p.pos.z - SHOPIFY_BEACH_SPAWN[2]) < .05 &&
      Math.abs(p.pos.y - 51) < .1, `where the archive starts its rider (${p.pos.toArray().map(v => v.toFixed(2))})`);
    assert.equal(p.freeSkate, false, 'on foot');
    assert.ok(Math.abs(p.visualYaw + Math.PI / 2) < .02, `facing the park (${(p.visualYaw * 180 / Math.PI).toFixed(1)} degrees)`);
    assert.equal(p.travelDir, 'S', 'his frame on foot is the camera\'s, not a turned stretch\'s');

    // ---- On foot, the stick's up walks the way the camera looks.
    const from = p.pos.clone();
    step(60, { moveY: 1 });
    assert.ok(p.pos.x - from.x > 1.5 && Math.abs(p.pos.z - from.z) < .6, `up on the stick walks out along the receipt (${(p.pos.x - from.x).toFixed(2)} m)`);
    assert.equal(p.freeSkate, false, 'still on foot');

    // ---- Onto the board and down the receipt: no wipeout from the drop at its end.
    const top = p.pos.y;
    step(1, { jumpHeld: true, jumpPressed: true, moveY: 1 }); step(34, { jumpHeld: true, moveY: 1 }); step(1, { jumpReleased: true, moveY: 1 });
    step(480, { moveY: 1 }, () => p.freeSkate && p.grounded && p.pos.y < top - 25);
    assert.equal(p.freeSkate, true, 'X held with the stick gets him on the board');
    assert.ok(!p.isBailing, 'the roll down the receipt is ridden');
    assert.ok(p.pos.y < top - 25, `it carries him down to the plaza (${top.toFixed(1)} to ${p.pos.y.toFixed(1)} m)`);

    // ---- The sea hands him back to the last ground he stood on, and takes no life.
    put(SHOPIFY_BEACH_SPAWN[0], 51.5, SHOPIFY_BEACH_SPAWN[2]); p.freeSkate = false;
    step(120);   // (long enough on safe ground for it to be the place he is returned to)
    assert.ok(p.grounded && p.groundHit?.name === 'reciept');
    const lives = p.lives, safe = p.pos.clone(), faced = p.visualYaw;
    const sea = level.parkRideSources.sea(-60, 230);
    assert.ok(sea !== null && Math.abs(sea + 2.88) < .02, `the sea lies off the beach (${sea})`);
    assert.equal(level.parkRideSources.sea(-60, -230), null, 'and not behind the park');
    put(-60, 4, 230);
    hints.length = 0;
    step(240, {}, () => hints.length > 0);
    assert.deepEqual(hints, ['OUT OF BOUNDS'], 'the sea is out of bounds');
    step(20);
    assert.ok(p.grounded && p.pos.distanceTo(safe) < 3, `he is back on the last ground he stood on (${p.pos.toArray().map(v => v.toFixed(1))})`);
    assert.equal(p.lives, lives, 'and it cost him no life');
    const turned = Math.atan2(Math.sin(p.visualYaw - faced), Math.cos(p.visualYaw - faced));
    assert.ok(Math.abs(turned) < .3, `facing the way he faced there (${(faced * 180 / Math.PI).toFixed(0)} then, ${(p.visualYaw * 180 / Math.PI).toFixed(0)} now)`);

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
    console.log(`Shopify Beach passed: ${colliders} colliders, ${faces} faces and ${rails} rails adopted; foot start, roll-in, sea return, rail grind, and no gate or pad.`);
  } finally {
    globalThis.fetch = ownFetch; console.warn = ownWarn;
    level?.dispose();
  }
});
