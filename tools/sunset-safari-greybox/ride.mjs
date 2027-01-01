// Lines are [metres along the path, metres right]. Jump entries give the lip,
// charge frames, optional double-jump delay and optional takeoff margin.
export const checkpoints = [87.5,159.5,283,372,445,641.7,779,888.7,956,1046,1155,1235,1389,1486,1583.5,1702.5,1774,1873.5,1989.5,2147,2216,2281.75];

const routes = [
  // Spawn
  {
    line: [[0,0], [9,-1.4], [14.8,-2.4], [23.6,1.75], [33,4.3], [41,3], [49,1.3], [57,0.5], [70,-1.4], [76,-4], [87.5,-1.4]],
    jumps: [8.7,17.8,26.7,36.5,47.6,61,69.55,79],
  },
  // Checkpoint 1
  {
    line: [[87.5,-1.4], [95.2,3.45], [105,3.5], [109.5,3.2], [119,-2], [125,-3.35], [132,-3.3], [145,-1.6], [159.5,0.25]],
    jumps: [102.8,[113,13],122.25],
  },
  // Checkpoint 2
  {
    line: [[159.5,0.25], [165,4.3], [175,6.8], [184,4.75], [193,-3.35], [197.75,-6], [201.7,-5], [211,-2.85], [231,-0.7], [236.5,4], [241.6,5.15], [250.6,6.9], [256,6.65], [264,-1.45], [270,1.4], [283,0]],
    jumps: [[236.87,8], [244.35,11],252.55,267.7],
  },
  // Checkpoint 3
  {
    line: [[283,0], [294,1.9], [302,2.5], [313,6.9], [325,8.6], [337.5,6.5], [347,2.4], [357.8,4.2], [365,2.7], [372,0]],
    jumps: [[294.7,8], [305.9,9], [316,10], [328.4,11], [340.3,10], [350.7,8], [361.5,10]],
  },
  // Checkpoint 4
  {
    line: [[372,0], [389,0], [396,-2], [404,-5.7], [415,-5.8], [428,0], [445,0]],
    jumps: [[413.75,13]],
  },
  // Checkpoint 5
  {
    line: [[445,0], [476,0], [491,-1], [508,0], [533,-3.4], [555,-8.5], [580,-9.05], [605,-6.3], [623,-0.65],
      [632,0], [642,0]],
    jump: [[444,487.65]],
  },
  // Checkpoint 6
  {
    line: [[642,0], [663,-7], [680,-8], [694,-7.25], [698,-6.9], [708,-3.3], [720,0], [728,3], [738,7.45],
      [750,10.75], [757,6.1], [766,2.3], [772,-0.35], [779,0]],
    brake: [[755,789]],
  },
  // Checkpoint 7
  {
    line: [[779,0], [820,0], [887,0]],
    jumps: [806,819.4,866.45],
  },
  // Checkpoint 8
  {
    line: [[888,0], [944,0], [956,0]],
    jumps: [893.6,940.3],
  },
  // Checkpoint 9
  {
    line: [[956,0], [962,4.2], [968,5], [971,3.7], [975,3.7], [983,0.3], [993,0], [1000,-1], [1009,0.4],
      [1016,2.3], [1026,1.5], [1046,0.9]],
    jumps: [994.7, 1003.2, 1011.65, 1019.8],
    mute: [[967,979]],
  },
  // Checkpoint 10
  {
    line: [[1046,0.9], [1058,-1], [1080,-1], [1098,-2.75], [1115,-2.75], [1128,-3], [1144,-0.9], [1155,0]],
    jumps: [[1065,12], [1109,12],1127.7],
  },
  // Checkpoint 11
  {
    line: [[1155,0], [1173,4.8], [1183,3], [1194,-1.65], [1205,-5.7], [1215,-2], [1224,2], [1235,0]],
    jumps: [1164,1177,1186.8,1198,1208,1218.9],
  },
  // Checkpoint 12
  {
    line: [[1235,0], [1255,0], [1285,5.8], [1298,5.25], [1314,2.7], [1327,4.35], [1335,2.4], [1347,-1],
      [1377,0.8], [1389,0]],
    jump: [[1234,1315.5]],
    brake: [[1359.35,1392]],
  },
  // Checkpoint 13
  {
    line: [[1389,0], [1400,-2.55], [1408,-5.65], [1416,-8.5], [1425,-11.5], [1436,-11], [1452,-11.8], [1469,-7.2], [1486,0]],
    jumps: [1437.8,1458.8],
  },
  // Checkpoint 14
  {
    line: [[1486,0], [1509.75,-0.3], [1515,4.75], [1522,7.1], [1543,7.1], [1557,1.2], [1561,1.2], [1583,0]],
    jumps: [[1535.9,11]],
  },
  // Checkpoint 15
  {
    line: [[1583,0], [1594,0], [1606,-1.7], [1618,2.9], [1624,5.8], [1631.8,6.7], [1639,-3.2], [1651,-5.15], [1663,-2], [1666,-0.9], [1670,-5.2], [1683,-6.5], [1690,-5.3], [1699,0], [1702,0]],
    jumps: [1622.85,[1634.45,11], [1643.95,11], [1653.2,10], [1682.7,11],1692.25],
  },
  // Checkpoint 16
  {
    line: [[1702.5,0], [1707,2.9], [1712,6.15], [1720,7.35], [1728,4.55], [1734.5,0.05], [1737.1,0],
      [1744,-3.1], [1752,-4.1], [1762,0.8], [1774,1.3]],
    jumps: [1707, [1714.3,8], [1722.15,14,15], [1730.4,12], 1744.7, [1755.8,11], 1766.25],
  },
  // Checkpoint 17
  {
    line: [[1774,1.3], [1781,1.05], [1797,-2.6], [1810,-1.5], [1820,0.2], [1832,-4.3], [1847,-6.2], [1860,-3.2], [1873,1.9]],
    jumps: [1805.85,[1842.85,9], [1850.65,9]],
  },
  // Checkpoint 18
  {
    line: [[1873,1.9], [1889,1.1], [1900,0.65], [1927,3.2], [1937,4.9], [1953,-0.8], [1966,-1.2], [1989,0]],
    jumps: [[1919.3,17,17], [1930.3,17,19],1958.7,1969.6],
  },
  // Checkpoint 19
  {
    line: [[1989,0], [2055,-1], [2067,-1.5], [2074,-1.5], [2087,3.3], [2100,2.4], [2119,0], [2147,0]],
    jump: [[1989,2067.45]],
    brake: [[2137,2156]],
  },
  // Checkpoint 20
  {
    line: [[2147,0], [2159,-1], [2174,-6.1], [2179,-5.9], [2184,-3.1], [2193.3,1.8], [2204,3.3], [2216,-0.85]],
    jumps: [2178.7,2186.6,2197.25],
  },
  // Checkpoint 21
  {
    line: [[2216,-0.85], [2225,-3.4], [2229,-3.4], [2237,-0.3], [2270,-0.45], [2282,0.25]],
  },
  // Checkpoint 22
  {
    line: [[2282,0.25], [2304,0], [2318,1.4], [2322,0.9], [2324,0.2], [2347,0]],
    spin: [[2320.25,2321], [2322.6,2323.5]],
  },
];

