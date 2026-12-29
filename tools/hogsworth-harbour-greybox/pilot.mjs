// A shared input driver for the fixed-step tests and the local launchReview page.
// Distances follow the grey box's camera nodes, spaced at 22 m. Positive offsets
// are to the right of the course. Only the test driver reads these directions.
const clamp = (x, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));

function bearings(data) {
  const lane = data.components.filter(c => c.t === 'camnode').map(c => c.p);
  const segments = lane.slice(1).map(([x, , z], i) => {
    const [a, , b] = lane[i],
      length = Math.hypot(x - a, z - b);
    return { a, b, dx: x - a, dz: z - b, length };
  });
  function locate([x, , z]) {
    let best = Infinity,
      s = 0,
      offset = 0;
    for (let i = 0; i < segments.length; i++) {
      const { a, b, dx, dz, length } = segments[i];
      const u = clamp(((x - a) * dx + (z - b) * dz) / length / length);
      const rx = x - a - dx * u,
        rz = z - b - dz * u,
        d = rx * rx + rz * rz;
      if (d < best) {
        best = d;
        s = i * 22 + length * u;
        offset = (dx * rz - rx * dz) / length;
      }
    }
    return { s, offset };
  }
  function centre(s) {
    const i = clamp(Math.floor(s / 22), 0, lane.length - 2),
      t = s / 22 - i;
    function component(k) {
      const a = lane[i][k],
        b = lane[i + 1][k];
      const p = lane[i - 1]?.[k] ?? (k === 0 ? b : 2 * a - b),
        q = lane[i + 2]?.[k] ?? 2 * b - a;
      return a + 0.5 * t * (b - p + t * (2 * p - 5 * a + 4 * b - q + t * (3 * (a - b) + q - p)));
    }
    return [component(0), component(2)];
  }
  function point(s, offset) {
    const [x, z] = centre(s),
      [a, b] = centre(s - 0.15),
      [c, d] = centre(s + 0.15);
    const angle = Math.atan2(a - c, b - d);
    return [x + Math.cos(angle) * offset, 0, z - Math.sin(angle) * offset];
  }
  return { point, locate };
}

// Launch positions on the low route. The raised roofs cross some of these
// and add their own transfer points.
const roofs = [
  60, 90.799, 147.85, 191.149, 236.048, 290.85, 335.897, 399.198, 462.12, 527.29, 582.708, 641.724, 688.643,
  755.82, 795.24, 858.26, 907.299, 942.59, 1000.121, 1145.599, 1209.135, 1272.298, 1385.37, 1420.628, 1477.78,
  1517.17, 1584.857, 1630.119, 1693.274, 1728.558, 1778.089, 1821.87, 1900.657, 1955.928, 2003.479, 2067.254,
  2106.658, 2148.309, 2196.509, 2254.006,
];

