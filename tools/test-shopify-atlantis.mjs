import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {prepareAtlantis} from '../src/shopifyAtlantis.ts';
import {readParkGeometry} from './park-model-solids.mjs';
import {makeInput, withSkateRuntime} from './jungle-cup-harness.mjs';

const model = await readParkGeometry('atlantis');
prepareAtlantis(model);
const drawing = model.scene.children.find(node => node.userData.bfcm_uber);
assert.equal(drawing.children.reduce((n, mesh) => n + mesh.geometry.index.count / 3, 0), 65059,
  'the merged draws omit the coral, door, portal and sign');
model.scene.traverse(node => {
  assert.ok(!node.userData.bfcm_sway && !/^(seaweed|portal|EXIT)/.test(node.name));
  assert.ok(!node.material?.name.startsWith('coral'));
});
const pack = readFileSync(new URL('../public/shopify-park/atlantis.park.gz', import.meta.url));

await withSkateRuntime(async ({THREE, server, scene, level: stock, Level, Player, CONST}) => {
  const {findLevel, parseCustomLevelJson} = await server.ssrLoadModule('/src/level.ts');
  const {PARK_SCALE} = await server.ssrLoadModule('/src/shopifySkate/riderScale.ts');
  const entry = findLevel('shopify-atlantis'), beach = findLevel('shopify-beach');
  assert.equal(parseCustomLevelJson(JSON.stringify(entry.data))?.shopifyPark, 'atlantis');
  assert.deepEqual(entry.data.atmosphere, beach.data.atmosphere);
  assert.equal(entry.data.sky, beach.data.sky);
  assert.equal(entry.data.startWarpPad, false);
  assert.ok(!entry.data.components.some(c => c.t === 'gate'));
  stock.dispose();
  // Load only the pack in the headless harness. The picture is checked separately above.
  const fetch = globalThis.fetch, warn = console.warn;
  globalThis.fetch = async url => String(url).endsWith('shopify-park/atlantis.park.gz')
    ? new Response(pack) : new Response(null, {status: 404});
  console.warn = (...args) => { if (!String(args[0]).includes('has no picture')) warn(...args); };
  let level;
  try {
    level = new Level(scene, entry);
    const park = level.shopifyPark;
    await park.ready;
    scene.updateMatrixWorld(true);
    assert.equal(park.failed, null);
    assert.equal(park.diagnostics.colliders, 95);
    assert.equal(level.hasSwimmableWater, false);
    assert.equal(level.parkRideSources.sea(0, 0), null);
    assert.equal(level.rails.length, 15);
    assert.equal(level.rails.filter(r => r.coping).length, 10);
    assert.equal(level.rails.filter(r => level.isRopeRail(r)).length, 1);
    assert.ok(level.rails.every(r => r.points.every(v => Math.abs(v.x) < 110)), 'no distant Beach rails');

    // The same floor must be drawn and ridden at the entrance, bowl, ship,
    // rock quarter, former exit and out on the sand beyond the skatepark.
    const ray = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0, -1, 0));
    for (const [x, z] of [[40.56, 5.16], [11.48, -2.56], [-23, -5], [-58, -12], [46.18, 34.87], [0, 90]]) {
      ray.ray.origin.set(x, 60, z);
      const drawn = ray.intersectObject(drawing)[0].point.y * PARK_SCALE;
      ray.ray.origin.multiplyScalar(PARK_SCALE);
      const ridden = level.raycastGround(ray)[0]?.point.y;
      assert.ok(Math.abs(drawn - ridden) < .02, `floor at ${x},${z}: drawn ${drawn}, ridden ${ridden}`);
    }

    const p = new Player(scene);
    p.rawInput = makeInput();
    const step = (n, buttons = {}) => {
      const input = makeInput(buttons);
      for (let i = 0; i < n; i++) {
        p.camDir.copy(p.axisF);
        p.step(CONST.fixedStep, input, level);
        level.update(CONST.fixedStep);
        input.consumeEdges();
      }
    };
    p.respawn(level, true);
    step(30);
    assert.ok(level.parkCamera && p.freeSkate && p.parkBoardStanding && p.grounded);
    assert.ok(p.pos.distanceTo(park.spawn) < .02 && p.axisF.dot(park.heading) > .99);
    assert.equal(p.travelDir, 'S', 'the westward start uses free park controls');
    step(90, {moveY: 1});
    assert.ok(p.pos.x < park.spawn.x - 8 && !p.isBailing, 'ride out towards the bowls');

    const rail = level.rails.find(r => r.object.name === 'grind_middle');
    const at = rail.pointAt(rail.totalLength * .2), along = rail.tangentAt(rail.totalLength * .2);
    p.resetPosition(level, at, along);
    p.pos.y = at.y + .7;
    Object.assign(p, {state: 'air', grounded: false, groundHit: null, speed: 9, vVel: -1});
    step(30, {grindHeld: true, grindPressed: true});
    assert.equal(p.state, 'grind');
    assert.equal(p.grindRail, rail);
    p.respawn(level, true);
    step(15);
    assert.ok(p.parkBoardStanding && p.pos.distanceTo(park.spawn) < .02);

    // The archive's measured approaches in tools/shopify-park-browser-checks.mjs,
    // now relative to the model. Both the concrete and the rock are transitions.
    for (const [wall, position, heading, speed] of [
      ['atlantis', [11.4826, 2.477, -2.57812], [0, 0, 1], 21],
      ['rock_quarter', [-51.53689, 3.583, -11.25563], [-.970855, 0, -.239666], 35],
    ]) {
      p.resetPosition(level, new THREE.Vector3(...position).multiplyScalar(PARK_SCALE), new THREE.Vector3(...heading));
      p.speed = speed * Math.sqrt(PARK_SCALE);
      let air = 0;
      for (let i = 0; i < 240; i++) {
        step(1);
        if (p.vertAir) air++;
        else if (air && p.grounded) break;
      }
      assert.ok(air > 10 && p.grounded && !p.isBailing, `launch and return on ${wall}`);
      assert.equal(p.groundHit?.name, wall);
    }
    // Beyond the full extent of the sand there is no water to catch a fall.
    p.resetPosition(level, new THREE.Vector3(0, level.killY + .2, 320), park.heading);
    Object.assign(p, {state: 'air', grounded: false, groundHit: null, vVel: -20});
    step(3);
    assert.equal(p.state, 'dead');
    step(240);
    assert.ok(p.grounded && p.parkBoardStanding && p.pos.distanceTo(park.spawn) < .02);
    console.log('Shopify Atlantis passed. Dry terrain, draw and collision alignment, spawn, roll, grind, vert returns and respawn.');
  } finally {
    globalThis.fetch = fetch;
    console.warn = warn;
    level?.dispose();
  }
});
