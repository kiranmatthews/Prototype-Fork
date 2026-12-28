import { route } from './route.mjs';

// Controller for the greybox. All steering and jump choices are
// made from the live pose. The same controller runs in the browser.
export function pilot({ early = 1.1, hold = 5, swing = .68, cruise = false, crystal = false,
  boxes = false, keys = false, approach = 0, trial = false, rails = false, bypass = 0,
  ride = false, hops = false } = {}, layout = route) {
  const { WINCH, WELL, BRINK, LAND, ESCAPE, BEND, bends } = layout;
  const lane = layout.lines.flat();
  const target = s => {
    if (s > BRINK - 105 && s < BRINK - 28) return bypass * 1.6;
    if (approach && bends.some(({ at, entering }) => entering && s > at - 37 && s < at + 10)) return approach;
    const i = lane.findIndex(([a]) => a > s);
    if (i <= 0) return 0;
    const [a,u] = lane[i-1], [b,v] = lane[i];
    return u + (v-u) * (s-a) / (b-a);
  };
  const clamp = (n, cap = 1) => Math.max(-cap, Math.min(cap, n));
  // Start steering, hold grind, ride out, offset from the track centre.
  const lines = [[168,180,237,-7.35], [855,908,966,-4], [1621,1690,1762,-4.65]];
  const jumps = new Set();
  let frame = 0, spin = -100, pop = -100, grab = 0, held = null, returning = false, steer = 0;
  let hopRelease = -100;
  function walk(p, l, station) {
    const start = station >= ESCAPE - 1 ? ESCAPE : station >= WELL - 1 ? WELL : WINCH;
    const s = station - start;
    // Brake with the charge still held, so the rider can step off at
    // the apron without releasing an ollie into a board grab.
    if (!ride && s < 14 && p.freeSkate) return { grab: true, jump: !cruise };
    const grip = p.heldLadder ?? p.ropeObj;
    if (held !== grip) { held = grip; grab = frame; }
    // Jump vertically, let go of Up, then tap once towards the apex.
    if (hops && p.heldLadder && grip.anchor.y - p.pos.y > 3.9 && frame - grab === 21)
      hopRelease = frame + 6;
    if (frame <= hopRelease) return { jump: frame < hopRelease, y: 1 };
    if (!grip && frame - hopRelease < 36) return { y: frame - hopRelease === 18 ? 1 : 0 };
    if (grip) {
      const going = p.heldLadder
        ? [0, 2, 5, 6].includes(l.ladders.indexOf(grip)) && p.pos.y > grip.anchor.y - 1.53
        : frame - grab > 13 && grip.theta > grip.amp * swing && grip.thetaV > 0;
      if (going && frame - pop > 10) pop = frame + hold;
      if (frame <= pop) return { x: 1, jump: frame < pop };
      return p.heldLadder ? { y: 1 } : {};
    }
    const go = { x: 1 };
    for (const at of start === WINCH ? [16,22,50,78,83,146] :
      start === WELL ? [16,22,87,126,131.5,182] : [16,54]) {
      if (s > at - 1.45 && s < at + .3 && p.grounded && frame - spin > 25) spin = frame;
    }
    if (p.grounded && frame - spin > 28 && p.speed < .2 && !p.isBailing) spin = frame;
    go.spin = frame - spin < 5;
    for (const at of start === WINCH ? [34] : start === WELL ? [34,143] : [33]) {
      if (p.grounded && s >= at - early - hold * .15 && s < at && !jumps.has(start + at)) {
        jumps.add(start + at); pop = frame + hold;
      }
    }
    if (p.grounded && (start === WINCH ? [63,94] : start === WELL ? [99] : []).some(at => Math.abs(at - s) < .67)) {
      go.y = 1; go.x = 0;
    }
    if (crystal && start === WELL && s > 99 && s < 120 && p.pos.y > 60) {
      if (!l.crystalPickup.collected && (s > 114.6 || returning)) {
        returning = true;
        go.x = -1;
        if (p.grounded && s < 115.7 && !jumps.has('back')) { jumps.add('back'); pop = frame + hold; }
      } else if (l.crystalPickup.collected && s < 109 && s > 106.8 && p.grounded && !jumps.has('out')) {
        jumps.add('out'); pop = frame + hold;
      }
    }
    const remount = start === WINCH && s > 120 || start === WELL && s > 174;
    go.jump = frame < pop || ride && (remount || p.freeSkate && s < 31);
    return go;
  }

  return (p, l) => {
    frame++;
    const chase = l.boulder.course, s = chase.project(p.pos);
    if (p.state === 'dead' || p.isBailing) { held = null; return {}; }
    const zone = l.zoneAt(p.pos.x, p.pos.z);
    if (zone?.line) return walk(p, l, s);
    const mid = chase.sample(s), f = chase.tangent(s);
    const u = (p.pos.z - mid.z) * f.x - (p.pos.x - mid.x) * f.z;
    if (trial && s < 46 && !p.ttActive) return { x: -1, y: .27 };
    if (boxes && s < 46 && l.crates.some(k => k.alive && k.mesh.position.z < -2 && k.mesh.position.x < 1)) {
      if (u < -1.25 && frame - spin > 28) spin = frame;
      return { x: u < -4 ? 0 : 1, spin: frame - spin < 5 };
    }
    if (zone?.dir === 'S') {
      const turn = bends.find(({at}) => s >= at - 12 && s < at + BEND + 12);
      const aim = chase.sample(s + Math.max(6, Math.abs(p.speed) * .5)).sub(p.pos).setY(0).normalize();
      const key = v => Math.abs(v) > .4 ? Math.sign(v) : 0;
      const brake = !ride && turn?.entering && s > turn.at + BEND - 5 && p.freeSkate;
      return { x: keys ? key(aim.x) : aim.x, y: keys ? key(-aim.z) : -aim.z,
        jump: p.freeSkate && !cruise, grab: brake };
    }
    const crossing = s > BRINK - 67 && s < LAND + 7;
    if ((crossing || rails) && p.state === 'grind') {
      const counter = -3.2 * p.balance - .18 * p.balanceVel;
      const x = keys ? (Math.abs(counter) < .38 ? 0 : Math.sign(counter)) : clamp(counter, .9);
      return { x, y: -1, jump: !cruise, grind: true };
    }
    if (rails) {
      const line = lines.find(([from,,end]) => s > from && s < end);
      if (line) {
        const x = p.grounded ? clamp((u - line[3]) * .143, .74) : 0;
        return { x, y: -Math.sqrt(1-x*x), grind: s > line[1], jump: p.freeSkate };
      }
    }
    const d = Math.max(5, p.speed * .54);
    const error = u - target(s + d);
    if (keys && frame % 6 === 0) steer = Math.abs(error) < 1.05 ? 0 : Math.sign(error);
    const x = !p.grounded ? 0 : keys ? steer : clamp(error * 1.55 / d, .74);
    return { x, y: keys ? -1 : -Math.sqrt(1-x*x), jump: p.freeSkate && !cruise, grind: crossing };
  };
}
