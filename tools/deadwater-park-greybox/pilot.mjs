import { raceway } from './path.mjs';

// Control samples only. The same controller can run against a browser or the
// Node fixture. Progress is measured at the nearest point on the drawn curve.
export function rider(plan, p, level, options = {}) {
  const { all = false, delay = 0, keys = false, trial = false, bonus = false } = options;
  let s = options.from ?? 0,
    hang = 0,
    riding = 0,
    perch = 0,
    rope = 0,
    striking = false,
    letGo = 0,
    slideAt = 0,
    slideTicks = 0;
  const queue = [];
  let previousOffset = 0,
    opening = s < 170,
    runout = -1;
  const intake = level.checkpoints[0].mesh.position;
  const racingLine = [
    [0, 0], [38, 0], [66, all ? -3.6 : 2.9], [73, all ? -3.6 : 2.9],
    [102, all ? -3.6 : -0.8], [173, all ? -3.6 : 0], [199, 2.45], [210, 2.45], [233, 0],
  ];
  // The board is already turning right when it reaches the first pair.
  // With digital steering, aim half a crate farther left to catch both.
  const leftBank = all && keys ? -4.36 : -3.8;
  // Steering targets at successive metre marks along the ride.
  const way = [
    [0, 0],
    [217, 0],
    [248, -3.9],
    [272, -3.6],
    [280, -3.2],
    ...(all
      ? [[382, -3.2]]
      : [
          [291, 0],
          // Stay on the fruit line until a spin will clear the Nitro.
          [316, 3.3],
          [333, -2.1],
          [377, -2.6],
        ]),
    [406, 3.2],
    [420, 3.2],
    [448, -3.5],
    [476, 0],
    [486, 0],
    [504, -3],
    [519, -3],
    [544, 3],
    [555, 3],
    [585, 0],
    [657, 0],
    [673, -3],
    [692, -3],
    [707, 2.6],
    [720, 2.6],
    [746, 0],
    [778, 0],
    [801, 3.4],
    [817, 3.4],
    [845, all ? -4.4 : 1.6],
    [918, all ? -4.4 : 1.6],
    [940, 0],
    [1568, 0],
    [1583, leftBank],
    [1590, leftBank],
    [1602, 2.85],
    [1608, 2.85],
    [1620, 0],
    [1836, 0],
    [1857, -3.5],
    [1881, -3.5],
    [1908, 3.4],
    [1959, 3.4],
    [1988, -3.6],
    // Leave room beside the rail head on the low road.
    [2004, all ? -3.6 : -1.65],
    [2012, all ? -3.6 : -1.65],
    [2039, all ? -3.6 : 3.3],
    [2119, all ? -3.6 : 3.3],
    [2141, 0],
    [2262, 0],
    [2280, all ? -2.4 : 0],
    [2289, all ? -2.4 : 0],
    [2302, 0],
  ];
  function target(keys, station) {
    const i = keys.findIndex(k => k[0] >= station);
    if (i <= 0) return keys[i === 0 ? 0 : keys.length - 1][1];
    const [a, l] = keys[i - 1],
      [b, r] = keys[i];
    return l + ((r - l) * (station - a)) / (b - a);
  }
  function next() {
    if (opening) {
      if (runout < 0) {
        const u = p.pos.x - intake.x;
        const aim = trial && s < 7 ? -4.2 : 0;
        const steer = trial && s < 48 ? Math.max(-0.86, Math.min(0.86, (aim - u) * 0.26)) : 0;
        return { moveX: steer, moveY: 1, jumpHeld: true, spinHeld: s >= 29 && s <= 34 };
      }
      const line = raceway.at(runout), angle = (line.h * Math.PI) / 180;
      const u = (p.pos.x - intake.x - 18 - line.x) * Math.cos(angle) +
        (p.pos.z - intake.z + 170 - line.z) * Math.sin(angle);
      const error = target(racingLine, runout + 6) - u - 11 * (u - previousOffset);
      previousOffset = u;
      const steer = keys ? (Math.abs(error) < 0.48 ? 0 : Math.sign(error)) : Math.max(-0.86, Math.min(0.86, error * 0.27));
      const q = {
        moveX: p.grounded ? steer : 0,
        moveY: 1,
        jumpHeld: true,
        grindHeld: all && runout >= 62 && runout < 178,
        spinHeld: (all && runout >= 98 && runout <= 104) || (runout >= 198 && runout <= 204),
      };
      if (p.state === 'grind') {
        const lean = p.balance + 0.12 * p.balanceVel;
        q.moveX = ++riding < 4 || Math.abs(lean) < 0.04 ? 0 : -Math.sign(lean);
        q.moveY = 0;
      }
      return q;
    }
    const line = plan.at(s),
      theta = (line.h * Math.PI) / 180;
    const u = (p.pos.x - line.x) * Math.cos(theta) + (p.pos.z - line.z) * Math.sin(theta);
    const east = level.zoneAt(p.pos.x, p.pos.z)?.dir === 'E';
    const near = (a, b) => s >= a && s < b;
    const aim = trial && s < 7 ? -4.2 : target(way, s + 5);
    let stick = Math.max(-0.86, Math.min(0.86, (aim - u) * 0.26));
    // Countersteer before reaching the second stack. At full speed
    // the board will still be moving right as the boxes break.
    if (!keys && near(1596, 1640)) {
      const error = target(way, s + 9) - u - 11 * (u - previousOffset);
      stick = Math.max(-0.86, Math.min(0.86, error * 0.32));
    }
    if (keys) {
      stick = Math.abs(stick) < 0.19 ? 0 : Math.sign(stick);
      // Settle on the centre stripe before dropping into Wave Court.
      // Wait until we land in pool two to begin the left carve.
      if (all && near(610, 654)) {
        const error = -u - 11 * (u - previousOffset);
        stick = Math.abs(error) < 0.24 ? 0 : Math.sign(error);
      }
      if (all && near(709, 713)) stick = 0;
      if (near(170, 209) || near(1556, 1674)) {
        const error = target(way, s + 8) - u - 11 * (u - previousOffset);
        stick = Math.abs(error) < 0.5 ? 0 : Math.sign(error);
      }
    }
    // Keep the inside line off the diving board. After the room
    // returns us to the deck, immediately aim down the road again.
    const enterRoom = bonus && !level.bonusRoundCompleted && near(924, 992);
    if (enterRoom) {
      const spot = -5.4 - 1.3 * Math.min(1, Math.max(0, (s - 960) / 14));
      stick = Math.max(-0.86, Math.min(0.86, (spot - u - 13 * (u - previousOffset)) * 0.38));
    }
    previousOffset = u;
    // Let the outside curve come to the board as it leaves the rail.
    if (keys && all && near(383, 404)) stick = 0;
    const q = { moveX: east ? 1 : p.grounded ? stick : 0, moveY: east ? 0 : 1 };
    hang = p.vertAir ? hang + 1 : 0;
    perch = p.dropInPerch ? perch + 1 : 0;
    q.jumpHeld =
      near(170, 654) ||
      near(659, 686) ||
      near(691, 714) ||
      near(722, 870) ||
      (all && near(859, 920)) ||
      near(907, 1090);
    // Release just before the stripe so the descending ollie lands on the stone.
    if (enterRoom) q.jumpHeld = s < 973;
    if (s >= 1278) {
      q.jumpHeld =
        near(1302, 1330) ||
        near(1356, 1414) ||
        (near(1423, 1428) && all) ||
        (!all && near(1425, 1449.5)) ||
        near(1483, 1690) ||
        near(1738, all ? 2080 : 2215) ||
        near(2118, 2215) ||
        s >= 2278;
    }
    if (p.vertAir) q.jumpHeld = hang >= 5 && hang < 10;
    if (perch) q.jumpHeld = perch > 6 && perch < 12;
    q.spinHeld = [33, 321, 357, 400, 450, 786, 1345, 1917, 2022, 2047, 2055, 2287].some(t =>
      near(t - Math.max(4, p.speed * 0.26), t + 0.4)
    );
    // The faster return line needs a spin to sweep both Typhoon stacks.
    if (bonus && (near(1583, 1589) || near(1600, 1606))) q.spinHeld = true;
    q.grindHeld =
      all &&
      (near(291, 383) ||
        near(839, 925) ||
        near(1331, 1355) ||
        near(1415, 1426) ||
        near(1432, 1480) ||
        near(1999, 2074) ||
        near(2087, 2135));
    if (near(1093, 1286)) {
      if (p.state === 'rope') {
        rope++;
        q.moveY = 1;
        if (!letGo && p.pos.y > 44.35 && s >= 1098) letGo = rope;
        q.jumpHeld = letGo > 0 && rope - letGo < 10;
      } else {
        q.spinHeld = near(1109, 1112.5) || near(1114.5, 1117) || near(1119, 1122);
        // A late approach can bring the feet down against the stack.
        // Spin on landing and tap again if the lower box still blocks us.
        const prize = [1205, 1222, 1243, 1269, 1279].some(t => near(t - 2, t + 0.5));
        striking = prize && p.grounded && (p.spinning || !striking);
        q.spinHeld ||= striking;
        if (near(1121, 1185)) {
          const edge = s < 1155.5 ? 1142.5 : 1172.25;
          if (options.board ?? trial) {
            q.jumpHeld = s >= 1122 && s < edge - 0.5 && p.grounded;
          } else {
            if (slideAt !== edge && s >= edge - 4.7) {
              slideAt = edge;
              slideTicks = 0;
            }
            if (slideAt === edge) {
              q.grabHeld = slideTicks < 10;
              q.jumpHeld = (slideTicks >= 4 && slideTicks < 22) || (slideTicks >= 53 && slideTicks < 57);
              slideTicks++;
            }
          }
        } else {
          q.jumpHeld = p.freeSkate ? near(1186.5, 1193.5) : near(1195, 1195.5);
        }
      }
    }
    riding = p.state === 'grind' ? riding + 1 : 0;
    if (riding) {
      const lean = p.balance + 0.12 * p.balanceVel;
      q.moveX = riding < 4 || Math.abs(lean) < 0.04 ? 0 : -Math.sign(lean);
      q.moveY = 0;
    }
    if (s > 2307) {
      const targetU = s < 2398 ? 0 : s < 2468 ? 20 : all && near(2604, 2639) ? 42.9 : s < 2736 ? 40 : 60;
      q.moveY = 1;
      q.moveX = p.loopStatus.active ? 0 : Math.max(-0.78, Math.min(0.78, (targetU - u) * 0.18));
      if (keys) q.moveX = Math.abs(q.moveX) < 0.12 ? 0 : Math.sign(q.moveX);
      q.jumpHeld = !all || !near(2525, 2548);
    }
    const { moveX, moveY, ...buttons } = q;
    queue.push(buttons);
    return { moveX, moveY, ...(queue.length > delay ? queue.shift() : {}) };
  }
  return {
    next,
    get s() {
      return s;
    },
    update() {
      if (opening) {
        // The two tracks cross in plan. Pass the mouth in both
        // directions before measuring distance along the lower road.
        const approach = intake.z + 54 - p.pos.z;
        if (s < 112) return (s = Math.min(112, approach));
        if (runout < 0 && (approach >= 123 || p.axisF.z <= 0)) return s;
        runout = raceway.station(p.pos.x - intake.x - 18, p.pos.z - intake.z + 170, Math.max(0, runout));
        s = 116 + 54 * runout / raceway.length;
        if (s < 170) return s;
        opening = false;
      }
      return (s = plan.station(p.pos.x, p.pos.z, s));
    },
  };
}
