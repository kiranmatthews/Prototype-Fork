import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {computeBoundsTree, acceleratedRaycast} from 'three-mesh-bvh';
import {withSkateRuntime, makeInput} from './jungle-cup-harness.mjs';

// BoneMan against the kinds of collider the Shopify parks are made of: a floor
// with a mirrored twin, walls that lean either way, a slab overhead, a ledge
// inside one collider and a convex panel. Each one used to let him into, under
// or through the map. The park is handed to the level by the adapter's own
// adoptPark, so this is the collision the game runs.
//   STUDY=1     print what happens without judging it
//   UNSORTED=1  hand the colliders over as they were imported, unsorted (the
//               import before this check existed; most cases then fail)
const STUDY = process.env.STUDY === '1', UNSORTED = process.env.UNSORTED === '1';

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
  const {BoneManRuntime, adoptPark} = await server.ssrLoadModule('/src/shopifySkate/native.ts');
  const {parkColliderGeometry, parkColliderMesh, PARK_WALL_NORMAL_Y, PARK_BODY} = await server.ssrLoadModule('/src/shopifySkate/parkColliders.ts');
  const {mapParkTransitions} = await server.ssrLoadModule('/src/shopifySkate/parkGeometry.ts');
  const {ParkSurfaceIndex} = await server.ssrLoadModule('/src/parkSurfaceIndex.ts');
  const {MeshCopings} = await server.ssrLoadModule('/src/meshCopings.ts');
  const tuning = JSON.stringify(TUNING), passed = [];
  const p = new Player(scene); p.competitionMode = false; p.endlessDeaths = true;
  let level = null, solids = [];
  const FLOOR = box(-150, 150, -1, 0, -150, 150);
  const triangles = meshes => meshes.reduce((sum, mesh) => sum + mesh.geometry.index.count / 3, 0);
  /** A park handed over the way the adapter hands one over. `ramps` names the
   * colliders the archive marks as ramps; `sorted: false` hands the colliders
   * over as they were imported. */
  const park = (colliders, {ramps = [], sorted = !UNSORTED} = {}) => {
    level?.dispose(); for (const mesh of solids) mesh.geometry.dispose();
    level = BoneManRuntime.prototype.makeLevel.call({scene});
    const entries = colliders.map(({name, shape, mirrored}) => {
      const mesh = parkColliderMesh(parkColliderGeometry(shape, mirrored), name);
      mesh.updateMatrixWorld(true);
      return {moving: false, parts: [mesh]};
    });
    for (const entry of entries) {
      if (!ramps.includes(entry.parts[0].name)) continue;
      for (const {mesh, source} of mapParkTransitions([entry.parts[0]], true)) {
        if (mesh !== source) entry.parts.push(mesh);
        Object.assign(mesh.userData, {vert: true, authoredVertMesh: true, pipeTransition: true});
      }
    }
    const before = triangles(entries.flatMap(entry => entry.parts));
    if (sorted) solids = adoptPark(level, entries, [], []);
    else {
      const meshes = entries.flatMap(entry => entry.parts);
      for (const mesh of meshes) { computeBoundsTree.call(mesh.geometry); mesh.raycast = acceleratedRaycast; }
      level.addCollisionSurfaces(meshes, []);
      level.parkSurfaces = new ParkSurfaceIndex(meshes);
      level.meshCopings = new MeshCopings([], meshes);
      solids = [];
    }
    const floors = entries.flatMap(entry => entry.parts);
    const swept = (kind, name) => solids.filter(mesh => mesh.userData.parkSolid === kind && mesh.name === name).length;
    return {entries, floors, solids, swept, kept: before === triangles([...floors, ...solids])};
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
    if (STUDY || UNSORTED) { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}: ${detail}`); return; }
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
        const built = park([{name: 'floor', shape: FLOOR}, {name, shape: wall}]);
        if (mode === 'board' && !UNSORTED) {
          check(`${name} becomes a wall mesh`, built.swept('wall', name) === 1 && built.kept, `${built.swept('wall', name)} wall meshes, every triangle kept: ${built.kept}`);
          // The engine's side sweep reads a wall by its normal in the mesh's own frame.
          const mesh = built.solids.find(each => each.userData.parkSolid === 'wall'), position = mesh.geometry.getAttribute('position'), index = mesh.geometry.index;
          let steepest = 0;
          for (let i = 0; i < index.count; i += 3) {
            const [a, b, c] = [0, 1, 2].map(e => new THREE.Vector3().fromBufferAttribute(position, index.getX(i + e)));
            steepest = Math.max(steepest, Math.abs(new THREE.Triangle(a, b, c).getNormal(new THREE.Vector3()).y));
          }
          check(`${name} stands upright in its own frame`, steepest <= .01, `steepest normal y ${steepest.toFixed(5)}`);
        }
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
      const built = park([{name: 'floor', shape: FLOOR}, {name: 'slab', shape: slab}]);
      if (!UNSORTED) check('an underside becomes a scenery mesh', built.swept('scenery', 'slab') === 1 && built.kept, `${built.swept('scenery', 'slab')} scenery meshes, every triangle kept: ${built.kept}`);
      place(0, .1, 0);
      let highest = -Infinity;
      run(8, f => ({jumpHeld: true, jumpPressed: f === 0}), () => { highest = Math.max(highest, p.pos.y); });
      run(6, f => ({jumpHeld: f < 5, jumpPressed: f === 0, jumpReleased: f === 5}), () => { highest = Math.max(highest, p.pos.y); });
      run(90, {}, () => { highest = Math.max(highest, p.pos.y); });
      check('a slab overhead stops a jump', highest < 2.2 && p.grounded && p.pos.y < .1, `highest feet ${highest.toFixed(2)}, ends ${at()}`);
    }

    // 5. A ledge inside one collider: leaving the upper deck is a drop to the lower one, outside the solid.
    for (const [height, speed] of [[1.1, 7], [.5, 14], [.4, 20], [.9, 3], [1.1, 0], [.5, 0]]) {
      const top = .2 + height, steps = join(box(-4, 4, 0, top, -8, 6), box(-4, 4, 0, .2, -60, -8));
      const built = park([{name: 'floor', shape: FLOOR}, {name: 'two decks', shape: steps}]);
      if (!UNSORTED) check('each deck of a collider is a mesh of its own', built.entries[1].parts.length === 2 && built.kept,
        `${built.entries[1].parts.length} ground meshes, every triangle kept: ${built.kept}`);
      place(0, top + .1, 2);
      if (speed) roll(speed);
      let inside = 0;
      run(speed ? 100 : 260, f => ({moveY: p.pos.z > -9 ? 1 : 0}), () => { if (p.pos.z > -7.95 && p.pos.y < top - .1) inside++; });
      check(`a ${height} m ledge inside one collider is ${speed ? `rolled off at ${speed} m/s` : 'walked off'}`,
        inside === 0 && p.pos.z < -9 && Math.abs(p.pos.y - .2) < .1, `ticks inside the upper deck ${inside}, ends ${at()}`);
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
      const built = park([{name: 'floor', shape: FLOOR}, {name: 'convex panel', shape: panel}]);
      check('a convex collider has faces', triangles([...built.floors, ...built.solids]) === 12 + 12, `${triangles([...built.floors, ...built.solids])} triangles`);
      place(0, .1, 0);
      let deepest = Infinity;
      run(150, {moveY: 1}, () => { deepest = Math.min(deepest, p.pos.z); });
      check('a convex collider stops him', deepest > -11.6, `deepest z ${deepest.toFixed(2)}, ends ${at()}`);
    }

    // The engine sweeps the body against both sides of a face. The faces below
    // lie behind ground he rides, and must leave that ride as it was.

    // 8. A bank with a leaning back: he rides up its slope as he did before the sort.
    for (const [name, lean] of [['a back that leans back', .3], ['a back that overhangs', -.3]]) {
      const bank = solid([[-4, 0, -4], [4, 0, -4], [4, 0, -8 - lean], [-4, 0, -8 - lean]], [[-4, 2.8, -7.99], [4, 2.8, -7.99], [4, 2.8, -8], [-4, 2.8, -8]]);
      const climb = sorted => {
        const built = park([{name: 'floor', shape: FLOOR}, {name: 'bank', shape: bank}], {sorted});
        place(0, .1, 2);
        roll(12);
        const path = [];
        run(90, {moveY: 1}, () => path.push(p.pos.clone()));
        return {path, walls: built.swept('wall', 'bank'), text: `ends ${at()}`};
      };
      const imported = climb(false), sorted = climb(true);
      const apart = Math.max(...sorted.path.map((point, i) => point.distanceTo(imported.path[i])));
      check(`a bank with ${name} is ridden as imported`, sorted.walls === 0 && apart < .02,
        `${sorted.walls} wall meshes, paths ${apart.toFixed(3)} m apart; sorted ${sorted.text}; imported ${imported.text}`);
    }

    // 9. A steep bank made of a thin sheet: its own underside is behind the face he rides.
    {
      // 60 degrees: the face rises 3.46 over 2 metres of run.
      const face = [[-4, 0, -4], [4, 0, -4], [4, 3.46, -6], [-4, 3.46, -6]];
      const sheet = {
        vertices: [...face, ...face.map(([x, y, z]) => [x, y - .03, z - .052])].flat(),
        indices: [0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6],
      };
      const climb = sorted => {
        const built = park([{name: 'floor', shape: FLOOR}, {name: 'sheet', shape: sheet}], {sorted});
        place(0, .1, 2);
        roll(10);
        const path = [];
        run(70, {moveY: 1}, () => path.push(p.pos.clone()));
        return {path, scenery: built.swept('scenery', 'sheet'), text: `ends ${at()}`};
      };
      const imported = climb(false), sorted = climb(true);
      const apart = Math.max(...sorted.path.map((point, i) => point.distanceTo(imported.path[i])));
      check('a thin steep bank is ridden as imported', sorted.scenery === 0 && apart < .02,
        `${sorted.scenery} scenery meshes, paths ${apart.toFixed(3)} m apart; sorted ${sorted.text}; imported ${imported.text}`);
    }

    // 10. Beside a measured transition every face keeps the contact it was imported with.
    if (!UNSORTED) {
      // A quarter the archive marks as a ramp, and the same leaning wall twice: against it and well clear of it.
      const curve = [];
      for (let i = 0; i <= 8; i++) { const angle = i / 8 * Math.PI / 2; curve.push([3 * Math.sin(angle), 3 - 3 * Math.cos(angle)]); }
      const vertices = [], indices = [];
      curve.forEach(([run, rise]) => vertices.push([-4, rise, -4 - run], [4, rise, -4 - run]));
      for (let i = 0; i < 8; i++) indices.push(i * 2, i * 2 + 1, i * 2 + 3, i * 2, i * 2 + 3, i * 2 + 2);
      const quarter = {vertices: vertices.flat(), indices};
      const wall = z => solid([[5, 0, z], [9, 0, z], [9, 0, z - 2], [5, 0, z - 2]], [[5, 3, z - .3], [9, 3, z - .3], [9, 3, z - 2], [5, 3, z - 2]]);
      const built = park([{name: 'floor', shape: FLOOR}, {name: 'quarter', shape: quarter}, {name: 'near wall', shape: wall(-5)}, {name: 'far wall', shape: wall(-40)}], {ramps: ['quarter']});
      check('a transition is measured', built.entries[1].parts.some(mesh => mesh.userData.vert === true), built.entries[1].parts.map(mesh => mesh.userData.vert).join());
      check('faces beside a transition are left as imported', built.swept('wall', 'near wall') === 0 && built.swept('wall', 'far wall') === 1 && built.kept,
        `near wall ${built.swept('wall', 'near wall')} wall meshes, far wall ${built.swept('wall', 'far wall')}, every triangle kept: ${built.kept}`);
    }

    // The sorter reasons about the engine's own body. Hold its figures to the engine's.
    const half = CONST.playerHalf, ball = Math.max(half.x, half.z) + .02;
    for (const [name, mine, engine] of [['height', PARK_BODY.height, half.y * 2], ['side', PARK_BODY.side, half.x], ['ball', PARK_BODY.ball, ball], ['ball centre', PARK_BODY.ballCentre, ball + .06]])
      assert.ok(Math.abs(mine - engine) < 1e-9, `the body the sorter assumes is the body the engine sweeps: ${name} ${mine} against ${engine}`);
    assert.match(readFileSync(new URL('../src/meshSideCollisions.ts', import.meta.url), 'utf8'), /soleClearance: \.25,/, 'the side sweep keeps its sole clearance');
    assert.match(readFileSync(new URL('../src/worldSolids.ts', import.meta.url), 'utf8'), /q\.ignoreGround&&this\.normal\.dot\(q\.supportNormal\?\?UP\)>\.65/, 'the sweeps keep their ground normal');
    assert.equal(PARK_WALL_NORMAL_Y, .2, 'the wall tilt matches the archive');
    assert.equal(JSON.stringify(TUNING), tuning, 'the native movement tuning is unchanged');
    if (!STUDY && !UNSORTED) console.log('PASS Shopify park collision: ' + passed.join(', '));
  } finally { level?.dispose(); for (const mesh of solids) mesh.geometry.dispose(); }
}, {levelEntry: {id: 'shopify-harness', name: 'Shopify harness', data: {v: 1, name: 'Shopify harness', spawn: [0, 0, 0], killY: -60, components: []}}});