// Optional lines replace the approach from the preceding checkpoint.
const detours = {
  0: {
    line: [[0,0], [9,-1], [14.8,-1.55], [23.6,1.75], [28,0.1], [32.6,-1.4], [34.4,-1.8], [39,1.25], [45,3.1],
      [51,6.1], [54.6,11.45], [59.4,11.95], [61.2,12.2], [64.2,10.55], [67.6,6.45], [76,-4], [87.5,-1.4]],
    jumps: [8.7, 17.8, [68.25,15,30], [79,7]],
    spin: [[31.42,32.09], [33.02,34.15], [49.8,51], [53.85,54.8], [59.37,60.67], [62.85,63.45]],
    mute: [[28,31.4]],
  },
  2: {
    line: [[159,0.25], [166,-3], [174,-5.5], [182,-4], [193,4.4], [196,5.5], [202.5,5.1], [212,0], [231,-0.7], [235,-2.7],
      [256,-2.7], [260.6,-3.75], [262,-2.95], [264,-.45], [266,.7], [270,1.4], [283,0]],
    jumps: [195.65,205.2,267.7],
    // Cut diagonally through both ends of the broken ring in one spin.
    mute: [[258.5,262.36]],
    spin: [[235,237], [262.36,263.25]],
  },
  3: {
    line: [[283,0], [292,-1.6], [295,-3.3], [300,-6.65], [303,-7.9], [309,-8.5], [317,-6.7], [325,-6.72],
      [334,-10.35], [342,-9.9], [353,-7.4], [361,-5.7], [369,-1], [372,0]],
    jumps: [[322.2,9], [337.85,13,18], [362.8,8]],
    spin: [[299.45,300.35], [302.52,304.25]],
  },
  4: {
    line: [[372,0], [385,0.32], [390,2.35], [397,5.15], [407.5,6.5], [418,4], [431,0.5], [445,0]],
    jump: [[386.1,391]],
    jumps: [[400.55,9], [411.35,11,21]],
  },
  5: {
    line: [[445,0], [464,0.25], [476,-1.95], [488,-6.9], [493,-7.65], [499,-11.25], [503,-12.9], [508,-9.3],
      [515,-9], [524,-6.25], [533,-4.4], [555,-8.5], [580,-9], [605,-6.3], [623,-0.65], [632,0], [642,0]],
    jump: [[516,610]],
    spin: [[498.85,500.2], [501.65,502.5]],
  },
  6: {
    line: [[642,0], [658,7.8], [674,9.4], [689,10.05], [696,10.05], [708,9.5], [725,6.3], [733,-0.5], [740,-3.4],
      [746,-5.2], [750,-6.8], [755,-7.35], [761,-7.65], [767.4,-8.45], [773,-0.5], [779,0]],
    jump: [[685,692.05]],
    brake: [[720,742]],
    jumps: [762.8],
    spin: [[745.4,746.3], [748.3,749.1], [750,750.9]],
  },
  7: {
    line: [[779,0], [805,0], [813,1.75], [819,3.35], [830,8.6], [845,10.7], [860,8.6], [870,2.7], [878,0], [888.7,0]],
    jumps: [806,[819.5,12,22], [834,9], [849.7,9], [864.25,11,23]],
  },
  8: {
    line: [[888.7,0], [893,-3.2], [904,-8.6], [919,-10.7], [934,-8.6], [944,-2.7], [951,0], [956,0]],
    jumps: [[893.65,12,22], [908,9], [923.7,9], [938.25,11,23]],
  },
  9: {
    line: [[956,0], [960,-4.25], [963.75,-3.485], [968,-2.15], [971,-1.7], [974,-1.7], [978,-0.7], [984,-0.7],
      [989.8,-1.65], [1000,-1], [1009,0.4], [1016,2.3], [1026,1.5], [1046,0.9]],
    jumps: [968.4, 994.7, 1003.2, 1011.65, 1019.8],
    mute: [[966,982]],
    pause: [[977.3,124]],
    spin: [[962.15,963], [964.05,965.3], [987.05,990.45]],
  },
  10: {
    line: [[1046,0.9], [1054,8], [1065,12.4], [1077,13.25], [1087,11.45], [1091.95,7.86], [1096.93,1.25], [1099.6,0.3], [1101.05,-0.37], [1104,-2.75], [1116,-2.75], [1128,-3], [1144,-0.9], [1155,0]],
    jumps: [[1109,12],1127.7],
  },
  11: {
    line: [[1155,0], [1173,4.8], [1183,3], [1194,-1.65], [1199.55,-12.25], [1201.25,-11.65], [1203.5,-11.1],
      [1207,-9.75], [1211.8,-9.2], [1214,-8.35], [1218,-7.55], [1223,-4.05], [1225.25,2.95], [1228.5,1.85],
      [1235,0]],
    jumps: [1164, 1177, 1186.8, [1196.2,12,22], [1222.35,9]],
    spin: [[1198.5,1201.75], [1211.15,1211.65], [1212.9,1213.7], [1224.64,1226.35]],
  },
  12: {
    line: [[1235,0], [1250,-4.65], [1266,-7.15], [1288,-5.1], [1292,-4.25], [1296,0.1], [1299,1.7], [1308,3.4],
      [1317,2.5], [1327,4.35], [1335,2.4], [1347,-1], [1377,0.8], [1389,0]],
    jump: [[1308,1315.5]],
    brake: [[1359.35,1392]],
    jumps: [1261.5, [1270,11]],
    spin: [[1296.11,1296.66], [1298.55,1299.8]],
  },
  13: {
    line: [[1389,0], [1415,-0.4], [1423,2], [1433.4,6.3], [1437,3.2], [1443,-1.4], [1445,-1.9], [1448.6,0.85],
      [1452,3.6], [1454,4.1], [1456.8,5.3], [1468.65,3.6], [1480,-0.1], [1486,0]],
    jumps: [[1415.65,9], [1426.7,11], [1460,11], [1472.4,9]],
    spin: [[1443,1444.25], [1445.85,1446.3], [1455,1456]],
  },
  14: {
    line: [[1486,0], [1509,-0.35], [1517,-5.6], [1526,-7.1], [1543.4,-7.1], [1548,-5.55], [1556,2.75], [1565,1.7], [1583,0]],
    jumps: [[1534.55,8]],
    spin: [[1540.93,1544.4]],
  },
  15: {
    line: [[1583,0], [1594,0], [1606,-1.7], [1618,2.9], [1624,5.8], [1631.8,6.7], [1642,7.45], [1649.4,7.55], [1657.85,6.25], [1664,1.15], [1669,0.1], [1676.7,2.9], [1687.75,6.2], [1689.6,6.05], [1699,0], [1702,0]],
    jumps: [1622.85,1643.1,1651.75,1660.2,[1669.2,11], [1680.34,13], [1691.4,10]],
    spin: [[1685.55,1688.9]],
  },
  16: {
    line: [[1702.5,0], [1707,0.8], [1712,2.1], [1716,3.7], [1719.5,1.1], [1727,1.8], [1734.5,0.05], [1737.1,0],
      [1744,-3.1], [1752,-4.1], [1762,0.8], [1774,1.3]],
    jumps: [1744.7, [1755.8,11], 1766.25],
    spin: [[1714.95,1715.45], [1717.3,1718.7], [1719,1720]],
  },
  17: {
    line: [[1774,1.3], [1781,1.05], [1797,-2.6], [1810,-1.5], [1820,0.2], [1821.65,0.15], [1825,4.25], [1833.8,7.6], [1846.1,9.7], [1858.2,6.45], [1873,1.9]],
    jumps: [1805.85,[1825.8,10], [1837.25,11], [1850.1,10], [1862.1,10]],
  },
  18: {
    line: [[1873,1.9], [1889,1.1], [1900,0.65], [1919,-4.75], [1926.5,-5.7], [1935,-7.7], [1944.25,-7.5], [1953,-0.8], [1966,-1.2], [1989,0]],
    jumps: [[1919.85,15,20], [1929.48,11], [1938.1,14,20], [1947.95,15,23],1958.7,1969.6],
  },
  19: {
    line: [[1989,0], [2011,0], [2030,3.3], [2047,10.2], [2059,12], [2073.3,12.25], [2089,16.6], [2104,15.75],
      [2121,8], [2134,1.75], [2147,0]],
    brake: [[2132.3,2157]],
    jump: [[1989,2115]],
  },
  21: {
    line: [[2216,-0.85], [2225,-3.4], [2229,-3.8], [2236.6,-6.15], [2244.75,-10.75], [2253.7,-12.15], [2261.9,-8.85], [2270,-0.45], [2282,0.25]],
    jump: [[2225.5,2231]],
    jumps: [[2239.6,10], [2247.3,9], [2256,8]],
  },
};

