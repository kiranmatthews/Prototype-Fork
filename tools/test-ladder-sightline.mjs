import assert from 'node:assert/strict';
import { withSkateRuntime } from './jungle-cup-harness.mjs';

// Also exercise an editor-authored diagonal landing with no names or groups.
const yaw = 37, angle = yaw * Math.PI / 180;
const custom = { id: 'custom-climb', name: 'Climb', data: {
  v: 1, name: 'Climb', spawn: [0, .1, 2], killY: -8, components: [
    { t: 'platform', p: [0, -.5, 0], s: [30, 1, 30] },
    { t: 'ropeladder', p: [0, 5.6, 0], len: 5.6, yaw },
    { t: 'platform', p: [-2 * Math.sin(angle), 5.35, -2 * Math.cos(angle)], s: [2, .5, 3.8], yaw },
    { t: 'gate', p: [0, 0, -12] },
  ],
} };

await withSkateRuntime(async ({ THREE, server, scene, Level, level: diagonal }) => {
  const { findLevel } = await server.ssrLoadModule('/src/level.ts');
  const lab = findLevel('side-pipe-lab-forward');
  const components = lab.data.components.filter(c =>
    ['platform', 'wall', 'ladder', 'ropeladder', 'rigging', 'wumpa', 'gate'].includes(c.t));
  const forward = new Level(scene, { ...lab, data: { ...lab.data, components } });
  scene.updateMatrixWorld(true);
  try {
    for (const level of [diagonal, forward]) {
      const view = level.ladderSightline;
      for (const ladder of level.ladders) {
        const feet = ladder.anchor.clone().addScaledVector(ladder.out, -6.75);
        feet.y -= ladder.len;
        if (ladder.rigging) feet.addScaledVector(ladder.right, -1.85);
        const eye = feet.clone().addScaledVector(ladder.out, 6.5);
        eye.y += 7.5;
        const direction = feet.clone().setY(feet.y + 1.1).sub(eye).normalize();
        const ray = new THREE.Raycaster(eye, direction);
        const hit = ray.intersectObjects(level.groundMeshes, false)[0];
        assert.ok(hit && Math.abs(hit.point.y - ladder.anchor.y) < .001, 'the solid landing actually blocks the rider');
        const deck = hit.object, original = deck.material, geometry = deck.geometry;
        const meshes = [];
        ladder.root.traverse(o => { if (o.isMesh) meshes.push([o, o.material]); });
        view.enabled = false;
        view.apply(eye, feet);
        assert.equal(deck.material, original, 'side shot remains opaque');
        view.enabled = true;
        view.apply(eye, feet);
        const window = deck.material;
        assert.ok(window !== original && window.transparent && !original.transparent);
        assert.equal(deck.geometry, geometry);
        assert.equal(window.map, original.map);
        assert.equal(ray.intersectObject(deck)[0].distance, hit.distance, 'no support change');
        view.restore();
        assert.equal(deck.material, original);

        // On the far side of the frame, the moving cords, all rungs, and
        // both materials of the net must participate without losing the braid.
        for (const point of [eye, feet]) point.addScaledVector(ladder.out, 4.5);
        if (ladder.rigging) {
          const nearby = view.parts.filter(part => part.mesh.material.isMeshPhysicalMaterial);
          assert.ok(nearby.length, 'include the fruit on the net');
          view.apply(eye, feet);
          assert.ok(nearby.some(part => part.mesh.material.transparent), 'fruit between the lens and rider clears too');
          view.restore();
          for (const part of nearby) assert.equal(part.mesh.material, part.original);
        }
        view.apply(eye, feet);
        for (const [mesh, material] of meshes) {
          assert.notEqual(mesh.material, material);
          for (const variant of [mesh.material].flat()) {
            const shader = { ...THREE.ShaderLib.lambert, uniforms: {} };
            variant.onBeforeCompile(shader);
            assert.ok(variant.transparent && shader.uniforms.ladderFeet.value.equals(feet));
            assert.match(shader.fragmentShader, /diffuseColor\.a \*=/);
            if (variant.name.includes('hemp')) assert.ok(shader.uniforms.ropeRelief);
          }
        }
        view.restore();
        for (const [mesh, material] of meshes) assert.equal(mesh.material, material);
        for (const point of [eye, feet]) point.addScaledVector(ladder.out, 6);
        view.apply(eye, feet);
        assert.equal(deck.material, original, 'clear run-up');
        for (const [mesh, material] of meshes) assert.equal(mesh.material, material, 'the climbing face stays solid');
        view.restore();
      }
    }
  } finally { forward.dispose(); }
  console.log('PASS ladder sightlines through landings, steel, moving cords and rigging, diagonal placements, side and clear views');
}, { levelEntry: custom });
