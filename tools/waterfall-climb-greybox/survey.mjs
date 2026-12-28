import assert from 'node:assert/strict';
import { FOUNTAIN, place } from './course.mjs';
import { height } from './camera.mjs';

// Use the live collision footprints. A diagonal boat can fit in a pool's
// bounding box while one shoulder of the leaf is over the bank.
export function checkPools(l, THREE, kineticPose) {
  const centre = new THREE.Vector3(), v = new THREE.Vector3();
  const leaves = l.movers.filter(m => /^(Lily|Bloom) · /.test(m.mesh.name));
  assert.equal(leaves.length, 52);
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

// Isolate contact with each side of the frame, even when the runner has
// already skipped the lower shelf. Start each probe outside the Nitro.
export function checkCrystalCage({ l, p, THREE, tick }) {
  const pickup = l.crystalPickup;
  const centre = pickup.box.getCenter(new THREE.Vector3());
  for (const [side, dx, dy, moveX] of [
    ['left', -5, -2.35, 1], ['right', 4.3, -.2, -1],
    ['above', 0, 5, 0], ['below', 0, -7.8, 0],
  ]) {
    const position = centre.clone().add(new THREE.Vector3(dx, dy, 0));
    p.respawn(l, true, false, { position, heading: new THREE.Vector3(moveX || 1, 0, 0) });
    if (side === 'below') {
      // Meet the underside on the way up from a spring.
      p.state = 'air';
      p.grounded = false;
      p.vVel = 22;
    }
    for (let i = 0; i < 80 && p.state !== 'dead'; i++) {
      tick({ moveX });
      assert.ok(!pickup.collected && !p.hasCrystal, 'Crystal collected from ' + side + ' before the blast');
    }
    assert.equal(p.state, 'dead', 'Open crystal cage from ' + side);
    assert.ok(l.crates.some(c => c.nitro && !c.alive && c.box.distanceToPoint(centre) < 4),
      'Expected contact with a cage crate from ' + side);
    assert.ok(l.crates.some(c => c.tnt && c.alive), 'Fuse already spent');
  }
}

// Watch each floating rail through one actual recycle. The steel and the
// grind nodes travel together, and the reset must impart no velocity.
export function watchCurrent(l, source) {
  const pending = new Map();
  const launch = source.components.find(c => c.nm === 'Salmon · launch');
  const lip = launch.p[0] + launch.s[0] / 2;
  const outlet = source.components.find(c => c.nm === 'Salmon · outlet');
  const mouth = outlet.p[0] - outlet.s[0] / 2;
  const recess = source.components.find(c => c.nm === 'Salmon · outlet recess');
  const inside = recess.p[0] - recess.s[0] / 2;
  const slope = source.components.find(c => c.nm === 'Moss · Salmon · run out');
  const back = slope.p[0] + Math.max(...slope.vertices.filter((_, i) => i % 3 === 0));
  const upstream = l.movingRails.filter(m => m.rail.object.userData.sourceName?.startsWith('Salmon · upstream'));
  assert.equal(upstream.length, 4);
  assert.ok(inside > mouth, 'Missing outlet overhang');
  for (const m of l.movingRails) {
    if (!m.rail.floating) continue;
    assert.ok(!m.rail.walkable && m.amp > 0 && m.speed > 0);
    const offset = m.object.position;
    pending.set(m, { base: m.rail.points[0].clone().sub(offset), x: offset.x });
  }
  assert.equal(pending.size, 10);
  let lastExit;
  return () => {
    if (!pending.size) return;
    let visible = 0;
    for (const { rail, object } of upstream) {
      const nose = rail.points[0].x, tail = rail.points.at(-1).x;
      // Allow only the ordinary 5.5 cm bob outside the banks. Checking
      // grindability alone misses the second half of the emergence.
      if (!rail.grindable || Math.abs(object.position.y) > .05501)
        assert.ok(tail <= lip || (nose >= inside && tail <= back), 'Salmon bar rising or sinking in view');
      if (rail.grindable && Math.min(mouth, tail) - Math.max(lip, nose) >= 3) visible++;
    }
    assert.ok(visible >= 2, 'Need two exposed catches in the channel');
    for (const [m, prev] of pending) {
      const { position } = m.object;
      const point = m.rail.points[0];
      assert.ok(Math.hypot(point.x - prev.base.x - position.x, point.y - prev.base.y - position.y,
        point.z - prev.base.z - position.z) < 1e-6, 'Separated grind line');
      if (position.y <= -1) assert.ok(!m.rail.grindable, 'Underwater catch');
      if (upstream.includes(m) && prev.base.x + prev.x > mouth && point.x <= mouth) {
        if (lastExit !== undefined)
          assert.ok(Math.abs(l.time - lastExit - 4) < .02, 'Uneven spacing at the outlet');
        lastExit = l.time;
      }
      if (position.x > prev.x) {
        assert.ok(!m.rail.grindable && position.y < -1 && !m.lastDelta.lengthSq(), 'Upstream teleport');
        pending.delete(m);
      } else {
        assert.ok(position.x < prev.x, 'Stationary float');
        prev.x = position.x;
      }
    }
  };
}
