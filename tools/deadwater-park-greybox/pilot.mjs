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
    letGo = 0;
  const queue = [];
  let previousOffset = 0;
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
          [316, 2.4],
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
    [1390, 0],
    [1411, -4.2],
    [1428, -4.2],
    [1454, 3.7],
    [1463, 3.7],
    [1484, 0],
    [1698, 0],
    [1719, -3.5],
    [1743, -3.5],
    [1770, 3.4],
    [1821, 3.4],
    [1850, -3.6],
    [1871, -3.6],
    [1901, all ? -3.6 : 3.3],
    [1981, all ? -3.6 : 3.3],
    [2003, 0],
    [2124, 0],
    [2142, all ? -2.4 : 0],
    [2151, all ? -2.4 : 0],
    [2164, 0],
  ];
  function target(keys, station) {
    const i = keys.findIndex(k => k[0] >= station);
    if (i <= 0) return keys[i === 0 ? 0 : keys.length - 1][1];
    const [a, l] = keys[i - 1],
      [b, r] = keys[i];
    return l + ((r - l) * (station - a)) / (b - a);
  }
  function next() {
    const line = plan.at(s),
      theta = (line.h * Math.PI) / 180;
    const u = (p.pos.x - line.x) * Math.cos(theta) + (p.pos.z - line.z) * Math.sin(theta);
    const east = level.zoneAt(p.pos.x, p.pos.z)?.dir === 'E';
    const near = (a, b) => s >= a && s < b;
    const aim = trial && s < 7 ? -4.2 : target(way, s + 5);
    let stick = Math.max(-0.86, Math.min(0.86, (aim - u) * 0.26));
    if (keys) {
      stick = Math.abs(stick) < 0.19 ? 0 : Math.sign(stick);
      // Lift off the D-pad as we climb the third wall. On the banked
      // Typhoon corner, steer against the remaining sideways speed.
      if (all && near(709, 713)) stick = 0;
      if (near(1422.5, 1536)) {
        const error = target(way, s + 8) - u - 11 * (u - previousOffset);
        stick = Math.abs(error) < 0.5 ? 0 : Math.sign(error);
      }
    }
    previousOffset = u;
    // Let the outside curve come to the board as it leaves the rail.
    if (keys && all && near(383, 404)) stick = 0;
    const q = { moveX: east ? 1 : p.grounded ? stick : 0, moveY: east ? 0 : 1 };
    hang = p.vertAir ? hang + 1 : 0;
    perch = p.dropInPerch ? perch + 1 : 0;
    q.jumpHeld =
      (near(0, 162) && !p.vertAir) ||
      near(172, 654) ||
      near(659, 686) ||
      near(691, 714) ||
      near(722, 870) ||
      (all && near(859, 920)) ||
      near(907, 1006);
    if (bonus && near(923, 952)) {
      q.moveX = p.grounded ? -0.11 : 0;
      q.jumpHeld = s < 939;
    }
    if (s >= 1140) {
      q.jumpHeld =
        near(1164, 1192) ||
        near(1218, 1276) ||
        (near(1285, 1290) && all) ||
        (!all && near(1287, 1311.5)) ||
        near(1345, 1551) ||
        near(1600, all ? 1942 : 2077) ||
        near(1980, 2077) ||
        s >= 2140;
    }
    if (p.vertAir) q.jumpHeld = hang >= 5 && hang < 10;
    if (perch) q.jumpHeld = perch > 6 && perch < 12;
    q.spinHeld = [33, 321, 357, 400, 450, 786, 1207, 1779, 1909, 1917, 2149].some(t =>
      near(t - Math.max(4, p.speed * 0.26), t + 0.4)
    );
    q.grindHeld =
      all &&
      (near(291, 383) ||
        near(839, 925) ||
        near(1193, 1217) ||
        near(1277, 1288) ||
        near(1294, 1342) ||
        near(1861, 1936) ||
        near(1949, 1997));
    if (near(1009, 1148)) {
      if (p.state === 'rope') {
        rope++;
        q.moveY = 1;
        if (!letGo && p.pos.y > 44.35 && s >= 1014) letGo = rope;
        q.jumpHeld = letGo > 0 && rope - letGo < 10;
      } else {
        q.spinHeld = near(1025, 1028.5) || near(1030.5, 1033) || near(1035, 1038);
        // A late approach can bring the feet down against the stack.
        // Spin on landing and tap again if the lower box still blocks us.
        const prize = [1067, 1084, 1105, 1131, 1141].some(t => near(t - 2, t + 0.5));
        striking = prize && p.grounded && (p.spinning || !striking);
        q.spinHeld ||= striking;
        q.jumpHeld = [1040, 1049, 1058].some(t => near(t - 1.1, t - 0.55));
      }
    }
    riding = p.state === 'grind' ? riding + 1 : 0;
    if (riding) {
      const lean = p.balance + 0.12 * p.balanceVel;
      q.moveX = riding < 4 || Math.abs(lean) < 0.04 ? 0 : -Math.sign(lean);
      q.moveY = 0;
    }
    if (s > 2169) {
      const targetU = s < 2260 ? 0 : s < 2330 ? 20 : all && near(2466, 2501) ? 42.9 : s < 2598 ? 40 : 60;
      q.moveY = 1;
      q.moveX = p.loopStatus.active ? 0 : Math.max(-0.78, Math.min(0.78, (targetU - u) * 0.18));
      if (keys) q.moveX = Math.abs(q.moveX) < 0.12 ? 0 : Math.sign(q.moveX);
      q.jumpHeld = !all || !near(2387, 2410);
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
      return (s = plan.station(p.pos.x, p.pos.z, s));
    },
  };
}
