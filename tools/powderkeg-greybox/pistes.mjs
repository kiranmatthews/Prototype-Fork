// Input-only pilots for the independent Grey Box. Start at rest on foot after
// banking C3 or C9, with the runner's controlFrame following the course camera.
// Each [distance, offset] is measured in metres from the first camera node of
// that piste. Positive offsets steer to the rider's right.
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
function dodge({ l, p }, forward, center) {
  const xs = [];
  for (const stone of l.stones) {
    const { x, z } = stone.mesh.position;
    const distance = (z - p.pos.z) * Math.sign(forward.z);
    if (Math.abs(x - p.pos.x) > 18 || distance < -2 || distance > 26) continue;
    const arrival = Math.max(0, distance) / Math.max(8, p.speed);
    const at = x + stone.dir * stone.speed * arrival;
    xs.push(at < stone.x1 ? 2 * stone.x1 - at : at > stone.x0 ? 2 * stone.x0 - at : at);
  }
  if (xs.length === 2) return (xs[0] + xs[1]) / 2;
  if (xs.length === 1) return xs[0] < center ? center + 4 : center - 4;
}

function descend(r, { name, start, stop, line, jumps = [], grinds = [] }) {
  const { p, l, THREE } = r,
    cursor = { s: -1 };
  l.laneDirAt(...start, cursor);
  const origin = cursor.s;
  const ahead = new THREE.Vector3(),
    forward = new THREE.Vector3();
  function progress() {
    l.laneDirAt(p.pos.x, p.pos.y, p.pos.z, cursor);
    return cursor.s - origin;
  }
  r.until(
    () => progress() >= stop,
    () => {
      const s = cursor.s - origin;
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
      l.cameraLanePointAhead(cursor, 8, ahead);
      l.cameraLanePointAhead(cursor, 9, forward).sub(ahead).normalize();
      const offset = offsetAt(s, line);
      ahead.x = dodge(r, forward, ahead.x) ?? ahead.x - offset * forward.z;
      ahead.z += offset * forward.x;
      const steer = p.grounded ? r.steerToward(ahead) : {};
      // Grind from the ground to catch the very first lid. An ollie here can
      // sail past the first few boxes before the trucks touch down.
      const grindHeld = grinds.some(([from, end]) => s >= from && s < end);
      const pop = jumps.some((at) => s >= at && s < at + 3);
      return { ...steer, grindHeld, jumpHeld: !pop };
    },
    { label: name, maxFrames: 5000 },
  );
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
          [127, -2.7],
          [145, 2.6],
          [156, 2.6],
          [194, -4.5],
          [208, -4.5],
          [228, 0],
          // Rejoin from either side of the second boulder before the stack and C4.
          [306, 2.2],
          [322, 2.2],
          [327, 1.5],
          [338, 0],
          [370, 0],
          [391, -3.8],
          [420, -3.8],
          [433, -2.7],
          [439, -2.7],
          [456, 3.8],
          [468, 3.8],
          [491, -3],
          [504, -3],
          [518, 2.8],
          [527, 2.8],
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
    grinds: collect ? [[399, 422]] : [], // Log chute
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
    jumps: collect ? [244, 597] : [244, 453, 597],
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
