import assert from 'node:assert/strict';
import { FOUNTAIN, place } from './course.mjs';
import { height } from './camera.mjs';

// Use the live collision footprints. A diagonal boat can fit in a pool's
// bounding box while one shoulder of the leaf is over the bank.
export function checkPools(l, THREE, kineticPose) {
  const centre = new THREE.Vector3(), v = new THREE.Vector3();
  const leaves = l.movers.filter(m => /^(Lily|Bloom) · /.test(m.mesh.name));
  assert.equal(leaves.length, 55);
  for (const m of leaves) {
    const { name, geometry } = m.mesh, points = geometry.getAttribute('position');
    const box = geometry.boundingBox;
    const pools = l.pitBoxes.filter(pool =>
      m.base.y + box.min.y < pool.max.y && Math.abs(m.base.y + box.max.y - pool.max.y - .52) < .001);
    assert.ok(m.speed && (m.amp || m.orbit?.some(Boolean)), 'Stationary pad ' + name);
    for (let i = 0; i < 48; i++) {
      const time = (i * Math.PI / 24 - m.phase) / m.speed;
      kineticPose(m.base, m.axisV, m.amp, m.speed, m.phase, time, m.orbit, centre);
      const angle = (m.restYaw ?? 0) + (m.spin ?? 0) * time * Math.PI / 180;
      const cs = Math.cos(angle), sn = Math.sin(angle);
      for (let j = 0; j < points.count; j++) {
        v.fromBufferAttribute(points, j);
        const x = centre.x + cs * v.x + sn * v.z;
        const z = centre.z - sn * v.x + cs * v.z;
        assert.ok(pools.some(pool =>
          x >= pool.min.x && x <= pool.max.x && z >= pool.min.z && z <= pool.max.z &&
          !l.pitMissesPoly(pool, x, z)), 'Pad outside its pool ' + name + ' at phase ' + i);
      }
    }
  }
}

// Carry the same cursor through every shot, including the whole length
// of each side-on climb. Starting a fresh cursor per sample hides a bad
// handoff on the first frame after a long zone.
export function checkTurns(l, THREE, cameraViewAt) {
  const origin = new THREE.Vector3(), ahead = new THREE.Vector3();
  const delta = a => Math.atan2(Math.sin(a), Math.cos(a));
  for (const [lift, offset] of [[0, 0], [5, -3], [8, 3]]) {
    const cursor = { s: -1 };
    let prevSteer, prevShot, travel = 0;
    for (let d = 0; d <= FOUNTAIN + 400; d += .25) {
      const p = place(d, height(d) + lift, offset);
      const dir = l.laneDirAt(...p, cursor);
      const steer = dir ? Math.atan2(dir.x, -dir.z) : 0;
      let shot = 0;
      if (dir) {
        l.cameraLanePointAhead(cursor, 0, origin);
        l.cameraLanePointAhead(cursor, l.cameraLookAhead, ahead);
        shot = Math.atan2(ahead.x - origin.x, origin.z - ahead.z);
      }
      const match = cameraViewAt(l.cameraPresentationViews, ...p);
      if (match) {
        const { cameraTarget: t, cameraPosition: e } = match.view;
        shot += match.weight * delta(Math.atan2(t[0] - e[0], e[2] - t[2]) - shot);
      }
      if (d > 0) {
        const step = Math.abs(delta(shot - prevShot));
        assert.ok(step < .05, 'Camera jump at ' + d);
        assert.ok(Math.abs(delta(steer - prevSteer)) < .05, 'Steering jump at ' + d);
        travel += step;
      }
      prevSteer = steer;
      prevShot = shot;
    }
    assert.ok(travel > 3 * Math.PI, 'Missing bends in camera lane');
  }
}