export function harbourRider(
  data,
  {
    arcade = false,
    lantern = false,
    boxes = false,
    bonus = false,
    grind = true,
    keys = false,
    trial = false,
  } = {},
) {
  const { point, locate } = bearings(data);
  const checks = data.components.filter(c => c.t === 'checkpoint').map(c => [locate(c.p).s, c.p]);
  let ends = roofs.slice();
  // [distance along the camera lane, offset to the right] in metres.
  let nodes = [
    [0, 0],
    [48, 0],
    [74, -1],
    [111, -4.6],
    [124, -4.6],
    [147, 0],
    [281, 0],
    [311, -4.2],
    [322, -4.2],
    [347, 0],
    [422, 1.5],
    [446, 2],
    [472, 0],
    [578, 0],
    [610, 5.9],
    [625, 6],
    [641, 0],
    [720, 0],
    [734, -3],
    [751, -3],
    [762, -4.1],
    [776, -0.5],
    [789, 2.4],
    [811, 0.7],
    [838, 0],
    [995, 0],
    [1020, 1],
    [1138, 0],
    [1184, 1.3],
    [1214, -2.3],
    [1236, -4],
    [1255, -4.1],
    [1274, 0],
    [1310, 0],
    [1338, -2.1],
    [1351, -2.3],
    [1385, 0],
    [1410, 0],
    [1449, 4.5],
    [1455, 4.5],
    [1479, 0],
    [1545, -0.68],
    [1575, 4.8],
    [1594, 4.95],
    [1628, -2.1],
    [1654, 0],
    [1845, 0],
    [1860, -3.2],
    [1875, 3.2],
    [1889, 0],
    [2332, 0],
  ];
  const caches = [
    [38, -7.1],
    [118.2, 7.32],
    [228, 4.3],
    [318, -3.5],
    [386, 5.4],
    [447, 4.1],
    [494.5, -2.6],
    [727, -5.5],
    [844.5, -3.55],
    [1196, 5.1],
    [1570, 4.45],
    [1655, -3.55],
    [1743, 7.5],
    [2053, -4.5],
    [2287, 5.6],
    [2303, 3.08],
  ];
  // Hold grind only when approaching a crest, then balance against the tilt.
  const lines = [
    [151, 184],
    [239, 283],
    [862, 902],
    [1004, 1141],
    [1589, 1627],
    [1782, 1819],
    [1845, 1896],
    [1905, 1948],
    [2071, 2102],
    [2111, 2144],
  ];
  const via = (a, b, points) => {
    nodes = nodes.filter(([s]) => s < a || s > b).concat(points);
  };
  if (trial)
    via(0, 48, [
      [6, 0],
      [12, 5.2],
      [19, 4],
      [27, 4.7],
      [39, 3],
      [51, 0],
    ]);
  if (keys)
    via(732, 826, [
      [734, -2],
      [751, -2],
      [762, -1],
      [780, 0],
      [815, 0],
    ]);
  if (boxes) {
    via(6, 150, [
      [24, -5.5],
      [31, -5.9],
      [39, -7.1],
      [51, -3.5],
      [72, 1],
      [89, 4.4],
      [109, 7.5],
      [125, 7.5],
      [149, 0],
    ]);
    via(210, 270, [
      [214, 0],
      [229, 3.65],
      [245, -1.5],
    ]);
    via(370, 570, [
      [370, 0],
      [386, 5.4],
      [401, 3],
      [447, 4.1],
      [465, 1],
      [489, -2.6],
      [499, -2.6],
      [524, 0],
    ]);
    via(710, 743, [
      [711, 0],
      [728, -5.5],
      [743, -4],
    ]);
    via(833, 865, [
      [833, 0],
      [844.5, -3.55],
      [867, 0],
    ]);
    via(1185, 1202, [[1196, 5.1]]);
    via(1555, 1570, [[1570, 4.45]]);
    via(1645, 1770, [
      [1655, -3.55],
      [1668, 0],
      [1690, 1.8],
      [1710, 3.34],
      [1723, 4.4],
      [1743, 7.5],
      [1760, 5.5],
      [1777, 0],
    ]);
    via(2038, 2080, [
      [2039, 0],
      [2053, -4.5],
      [2075, 0],
    ]);
    via(2250, 2322, [
      [2252, 0],
      [2274, 4.95],
      [2287, 5.6],
      [2303, 3.08],
      [2316, 1.4],
      [2325, 1.2],
    ]);
    lines.push([2281, 2310]);
  } else if (!trial) lines.push([18, 48]);
  if (arcade) {
    ends = ends.filter(s => s < 410 || s > 676).concat([484, 542.35]);
    via(390, 681, [
      [411, -3.9],
      [420, -5.7],
      [432, -9.4],
      [445, -18],
      [460, -27],
      [476, -31.6],
      [486, -32],
      [615, -32],
      [628, -28],
      [640, -22],
      [654, -12],
      [668, -4.3],
      [674, -1],
    ]);
    lines.push([416, 540], [549, 667]);
  } else lines.push([531, 575]);
  if (lantern) {
    ends = ends.filter(s => s < 1220 || s > 1510).concat(1335.9);
    via(1200, 1509, [
      [1219, 2.05],
      [1226, 3.42],
      [1237, 6.9],
      [1250, 14.3],
      [1265, 26.8],
      [1277, 33.4],
      [1291, 36],
      [1433, 36],
      [1455, 29.8],
      [1471, 17.5],
      [1487, 5.5],
      [1501, 0.4],
      [1509, 0.96],
    ]);
    lines.push([1259, 1332], [1392, 1506]);
  } else lines.push([1291, 1379]);
  nodes.sort(([a], [b]) => a - b);
  ends.sort((a, b) => a - b);
  function target(s) {
    let i = 0;
    while (i < nodes.length - 2 && nodes[i + 1][0] < s) i++;
    const [a, x] = nodes[i],
      [b, y] = nodes[i + 1];
    return point(s, x + (y - x) * clamp((s - a) / (b - a)));
  }
  let frame = 0,
    index = 0,
    carry = 0,
    key = 0,
    next = 0;
  function sample(p, l) {
    if (frame++ < 5) return {};
    const { s } = locate(p.pos.toArray());
    while (ends[index] < s - 0.7) index++;
    const edge = ends[index] ?? 9999;
    const grinding = p.state === 'grind';
    let jumpHeld = p.grounded || grinding;
    if (jumpHeld && s >= edge - 1.7) {
      jumpHeld = false;
      index++;
    }
    const aim = edge - s < 12 ? edge + 14 : s + (p.groundHit?.slippy ? 11 : 8);
    let q = trial && s < 11.65 ? point(12, 5.2) : target(aim);
    if (boxes) {
      const cache = caches.find(([a]) => a - s > 1.3 && a - s < 24);
      if (cache) q = cache[0] === 228 && s > 223 ? point(245, -1.6) : point(...cache);
    }
    for (const [i, [a, pos]] of checks.entries()) {
      const reach = boxes ? (Math.abs(a - 1668) < 2 ? 8 : 17) : 22;
      if (l.checkpoints[i] && !l.checkpoints[i].active && a > s + 0.2 && a - s < reach) {
        q = pos;
        break;
      }
    }
    const dx = q[0] - p.pos.x,
      dz = q[2] - p.pos.z,
      f = p.inputBasis(l),
      length = Math.hypot(dx, dz) || 1;
    let moveX = (-dx * f.z + dz * f.x) / length,
      moveY = (dx * f.x + dz * f.z) / length;
    if (!p.grounded && p.state === 'air') moveX = moveY = 0;
    if (grinding) {
      moveX = clamp((s >= edge - 3 ? 0 : -p.balance * 3) - p.balanceVel * 0.15, -1, 1);
      moveY = 0;
    }
    // A leftward release from the very end of the Hook lands on the pad.
    if (bonus && grinding && s >= 1141 && s < 1146) moveX = -1;
    // Test eight-way steering with four-tick key holds. On a grind only
    // the two balance directions and neutral are available.
    if (keys && !grinding) {
      if (frame >= next) {
        const heading = -p.axisF.x * f.z + p.axisF.z * f.x;
        const turn = moveX + (moveX - heading) * 0.65;
        key = Math.abs(turn) > 0.09 ? Math.sign(turn) : 0;
        next = frame + 4;
      }
      moveX = moveY ? key : 0;
      moveY = Math.sign(moveY);
    } else if (keys) {
      carry += moveX;
      moveY = Math.sign(moveY);
      moveX = clamp(Math.round(carry), -1, 1);
      carry = clamp(carry - moveX, -0.5, 0.5);
      if (s > edge - 3) moveX = carry = 0;
    }
    const grabHeld = p.grounded && p.groundHit?.slippy && p.speed > 25 && edge - s > 11;
    const grindHeld = grind && lines.some(([a, b]) => s >= a && s <= b);
    return { moveX, moveY, jumpHeld, grindHeld, grabHeld };
  }
  return { sample, locate };
}
