import assert from 'node:assert/strict';
import {computeBoundsTree, acceleratedRaycast} from 'three-mesh-bvh';
import {withSkateRuntime, makeInput} from './jungle-cup-harness.mjs';

// BoneMan against two kinds of collider the Shopify parks hold that used to
// let him through the map: a mirrored instance, which arrives inside out, and
// a convex collider, which carries corners and no faces. The meshes are built
// by the adapter's own import and handed to the level the way it hands them.
//   STUDY=1  print what happens without judging it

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
// The archive mirrors an instance by its matrix and keeps the index order.
const mirror = shape => ({vertices: shape.vertices.map((v, i) => i % 3 === 0 ? -v : v), indices: shape.indices});

await withSkateRuntime(async ({THREE, server, scene, Player, CONST, TUNING}) => {
  globalThis.location = window.location;
  const {BoneManRuntime} = await server.ssrLoadModule('/src/shopifySkate/native.ts');
  const {parkColliderGeometry, parkColliderMesh} = await server.ssrLoadModule('/src/shopifySkate/parkColliders.ts');
  const {ParkSurfaceIndex} = await server.ssrLoadModule('/src/parkSurfaceIndex.ts');
  const {MeshCopings} = await server.ssrLoadModule('/src/meshCopings.ts');
  const tuning = JSON.stringify(TUNING), passed = [];
  const p = new Player(scene); p.competitionMode = false; p.endlessDeaths = true;
  let level = null;
  const FLOOR = box(-150, 150, -1, 0, -150, 150);
  const park = colliders => {
    level?.dispose();
    level = BoneManRuntime.prototype.makeLevel.call({scene});
    const meshes = colliders.map(({name, shape, mirrored}) => {
      const mesh = parkColliderMesh(parkColliderGeometry(shape, mirrored), name);
      mesh.updateMatrixWorld(true);
      computeBoundsTree.call(mesh.geometry); mesh.raycast = acceleratedRaycast;
      return mesh;
    });
    level.addCollisionSurfaces(meshes, []);
    level.parkSurfaces = new ParkSurfaceIndex(meshes);
    level.meshCopings = new MeshCopings([], meshes);
    return meshes;
  };
  /** How many faces of a closed solid look into it, judged from its middle. */
  const inward = mesh => {
    const position = mesh.geometry.getAttribute('position'), index = mesh.geometry.index;
    const centre = new THREE.Box3().setFromBufferAttribute(position).getCenter(new THREE.Vector3());
    const face = new THREE.Triangle(), normal = new THREE.Vector3(), middle = new THREE.Vector3();
    let count = 0;
    for (let i = 0; i < index.count; i += 3) {
      face.setFromAttributeAndIndices(position, index.getX(i), index.getX(i + 1), index.getX(i + 2));
      if (face.getNormal(normal).dot(face.getMidpoint(middle).sub(centre)) < 0) count++;
    }
    return count;
  };
  const triangles = mesh => mesh.geometry.index.count / 3;
  const heading = new THREE.Vector3(0, 0, -1);
  const tick = (input = {}) => {
    p.camDir.copy(heading); p.step(CONST.fixedStep, makeInput(input), level); level.update(CONST.fixedStep); p.commitRenderStep(level);
  };
  const place = (x, y, z) => {
    p.enterLevel('shopify-skate');
    p.respawn(level, true, true, {position: new THREE.Vector3(x, y, z), heading});
    for (let i = 0; i < 30; i++) tick();
  };
  const at = () => `(${p.pos.toArray().map(v => v.toFixed(2)).join(', ')}) ${p.state}${p.grounded ? ' grounded' : ''}`;
  const check = (name, ok, detail) => {
    if (STUDY) { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}: ${detail}`); return; }
    assert.ok(ok, `${name}: ${detail}`); passed.push(name);
  };

  try {
    // 1. A mirrored instance arrives inside out. Flipped, every face looks out
    // again and its top holds him, standing and walking.
    {
      const deck = box(-4, 4, 0, 2, -6, 6);
      const [, insideOut] = park([{name: 'floor', shape: FLOOR}, {name: 'mirrored deck', shape: mirror(deck)}]);
      // The fixture must be the fault: unflipped, every face looks inwards
      // and he drops through the top he was put down on.
      place(0, 2.1, 0);
      check('an unmarked mirrored collider is inside out', inward(insideOut) === triangles(insideOut) && p.pos.y < 1,
        `${inward(insideOut)} of ${triangles(insideOut)} faces look inwards, ends ${at()}`);

      const [, flipped] = park([{name: 'floor', shape: FLOOR}, {name: 'mirrored deck', shape: mirror(deck), mirrored: true}]);
      check('a mirrored collider is turned to face outwards', inward(flipped) === 0, `${inward(flipped)} of ${triangles(flipped)} faces look inwards`);
      place(0, 2.1, 0);
      check('a mirrored collider holds him standing', p.grounded && Math.abs(p.pos.y - 2) < .05, at());
      for (let i = 0; i < 40; i++) tick({moveY: 1});
      check('a mirrored collider holds him walking', p.grounded && Math.abs(p.pos.y - 2) < .05 && p.pos.z < -1, at());

      const [, plain] = park([{name: 'floor', shape: FLOOR}, {name: 'deck', shape: deck}]);
      check('an unmirrored collider is left as it is', inward(plain) === 0, `${inward(plain)} of ${triangles(plain)} faces look inwards`);
    }

    // 2. A convex collider carries corners and no faces. It was dropped from
    // the import. Its hull is a floor to stand on and a wall to be stopped by.
    {
      const panel = {vertices: box(-3, 3, 0, 1.5, -12, -11.6).vertices, indices: null};
      const [, hull] = park([{name: 'floor', shape: FLOOR}, {name: 'convex panel', shape: panel}]);
      check('a convex collider has faces', triangles(hull) === 12 && inward(hull) === 0, `${triangles(hull)} triangles, ${inward(hull)} look inwards`);
      place(0, .1, 0);
      let deepest = Infinity;
      for (let i = 0; i < 150; i++) { tick({moveY: 1}); deepest = Math.min(deepest, p.pos.z); }
      check('a convex collider stops him', deepest > -11.6 && deepest < -10, `deepest z ${deepest.toFixed(2)}, ends ${at()}`);

      const block = {vertices: box(-3, 3, 0, 1.5, -3, 3).vertices, indices: null};
      park([{name: 'floor', shape: FLOOR}, {name: 'convex block', shape: block}]);
      place(0, 1.6, 0);
      check('a convex collider holds him', p.grounded && Math.abs(p.pos.y - 1.5) < .05, at());
    }

    assert.equal(parkColliderGeometry({vertices: [0, 0, 0, 1, 0, 0, 0, 1, 0], indices: null}), null, 'three corners make no solid');
    assert.equal(parkColliderGeometry({}), null, 'an unknown shape is left out');
    assert.equal(JSON.stringify(TUNING), tuning, 'the native movement tuning is unchanged');
    if (!STUDY) console.log('PASS Shopify park collision: ' + passed.join(', '));
  } finally { level?.dispose(); }
}, {levelEntry: {id: 'shopify-harness', name: 'Shopify harness', data: {v: 1, name: 'Shopify harness', spawn: [0, 0, 0], killY: -60, components: []}}});
