import assert from 'node:assert/strict';
import { createServer } from 'vite';
import * as THREE from 'three';

const noop = () => {};
const ctx = new Proxy({ createLinearGradient: () => ({ addColorStop: noop }), createRadialGradient: () => ({ addColorStop: noop }), measureText: text => ({ width: text.length * 8 }) }, { get: (target, key) => target[key] ?? noop });
globalThis.document = { createElement: () => ({ width: 1, height: 1, getContext: () => ctx }) };
const server = await createServer({ appType: 'custom', logLevel: 'silent', cacheDir: '.motion-playtest-cache/crate-test-vite-cache', server: { middlewareMode: true } });
try {
  const art = await server.ssrLoadModule('/src/crateArt.ts');
  const { CrateEffects } = await server.ssrLoadModule('/src/crateEffects.ts');
  const { WorldSolids } = await server.ssrLoadModule('/src/worldSolids.ts');
  const report = [];
  for (const kind of art.CRATE_ART_KINDS) {
    const a = art.createCrateArt(kind, 2), b = art.createCrateArt(kind, 2);
    assert.equal(a.shell.geometry, b.shell.geometry, `${kind} does not share geometry`);
    const explosive = kind === 'tnt' || kind === 'nitro';
    if (!explosive) assert.equal(a.shell.material, b.shell.material, `${kind} does not share materials`);
    else assert.notEqual(a.shell.material, b.shell.material, 'explosive pulses must be independent');
    a.root.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(a.root);
    assert.ok(bounds.min.x >= -1.06 && bounds.max.x <= 1.06 && bounds.min.z >= -1.06 && bounds.max.z <= 1.06, `${kind} exceeds its footprint`);
    for (const mesh of [a.shell, a.marks]) for (const attr of Object.values(mesh.geometry.attributes))
      assert.ok(Array.from(attr.array).every(Number.isFinite), `${kind} contains non-finite geometry`);
    // Rays from the six cardinal directions must see outward-facing wood.
    for (const axis of [new THREE.Vector3(1, 0, 0), new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, -1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 0, -1)]) {
      const ray = new THREE.Raycaster(axis.clone().multiplyScalar(3), axis.clone().negate());
      assert.ok(ray.intersectObject(a.shell).length > 0, `${kind} has a missing/reversed face at ${axis.toArray()}`);
    }
    const stats = art.crateArtStats(kind);
    const budget = kind === 'multihit' ? 30000 : explosive ? 27000 : 15000;
    assert.ok(stats.triangles <= budget, `${kind} exceeds the authored budget`);
    let totalTriangles = 0;
    a.root.traverse(node => { if (node.isMesh) totalTriangles += (node.geometry.index?.count ?? node.geometry.attributes.position?.count ?? 0) / 3 * (node.isInstancedMesh ? node.count : 1); });
    assert.ok(totalTriangles <= budget, `${kind} accessories exceed the complete model budget`);
    if (kind === 'multihit') {
      for (const hits of [5,4,3,2,1,0,5]) {
        art.setCrateArtState(a,{hits});
        assert.equal(a.contents.count,hits,'visible fruit must follow remaining hits and restore');
        assert.equal(a.marks.visible,false,'fruit replaces the old painted dots');
      }
      assert.equal(a.contents.geometry,b.contents.geometry,'full fruit geometry must be shared');
    }
    const owner = new THREE.Group(); owner.position.set(2, 5, -7); owner.add(a.root);
    const pose = owner.matrix.clone(), geometry = a.shell.geometry;
    art.pulseCrateArt(a); for (let i = 0; i < 60; i++) art.updateCrateArt(a, 1 / 60, 1);
    assert.equal(a.shell.geometry, geometry, 'animation replaced geometry');
    assert.ok(owner.matrix.equals(pose), 'art pulse moved the collision owner');
    assert.ok(Math.abs(a.root.scale.y - 2) < 1e-9 || kind === 'nitro', 'pulse did not finitely settle');
    art.setCrateArtState(a, { pending: true }); assert.equal(a.root.visible, false);
    art.setCrateArtState(a, { timeSecs: 4 }); assert.equal(a.root.visible, true);
    assert.equal(a.labelKey, explosive ? 'blank' : '4s'); assert.equal(a.marks.visible, !explosive);
    if (kind === 'nitro') assert.equal(a.fuse, undefined, 'Nitro must have no fuse');
    report.push({ kind, ...stats, totalTriangles });
  }
  const effects = new CrateEffects(), solids = new WorldSolids();
  const ground = new THREE.Mesh(new THREE.BoxGeometry(30, .3, 30)); ground.position.y = -.15; ground.updateMatrixWorld(true); solids.add(ground);
  const world = { worldSolids: solids, groundMeshes: [ground], killY: -20 };
  const sourceShard = art.crateShardAsset('wood', 0);
  let sharedDisposed = false;
  sourceShard.geometry.addEventListener('dispose', () => sharedDisposed = true);
  sourceShard.material.addEventListener('dispose', () => sharedDisposed = true);
  effects.emit('wood', new THREE.Vector3(0, .8, 0), 1.6, 0);
  assert.equal(sourceShard.geometry.userData.shared, true, 'per-instance fading changed shared geometry ownership');
  assert.equal(sourceShard.material.transparent, false, 'fragment fading changed the source material');
  let settled = 0;
  for (let i = 0; i < 110; i++) {
    effects.update(1 / 60, world); settled = Math.max(settled, effects.shards.filter(s => s.settled).length);
    assert.ok(effects.shards.every(s => s.position.y >= -.05), 'debris tunneled through support');
    if (i === 5) assert.ok(effects.diagnostics.shards > 0, 'impact fragments disappeared before their initial burst');
    if (i === 11) assert.ok([...effects.batches.values()].some(b => b.bodies.length && b.alpha.getX(0) > 0 && b.alpha.getX(0) < 1), 'airborne fragments never faded');
    if (i >= 20) assert.equal(effects.diagnostics.shards, 0, 'fragments lingered beyond the short airborne burst');
    if (i >= 23) assert.equal(effects.diagnostics.drawCalls, 0, 'ordinary smash dust lingered after the burst');
  }
  assert.equal(settled, 0, 'fragments landed and settled instead of disappearing in flight');
  for (let i = 0; i < 30; i++) effects.emit(i % 2 ? 'nitro' : 'tnt', new THREE.Vector3(0, 1, 0), 1.6, 0, true);
  assert.ok(effects.diagnostics.shards <= effects.diagnostics.limit && effects.diagnostics.bursts <= 12, 'chain blast exceeded the bounded pool');
  for (let i = 0; i < 200; i++) effects.update(1 / 60, world);
  assert.equal(effects.diagnostics.shards, 0); assert.equal(effects.diagnostics.bursts, 0); assert.equal(effects.diagnostics.drawCalls, 0);
  effects.emit('checkpoint', new THREE.Vector3(0, 1, 0), 1.6, 0);
  assert.ok(effects.diagnostics.shards > 0, 'checkpoint impact missed its wood fragments');
  assert.equal(effects.diagnostics.bursts, 1, 'checkpoint impact missed its dust burst');
  assert.ok(effects.vfx.particles.every(particle => particle.tile === 0 || particle.tile === 3),
    'ordinary checkpoint smash used explosive effects');
  effects.dispose(); solids.dispose();
  assert.equal(sharedDisposed, false, 'disposing fragments destroyed their shared source asset');
  console.log(JSON.stringify({ pass: true, allSixFaces: true, settled, lifetimeAndPool: true, variants: report }, null, 2));
} finally { await server.close(); }
