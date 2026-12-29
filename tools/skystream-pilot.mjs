import { makePilot } from './downhill-pilot.mjs';

// The ordinary stick and buttons. Read each launch on the same ordered road
// as the skater, so the higher of two crossing decks never steals a jump.
const clamp = v => Math.max(-1, Math.min(1, v));
const lines = [
  { offset: .4, turn: 26, headingX: .02, release: 4 },
  { offset: 0, turn: 21, headingX: -.55, release: 3 },
  { offset: 2, turn: 34, headingX: .05, release: 2.4 },
  { offset: 0, turn: 0, headingX: 0, release: 5 },
];
export function createSkystreamPilot(source, options = {}) {
  const lane = source.SKYSTREAM_LEVEL.components.filter(c => c.t === 'camnode' && !c.cameraView).map(c => c.p);
  const spot = { s: -1, u: 0 };
  let index = options.startIndex ?? 0, gap = options.startGap ?? 0, lastCompleted = 0;
  let steer, launches, airborne = null;
  const evidence = { gaps: [], inverted: false, loopEntrySpeed: null, finished: false, checkpoints: [], loops: [], tucked: false, slid: false };

  function sample(p, l) {
    const camera = l.cameraDirAt(p.pos.x, p.pos.y, p.pos.z, { s: p.laneCursor.s });
    if (camera) p.camDir.set(camera.x, 0, camera.z);
    if (p.loopStatus.active) {
      evidence.loopEntrySpeed ??= p.speed;
      const loop = evidence.loops[p.loopStatus.completed] ??= { entrySpeed: p.speed, inverted: false, wall: false };
      loop.inverted ||= p.rideNormal.y < -.9;
      loop.wall ||= Math.abs(p.rideNormal.y) < .05 && Math.abs(p.loopPresentationFrame?.tangent.y ?? 1) < .15;
      return { moveY: 1, jumpHeld: true };
    }
    if (p.loopStatus.completed > lastCompleted) {
      lastCompleted = p.loopStatus.completed;
      index = source.SKYSTREAM_LOOP_EXITS[lastCompleted - 1];
    }
    let best = Infinity, near = index;
    for (let i = Math.max(0, index - 2); i < Math.min(lane.length, index + 17); i++) {
      const q = lane[i], d = Math.hypot(q[0] - p.pos.x, q[1] - p.pos.y, q[2] - p.pos.z);
      if (d < best) { best = d; near = i; }
    }
    index = Math.max(index, near);
    if (airborne) {
      if (!p.grounded) airborne.aired = true;
      if (airborne.aired && p.grounded) { airborne.landed = p.pos.toArray(); airborne = null; }
    }
    if (!p.downhill) {
      // Heavenfall and the three rings use the ordinary gravity-track controls.
      const nearPost = l.checkpoints.some(cp => !cp.active && cp.spawnPos.distanceTo(p.pos) < 30);
      const q = lane[Math.min(lane.length - 1, index + (nearPost ? 2 : 4))];
      const f = p.courseInputDirection(l) ?? p.camDir, dx = q[0] - p.pos.x, dz = q[2] - p.pos.z, d = Math.hypot(dx, dz) || 1;
      return { moveX: (dx * -f.z + dz * f.x) / d, moveY: (dx * f.x + dz * f.z) / d, jumpHeld: true };
    }
    if (!p.grounded) return {};
    const { road, ride, spot: { s, u } } = p.downhill, v = p.speed;
    steer ??= makePilot({ road, player: p, spot });
    launches ??= source.SKYSTREAM_GAPS.map(({ takeoff: [x, y, z] }) => road.locate(x, z, -1, {}, 45, y).s);
    spot.s = s;
    const line = lines[gap], remain = (launches[gap] ?? Infinity) - s;
    const target = remain < (gap ? 60 : 50) ? line.offset : 0;
    const controls = steer({ grip: 9, tucks: true, target });

    // Hold the centre through each row of boxes. Ease the stick against the
    // initial kick of a slide, then steer straight down the next landing.
    const drift = v * Math.sin(Math.atan2(p.axisF.x, -p.axisF.z) - road.heading(s));
    const kick = ride.sliding && ride.slideTime < .38 ? ride.side * .6 : 0;
    controls.moveX = clamp((target - u) * .47 - drift * .30 + road.bend(s + v * .05) * v * v * (.020 + .025 * ride.tuck) - kick);
    if (!controls.grabHeld && v < 10) controls.moveY = 1;
    if (line && remain < line.turn) {
      controls.moveX = clamp((line.headingX - p.axisF.x) * 5);
      controls.grabHeld = gap === 0 && v > 25.5;
      controls.moveY = 0;
    }
    if (gap === 3 && remain < 60) { controls.grabHeld = v > 24; controls.moveY = 0; }
    const release = line && remain < line.release;
    const jumpHeld = !release && remain < (gap === 3 ? 70 : 30);
    if (release) {
      airborne = { index: gap++, takeoff: p.pos.toArray(), landed: null };
      evidence.gaps.push(airborne);
    }
    return { ...controls, jumpHeld, spinHeld: l.crates.some(c => c.alive && c.mesh.position.distanceTo(p.pos) < 3.2) };
  }
  return { evidence, get index() { return index; }, sample,
    observe(p, l) {
      evidence.inverted ||= p.loopStatus.active && p.rideNormal.y < -.9;
      evidence.finished = p.state === 'finished';
      evidence.tucked ||= p.downhill?.ride.tuck > .8;
      evidence.slid ||= p.downhill?.ride.depth > .5;
      l.checkpoints.forEach((cp, i) => { if (cp.active && !evidence.checkpoints.includes(i)) evidence.checkpoints.push(i); });
    },
  };
}