// Each named grind is a standalone run from the nearest checkpoint.
export function railRoute(id) {
  if (id === 'instep') return {
    stretch: 1,
    grind: [[6.3,42]],
    line: [[0,0], [4,-8.8], [8,-9.25], [13,-10], [17,-9.7], [26,-8.2], [36,-6.5], [41,-6.6], [48,-8.35], [57,-11.65],
      [65,-13.6], [72,-12], [79,-8.85], [85,-0.6], [88,0]],
    jump: [[0,81]],
    brake: [[74,93]],
  };
  if (id === 'spray') return {
    stretch: 4,
    grind: [[286,329.5]],
    jump: [[280,336.8], [342,357.7]],
    line: [[283,0], [288,-2.35], [293,-3.05], [315,-4], [330,-10.8], [334,-11], [342,-9.9], [353,-7.4],
      [361,-4.85], [366,0.1], [369,1.35], [372,0]],
  };
  if (id === 'herd') return {
    stretch: 12,
    grind: [[1158,1229]],
    jump: [[1155,1238]],
    line: [[1155,0], [1160,5.8], [1172,8.6], [1205,11], [1227,4.6], [1235,0]],
  };
  if (id === 'horn') return {
    stretch: 6,
    grind: [[532,619]],
    jump: [[444,487.65]],
    line: [[445,0], [476,0], [491,-1], [508,0], [526,3.35], [537,4.3], [545,5.45], [553,7.3], [564,9.2],
      [575,10.6], [586,10.8], [597,9.5], [607,8.15], [617,6.75], [625,5.1], [632,0.2], [642,0]],
  };
  if (id === 'whisker') return {
    stretch: 20,
    grind: [[2044,2126]],
    brake: [[2132,2156]],
    line: [[1989,0], [2011,0], [2030,-3.5], [2046,-7.8], [2050,-8.25], [2058,-9.3], [2067,-10.75], [2076,-12.75],
      [2088,-14.3], [2101,-12.4], [2115,-4.4], [2126,-1.3], [2147,0]],
    jump: [[1989,2126.5]],
  };
  if (id !== 'left' && id !== 'right') throw Error('Choose instep, spray, herd, horn, whisker, left or right');
  const d = id === 'left' ? -1 : 1;
  return {
    stretch: 23, grind: [[2281,2309]],
    line: [[2281.75,.25], [2284.15,4.85*d], [2288.25,7.9*d], [2293.2,10.15*d], [2298.4,10.6*d],
      [2308.45,7.6*d], [2319,5*d], [2335,0], [2345,0]],
  };
}

