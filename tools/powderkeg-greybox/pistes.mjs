// Input-only pilots for the independent Grey Box. Start at rest on foot after
// banking C3 or C9, with the runner's controlFrame following the course camera.
// Each [distance, offset] is measured in metres from the first camera node of
// that piste. Positive offsets steer to the rider's right.
import assert from 'node:assert/strict';
import { makePilot } from '../downhill-pilot.mjs';

function offsetAt(s, line) {
  const next = line.findIndex(([at]) => at > s);
  if (next === -1) return line.at(-1)[1];
  if (next === 0) return line[0][1];
  const [a, x] = line[next - 1],
    [b, y] = line[next];
  return x + ((y - x) * (s - a)) / (b - a);
}

// These troughs all run across X on straight sections. Predict the moving
// opening between the twins or take the far side of a single boulder.
function dodge({ l, p }, forwardZ, center) {
  const xs = [];
  for (const stone of l.stones) {
    const { x, z } = stone.mesh.position;
    const distance = (z - p.pos.z) * Math.sign(forwardZ);
    if (Math.abs(x - p.pos.x) > 18 || distance < -2 || distance > 28) continue;
    const arrival = Math.max(0, distance) / Math.max(8, p.speed);
    const at = x + stone.dir * stone.speed * arrival;
    xs.push(at < stone.x1 ? 2 * stone.x1 - at : at > stone.x0 ? 2 * stone.x0 - at : at);
  }
  if (xs.length === 2) return (xs[0] + xs[1]) / 2;
  if (xs.length === 1) {
    if (Math.abs(xs[0] - center) > 3) return center;
    return xs[0] < center ? center + 3.25 : center - 3.25;
  }
}

// Look one turn ahead, stand before a curve, and slide into a fast bend.
// Steering into the turn while braking plants the inside hand.
const clamp = (x) => Math.max(-1, Math.min(1, x));

function descend(r, { name, start, stop, line, jumps = [], grinds = [], brakes = [], spin = false }) {
  const { p, l } = r, road = l.downhillRoad;
  const spot = road.locate(start[0], start[2], -1, {});
  const origin = spot.s;
  const progress = () => road.locate(p.pos.x, p.pos.z, spot.s, spot).s - origin;
  const pilot = makePilot({ road, player: p, spot });
  let tucked = 0, slid = 0;
  r.until(
    () => progress() >= stop,
    () => {
      const s = spot.s - origin, v = p.speed;
      if (p.state === 'grind') {
        const spinHeld = l.enemies.some(
          (e) => e.alive && e.kind === 'airlane' && e.box.distanceToPoint(p.pos) < 4,
        );
        return {
          moveY: 1,
          moveX: -p.balance * 5 - p.balanceVel * 0.7,
          grindHeld: true,
          jumpHeld: true,
          spinHeld,
        };
      }
      if (!p.downhill || (!p.freeSkate && p.grounded)) return { moveY: 1, jumpHeld: true };
      if (!p.grounded) return {};
      const { ride } = p.downhill;
      if (ride.tuck > .85) tucked += r.dt;
      if (ride.depth > .4) slid += r.dt;
      const h = road.heading(spot.s), forwardZ = -Math.cos(h);
      const center = road.place(spot.s, 0, {}).x;
      const avoid = dodge(r, forwardZ, center);
      const target = avoid === undefined ? offsetAt(s + v * .6, line) : (avoid - center) * -forwardZ;
      const hands = pilot({ grip: 9, tucks: true, target });
      const drift = v * (p.axisF.x * Math.cos(h) + p.axisF.z * Math.sin(h));
      const turn = road.bend(spot.s + v * .12) * v * v;
      const kick = ride.sliding && ride.slideTime < .36 ? ride.side * .65 : 0;
      hands.moveX = clamp((target - spot.u) * .6 - drift * .34 + turn * .024 - kick);
      const spinHeld = spin && l.crates.some(c => c.alive && !c.nitro && !c.tnt &&
        c.box.distanceToPoint(p.pos) < 2.9 && c.box.min.y > p.pos.y - .5);
      const grindHeld = grinds.some(([from, end]) => s >= from && s < end);
      const pop = jumps.some((at) => s >= at && s < at + 3);
      // Ease off the stick on a long slide to give the turn full lock.
      for (const [from, end, release] of brakes) {
        if (s <= from || s >= end) continue;
        hands.grabHeld = true;
        if (release) hands.moveY = 0;
      }
      return { ...hands, grindHeld, spinHeld: spinHeld && !grindHeld, jumpHeld: !pop };
    },
    { label: name, maxFrames: 5000 },
  );
  assert(tucked > 0 && slid > 0, name + ' needs a tuck and a powerslide');
  console.log(name, 'tucked', tucked.toFixed(1), 'slid', slid.toFixed(1));
  // Releasing Jump spends the charge on the clear runout. Brake on touchdown.
  r.until(
    () => !p.freeSkate && p.grounded,
    () => ({ grabHeld: p.grounded }),
    { label: name + ' brake', maxFrames: 450 },
  );
}

