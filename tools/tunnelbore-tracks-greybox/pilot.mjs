// Controller for the initial drawing. All steering and jump choices are
// made from the live pose. The same controller runs in the browser.
export function pilot({ early = 1.1, hold = 5, swing = .68, cruise = false, crystal = false,
  boxes = false, keys = false, approach = 0, trial = false, rails = false } = {}) {
  const lane = [[0,0],[115,0],[143,2.5],[166,1.5],[204,-2.5],[237,-2.6],[270,1.4],[310,.6],
    [331,0],[530,0],[560,-2],[585,-3.2],[617,.3],[671,.7],[710,3.4],[741,3.5],[760,1.1],[784,-3.4],
    [799,-3.1],[828,0],[1126,0],[1166,-3.55],[1197,-2.1],[1234,3.45],[1257,3.5],[1294,-.5],[1353,0]];
  const target = s => {
    if (approach && [340, 838, 1379].some(end => s > end - 37 && s < end + 10)) return approach;
    const i = lane.findIndex(([a]) => a > s);
    if (i <= 0) return 0;
    const [a,u] = lane[i-1], [b,v] = lane[i];
    return u + (v-u) * (s-a) / (b-a);
  };
  const clamp = (n, cap = 1) => Math.max(-cap, Math.min(cap, n));
  // Start steering, hold grind, ride out, offset from the track centre.
  const lines = [[168,180,237,-7.35], [578,626,678,-4], [1090,1142,1209,-4.65]];
  const jumps = new Set();
  let frame = 0, spin = -100, pop = -100, grab = 0, held = null, returning = false, steer = 0;
  function walk(p, l, s) {
    const grip = p.heldLadder ?? p.ropeObj;
    if (held !== grip) { held = grip; grab = frame; }
    if (grip) {
      const going = p.heldLadder
        ? [0, 2, 5, 6].includes(l.ladders.indexOf(grip)) && p.pos.y > grip.anchor.y - 1.53
        : frame - grab > 13 && grip.theta > grip.amp * swing && grip.thetaV > 0;
      if (going && frame - pop > 10) pop = frame + hold;
      if (frame <= pop) return { x: 1, jump: frame < pop };
      return p.heldLadder ? { y: 1 } : {};
    }
    const go = { x: 1 };
    for (const at of [356,362,390,418,423,486,854,860,925,964,969.5,1020,1395,1433]) {
      if (s > at - 1.45 && s < at + .3 && p.grounded && frame - spin > 25) spin = frame;
    }
    if (p.grounded && frame - spin > 28 && p.speed < .2 && !p.isBailing) spin = frame;
    go.spin = frame - spin < 5;
    for (const at of [374,872,981,1412]) {
      if (p.grounded && s >= at - early - hold * .15 && s < at && !jumps.has(at)) {
        jumps.add(at); pop = frame + hold;
      }
    }
    if (p.grounded && [403,434,937].some(at => Math.abs(at - s) < .67)) {
      go.y = 1; go.x = 0;
    }
    if (crystal && s > 937 && s < 958 && p.pos.y > 60) {
      if (!l.crystalPickup.collected && (s > 952.6 || returning)) {
        returning = true;
        go.x = -1;
        if (p.grounded && s < 953.7 && !jumps.has('back')) { jumps.add('back'); pop = frame + hold; }
      } else if (l.crystalPickup.collected && s < 947 && s > 944.8 && p.grounded && !jumps.has('out')) {
        jumps.add('out'); pop = frame + hold;
      }
    }
    go.jump = frame < pop;
    return go;
  }

  return (p, l) => {
    frame++;
    const chase = l.boulder.course, s = chase.project(p.pos);
    if (p.state === 'dead' || p.isBailing) { held = null; return {}; }
    if (l.zoneAt(p.pos.x, p.pos.z)?.line) return walk(p, l, s);
    const mid = chase.sample(s), f = chase.tangent(s);
    const u = (p.pos.z - mid.z) * f.x - (p.pos.x - mid.x) * f.z;
    if (trial && s < 46 && !p.ttActive) return { x: -1, y: .27 };
    if (boxes && s < 46 && l.crates.some(k => k.alive && k.mesh.position.x < -2)) {
      if (u < -1.25 && frame - spin > 28) spin = frame;
      return { x: u < -4 ? 0 : 1, spin: frame - spin < 5 };
    }
    if (rails) {
      if (p.state === 'grind') return {
        x: clamp(-3.2 * p.balance - .18 * p.balanceVel, .9), y: -1, jump: true, grind: true,
      };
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
    return { x, y: keys ? -1 : -Math.sqrt(1-x*x), jump: p.freeSkate && !cruise };
  };
}
