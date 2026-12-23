// How much of the road ahead the play camera sees: from every tenth metre of the lane, the farthest point of the course
// that is in the picture with nothing solid in front of it, and how much of the next 400 m is in view altogether.
//   node tools/banana-bay-greybox/sightlines.mjs [level.json ...]
import { readFileSync } from 'node:fs';
import { withSkateRuntime } from '../jungle-cup-harness.mjs';
for (const k of ['warn', 'error']) { const say = console[k]; console[k] = (...a) => { if (!/load|GLB|fetch/i.test(String(a[0]))) say(...a); }; }
const files = process.argv.slice(2).length ? process.argv.slice(2) : ['src/levels/banana-bay-greybox.json'];
await withSkateRuntime(async ({ THREE, server, level: stock }) => {
  const { Level } = await server.ssrLoadModule('/src/level.ts'); stock.dispose();
  for (const file of files) {
    const data = JSON.parse(readFileSync(file, 'utf8')), scene = new THREE.Scene(), L = new Level(scene, { id: 'sight', name: 'sight', data }); scene.updateMatrixWorld(true);
    const nodes = data.components.filter(c => c.t === 'camnode').map(c => new THREE.Vector3(...c.p)), line = []; let s = 0;
    for (let i = 0; i + 1 < nodes.length; i++) { const d = nodes[i].distanceTo(nodes[i + 1]), n = Math.max(1, Math.round(d / 2)); for (let j = 0; j < n; j++) line.push({ s: s + d * j / n, p: nodes[i].clone().lerp(nodes[i + 1], j / n) }); s += d; }
    const solid = []; scene.traverse(o => { if (o.isMesh && o.visible && o.geometry?.attributes?.position && !o.isInstancedMesh && !o.isSkinnedMesh) { o.geometry.computeBoundingSphere(); if (o.geometry.boundingSphere.radius * o.matrixWorld.getMaxScaleOnAxis() > 1.6 && !(o.material?.transparent && o.material.opacity < .9)) solid.push(o); } });
    const spheres = solid.map(o => o.geometry.boundingSphere.clone().applyMatrix4(o.matrixWorld)), ray = new THREE.Raycaster(), at = q => line[Math.min(line.length - 1, Math.max(0, line.findIndex(v => v.s >= q)))] ?? line.at(-1), far = [], share = [], worst = [];
    const LIFT = 1.4, up = new THREE.Vector3(0, 1, 0), RAD = Math.PI / 180;
    for (let q = 12; q < s - 20; q += 10) {
      const here = at(q).p, ahead = at(q + 6).p, dir = ahead.clone().sub(here).setY(0).normalize(), eye = here.clone().addScaledVector(dir, -9.4).addScaledVector(up, 5.6); let reach = 0, seen = 0, asked = 0;
      for (let d = 8; d <= 400 && q + d < s; d += 8) {
        const to = at(q + d).p.clone().addScaledVector(up, LIFT), v = to.clone().sub(eye), n = v.length(); v.normalize(); asked++;
        const flat = Math.atan2(v.clone().cross(dir).y, v.dot(dir)); if (Math.abs(flat) > 45 * RAD) continue;
        ray.set(eye, v); ray.far = n - .5; const near = solid.filter((o, i) => ray.ray.distanceSqToPoint(spheres[i].center) <= spheres[i].radius ** 2 && spheres[i].center.distanceTo(eye) - spheres[i].radius < n);
        if (!near.length || !ray.intersectObjects(near, false).length) { reach = d; seen++; }
      }
      far.push(reach); share.push(seen * 8); worst.push([reach, q]);
    }
    const sorted = [...far].sort((a, b) => a - b), mean = v => v.reduce((a, b) => a + b, 0) / v.length;
    console.log(`${file}: ${s.toFixed(0)} m of lane. Farthest road in view: median ${sorted[sorted.length >> 1]} m, mean ${mean(far).toFixed(0)} m, 90th percentile ${sorted[Math.floor(sorted.length * .9)]} m, most ${sorted.at(-1)} m. Road in view at once: mean ${mean(share).toFixed(0)} m.`);
    console.log('  longest:', worst.sort((a, b) => b[0] - a[0]).slice(0, 14).map(([d, q]) => `${q - 8}→${d}`).join(' ')); L.dispose();
  }
});
process.exit(0);