function approach(r, x, z) {
  const target = { x, z };
  r.until(
    () => r.distanceTo(target) < 0.25,
    () => {
      const d = r.distanceTo(target);
      return { ...r.steerToward(target, { pace: Math.min(1, d / 2) }), spinHeld: d < 2.5 };
    },
    { label: 'Walk and spin', maxFrames: 500 },
  );
  r.stepFor(25);
}

// C3 to the shore, banking C4 on the piste and C5 on foot.
export function firstTracks(r, collect = false) {
  descend(r, {
    name: 'First Tracks',
    start: [0, 10.5, -206],
    stop: 535,
    line: collect
      ? [
          [49, 0],
          [86, 4.4],
          [98, 4.4],
          [115, -2.7],
          [122, -2.7],
          [139, 3.9],
          [156, 3.2],
          [194, -4.5],
          [208, -4.5],
          [228, 0],
          // Rejoin from either side of the second boulder before the stack and C4.
          [306, 2.2],
          [322, 2.2],
          [327, 1.5],
          [338, 0],
          [354, 0],
          [378, -3.8],
          [420, -3.8],
          [433, -2.7],
          [439, -2.7],
          [456, 3.8],
          [461, 3.8],
          [483, -3.5],
          [498, -3.5],
          [510, 3.6],
          [525, 3.6],
          [535, 0],
        ]
      : [
          [306, 0],
          [318, 1.4],
          [327, 1.4],
          [338, 0],
          [380, 3],
          [420, 3],
          [450, 0],
        ],
    spin: collect,
    // Step out of the tuck for the two quick changes of side between stacks.
    brakes: collect ? [[122, 137], [495, 510]] : [],
    grinds: collect ? [[393, 422]] : [], // Log chute
  });
  approach(r, 0, -560);
}

// C9 to the powder works. The summit pile is collected before mounting.
export function powderkegRun(r, collect = false) {
  descend(r, {
    name: 'Powderkeg Run',
    start: [-30, 28, -614],
    stop: 630,
    line: collect
      ? [
          [20, 0],
          [40, 3.2],
          [85, 3.2],
          [104, 2],
          [112, 2],
          [134, -3],
          [145, -3],
          [162, 0],
          [415, 0],
          [436, -3.5],
          [468, -3.5],
          [485, 0],
          [530, 0.8],
          [540, 0.8],
          [550, 0],
        ]
      : [[0, 0]],
    // Slide back to the left after the fast boulder to catch Long fuse.
    brakes: collect ? [[407, 444, true]] : [],
    jumps: collect ? [242.5, 594.5] : [242.5, 450.5, 594.5],
    grinds: collect
      ? [
          [49, 85],
          [445, 468],
        ]
      : [], // Ridge fence and Long fuse
  });
  if (collect) {
    approach(r, -166.2, -81.2);
    r.stepFor(18, { spinHeld: true });
    r.stepFor(10);
  }
  approach(r, -158.3, -79.6);
  r.stepFor(18, { spinHeld: true });
  r.until(
    () => r.p.state === 'finished',
    () => r.steerToward([-162.5, -12, -64]),
    { label: 'Powder works gate' },
  );
}
