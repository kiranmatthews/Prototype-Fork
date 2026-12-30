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
    alt = false,
  } = {},
) {
  const { point, locate } = bearings(data);
  const checks = data.components.filter(c => c.t === 'checkpoint').map(c => [locate(c.p).s, c.p]);
  // Release the charged jump approaching each departure. The cold store
  // also needs a jump over the moving freight, even on the no-grind route.
  const ends = [
    90.799,
    147.85,
    191.149,
    236.048,
    290.85,
    399.198,
    ...(arcade ? [484, 542.35, 605] : [462.12, 527.29, ...(alt ? [607] : []), 641.724]),
    688.643,
    755.82,
    795.24,
    858.26,
    907.299,
    942.59,
    1000.121,
    ...(alt ? [1055] : []),
    1145.599,
    1209.135,
    ...(lantern
      ? grind
        ? [1335.9]
        : [1335.9, 1416.1]
      : alt
        ? [1272.298, 1385.37, 1420.628]
        : [1246.55, 1272.298, 1385.37, 1420.628]),
    1517.17,
    1584.857,
    1630.119,
    ...(!grind || alt || boxes ? [1693.274, 1728.558] : []),
    ...(alt ? [] : [1778.089, 1821.87]),
    1900.657,
    1955.928,
    2003.479,
    2067.254,
    2148.309,
    2196.509,
    2254.006,
  ];

  // [distance along the camera lane, offset to the right] in metres.
  let nodes = [
    [0, 0],
    [48, 0],
    [64, -1.3],
    [77, 0.2],
    [88, 0.45],
    [109, -4.9],
    [121, -5.6],
    [143, 0],
    [153, 0],
    [190, 0],
    [205, -1],
    [214, 0],
    [229, 4.3],
    [240, 2.1],
    [256, 3.8],
    [267, 2.4],
    [283, -3.5],
    [293, -4.6],
    [312, -3.6],
    [320, -3.8],
    [336, -0.2],
    [351, 0],
    [370, 0],
    [382, -2],
    [391, -1.67],
    [399, 2],
    [411, 1],
    [422, 1.5],
    [446, 2],
    [472, 0],
    [542, -0.5],
    [558, -1.36],
    [575, 1.85],
    [592, 2.7],
    [611, 5.8],
    [627, 5.46],
    [640, 1.62],
    [663, 1.92],
    [680, 0],
    [720, 0],
    [734, -3],
    [751, -3],
    [762, -4.1],
    [776, -0.5],
    [789, 2.4],
    [811, 0.7],
    [838, 0],
    [880, 0],
    [907, 0],
    [921, 1],
    [934, 1.68],
    [951, 2.3],
    [979, 2.51],
    [995, 0.8],
    [1017, 1.56],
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
    [1402, 0],
    [1417, 0.42],
    [1428, 4.31],
    [1442, 7.54],
    [1456, 7.84],
    [1469, 5.75],
    [1477, 3.72],
    [1493, -1.3],
    [1504, -1.8],
    [1515, -0.66],
    [1526, -0.4],
    [1535, -0.7],
    [1545, -0.68],
    [1575, 4.8],
    [1594, 4.95],
    [1628, -2.1],
    [1654, 0],
    [1845, 0],
    [1860, -3.2],
    [1875, 3.2],
    [1889, 0],
    [1909, -0.96],
    [1923, -3.24],
    [1935, -4.48],
    [1944, -3.36],
    [1954, -1.3],
    [1970, -0.53],
    [1983, -0.1],
    [1999, 0.5],
    [2025, 0.79],
    [2039, 0.1],
    [2053, -3.81],
    [2069, -2.46],
    [2085, -3.52],
    [2098, -2.4],
    [2118, 3.4],
    [2131, 4.05],
    [2147, 1.12],
    [2160, 0.41],
    [2176, -0.18],
    [2185, 0],
    [2200, 0.03],
    [2249, -0.35],
    [2266, -1.35],
    [2286, -4.76],
    [2295, -4.35],
    [2306, -2.7],
    [2315, -0.98],
    [2324, -0.03],
    [2332, 0.2],
  ];
  const via = (a, b, points) => {
    nodes = nodes.filter(([s]) => s < a || s > b).concat(points);
  };

  // Stay on the shoulder of the switch roof. Use the starboard slip at the loft.
  if (!grind) {
    via(127, 202, [
      [139, -3.4],
      [149, -2.45],
      [169, -3.6],
      [188, -2],
    ]);
    via(1671, 1776, [
      [1675, 0],
      [1691, 3.21],
      [1712, 4.26],
      [1723, 3.88],
      [1738, 2.47],
      [1752, 0.2],
      [1770, 0.05],
    ]);
  }
  // Swing out for the clock.
  if (trial) {
    via(0, 48, [
      [6, 0],
      [12, 5.2],
      [19, 4],
      [27, 4.7],
      [39, 3],
      [48, 0],
    ]);
  }
  // Give digital steering a wider arc into the rain gutter.
  if (keys) {
    via(732, 826, [
      [734, -2],
      [751, -2],
      [762, -1],
      [780, 0],
      [815, 0],
    ]);
  }
  // Take the canopy, the rail rider’s gutter and the rising sail.
  if (arcade) {
    via(395, 689, [
      [399, -3],
      [411, -4],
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
    via(911, 1021, [
      [915, -4],
      [932, -4],
      [955, -12.3],
      [984, -10.56],
      [999, -6],
      [1015, 1.36],
    ]);
    via(1882, 1970, [
      [1889, 1.2],
      [1902, 4.46],
      [1917, 7.6],
      [1934, 8.45],
      [1950, 7.23],
      [1963, 4.68],
    ]);
  }
  // Climb to the lantern and return on the ridge over the fish market.
  if (lantern) {
    via(1200, 1540, [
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
  }
  // Inside gutter, steel lids, fold-out sail, cold chute port canvas and minute channel.
  if (alt) {
    via(220, 313, [
      [229, -2.7],
      [237, -4.4],
      [252, -11],
      [267, -11.1],
      [280, -6.75],
      [292, -6],
      [304, -3.5],
    ]);
    via(571, 662, [
      [575, 1.92],
      [585, -1.45],
      [598, -7.85],
      [610, -8.84],
      [625, -8.4],
      [638, -5.2],
      [660, -1.2],
    ]);
    via(1001, 1154, [
      [1011, 1.48],
      [1034, 0.83],
      [1049, 0.62],
      [1055, 3.2],
      [1062, 7.5],
      [1074, 9.6],
      [1082, 11.85],
      [1097, 7.84],
      [1110, 2.7],
      [1120, -0.8],
      [1145, 0],
    ]);
    via(1200, 1540, [
      [1203, -4],
      [1225, -8.6],
      [1248, -13.5],
      [1257, -11],
      [1267, -7.9],
      [1283, -8.2],
      [1295, -9.5],
      [1316, -13],
      [1349, -16],
      [1371, -13.45],
      [1383, -7.95],
      [1399, -2.7],
      [1416, -2.3],
      [1430, -6.25],
      [1449, -13.8],
      [1458, -13.5],
      [1475, -5.6],
      [1494, -1.48],
      [1511, -0.45],
      [1519, 0.22],
      [1530, -0.02],
    ]);
    via(1671, 1835, [
      [1676, 0],
      [1695, -3.8],
      [1718, -6.3],
      [1737, -6.86],
      [1751, -7.41],
      [1764, -8.49],
      [1779, -12.6],
      [1794, -15],
      [1803, -16.35],
      [1817, -13.61],
      [1831, -6.81],
    ]);
    via(2044, 2272, [
      [2054, -4.6],
      [2066, -8.26],
      [2081, -12.21],
      [2094, -13.85],
      [2107, -16.93],
      [2117, -18.48],
      [2127, -19.78],
      [2136, -18.61],
      [2147, -14.22],
      [2165, -10.88],
      [2176, -11.75],
      [2184, -10.59],
      [2196, -11.61],
      [2212, -14.1],
      [2225, -17.51],
      [2235, -17.04],
      [2247, -12.72],
      [2258, -7.78],
      [2270, -4.71],
    ]);
  }
  // Turn in early on the crate route, especially before the spring.
  if (boxes) {
    via(0, 155, [
      [0, 0],
      [15, -3.2],
      [26, -5.45],
      [37, -5.85],
      [49, -3.3],
      [64, 0.18],
      [76, 0.5],
      [89, 3.45],
      [109, 5.53],
      [122, 6.7],
      [138, 4.5],
      [147, 0],
      [154, 0],
    ]);
    via(378, 526, [
      [382, 3.62],
      [391, 4.53],
      [399, 2],
      [411, 1],
      [447, 4.1],
      [465, 1],
      [489, -2.6],
      [499, -2.6],
      [524, 0],
    ]);
    via(710, 751, [
      [711, 0],
      [725, -2.6],
      [736, -3.4],
      [742, -4.22],
      [749, -3.34],
    ]);
    via(833, 867, [
      [833, 0],
      [844.5, -3.55],
      [867, 0],
    ]);
    via(1185, 1202, [[1196, 5.1]]);
    via(1555, 1570, [[1570, 4.45]]);
    via(1645, 1779, [
      [1655, -3.55],
      [1668, 0],
      [1690, 1.8],
      [1710, 3.34],
      [1723, 4.4],
      [1743, 7.5],
      [1760, 5.5],
      [1777, 0],
    ]);
    via(2246, 2332, [
      [2252, 0],
      [2274, 4.95],
      [2287, 5.6],
      [2303, 3.08],
      [2316, 1.4],
      [2325, 1.2],
      [2332, 0],
    ]);
  }

  // Short approaches which aim straight at the load instead of following
  // the curve. Checkpoints retain priority in their immediate vicinity.
  const caches = [
    [36.8, -5.85],
    [76, 0.3],
    [109, 4.2],
    [228.4, 4.3],
    [319.8, -3.55],
    [389.5, 4.78],
    [448.5, 3.6],
    [494.4, -2.5],
    [627.2, 5.5],
    [675, 0.45],
    [736.62, -3.39],
    [780, 0.9],
    [844.5, -3.55],
    [979, 2.75],
    [1196, 5.1],
    [1570, 4.45],
    [1654.86, -3.77],
    [1743, 7.5],
    [1935, -4.56],
    [2053, -4.5],
    [2287, 5.6],
    [2303, 3.08],
  ];
  const lines = [
    ...(!boxes && !trial ? [[18, 48]] : []),
    [151, 184],
    ...(!alt ? [[243, 287]] : []),
    ...(arcade
      ? [
          [416, 540],
          [549, 585],
          [627, 667],
        ]
      : alt
        ? [
            [532, 557],
            [612.5, 625],
          ]
        : [[531, 581]]),
    [862, 902],
    ...(arcade ? [[942, 997]] : []),
    ...(alt
      ? [
          [1004, 1030],
          [1118, 1140],
        ]
      : [[1004, 1141]]),
    ...(lantern
      ? [
          [1259, 1332],
          [1392, 1506],
        ]
      : alt
        ? []
        : [[1291, 1379]]),
    [1589, 1627],
    ...(grind && !boxes && !alt ? [[1682, 1731]] : []),
    ...(!alt ? [[1782, 1819]] : []),
    [1845, 1896],
    ...(arcade ? [[1909, 1954]] : []),
    ...(alt ? [] : [[2071, 2146]]),
    ...(boxes ? [[2281, 2310]] : []),
  ];
  // Short spin presses for guards, carriers and tall stacks. The high
  // route has a different set of opponents from the lower market.
  const spins = [
    72.1,
    220.5,
    378.15,
    434.7,
    670.76,
    738.86,
    846.5,
    1076.98,
    1559.8,
    1763.25,
    1984.45,
    2022.7,
    2173.41,
    2180.3,
    ...(arcade ? [509.8, 973] : [617]),
    ...(lantern ? [1292.5] : [1362.42, 1454.7]),
    ...(boxes ? [315, 775.2, 975, 1930.5, 2048.9] : []),
    ...(boxes && !bonus ? [1191.5] : []),
  ];
  nodes.sort(([a], [b]) => a - b);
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
      if (cache) q = point(...cache);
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
    // A push on release can take us to the sail, the bonus or the upper jib.
    if (grinding) {
      if (alt && s >= 1051 && s < 1056) moveX = 1;
      if (bonus && s >= 1141 && s < 1146) moveX = -1;
      if (arcade && s >= 1896 && s < 1901) moveX = 1;
    }
    // The bonus return lines up the keeper’s parcels. On a continuous ride,
    // brush checkpoint five on the right and carve up the bank to reach them.
    if (boxes && !bonus && s >= 1182 && s < 1192) {
      moveX = 1;
      moveY = 0.32;
    }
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
    const spinHeld = spins.some(a => s >= a && s < a + 1.15);
    return { moveX, moveY, jumpHeld, grindHeld, grabHeld, spinHeld };
  }
  return { sample, locate };
}
