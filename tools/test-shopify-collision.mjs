import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {computeBoundsTree, acceleratedRaycast} from 'three-mesh-bvh';
import {withSkateRuntime, makeInput} from './jungle-cup-harness.mjs';

// BoneMan against the kinds of collider the Shopify parks are made of: a floor
// with a mirrored twin, walls that lean either way, a slab overhead, a ledge
// inside one collider, a convex panel, a ramp drawn with plain walls, rocks
// standing in a seabed that rises into a bank, and a rock that is a ramp
// itself and dips under that seabed. Each one used to let him into, under or
// through the map. Each park is drawn here in the rider's metres. It is
// measured for transitions at the archive's scale by the adapter's own
// mapPark, enlarged by its enlargePark and handed to the level by its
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
  // The embedded runtime also loads the text settings in this headless DOM.
  document.documentElement.style.setProperty ??= () => {};
  const {BoneManRuntime, adoptPark, enlargePark, ownTransition} = await server.ssrLoadModule('/src/shopifySkate/native.ts');
  const {RIDER_SCALE} = await server.ssrLoadModule('/src/shopifySkate/riderScale.ts');
  const {boundParkRaycast, parkColliderGeometry, parkColliderMesh, PARK_WALL_NORMAL_Y, PARK_BODY} = await server.ssrLoadModule('/src/shopifySkate/parkColliders.ts');
  const {mapPark, PARK_FOLLOWED_BEND} = await server.ssrLoadModule('/src/shopifySkate/parkGeometry.ts');
  const {ParkSurfaceIndex} = await server.ssrLoadModule('/src/parkSurfaceIndex.ts');
  const {MeshCopings} = await server.ssrLoadModule('/src/meshCopings.ts');
  const tuning = JSON.stringify(TUNING), passed = [];
  const p = new Player(scene); p.competitionMode = false; p.endlessDeaths = true;
  // The colliders are tried under the engine alone, as they were before the main game took the board
  // rules: the Shopify page marks its rider this way and wraps his step with its own copies of them.
  p.hostRideRules = true;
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
      const mesh = parkColliderMesh(parkColliderGeometry({...shape, vertices: shape.vertices.map(v => v * RIDER_SCALE)}, mirrored), name);
      mesh.updateMatrixWorld(true);
      return {moving: false, parts: [mesh]};
    });
    // As the adapter does it: the park is measured in the archive's metres,
    // the archive's ramps with its hint, each transition is owned with the
    // rims it was given, and the whole is enlarged into the rider's metres.
    const rims = [], owner = new Map(entries.map(entry => [entry.parts[0], entry]));
    for (const {mesh, source, paths} of mapPark(entries.map(({parts: [mesh]}) => ({meshes: [mesh], hinted: ramps.includes(mesh.name)})))) {
      if (mesh !== source) owner.get(source).parts.push(mesh);
      ownTransition(mesh, paths); rims.push(...paths);
    }
    enlargePark(entries, rims);
    const before = triangles(entries.flatMap(entry => entry.parts));
    if (sorted) solids = adoptPark(level, entries, [], rims);
    else {
      const meshes = entries.flatMap(entry => entry.parts);
      for (const mesh of meshes) { computeBoundsTree.call(mesh.geometry); mesh.raycast = acceleratedRaycast; }
      level.addCollisionSurfaces(meshes, []);
      level.parkSurfaces = new ParkSurfaceIndex(meshes);
      level.meshCopings = new MeshCopings(rims, meshes);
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

    // The same steps, made from separate colliders or one joined
    // staircase. Start and finish on long landings in both directions.
    for (const [rise, runLength] of [[.24, .48], [.72, 1.4]]) {
      const count = 8, end = 3 + (count - 1) * runLength, height = count * rise;
      const boxes = Array.from({length: count}, (_, i) =>
        box(-5, 5, -.05, (i + 1) * rise, i === count - 1 ? -end - 8 : -3 - (i + 1) * runLength, -3 - i * runLength));
      const shapes = rise < .5 ? boxes : [join(...boxes)];
      park([{name: 'floor', shape: FLOOR}, ...shapes.map((shape, i) => ({name: 'step ' + i, shape}))]);
      for (const descending of [false, true]) {
        place(0, descending ? height + .1 : .1, descending ? -end - 2 : 0);
        let maxChange = 0, previous = p.pos.y, detached = 0;
        for (let f = 0; f < 180; f++) {
          tick({moveY: descending ? -1 : 1});
          const drawn = p.pos.y + p.stepRenderOffsetY;
          maxChange = Math.max(maxChange, Math.abs(drawn - previous)); previous = drawn;
          if (!p.grounded || p.state !== 'ride') detached++;
          if (descending ? p.pos.z > -1 : p.pos.z < -end - 1) break;
        }
        check(`walk ${descending ? 'down' : 'up'} ${rise} m risers`,
          !detached && maxChange < .18 && (descending ? p.pos.z > -1 && p.pos.y < .05 : p.pos.z < -end - 1 && Math.abs(p.pos.y - height) < .05),
          `${at()}, ${detached} detached ticks, largest drawn step ${maxChange}`);
        place(0, descending ? height + .1 : .1, descending ? -end - 2 : 0);
        let crawling = true;
        previous = p.pos.y; maxChange = 0;
        for (let f = 0; f < 1100; f++) {
          tick({moveY: descending ? -1 : 1, grabHeld: true});
          const drawn = p.pos.y + p.stepRenderOffsetY;
          maxChange = Math.max(maxChange, Math.abs(drawn - previous)); previous = drawn;
          crawling &&= p.crawling && p.grounded && p.state === 'ride';
          if (descending ? p.pos.z > -1 : p.pos.z < -end - 1) break;
        }
        check(`crawl ${descending ? 'down' : 'up'} ${rise} m risers`, crawling && maxChange < .085 &&
          (descending ? p.pos.z > -1 && p.pos.y < .05 : p.pos.z < -end - 1 && Math.abs(p.pos.y - height) < .05),
          `${at()}, largest drawn step ${maxChange}`);
      }
    }

    // The end wall of a sideways slope is one long triangle. Its uphill
    // vertex must neither trap a runner nor open the same wall from below.
    {
      const bank = solid([[-6, 0, 0], [6, 0, 0], [6, 0, -8], [-6, 0, -8]],
        [[-6, 2, 0], [6, 6, 0], [6, 6, -8], [-6, 2, -8]]);
      park([{name: 'floor', shape: FLOOR}, {name: 'bank', shape: bank}]);
      for (const x of [-1, 1]) {
        place(x, 4 + x / 3 + .1, -3);
        let left = false, peak = 0;
        run(100, {moveY: 1}, () => {
          left ||= !p.grounded;
          peak = Math.max(peak, Math.hypot(p.pos.x - p.prevPos.x, p.pos.z - p.prevPos.z) / CONST.fixedStep);
        });
        check(`leave the pitched bank at x=${x}`, left && p.grounded && p.pos.z < -9 && p.pos.y < .05 &&
          peak < TUNING.walkSpeed + .1, `${at()}, fastest step ${peak}`);
        place(x, .1, -10);
        run(70, {moveY: -1});
        check(`the bank stays solid from below at x=${x}`, p.grounded && p.pos.z < -8.3 && p.pos.y < .05, at());
      }
    }

    // A broad pitched ceiling meets the head while the small collision
    // capsule still has room. Preserve travel along it and away from it.
    {
      const roof = solid([[-5, 4, 2], [5, 4, 2], [5, 1, -4], [-5, 1, -4]],
        [[-5, 5, 2], [5, 5, 2], [5, 2, -4], [-5, 2, -4]]);
      park([{name: 'floor', shape: FLOOR}, {name: 'roof', shape: roof}]);
      const from = new THREE.Vector3(0, 0, 0), to = new THREE.Vector3(0, .45, 0), normal = new THREE.Vector3();
      const blocked = level.parkSurfaces.resolveOverhang(from, to, 2.72, false, normal);
      check('slope meets the crown', blocked && Math.abs(to.y - .28) < .01, String(to.y));
      from.set(0, 0, -.55); to.set(.15, 0, -.7);
      level.parkSurfaces.resolveOverhang(from, to, 2.72, true, normal);
      check('slide under ramp', Math.abs(to.x - .15) < .001 && to.z >= -.561 && to.y === 0, String(to.toArray()));
      from.copy(to); to.z += .3;
      check('walk back out', !level.parkSurfaces.resolveOverhang(from, to, 2.72, true, normal), String(to.toArray()));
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

    // Steering while the wheels briefly lose support on a lip must not
    // initiate a scored spin or turn a short drop into a failed trick.
    {
      park([{name: 'floor', shape: FLOOR}, {name: 'landing', shape: box(-8, 8, 0, .45, -8, 6)}]);
      place(0, .55, 2); roll(20);
      let air = 0, spin = 0, bail = false;
      run(65, () => ({moveX: p.pos.z < -7.7 && p.pos.z > -12 ? 1 : 0}), () => {
        if (!p.grounded) air++;
        spin = Math.max(spin, Math.abs(p.grabSpinAngle));
        bail ||= p.isBailing;
      });
      check('steer over a shallow drop', air > 0 && !bail && spin === 0 && p.pos.z < -12 && p.grounded,
        `${at()}, ${air} airborne ticks, ${spin} radians`);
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

    // 11. A ramp the archive names is drawn with plain walls: its sides and the
    // back of its deck. They are walls, not a second transition to drop in on.
    if (!UNSORTED) {
      // A bank up to a deck four metres high. A stack stands against the back wall.
      const ramp = solid([[-4, 0, -4], [4, 0, -4], [4, 0, -16], [-4, 0, -16]], [[-4, 4, -10], [4, 4, -10], [4, 4, -16], [-4, 4, -16]]);
      const built = park([{name: 'floor', shape: FLOOR}, {name: 'named ramp', shape: ramp}, {name: 'stack', shape: box(-4, 4, 0, 1.5, -24, -16)}], {ramps: ['named ramp']});
      const owned = built.entries[1].parts.filter(mesh => mesh.userData.vert === true);
      check('only the bank of a named ramp is a transition', owned.length === 1 && triangles(owned) === 2 && built.kept,
        `${owned.length} transition meshes of ${triangles(owned)} triangles, every triangle kept: ${built.kept}`);
      place(0, 4.1, -12);
      roll(7);
      let rodeWall = 0, inside = 0;
      run(140, {moveY: 1}, () => {
        if (p.grounded && p.pos.z < -15.9 && p.pos.z > -16.8 && p.pos.y > 1.7 && p.pos.y < 3.8) rodeWall++;
        if (p.pos.z < -16.1 && p.pos.z > -23.9 && p.pos.y < 1.4) inside++;
      });
      check('the wall behind a deck is dropped past', rodeWall === 0 && inside === 0 && p.pos.z < -16.5,
        `ticks riding the wall ${rodeWall}, inside the stack ${inside}, ends ${at()}`);
    }

    // 12. A wall a board can roll up onto stays part of its transition.
    if (!UNSORTED) {
      // A quarter that goes on up a metre and a half past vertical's start.
      const curve = [];
      for (let i = 0; i <= 8; i++) { const angle = i / 8 * Math.PI / 2; curve.push([3 * Math.sin(angle), 3 - 3 * Math.cos(angle)]); }
      curve.push([3, 4.5]);
      const vertices = [], indices = [];
      curve.forEach(([run, rise]) => vertices.push([-4, rise, -4 - run], [4, rise, -4 - run]));
      for (let i = 0; i < 9; i++) indices.push(i * 2, i * 2 + 1, i * 2 + 3, i * 2, i * 2 + 3, i * 2 + 2);
      const built = park([{name: 'floor', shape: FLOOR}, {name: 'vert quarter', shape: {vertices: vertices.flat(), indices}}], {ramps: ['vert quarter']});
      const owned = built.entries[1].parts.filter(mesh => mesh.userData.vert === true);
      // All of it but the lowest row, which is as flat as a deck.
      check('a wall above its curve stays in the transition', triangles(owned) === 16, `${triangles(owned)} of 18 triangles, 16 expected`);
      place(0, .1, 2);
      roll(12);
      let highest = -Infinity, deepest = Infinity;
      run(150, {moveY: 1}, () => { highest = Math.max(highest, p.pos.y); deepest = Math.min(deepest, p.pos.z); });
      check('the wall above a curve is ridden', highest > 3.2 && deepest > -7.3, `highest ${highest.toFixed(2)}, deepest z ${deepest.toFixed(2)}, ends ${at()}`);

      // The same curve under a flat wall with an arched top, cut the way the
      // archive cuts the front of a ramp: as a fan. The sliver under the
      // arch's right shoulder lies beside the triangle that leads up to it,
      // with its middle the lower of the two.
      const arch = [[-4, 3], [-3, 4.3], [-1.5, 4.42], [0, 4.5], [1.5, 4.4], [2.6, 4.15], [3.6, 3.4], [4, 3]];
      const [left, right, ...top] = [16, 17, 18, 19, 20, 21, 22, 23], corner = [left, ...top, right];
      const fan = [[0, 7, 6], [0, 6, 1], [1, 6, 4], [4, 6, 5], [1, 4, 2], [2, 4, 3]];
      const front = {
        vertices: [...vertices.slice(0, 18), ...arch.slice(1, 7).map(([x, y]) => [x, y, -7])].flat(),
        indices: [...indices.slice(0, 48), ...fan.flat().map(i => corner[i])],
      };
      const fanned = park([{name: 'floor', shape: FLOOR}, {name: 'arched quarter', shape: front}], {ramps: ['arched quarter']});
      const whole = fanned.entries[1].parts.filter(mesh => mesh.userData.vert === true);
      check('a flat wall cut as a fan stays whole in its transition', triangles(whole) === 14 + fan.length,
        `${triangles(whole)} of ${16 + fan.length} triangles, ${14 + fan.length} expected`);
      // Straight up under the shoulder and back down the same line. Left out
      // of the transition, the sliver stands in the wall he is on as a wall
      // of its own, and turns him aside as he reaches it.
      place(2.6, .1, 2);
      roll(10);
      let over = -Infinity;
      run(170, {}, () => { if (p.pos.z < -6.8) over = Math.max(over, p.pos.y); });
      check('a sliver of a fan is ridden with the rest of its wall', over > 4.2 && Math.abs(p.pos.x - 2.6) < .5,
        `highest on the wall ${over.toFixed(2)}, the sliver's top 4.15, ends ${at()}`);
    }

    // Forty metres of ground climbing gently towards a quarter, in strips.
    const seabedHeight = z => (10 - z) * .15;
    const seabed = () => {
      const profile = [];
      for (let z = 10; z >= -30; z -= 4) profile.push([z, seabedHeight(z)]);
      for (let i = 1; i <= 8; i++) { const angle = .149 + i / 8 * (Math.PI / 2 - .149); profile.push([-30 - 3 * (Math.sin(angle) - Math.sin(.149)), 6 + 3 * (Math.cos(.149) - Math.cos(angle))]); }
      const vertices = [], indices = [];
      profile.forEach(([z, y]) => vertices.push([-12, y, z], [12, y, z]));
      for (let i = 0; i + 1 < profile.length; i++) indices.push(i * 2, i * 2 + 1, i * 2 + 3, i * 2, i * 2 + 3, i * 2 + 2);
      return {vertices: vertices.flat(), indices};
    };

    // 13. A seabed that rises into a bank is ground, away from the bank, and a
    // rock standing in it is a rock.
    if (!UNSORTED) {
      // Two rocks standing in the ground half way up: one whose face leans back
      // five degrees, a wall, and a boulder whose face slopes at fifty-five.
      const rock = solid([[-11, 2, -10], [-1, 2, -10], [-1, 2, -16], [-11, 2, -16]], [[-11, 7, -10.4], [-1, 7, -10.4], [-1, 7, -16], [-11, 7, -16]]);
      const boulder = solid([[1, 2, -10], [11, 2, -10], [11, 2, -16], [1, 2, -16]], [[1, 7, -13.5], [11, 7, -13.5], [11, 7, -16], [1, 7, -16]]);
      const built = park([{name: 'floor', shape: box(-150, 150, -3, -2, -150, 150)}, {name: 'seabed', shape: seabed()},
        {name: 'rock', shape: rock}, {name: 'boulder', shape: boulder}], {ramps: ['seabed']});
      const owned = built.entries[1].parts.filter(mesh => mesh.userData.vert === true), ground = built.entries[1].parts.filter(mesh => mesh.userData.vert !== true);
      check('gentle ground far from a bank is not its transition', triangles(owned) >= 16 && triangles(owned) <= 20 && triangles(ground) >= 16,
        `${triangles(owned)} transition triangles, ${triangles(ground)} of ground`);
      check('a rock in the ground becomes a wall mesh', built.swept('wall', 'rock') === 1 && built.kept, `${built.swept('wall', 'rock')} wall meshes, every triangle kept: ${built.kept}`);
      place(-6, 1.6, 0);
      roll(11);
      let deepest = Infinity;
      run(150, {moveY: 1}, () => { deepest = Math.min(deepest, p.pos.z); });
      check('a rock standing in the ground stops him', deepest > -10.7, `deepest z ${deepest.toFixed(2)}, ends ${at()}`);
      place(6, 1.6, 0);
      roll(11);
      let inside = 0;
      run(150, {moveY: 1}, () => {
        if (Math.abs(p.pos.x - 6) < 4.5 && p.pos.z < -11.5 && p.pos.z > -15.5 && p.pos.y < Math.min(7, 2 + (-10 - p.pos.z) * 5 / 3.5) - .5) inside++;
      });
      check('a boulder standing in the ground is not ridden through', inside === 0, `ticks inside the boulder ${inside}, ends ${at()}`);
    }

    // 14. A rock that is a ramp itself, its curve starting under the seabed.
    // The wheels follow a transition and nothing else, so the seabed over the
    // rock has to stay part of one: they followed the rock down through it.
    if (!UNSORTED) {
      // A quarter of eight metres' radius that starts 1.2 m under the seabed
      // and comes out of it at forty degrees, far from the seabed's own bank.
      const curve = [];
      for (let i = 0; i <= 8; i++) { const angle = i / 8 * Math.PI / 2; curve.push([8 * Math.sin(angle), 8 - 8 * Math.cos(angle)]); }
      const vertices = [], indices = [];
      curve.forEach(([run, rise]) => vertices.push([2, seabedHeight(-6) - 1.2 + rise, -6 - run], [10, seabedHeight(-6) - 1.2 + rise, -6 - run]));
      for (let i = 0; i < 8; i++) indices.push(i * 2, i * 2 + 1, i * 2 + 3, i * 2, i * 2 + 3, i * 2 + 2);
      const built = park([{name: 'floor', shape: box(-150, 150, -3, -2, -150, 150)}, {name: 'seabed', shape: seabed()},
        {name: 'rock quarter', shape: {vertices: vertices.flat(), indices}}], {ramps: ['seabed', 'rock quarter']});
      const ground = built.entries[1].parts.filter(mesh => mesh.userData.vert !== true), cover = built.entries[1].parts.filter(mesh => mesh.userData.vert === true);
      // The bank and its run-in, as in 13, and the three strips of seabed the rock comes through or lies just under.
      check('the seabed over a rock quarter stays a transition, and the rest is ground', triangles(cover) === 18 + 3 && triangles(ground) === 15,
        `${triangles(cover)} transition triangles, ${triangles(ground)} of ground`);
      // Up the rock and back down it, across the line where it leaves the seabed.
      const ride = (x, frames) => {
        place(x, seabedHeight(4) + .1, 4);
        roll(11);
        let under = 0, highest = -Infinity, furthest = Infinity;
        run(frames, {moveY: 1}, () => {
          if (Math.abs(p.pos.x) > 11.5) return;
          furthest = Math.min(furthest, p.pos.z);
          // Over the seabed's own strips. He may fly on past the bank or roll off the low end.
          if (p.pos.z > 9.5 || p.pos.z < -29.5) return;
          under = Math.max(under, seabedHeight(p.pos.z) - p.pos.y); highest = Math.max(highest, p.pos.y - seabedHeight(p.pos.z));
        });
        return {under, highest, furthest, text: `deepest under the seabed ${under.toFixed(2)}, highest above it ${highest.toFixed(2)}, furthest z ${furthest.toFixed(2)}, ends ${at()}`};
      };
      const rock = ride(6, 300);
      check('a rock quarter is ridden up from the seabed', rock.highest > 1.5, rock.text);
      check('a rock quarter is left for the seabed, not under it', rock.under < .3, rock.text);
      // To the seabed's own bank: ground, the seabed over the rock, ground again, the bank.
      const bank = ride(-6, 480);
      check('the bank of a seabed is reached across its ground', bank.furthest < -30 && bank.under < .3, bank.text);
    }

    // 15. A mesh is asked about a ray only where the ray reaches it, and answers as it did.
    {
      // A leaning, turned block, the mesh the adapter would make of it.
      // It is one that moves: the adapter measures a fixed collider's box once.
      const block = parkColliderMesh(parkColliderGeometry(box(-2, 2, 0, 1.5, -3, 3)), 'block', true);
      block.position.set(40, 2, -15); block.rotation.set(.3, .7, -.2); block.updateMatrixWorld(true);
      let asked = 0;
      const stock = block.raycast;
      block.raycast = function (ray, hits) { asked++; stock.call(this, ray, hits); };
      boundParkRaycast(block);
      const ray = new THREE.Raycaster(), origin = new THREE.Vector3(), direction = new THREE.Vector3();
      const cast = (limit = Infinity) => { ray.set(origin, direction); ray.near = 0; ray.far = limit; return ray.intersectObject(block, false); };
      direction.set(0, -1, 0);
      origin.set(40, 20, -15);
      const over = cast().length;
      asked = 0; origin.set(60, 20, -15); const beside = cast().length, besideAsked = asked;
      asked = 0; origin.set(40, 20, -15); const short = cast(10).length, shortAsked = asked;
      check('a ray that misses a mesh does not ask it', over > 0 && beside === 0 && besideAsked === 0 && short === 0 && shortAsked === 0,
        `hits from above ${over}; beside it ${beside} hits, asked ${besideAsked} times; stopping short ${short} hits, asked ${shortAsked} times`);
      // Rays from every side, at every angle, with and without an end: the same hits as the mesh gives unasked.
      let seed = 11, differences = 0, hits = 0, skipped = 0;
      const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      const same = () => {
        for (let i = 0; i < 4000; i++) {
          origin.set(random() - .5, random() - .5, random() - .5).multiplyScalar(24).add(block.position);
          // Straight down, level, and towards somewhere near the block.
          if (i % 5 === 0) direction.set(0, -1, 0);
          else direction.set(random() - .5, random() - .5, random() - .5).multiplyScalar(8).add(block.position).sub(origin);
          if (i % 5 === 1) direction.y = 0;
          direction.normalize();
          const limit = i % 3 === 0 ? Infinity : random() * 20;
          asked = 0;
          const bounded = cast(limit).map(hit => hit.distance.toFixed(6)).join();
          if (!asked) skipped++;
          ray.set(origin, direction); ray.near = 0; ray.far = limit;
          const unbounded = []; stock.call(block, ray, unbounded);
          const exact = unbounded.sort((a, b) => a.distance - b.distance).map(hit => hit.distance.toFixed(6)).join();
          if (exact) hits++;
          if (exact !== bounded) differences++;
        }
      };
      same();
      // The box follows a collider that moves.
      block.position.set(-30, 5, 22); block.rotation.set(-.5, 1.9, .4); block.updateMatrixWorld(true);
      same();
      check('a mesh behind its box answers every ray as it did', differences === 0 && hits > 1000 && skipped > 4000,
        `${differences} of 8000 rays answered differently, ${hits} of them hit, ${skipped} never reached the mesh`);
      // A fixed collider, as the adapter hands it over: a part cut from a
      // wider collider, bounded by its own triangles and not by the corners
      // it shares.
      const wide = parkColliderGeometry(join(box(-2, 2, 0, 1.5, -3, 3), box(30, 34, 0, 1.5, -3, 3)));
      const part = parkColliderMesh(wide.clone(), 'part');
      part.geometry.setIndex([...wide.index.array].slice(0, wide.index.count / 2));
      part.position.set(10, 1, 4); part.rotation.set(.2, -.4, .1); part.updateMatrixWorld(true);
      const whole = part.raycast;
      part.raycast = function (ray, hits) { asked++; whole.call(this, ray, hits); };
      boundParkRaycast(part);
      let wrong = 0, reached = 0, struck = 0;
      for (let i = 0; i < 4000; i++) {
        origin.set(random() - .5, random() - .5, random() - .5).multiplyScalar(24).add(part.position);
        if (i % 4 === 0) direction.set(0, -1, 0);
        else direction.set(random() - .5, random() - .5, random() - .5).multiplyScalar(8).add(part.position).sub(origin);
        direction.normalize();
        ray.set(origin, direction); ray.near = 0; ray.far = i % 3 === 0 ? Infinity : random() * 20;
        asked = 0;
        const bounded = ray.intersectObject(part, false).map(hit => hit.distance.toFixed(6)).join();
        if (asked) reached++;
        const unbounded = []; whole.call(part, ray, unbounded);
        const exact = unbounded.sort((a, b) => a.distance - b.distance).map(hit => hit.distance.toFixed(6)).join();
        if (exact) struck++;
        if (exact !== bounded) wrong++;
      }
      // Over the far half of the collider, which this part does not hold.
      direction.set(0, -1, 0); origin.set(32, 0, 0).applyMatrix4(part.matrixWorld).setY(30);
      ray.set(origin, direction); ray.near = 0; ray.far = Infinity; asked = 0;
      const far = ray.intersectObject(part, false).length;
      check('a part is bounded by its own triangles', wrong === 0 && struck > 500 && reached < 3000 && far === 0 && asked === 0,
        `${wrong} of 4000 rays answered differently, ${struck} hit, ${reached} reached the part; over the collider's other half ${far} hits, asked ${asked} times`);
    }

    // The sorter reasons about the engine's own body. Hold its figures to the engine's.
    const half = CONST.playerHalf, ball = Math.max(half.x, half.z) + .02;
    for (const [name, mine, engine] of [['height', PARK_BODY.height, half.y * 2], ['side', PARK_BODY.side, half.x], ['ball', PARK_BODY.ball, ball], ['ball centre', PARK_BODY.ballCentre, ball + .06]])
      assert.ok(Math.abs(mine - engine) < 1e-9, `the body the sorter assumes is the body the engine sweeps: ${name} ${mine} against ${engine}`);
    const {MeshSideCollisions} = await server.ssrLoadModule('/src/meshSideCollisions.ts');
    for (const offset of [-.01, .01]) {
      const sides = new MeshSideCollisions();
      const height = PARK_BODY.soleClearance + offset;
      const curb = new THREE.Mesh(new THREE.BoxGeometry(4, height, .1));
      curb.position.y = height / 2;
      curb.updateMatrixWorld();
      sides.add(curb, () => true);
      assert.equal(sides.resolve(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 0, -1),
        half, new THREE.Vector3()), offset > 0, 'the side sweep keeps its sole clearance');
      sides.dispose();
      curb.geometry.dispose();
    }
    assert.match(readFileSync(new URL('../src/worldSolids.ts', import.meta.url), 'utf8'), /q\.ignoreGround&&this\.normal\.dot\(q\.supportNormal\?\?UP\)>\.65/, 'the sweeps keep their ground normal');
    assert.equal(PARK_WALL_NORMAL_Y, .2, 'the wall tilt matches the archive');
    assert.match(readFileSync(new URL('../src/player.ts', import.meta.url), 'utf8'), /if \(normal\.dot\(this\.rideNormal\) <= 0\.25\) continue;/, 'the wheels follow a bend as they did');
    assert.equal(PARK_FOLLOWED_BEND, .25, 'the bend a transition is followed around is the engine\'s');
    assert.equal(JSON.stringify(TUNING), tuning, 'the native movement tuning is unchanged');
    if (!STUDY && !UNSORTED) console.log('PASS Shopify park collision: ' + passed.join(', '));
  } finally { level?.dispose(); for (const mesh of solids) mesh.geometry.dispose(); }
}, {levelEntry: {id: 'shopify-harness', name: 'Shopify harness', data: {v: 1, name: 'Shopify harness', spawn: [0, 0, 0], killY: -60, components: []}}});
