import assert from 'node:assert/strict';
import {computeBoundsTree, acceleratedRaycast} from 'three-mesh-bvh';
import {withSkateRuntime, makeInput} from './jungle-cup-harness.mjs';

// BoneMan against the kinds of collider the Shopify parks are made of: a floor
// with a mirrored twin, walls that lean either way, a slab overhead, a ledge
// inside one collider and a convex panel. Each one used to let him into, under
// or through the map. STUDY=1 prints what happens without judging it.
const STUDY = process.env.STUDY === '1';

// A solid with four corners below and four above, both rings anticlockwise
// seen from above (x-z+, x+z+, x+z-, x-z-), faces wound to look outwards.
const solid = (bottom, top) => ({
  vertices: [...bottom, ...top].flat(),
  indices: [0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7,
    ...[0, 1, 2, 3].flatMap(i => { const j = (i + 1) % 4; return [i, j, j + 4, i, j + 4, i + 4]; })],
});
const box = (x0, x1, y0, y1, z0, z1) => solid(
  [[x0, y0, z1], [x1, y0, z1], [x1, y0, z0], [x0, y0, z0]], [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]]);
const join = (...parts) => {
  const vertices = [], indices = [];
  for (const part of parts) { const base = vertices.length / 3; vertices.push(...part.vertices); indices.push(...part.indices.map(i => i + base)); }
  return {vertices, indices};
};
const mirror = shape => ({vertices: shape.vertices.map((v, i) => i % 3 === 0 ? -v : v), indices: shape.indices});

