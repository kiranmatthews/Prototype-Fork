// A bail sphere against a triangle without area must get a finite contact or
// none. The boardwalk's rope lashings taper each end of the strand to a point,
// so every end has triangles with a repeated corner; the ragdoll narrowphase
// once divided by their zero edge length, and the one NaN contact turned the
// whole solve, the rider and his bounds into NaN (Bail Lab, Beachside rope rail,
// replayed during a fall: he "died" of a Nitro crate 375 m away).
import assert from 'node:assert/strict';
import { Body, Sphere, World } from 'cannon-es';
import * as THREE from 'three';
import { createServer } from 'vite';

const server = await createServer({ appType: 'custom', logLevel: 'silent', server: { middlewareMode: true } });
try {
  const { BailScenery } = await server.ssrLoadModule('/src/character/bailScenery.ts');
  const { BAIL_SCENERY } = await server.ssrLoadModule('/src/character/skaterRagdoll.ts');
  const { installFastRagdollNarrowphase } = await server.ssrLoadModule('/src/character/fastRagdollNarrowphase.ts');

  // A strand built as the lashing coil is (src/woodPathMeshes.ts): rings of four
  // corners, the first and last rings drawn in to one point. Ring to ring it
  // bends, so that no two of its faces are coplanar.
  const rings = 7, sides = 4, positions = [], indices = [];
  for (let ring = 0; ring < rings; ring++) {
    const t = ring / (rings - 1), taper = Math.min(1, ring / 1.5, (rings - 1 - ring) / 1.5);
    const cx = -1.2 + 2.4 * t, cy = .35 * Math.sin(t * Math.PI * 1.5), cz = .2 * Math.cos(t * Math.PI);
    for (let side = 0; side < sides; side++) {
      const around = (side / sides) * Math.PI * 2;
      positions.push(cx, cy + Math.cos(around) * .28 * taper, cz + Math.sin(around) * .28 * taper);
    }
  }
  for (let ring = 0; ring < rings - 1; ring++)
    for (let side = 0; side < sides; side++) {
      const a = ring * sides + side, b = ring * sides + (side + 1) % sides, c = a + sides, d = b + sides;
      indices.push(a, b, c, b, d, c);
    }
  // and, past one tip, a sliver whose three corners lie on a line
  const line = positions.length / 3;
  positions.push(-1.5, 0, 0, -1.35, 0, 0, -1.25, 0, 0);
  indices.push(line, line + 1, line + 2);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial());
  mesh.rotation.set(.21, -.4, .09);
  mesh.position.set(.3, .8, -.5);
  mesh.updateMatrixWorld();

  const corner = i => new THREE.Vector3().fromArray(positions, indices[i] * 3);
  let withoutArea = 0;
  for (let i = 0; i < indices.length; i += 3) {
    const a = corner(i), b = corner(i + 1), c = corner(i + 2);
    if (b.clone().sub(a).cross(c.clone().sub(a)).lengthSq() === 0) withoutArea++;
  }
  assert.equal(withoutArea, 9, 'the strand has four triangles without area at each tip, and the sliver');

  const world = new World();
  installFastRagdollNarrowphase(world);
  const scenery = new BailScenery(world);
  scenery.update(new THREE.Vector3(.3, .8, -.5), undefined, { y: 0, normal: new THREE.Vector3(0, 1, 0), mesh }, null, null, 1 / 60, false);
  assert.equal(world.bodies.length, 1, 'the strand is one bail patch');
  assert.equal(world.bodies[0].shapes[0].indices.length, indices.length, 'with every triangle, those without area included');

  const sphere = new Body({ mass: 1, shape: new Sphere(.113), collisionFilterMask: BAIL_SCENERY });
  world.addBody(sphere);
  const tips = [new THREE.Vector3(-1.2, 0, .2), new THREE.Vector3(1.2, -.35, -.2), new THREE.Vector3(-1.38, 0, 0)]
    .map(p => p.applyMatrix4(mesh.matrixWorld));
  let seed = 0x5eed;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 0x100000000;
  let samples = 0, touching = 0, contacts = 0;
  for (const tip of tips)
    for (let i = 0; i < 400; i++) {
      const radius = .05 + random() * .3, u = random() * 2 - 1, angle = random() * Math.PI * 2;
      const across = Math.sqrt(1 - u * u) * radius;
      sphere.position.set(tip.x + Math.cos(angle) * across, tip.y + u * radius, tip.z + Math.sin(angle) * across);
      sphere.quaternion.set(0, 0, 0, 1);
      sphere.velocity.setZero(); sphere.angularVelocity.setZero(); sphere.aabbNeedsUpdate = true;
      world.step(1 / 60);
      samples++;
      if (world.contacts.length) touching++;
      for (const c of world.contacts) {
        const values = [...c.ni.toArray(), ...c.ri.toArray(), ...c.rj.toArray()];
        assert.ok(values.every(Number.isFinite), `contact at sample ${samples} is not finite: ${values}`);
        assert.ok(Math.abs(c.ni.length() - 1) < 1e-9, `contact normal at sample ${samples} is not a unit: ${c.ni.length()}`);
        contacts++;
      }
      const state = [...sphere.position.toArray(), ...sphere.velocity.toArray()];
      assert.ok(state.every(Number.isFinite), `sphere is not finite after sample ${samples}: ${state}`);
    }
  assert.ok(touching > 400 && contacts > 500, `exercise the tips: ${touching} of ${samples} samples touched, ${contacts} contacts`);
  console.log(JSON.stringify({ trianglesWithoutArea: withoutArea, samples, touching, contacts }));
  geometry.dispose(); mesh.material.dispose();
} finally { await server.close(); }
