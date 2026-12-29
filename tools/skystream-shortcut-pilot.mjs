import assert from 'node:assert/strict';
import { makePilot } from './downhill-pilot.mjs';

// Approach the inside bank from the centre of the halo, load an ollie and
// let go at the lip. Share the same stick samples with the camera review.
const approaches = [
  { turnAt: 11.8, side: -1, lip: 6.5 },
  { turnAt: 22.26, side: 1, lip: 6.5 },
  { turnAt: 46.55, side: -1, lip: 5.5, slideOut: true },
  { turnAt: -4, side: -1, lip: 6.5 },
];

export function rideShortcut(r, cut, onFrame) {
  const { p, l, THREE, sourceModule: m } = r, road = l.downhillRoad;
  const { side, turnAt, lip, slideOut } = approaches[m.SKYSTREAM_SHORTCUTS.indexOf(cut)];
  const { points } = m.SKYSTREAM_PARTS.find(x => x.name === cut.name);
  const start = new THREE.Vector3(...points[0]);
  const heading = new THREE.Vector3(...points[2]).sub(start).setY(0).normalize();
  p.respawn(l, true, false, { position: start.clone().add(new THREE.Vector3(0, .1, 0)), heading });
  const spot = road.locate(start.x, start.z, -1, {}, 45, start.y), from = spot.s;
  const steer = makePilot({ road, player: p, spot });
  const line = () => steer({ grip: 10, tucks: false, target: 0 });
  let entry, jump, landing;
  const air = [], frame = r.frame;
  for (let i = 0; i < 520; i++) {
    const { s, u } = p.downhill.spot;
    spot.s = s;
    const yaw = Math.atan2(p.camDir.x, p.camDir.z);
    let input;
    if (entry) input = { jumpHeld: !slideOut };
    else if (p.grounded && side * u >= lip) {
      entry = p.pos.toArray();
      input = {};
    } else if (s - from > turnAt) {
      const angle = Math.atan2(cut.aim[0] - p.pos.x, p.pos.z - cut.aim[2]) - Math.atan2(p.axisF.x, -p.axisF.z);
      const delta = Math.atan2(Math.sin(angle), Math.cos(angle));
      input = { moveX: THREE.MathUtils.clamp(delta * 4 + side, -1, 1), moveY: 1, jumpHeld: true };
    } else input = { ...line(), jumpHeld: true };
    const row = r.tick(input);
    onFrame?.(i, { yaw, ...row.input });
    assert.ok(!p.isBailing && !p.totalDeaths && !p.downhill?.fall.active, cut.name + ': lost the line');
    if (row.input.jumpReleased) jump = row;
    if (entry && !p.grounded) air.push(row.position);
    if (air.length && p.grounded) { landing = row; break; }
  }
  assert.ok(jump && landing && landing.position[1] < entry[1] - 12, cut.name + ': missed lower road');
  const trail = [.2, .4, .6, .8].map(t => air[Math.floor(t * air.length)]);
  const rideOut = () => {
    // Seraph Coil crosses the lower road almost broadside. Catch the
    // landing with a right powerslide before following the road again.
    for (let i = 0; i < 90; i++) {
      if (p.downhill) spot.s = p.downhill.spot.s;
      r.tick(slideOut && i < 27 ? { moveX: 1, grabHeld: true }
        : p.downhill ? line() : r.steerToward([80, -240, -1688]));
      assert.ok(p.freeSkate && !p.isBailing && !p.totalDeaths && !p.downhill?.fall.active, cut.name + ': lost rollout');
    }
  };
  return { start: points[0], heading: heading.toArray(), entry, jump, landing, trail, trace: r.trace.slice(frame), rideOut };
}