await withSkateRuntime(async ({THREE, server, scene, Player, CONST, TUNING}) => {
  globalThis.location = window.location;
  const {BoneManRuntime} = await server.ssrLoadModule('/src/shopifySkate/native.ts');
  const {parkColliderGeometry, parkColliderMesh, PARK_WALL_NORMAL_Y} = await server.ssrLoadModule('/src/shopifySkate/parkColliders.ts');
  const {ParkSurfaceIndex} = await server.ssrLoadModule('/src/parkSurfaceIndex.ts');
  const {MeshCopings} = await server.ssrLoadModule('/src/meshCopings.ts');
  const tuning = JSON.stringify(TUNING), passed = [];
  const p = new Player(scene); p.competitionMode = false; p.endlessDeaths = true;
  let level = null;
  const FLOOR = box(-150, 150, -1, 0, -150, 150);
  /** A park built the way the adapter builds one: every collider a closed-deck mesh of its own. */
  const park = (colliders) => {
    level?.dispose();
    level = BoneManRuntime.prototype.makeLevel.call({scene});
    const meshes = colliders.map(({name, shape, mirrored}) => {
      const mesh = parkColliderMesh(parkColliderGeometry(shape, mirrored), name);
      mesh.updateMatrixWorld(true); computeBoundsTree.call(mesh.geometry); mesh.raycast = acceleratedRaycast;
      return mesh;
    });
    level.addCollisionSurfaces(meshes, []);
    level.parkSurfaces = new ParkSurfaceIndex(meshes);
    level.meshCopings = new MeshCopings([], meshes);
    return meshes;
  };
  const heading = new THREE.Vector3(0, 0, -1);
  const tick = (input = {}) => {
    p.camDir.copy(heading); p.step(CONST.fixedStep, makeInput(input), level); level.update(CONST.fixedStep); p.commitRenderStep(level);
  };
  const place = (x, y, z) => {
    p.enterLevel('shopify-skate');
    p.respawn(level, true, true, {position: new THREE.Vector3(x, y, z), heading});
    for (let i = 0; i < 30; i++) tick();
  };
  /** Mounted and rolling at a chosen speed, the way a run-up would arrive. */
  const roll = speed => {
    for (let i = 0; i < 40 && !p.boardRolling; i++) tick({moveY: 1, jumpHeld: true, jumpPressed: i === 0});
    assert.equal(p.boardRolling, true, 'the rider mounts');
    for (let i = 0; i < 20; i++) tick({moveY: 1});
    p.speed = speed;
  };
  const run = (frames, input, watch) => {
    for (let f = 0; f < frames; f++) { tick(typeof input === 'function' ? input(f) : input); watch?.(f); }
  };
  const at = () => `(${p.pos.toArray().map(v => v.toFixed(2)).join(', ')}) ${p.state}${p.grounded ? ' grounded' : ''}${p.isBailing ? ' bailing' : ''}`;
  const check = (name, ok, detail) => {
    if (STUDY) { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}: ${detail}`); return; }
    assert.ok(ok, `${name}: ${detail}`); passed.push(name);
  };

  try {
    // 1. A mirrored instance arrives inside out. Its top must still hold him.
    {
      const deck = box(-4, 4, 0, 2, -6, 6);
      park([{name: 'floor', shape: FLOOR}, {name: 'mirrored deck', shape: mirror(deck), mirrored: true}]);
      place(0, 2.1, 0);
      run(40, {moveY: 1});
      check('mirrored collider holds its top', p.grounded && Math.abs(p.pos.y - 2) < .05, at());
    }

    // 2-3. Walls that lean five or six degrees either way, met on the board and on foot.
    for (const [name, lean] of [['leaning-back wall', -.4], ['overhanging wall', .4]]) {
      // The face he meets runs from z=-10 at the floor to z=-10+lean at the top, four metres up.
      const wall = solid([[-6, 0, -10], [6, 0, -10], [6, 0, -16], [-6, 0, -16]], [[-6, 4, -10 + lean], [6, 4, -10 + lean], [6, 4, -16], [-6, 4, -16]]);
      for (const mode of ['board', 'foot']) {
        park([{name: 'floor', shape: FLOOR}, {name, shape: wall}]);
        place(0, .1, 0);
        if (mode === 'board') roll(11);
        let deepest = Infinity, highest = -Infinity;
        run(150, {moveY: 1}, () => { deepest = Math.min(deepest, p.pos.z); highest = Math.max(highest, p.pos.y); });
        check(`${name} stops him (${mode})`, deepest > -10.6 && highest < 1.2, `deepest z ${deepest.toFixed(2)}, highest y ${highest.toFixed(2)}, ends ${at()}`);
      }
    }

    // 4. A slab overhead: a jump meets its underside and comes back down.
    {
      const slab = box(-4, 4, 2.2, 2.7, -4, 4);
      park([{name: 'floor', shape: FLOOR}, {name: 'slab', shape: slab}]);
      place(0, .1, 0);
      let highest = -Infinity;
      run(8, f => ({jumpHeld: true, jumpPressed: f === 0}), () => { highest = Math.max(highest, p.pos.y); });
      run(6, f => ({jumpHeld: f < 5, jumpPressed: f === 0, jumpReleased: f === 5}), () => { highest = Math.max(highest, p.pos.y); });
      run(90, {}, () => { highest = Math.max(highest, p.pos.y); });
      check('a slab overhead stops a jump', highest < 2.2 && p.grounded && p.pos.y < .1, `highest feet ${highest.toFixed(2)}, ends ${at()}`);
    }

    // 5. A ledge inside one collider: rolling off the upper deck is a drop to the lower one, outside the solid.
    for (const [height, speed] of [[1.1, 7], [.5, 14], [.4, 20], [.9, 3]]) {
      const top = .2 + height, steps = join(box(-4, 4, 0, top, -8, 6), box(-4, 4, 0, .2, -60, -8));
      park([{name: 'floor', shape: FLOOR}, {name: 'two decks', shape: steps}]);
      place(0, top + .1, 2);
      roll(speed);
      let inside = 0;
      run(100, f => ({moveY: p.pos.z > -9 ? 1 : 0}), () => { if (p.pos.z > -7.95 && p.pos.y < top - .1) inside++; });
      check(`a ${height} m ledge inside one collider is rolled off at ${speed} m/s`, inside === 0 && p.pos.z < -9 && Math.abs(p.pos.y - .2) < .1,
        `ticks inside the upper deck ${inside}, ends ${at()}`);
    }

    // 6. A deck whose sides lean out: rolling off its edge is a drop, not a ride down the wall.
    {
      const deck = solid([[-4.3, 0, 6], [4.3, 0, 6], [4.3, 0, -8.3], [-4.3, 0, -8.3]], [[-4, 3, 6], [4, 3, 6], [4, 3, -8], [-4, 3, -8]]);
      park([{name: 'floor', shape: FLOOR}, {name: 'leaning deck', shape: deck}]);
      place(0, 3.1, 2);
      roll(7);
      let rodeWall = 0, inside = 0;
      run(120, {moveY: 1}, () => {
        if (p.grounded && p.pos.y > .3 && p.pos.y < 2.7) rodeWall++;
        if (p.pos.z > -7.9 && p.pos.y < 2.8) inside++;
      });
      check('a leaning side is dropped past', rodeWall === 0 && inside === 0 && p.pos.y < .1 && p.pos.z < -8.3, `ticks riding the wall ${rodeWall}, inside ${inside}, ends ${at()}`);
    }

    // 7. A convex collider carries corners and no faces. It is still a floor and a wall.
    {
      const panel = {vertices: box(-3, 3, 0, 1.5, -12, -11.6).vertices, indices: null};
      const [, mesh] = park([{name: 'floor', shape: FLOOR}, {name: 'convex panel', shape: panel}]);
      check('a convex collider has faces', mesh.geometry.index.count === 36, `${mesh.geometry.index.count} indices`);
      place(0, .1, 0);
      let deepest = Infinity;
      run(150, {moveY: 1}, () => { deepest = Math.min(deepest, p.pos.z); });
      check('a convex collider stops him', deepest > -11.6, `deepest z ${deepest.toFixed(2)}, ends ${at()}`);
    }

    check('the wall tilt matches the archive', PARK_WALL_NORMAL_Y === .2, String(PARK_WALL_NORMAL_Y));
    assert.equal(JSON.stringify(TUNING), tuning, 'the native movement tuning is unchanged');
    if (!STUDY) console.log('PASS Shopify park collision: ' + passed.join(', '));
  } finally { level?.dispose(); }
}, {levelEntry: {id: 'shopify-harness', name: 'Shopify harness', data: {v: 1, name: 'Shopify harness', spawn: [0, 0, 0], killY: -60, components: []}}});
