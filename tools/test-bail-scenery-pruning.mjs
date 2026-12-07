// Compare the bail mesh accelerator with Cannon's original ordered contact and
// ray queries, including a rotated, sloped deck with a hole and a sharp edge.
import assert from 'node:assert/strict';
import { Body, RaycastResult, Sphere, Trimesh, Vec3, World } from 'cannon-es';
import * as THREE from 'three';
import { createServer } from 'vite';

const server = await createServer({ appType: 'custom', logLevel: 'silent', server: { middlewareMode: true } });
try {
  const { BailScenery } = await server.ssrLoadModule('/src/character/bailScenery.ts');
  const { BAIL_SCENERY } = await server.ssrLoadModule('/src/character/skaterRagdoll.ts');
  const geometry = new THREE.PlaneGeometry(7, 7, 24, 24).rotateX(-Math.PI / 2);
  const points = geometry.getAttribute('position'), original = geometry.index.array, kept = [];
  for (let i = 0; i < points.count; i++) points.setY(i, .1 * Math.sin(points.getX(i) * 3));
  for (let i = 0; i < original.length; i += 3) {
    const x = points.getX(original[i]), z = points.getZ(original[i]);
    if (x < -.3 || x > .45 || z < -.6 || z > .8) kept.push(original[i], original[i + 1], original[i + 2]);
  }
  geometry.setIndex(kept);
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  mesh.rotation.set(.13, .56, -.07);
  mesh.scale.set(.86, 1.3, 1.1);
  mesh.position.set(1.2, -.4, -.6);
  mesh.updateMatrixWorld();
  const root = new THREE.Vector3(1, .2, -1), normal = new THREE.Vector3(0, 1, 0);
  function fixture(reference) {
    const world = new World();
    const scenery = new BailScenery(world);
    scenery.update(root, undefined, { y: 0, normal, mesh }, null, null, 1 / 60, false);
    const shape = world.bodies[0].shapes[0], tree = shape.tree;
    if (reference) {
      const stock = new Trimesh(Array.from(shape.vertices), Array.from(shape.indices));
      assert.deepEqual(shape.edges, stock.edges);
      assert.deepEqual(shape.aabb, stock.aabb);
      assert.equal(shape.boundingSphereRadius, stock.boundingSphereRadius);
      assert.deepEqual(shape.normals, stock.normals);
    }
    const query = reference ? Object.getPrototypeOf(tree).aabbQuery : tree.aabbQuery;
    let candidates = 0;
    tree.aabbQuery = function (box, result) {
      const start = result.length;
      query.call(this, box, result);
      candidates += result.length - start;
      return result;
    };
    const sphere = new Body({ mass: 1, shape: new Sphere(.17), collisionFilterMask: BAIL_SCENERY });
    world.addBody(sphere);
    return { world, sphere, count: () => candidates };
  }
  const reference = fixture(true), optimized = fixture(false);
  const result = new RaycastResult(), from = new Vec3(), to = new Vec3();
  let rays = 0, hits = 0, contacts = 0;
  let seed = 0x123;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 0x100000000;
  for (let i = 0; i < 900; i++) {
    const x = random() * 9 - 3, z = random() * 9 - 5;
    from.set(x, 2, z);
    to.set(x + (random() - .5) * 2, -2, z + (random() - .5) * 2);
    const y = random() * .9 - .8;
    const sample = ({ world, sphere }) => {
      result.reset();
      const hit = world.raycastClosest(from, to, { collisionFilterMask: BAIL_SCENERY, skipBackfaces: true }, result);
      const ray = hit ? [result.hitFaceIndex, ...result.hitPointWorld.toArray(), ...result.hitNormalWorld.toArray()] : null;
      sphere.position.set(x, y, z);
      sphere.quaternion.set(0, 0, 0, 1);
      sphere.velocity.setZero(); sphere.angularVelocity.setZero(); sphere.aabbNeedsUpdate = true;
      world.step(1 / 60);
      return { ray, contacts: world.contacts.map(c => [...c.ni.toArray(), ...c.ri.toArray(), ...c.rj.toArray()]) };
    };
    const expected = sample(reference), actual = sample(optimized);
    assert.deepEqual(actual, expected, 'ray or ordered true contacts changed at sample ' + i);
    rays++; hits += Number(!!actual.ray); contacts += actual.contacts.length;
  }
  assert.ok(hits > 200 && contacts > 40, 'exercise real triangles and contacts');
  assert.ok(optimized.count() < reference.count() * .25, 'prune most triangle candidates');
  console.log(JSON.stringify({ rays, hits, contacts, originalCandidates: reference.count(), retainedCandidates: optimized.count() }));
  geometry.dispose(); mesh.material.dispose();
} finally { await server.close(); }