// The outside bend is rideable both from a standing start and at
// speed coming off the high side of the lagoon.
const rim = {
  start: 13,
  line: [[1389,0], [1400,-2.55], [1408,-5.65], [1416,-8.5], [1425,-11.5], [1436,-11],
    [1445,-9.8], [1458,-7.4], [1469,-4.1], [1478,4.4], [1486,3.3]],
  jump: [[1388,1436.7], [1449,1457.85]],
};
const herd = railRoute('herd');
const instep = railRoute('instep');
const feet = {
  start: 0, end: 2, grind: instep.grind,
  line: [...instep.line, ...routes[1].line.slice(1)],
};
// Brake later and climb the outside of the turn. Stop before the first
// stamp and cross the two small landings on foot.
export const stepOff = {
  ...feet, jump: instep.jump, brake: [[77.25,100]], jumps: routes[1].jumps,
};

// Hold the button to call the board. Set up each turn on the ground
// before releasing. These lines stay dry without a speed pad.
export const floodSkates = [
  // Same grind, shorter brake. Stay low in the turn, charge past
  // the stamping foot and bank the next checkpoint still mounted.
  {
    ...feet, brake: instep.brake,
    jump: [...instep.jump, [93,101.25], [109,111.6], [115.5,120.8]],
  },
  {
    start: 9,
    line: [[956,0], [964,4.2], [972,4.65], [980,5.8], [990,7.55], [1001,10.3], [1007,9.2], [1014,6], [1024,3],
      [1046,0.9]],
    jump: [[955,978.5], [994,1008.64]],
  },
  // Hold the charge off the hippo rail. Pass left of the row on the
  // reed island, then use the raft to land on the raised half of the shoal.
  {
    start: 11, end: 14, grind: herd.grind,
    line: [...herd.line, [1240,-1.75], [1252,-7], [1259,-8], [1267,-7], [1277,-8], [1285,-8.8],
      [1291,-8], [1298,-6], [1306,-2.4], [1311,-1.2], [1317,-3], [1323,-6.2], [1331,-6.35],
      [1343,-4.05], [1357,-2], [1376,-2.2], [1386,1.15], [1389,.6], ...rim.line.slice(1)],
    jump: [[1154,1261.2], [1272,1291.25], [1301,1315.3], [1324,1332.35], [1340,1436.7], rim.jump[1]],
  },
  rim,
  {
    start: 16,
    line: [[1702.5,0], [1707,-2.2], [1713,-7.25], [1718,-9.55], [1725,-7.9], [1731,-4.65], [1737,0],
      [1741,-3.25], [1748,-2.55], [1753,0], [1762,1], [1774,1.3]],
    jump: [[1702,1744.15], [1760,1765.6]],
  },
];

