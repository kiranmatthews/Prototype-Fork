// Run with bot.mjs --shore. Check the rendered, transformed bank pieces
// against the whole moving pad or log, including the waterline skirt.
import assert from 'node:assert/strict';

export async function checkShore({ l, source, server, THREE }) {
  const { kineticPose } = await server.ssrLoadModule('/src/kineticPlatforms.ts');
  const { meshScenerySolid } = await server.ssrLoadModule('/src/worldSurfaceBinding.ts');
  const water = source.components.filter(c => c.materialStyle === 'lime-water');
  const plants = source.components.filter(c => c.t === 'decor' && c.tn === 1);
  assert.ok(water.length && plants.length && plants.every(c => c.scenerySolid === false));
  for (const c of water) {
    assert.ok(!meshScenerySolid(c) && c.solid === false, c.nm);
    assert.equal(c.uvs?.length, c.vertices.length / 3 * 2, c.nm);
  }
  // Match each individual editor piece to a live batch transform before
  // testing its triangles. This also checks the editor and play paths agree.
  const { LimewireArt } = await server.ssrLoadModule('/src/limewireArt.ts');
  const editor = new THREE.Group(), art = new LimewireArt(editor, { value: 0 }, false);
  for (const c of plants) art.plant(c);
  editor.updateMatrixWorld(true);
  const points = [], at = new THREE.Matrix4(), live = new Set();
  const key = (mesh, m) => mesh.material.name + ':' + m.elements.map(Math.fround).join(',');
  let drawn = 0, drums = 0;
  l.root.updateMatrixWorld(true);
  l.root.traverse(mesh => {
    if (mesh.material?.userData?.limeWater) {
      assert.ok(!l.groundMeshes.includes(mesh));
      drawn++;
    }
    if (!mesh.isBatchedMesh || !mesh.name.startsWith('Limewire · ')) return;
    assert.equal(mesh.userData.solidSurface, 'none');
    for (let i = 0; i < mesh.maxInstanceCount; i++) {
      mesh.getMatrixAt(i, at);
      live.add(key(mesh, at.premultiply(mesh.matrixWorld)));
    }
  });
  assert.equal(drawn, water.length);
  assert.equal(editor.children.length, plants.length);
  editor.traverse(mesh => {
    if (!mesh.isMesh) return;
    const name = mesh.parent.name, p = mesh.geometry.attributes.position, vertices = [];
    assert.ok(live.has(key(mesh, mesh.matrixWorld)), 'Missing from live game: ' + name);
    if (mesh.material.name === 'Limewire · hazardous waste') drums++;
    for (let j = 0; j < p.count; j++) vertices.push(new THREE.Vector3().fromBufferAttribute(p, j).applyMatrix4(mesh.matrixWorld));
    points.push({ name, vertices, bounds: new THREE.Box3().setFromPoints(vertices) });
  });
  art.dispose();
  assert.equal(drums, plants.filter(c => c.dkind === 'grovedrum').length);

  const pads = source.components.filter(c => c.t === 'mover' && c.grindTopTriangles);
  // All copies in a current trace the same path at different times.
  const currents = new Map(source.components.filter(c => c.floating).map(c => [c.p.join(), c]));
  const v = new THREE.Vector3();
  let minimum = Infinity;
  for (const c of [...pads, ...currents.values()]) {
    if (c.floating) assert.equal(c.dkind, 'carvedlog');
    const base = new THREE.Vector3(...c.p), axis = new THREE.Vector3();
    axis[c.axis] = c.travelSign ?? 1;
    // The widest leaves reach 1.265 m off the grind. Cover them and
    // the full bow wave, including its transparent tips past the cuts.
    const rx = c.floating ? 1.3 : c.s[0]/2, rz = c.floating ? c.len/2 + .65 : c.s[2]/2;
    const reach = Math.max(rx,rz) + 4;
    for (let i = 0; i <= 144; i++) {
      const t = (i * Math.PI/72 - c.phase) / c.speed;
      if (c.floating) v.copy(base).addScaledVector(axis, c.amp * (i/72 - 1));
      else kineticPose(base, axis, c.amp, c.speed, c.phase, t, c.orbit, v);
      const yaw = ((c.yaw ?? 0) + (c.spin ?? 0)*t) * Math.PI/180;
      const sn = Math.sin(yaw), cs = Math.cos(yaw);
      for (const { name, bounds, vertices } of points) {
        if (bounds.distanceToPoint(v) > reach) continue;
        for (const p of vertices) {
          if (p.y < v.y - (c.floating ? 1 : .52) || p.y > v.y + 3.1) continue;
          const dx = p.x-v.x, dz = p.z-v.z, x = Math.abs(dx*cs-dz*sn), z = Math.abs(dz*cs+dx*sn);
          const gap = c.floating ? Math.max(x-rx, z-rz) : (Math.sqrt((x/rx)**2 + (z/rz)**2)-1)*Math.min(rx,rz);
          if (gap < 0) assert.fail(name + ' over ' + c.nm + ' at sample ' + i);
          minimum = Math.min(minimum, gap);
        }
      }
    }
  }
  console.log('PASS', drawn, 'water meshes,', plants.length, 'placements,', drums, 'waste barrels,',
    pads.length, 'pads and', currents.size, 'log paths.', Number.isFinite(minimum) ? 'Closest bank vertex ' + minimum.toFixed(2) + ' m' : '');
}
