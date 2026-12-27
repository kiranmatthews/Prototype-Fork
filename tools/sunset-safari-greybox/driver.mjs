import { bearing, rad } from './kit.mjs';

// Tap Spin at a box on the intended path, or on approach to a vulnerable
// animal. Leave jumps, board tricks and avoidance of live charges to the route.
// This is just input selection. Work from the player's last step at 60 Hz.
export function respond(p, level, want, memory) {
  const here = p.pos;
  const step = here.clone().sub(memory.position ?? here);
  memory.position = here.clone();
  if (want.spin !== undefined || p.spinning || p.spinCd > .01 || p.swimming) return want;
  const close = c => c.box.distanceToPoint(here) < 4;
  if (level.crates.some(c => c.alive && !c.pending && (c.nitro || c.tnt) && close(c))) return want;
  const chest = here.clone();
  for (const animal of level.enemies) {
    if (!animal.alive || !animal.spinKill || animal.box.distanceToPoint(here) > 12) continue;
    for (let t = 0; t <= 10; t += 2) {
      chest.copy(here).addScaledVector(step, t);
      chest.y += .82;
      if (animal.box.distanceToPoint(chest) < 1.1) return { ...want, spin: true };
    }
  }
  if (!p.grounded || p.freeSkate || want.jump) return want;
  const { x, z } = level.laneDirAt(here.x, here.y, here.z) ?? { x: 0, z: -1 };
  const dx = x * (want.y ?? 0) - z * (want.x ?? 0), dz = z * (want.y ?? 0) + x * (want.x ?? 0);
  const inLine = ({ mesh }) => {
    const offset = mesh.position.clone().sub(here);
    const ahead = offset.x * dx + offset.z * dz;
    return ahead > 0 && ahead < 2.65 && Math.abs(offset.y) < 1.45 &&
      Math.abs(offset.x * dz - offset.z * dx) < 1.05;
  };
  if (level.checkpoints.some(c => !c.active && inLine(c)) ||
    level.crates.some(c => c.alive && !c.metal && !c.metalBounce && !c.bangUsed && !c.pending && close(c) && inLine(c))) {
    return { ...want, spin: true };
  }
  return want;
}

// Track the current pass through each crossing by searching locally
// along the path. The driver supplies buttons and a stick only.
export function measure(plan, pos, guess) {
  const q = plan.station(pos.x, pos.z, guess), a = plan.at(q);
  const x = pos.x - a.x, z = pos.z - a.z, h = rad(a.h);
  return { s: q + x * Math.sin(h) - z * Math.cos(h), u: x * Math.cos(h) + z * Math.sin(h) };
}
function interp(line, s) {
  const i = line.findIndex(q => q[0] >= s);
  if (i === -1) return line.at(-1)?.[1] ?? 0;
  if (i === 0) return line[0][1];
  const a = line[i - 1], b = line[i];
  return a[1] + (b[1] - a[1]) * (s - a[0]) / (b[0] - a[0]);
}
export function driver(p, level, config, start = 0) {
  const plan = bearing(), mem = {};
  let station = start, jumpIndex = 0, charge = 0, double = 0, frame = 0;
  let waitIndex = 0, waiting = 0;
  const record = () => {
    const v = measure(plan, p.pos, station);
    station = v.s;
    return { ...v, h: p.pos.y, v: p.vVel, f: frame };
  };
  const next = (track, override) => {
    const { s, u } = track;
    const ahead = p.freeSkate ? config.look ?? 6.8 : p.swimming ? 3.1 : config.aim ?? 2.4;
    const du = interp(config.line, s + ahead) - u, hyp = Math.hypot(du, ahead);
    const want = { x: du / hyp, y: ahead / hyp };
    // Horizontal input in a board jump asks for a spin. Fly the line
    // of the takeoff and resume steering on the landing.
    if (p.freeSkate && !p.grounded) { want.x = 0; want.y = 1; }
    const jump = config.jumps?.[jumpIndex];
    if (double && --double === 0) want.jump = true;
    if (jump && !charge) {
      const [edge, count = 6, air = 0, margin = .52] = Array.isArray(jump) ? jump : [jump];
      if (s >= edge - count * .15 - margin && (p.grounded || p.swimming)) {
        charge = count;
        if (air) double = count + air + 1;
        jumpIndex++;
      }
    }
    if (charge) { charge--; want.jump = true; }
    const between = (pairs = []) => pairs.some(([a, b]) => s >= a && s < b);
    for (const button of ['spin', 'grind', 'jump', 'grab'])
      if (between(config[button])) want[button] = true;
    if (between(config.mute)) want.spin = false;
    // The fuse keeps burning while we wait at the lock.
    const pause = config.pause?.[waitIndex];
    if (pause && s >= pause[0]) { waiting = pause[1]; waitIndex++; }
    if (waiting) { waiting--; want.x = want.y = 0; }
    if (between(config.brake) && p.freeSkate && p.grounded) {
      want.x = want.y = 0;
      want.grab = true;
    }
    if (config.grind && p.state === 'grind') {
      // Read the balance needle as a rider would. Lean against both its
      // displacement and the rate at which it is moving away from centre.
      want.x = Math.max(-1, Math.min(1, -3 * p.balance - .75 * p.balanceVel));
      want.y = 1;
    }
    if (override) override(want, track, p, level);
    frame++;
    return respond(p, level, want, mem);
  };
  return { record, next };
}