export function route(from, to, all, margin) {
  const config = {};
  for (let i = from - 1; i < to; i++) {
    const part = (all && detours[i]) || routes[i];
    for (const [key, entries] of Object.entries(part)) {
      const list = config[key] ??= [];
      for (const v of entries) {
        if (key === 'line' && list.length && list.at(-1)[0] >= v[0]) continue;
        if (key !== 'jumps') list.push(v);
        else {
          const [edge, hold = 6, pop = 0, early = margin] = Array.isArray(v) ? v : [v];
          list.push([edge, hold, pop, early]);
        }
      }
    }
  }
  return config;
}

// Willowmill Cache. The caller supplies ordinary ground spins via respond().
export function* willowmill(p, room) {
  function* until(ready, target, input = {}) {
    for (let f = 0; !ready(); f++) {
      if (f >= 600) throw Error('Stopped in Willowmill Cache before ' + target);
      yield typeof input === 'function' ? input(f) : input;
    }
  }
  function* hold(frames, input = {}) {
    for (let i = 0; i < frames; i++) yield input;
  }
  const right = { x: 1 }, left = { x: -1 };
  const jump = { ...right, jump: true }, back = { ...left, jump: true };
  const walk = (x, input = right) => until(() => p.pos.x >= x, 'x=' + x, input);
  const upstream = (x, input = left) => until(() => p.pos.x <= x, 'x=' + x, input);

  // The jetty teaches the order on solid ground. Spare the wooden
  // arrow, spin through the overhead load, then slam the arrow.
  const approach = { x: 1, spin: false };
  yield* walk(-15, approach);
  yield* hold(10, jump);
  yield* walk(-11.8, approach);
  yield* until(() => p.bounceJump && p.pos.y > 6.8, 'the jetty spring', { jump: true });
  yield { spin: true, jump: true };
  yield* hold(8);
  yield { grab: true };
  yield* until(() => p.grounded, 'the dock');

  // Ring the exposed switch. Swim against the rising flow so the
  // first gold marker stays overhead as the water lifts us.
  yield* walk(-6);
  yield* walk(-.16, f => ({ x: 1, spin: f % 18 === 0 }));
  yield* until(() => p.swimming, 'the first flood');
  yield* until(() => p.pos.y > -.1, 'the first crest', left);
  yield* hold(21, back);
  yield* hold(12, left);
  yield* hold(7);
  yield { spin: true };
  yield* hold(3);
  yield* hold(2, { jump: true });
  yield* hold(21);

  // Pass under the rising timber. Start charging at the gold post
  // and let the eastbound surge deliver us to the high switch.
  const timber = room.crates.find(c => c.drift?.pool === 2);
  yield* walk(28.45, approach);
  yield* hold(21, jump);
  yield* hold(23, right);
  yield jump;
  yield* until(() => p.swimming, 'the downstream splash');
  yield* until(() => room.swimmingSurfaceAt(29, 0) < -1, 'the ebb');

  // Hop over the beached crate and face into the reversing current.
  // Hold station until the timber approaches the two striped posts.
  const spare = { x: -1, spin: false };
  yield* upstream(39, spare);
  yield* hold(8, back);
  yield* upstream(32.35, spare);
  yield* until(() => p.swimming, 'the return flood', { spin: false });
  yield* until(() => timber.mesh.position.x < 33.53, 'the returning timber', right);
  yield* hold(21, jump);
  yield* until(() => p.bounceJump, 'the moving crate', { spin: false });
  yield* hold(22, left);
  yield* hold(2, back);
  yield { x: -1, spin: true };
  yield* upstream(24.72);
  yield* hold(14);
  yield* walk(47);
  yield* hold(10, jump);
  yield* walk(52.8);
  // Charge on the upswing so the jump releases before the tread ends.
  yield* until(() => p.grounded && p.pos.y > 5.6, 'the rising paddle');
  yield* hold(10, jump);
  yield* walk(65);
  yield { x: 1, spin: true };

  // The full slam and climb animations put us on a different paddle.
  // Let it pass and jump from the middle of the island in that case.
  if (p.directScheme) yield* hold(26);
  yield* walk(p.directScheme ? 67.2 : 65.7);
  yield* hold(21, jump);
  yield* hold(26, right);
  yield* hold(2, jump);
  // Hit the far switch and ride its wheel back towards the island.
  yield* walk(73.25);
  yield { x: 1, spin: true };
  yield* walk(76.7);
  yield* until(() => p.grounded, 'the far wheel');
  yield* upstream(74.3);
  yield* hold(12, back);
  yield* upstream(67.8);
  yield* hold(18, back);
  // One spin clears the pair. A second can destroy the spring before use.
  yield* hold(3, left);
  yield { x: -1, spin: true };
  yield* hold(21, left);
  yield* hold(2, back);
  yield* upstream(59.1);

  // Keep going left on the rebound. Reverse at the switch, slam the
  // spring and let the paddle carry you back toward the island.
  yield* until(() => p.bounceJump && p.pos.y > 9, 'the mill spring', { jump: true });
  yield* upstream(56.4, back);
  yield* hold(6, { jump: true });
  yield { x: 1, jump: true, spin: true };
  yield* walk(58.15);
  yield { grab: true };
  yield* until(() => p.grounded, 'the paddle under the spring');
  if (p.directScheme) yield* until(() => p.slamFlatT <= 0, 'slam recovery');
  else yield* hold(10);
  yield* walk(59);
  yield* hold(p.directScheme ? 11 : 14, jump);
  yield* hold(21, right);
  yield* hold(2, jump);
  yield* walk(66.35);
  yield* until(() => p.grounded, 'the island');
  yield* walk(67.1);
  yield* hold(18, jump);
  yield* hold(26, right);
  yield* hold(2, jump);
  yield { x: 1, spin: true };

  // Jump against the rotation. Double through the cap for the life.
  yield* walk(77.55);
  yield* until(() => p.grounded, 'the crown');
  yield* hold(12, { jump: true });
  yield* hold(7, right);
  yield* hold(2, { x: 1, spin: true });
  yield* hold(8);
  yield* hold(2, { jump: true });
  yield* hold(11);
  yield* walk(81.35);
  yield* hold(8, jump);
  yield* walk(104);
}
