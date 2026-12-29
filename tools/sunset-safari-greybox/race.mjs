import { C } from './kit.mjs';

function migration(k) {
  const { scene, water, add, yaw, cp, stripe, trail, row, cache, ribbon, box, step } = k;
  scene(10, 'The migration');
  water(1038, 1161, 11.5, 58);
  ribbon('The lead cow', [[1040, 22, -8, 7.5], [1049, 22, -9.5, 9], [1057, 22, -13, 11],
    [1068, 22, -10.8, 11.5], [1081, 22, -10.45, 7.6], [1090, 22, -9.35, 7.8],
    [1101, 22, -10.8, 10.5], [1117, 22, -10.2, 11.45], [1128, 22, -9.45, 7]], { base: 10 });
  cp(1046, 22, .9);
  // Horns across the flight path. The crest starts a few strides short
  // of the animal so even an ordinary charged jump can clear its back.
  for (const [s, u, speed] of [[1068, -1, 2.5], [1112, -2.75, 3.5]]) {
    ribbon('Dried track', [[s - 10.5, 22, u - 3.3, u + 3.3], [s - 6.4, 24.25, u - 3.45, u + 3.45],
      [s - 2.65, 24.25, u - 3, u + 3]], { base: 21.5, color: C.rim, side: C.clay });
    stripe(s - 2.65, 24.25, u, 5.95, C.orange, .8);
    add('grindosaurus', 'The crossing', s, 22, u, { yaw: yaw(s), range: 6.7, speed, coverage: .55 });
    trail([s - 11.5, 22.9, u], [s - 7.6, 24.4, u], [s - 3.6, 25.15, u],
      [s, 27.55, u], [s + 3.7, 25.4, u], [s + 6.4, 22.9, u]);
  }
  // A continuous gallery runs out over the river, inverts the camber,
  // then pushes the player back into the herd between crossings.
  ribbon('Mud crescent', [[1052, 22.02, 5, 10], [1063, 23.5, 9, 16.5, .21], [1076, 24.4, 8.8, 17.5, .15],
    [1087, 23.6, 7.5, 15.4, -.13], [1098, 22.07, 3, 10.45]], { color: C.stone, side: C.clay, base: 11, line: C.rim });
  trail([1055, 23.15, 9], [1062, 24.2, 12], [1071, 25.15, 13], [1081, 24.8, 12.5],
    [1090, 24.05, 10.15], [1094.5, 23.25, 6.95], [1096.6, 22.9, 3.4]);
  cache('Under the horn', 1087, 23.6, 11.45);
  row('Middle of the herd', 1099.15, 22, .27, 3);
  box('Middle of the herd', 1099.15, 22.96, .27);
  for (const [s, u] of [[1090, -6.5], [1090, 4.6], [1090.96, 4.6]]) box('Thorns', s, 22, u, 'nitro');
  for (const [s, u] of [[1105, 12], [1115.1, 13.35], [1124, 10]]) {
    step('The long crossing', s, 23.5, u, 8, 9, { color: C.nest, side: C.leaf, depth: 13 });
    trail([s - 4.6, 26.3, u], [s, 24.4, u]);
  }
  trail([1090, 22.9, -2.35], [1095, 22.9, -2.75], [1123.3, 22.9, -3.1],
    [1127, 22.9, -2.95], [1130.4, 25.2, -2.5], [1135, 22.9, -2.15]);
  stripe(1128, 22, -2.75, 6);
  // Bring both migration lines up to a lip. The right half banks
  // away from the last row and pours directly onto the long grind.
  ribbon('The straggler', [[1132.1, 22, -8, 7.5], [1146, 22, -7, 9.25],
    [1152, 23.85, -7.8, 9], [1157, 23.85, -8, 9.5]], { base: 11 });
  ribbon('The wallow · chute', [[1157, 23.85, 2.7, 9.5], [1160, 22.4, 3.6, 9.7, .12],
    [1164, 21.4, 5.15, 9.1, .14]], { base: 11, sweptLanding: true, openFront: true, line: C.rim });
  ribbon('The wallow · snout', [[1157, 23.85, -8, 2.7], [1160, 23, -7.6, 3.6], [1164, 22, -7, 5.15]],
    { base: 11, openFront: true });
  row('River cargo', 1143.5, 22, -.95, 4);
}
function pools(k) {
  const { scene, water, add, yaw, cp, stripe, step, stack, trail, row, pool, glide, drift, ribbon, foe } = k;
  scene(11, 'Hippo pools');
  cp(1155, 23.85);
  water(1161, 1282, 8, 56);
  // Two high banks shelter the wallow. The back of the final hippo
  // stands on the shallow shelf that rises into Reedbank.
  const wallow = k.basin('The wallow', [
    [1163.8, -7, 8.95, 12.1, 23.4, 23.1], [1173, -15, 14, 12.1, 26.5, 21.4],
    [1187, -16, 16, 12.1, 23.85, 22.2], [1198, -15.5, 15, 12.1, 21.8, 24.6, 1, .12],
    [1201, -15.7, 15.35, 12.1, 22.5, 15.9], [1206, -16, 15.2, 12.1, 23.8, 15.9],
    [1211, -15.1, 14.8, 12.1, 24.5, 15.9], [1215, -13.9, 14, 12.1, 25.6, 23.1, 1, .12],
    [1219, -12, 13.65, 14.55, 24.5, 21.45], [1227.98, -9.25, 9.5, 20.3, 22.4, 22.15],
  ], 15.9,
    { id: 2, rise: 3.65, low: 4.65, travel: 1.85, high: 4.1, wake: 8 },
    { feeds: [[1186, 31.4, 15.4, 6, 4.2], [1189, 30.6, -15.8, 5.4, 6.4]], speed: 3.9, river: 8 });
  k.gauges([[1168, -8.6], [1170, 10.4], [1189, -13.6], [1196, 11.7], [1216.2, -12.55], [1217, 12.8]], 15.9, 19.55);
  stripe(1164, 22, 2.4, 4.85);
  // A committed grind crosses the open side of the wallow. A miss
  // on the outside of the bend puts the rider next to the drain.
  k.rail('Along the herd', [[1159.5, 22.98, 5.05], [1164, 21.98, 7.25], [1168.7, 21.3, 8.6], [1179.8, 20.8, 9.9],
    [1192.5, 20.35, 9.25], [1202, 20.6, 11.55], [1208.25, 21.35, 11.05],
    [1218.8, 21.45, 7.45], [1226.5, 21.05, 3.8], [1230, 20.95, 1.95]]);
  trail([1152, 24.74, 2], [1158, 24.27, 4.45], [1165, 22.7, 7.5], [1177, 21.92, 9.55], [1191, 21.4, 9.5], [1203, 21.8, 11.4],
    [1212, 22.4, 9.85], [1225, 22, 5.24]);
  const back = { vertical: true, color: '#d3ac91', side: C.ledge, depth: 7.4 };
  step('Sleeping back', 1173, 18.5, 4.8, 10.5, 10.3, back);
  glide('Surfacing', 1183.25, 17.4, 3, 8.5, 8.9, 0, 1.55, 0, 1.74, 0, { color: C.gold });
  step('Across the snout', 1194, 17.8, -1.65, 8.55, 9, back);
  // At low water the diagonal points to the switch behind the backs.
  // Wait a wave and two of the boxes wash right up beside it.
  drift(2, 'Hippo tick', 17.8, 'wood', [1193.3, -.7], [1195.9, -10.35], [1193.35, -2.9]);
  drift(2, 'Hippo tick', 17.8, 'wood', [1194.2, -2.7], [1196.4, -12.05], [1194.75, -3.85]);
  drift(2, 'Hippo tick', 17.8, 'wood', [1194.9, -4.5], [1197.65, -13.45], [1197, -9.95]);
  glide('Drifting across', 1204.2, 17.75, -5.7, 8.3, 8, 0, 0, 2.4, 1.45, 1.8);
  step('Above the eye', 1214.3, 18.3, -2.2, 9.55, 10.1, back);
  step('The baby', 1224.4, 19.3, 2, 9.25, 8.6, back);
  stack('Alone in the pool', 1224.4, 19.3, 2);
  trail([1160, 23.9, 1.15], [1163.6, 22.98, 2.8], [1167.7, 24.65, 4.5], [1173, 19.4, 4.8],
    [1178, 20.95, 3.9], [1183, 19.55, 3], [1189, 20.75, .65], [1199.5, 20.9, -3.75], [1204.2, 18.65, -5.7],
    [1209.6, 21.05, -4.25], [1214.3, 19.2, -2.2], [1219.5, 21.35, .7], [1229.45, 22.15, 1.45]);
  // A second swim line slips behind the backs to the detonator.
  for (const [s, u] of [[1168, -4], [1174, -7], [1179, -10], [1186, -10.25],
    [1192, -11.1], [1206, -11.8], [1216, -8.6], [1223, -6]]) k.fruit(s, 16.51, u, 'Behind the herd');
  step('Mud spit', 1199.6, 17.8, -11.25, 7.25, 10.9, { vertical: true, depth: 7, color: C.nest, side: C.leaf });
  // Keep the green switch above the crest. Jump to the crown from
  // the snout or land among the beached boxes and climb up the side.
  step('Crown of the spit', 1199.65, 19.8, -10.15, 3.55, 3.3, { vertical: true, depth: 2.4, color: C.nest, side: C.leaf });
  k.box('Dry out the thorns', 1199.65, 19.8, -10.15, 'nitrobang');
  // The player on the far bank can watch both crossings. This switch
  // clears the downstream charges too, even if they are mid-crossing.
  // The lead charge cuts across the approach before the line of wood.
  // The rear one starts farther out, between the exit and the drain.
  drift(2, 'Across the snout', 15.61, 'nitro', [1188.8, 5.55], [1189.15, -7.35], [1189, -3.95]);
  drift(2, 'Wake of the herd', 15.61, 'nitro', [1208.5, 9.4], [1207.7, 2.05], [1208.8, 5.1]);
  // The current carries two boxes back past the left shoulder.
  // Drop from the switch behind the last back and climb out at the calf.
  wallow.afloat('Behind the eye', [1211.55, -8.45], [1210.9, -12.75], [1211.3, -10.85]);
  wallow.afloat('Behind the eye', [1213.35, -8.25], [1212.85, -12.05], [1213, -10.15]);
  ribbon('Calf · shallows', [[1215, 13.55, -11.3, -7.4], [1218.75, 16.3, -10.75, -5.6],
    [1222, 18.45, -9.25, -1.5], [1223.75, 19.3, -8.1, .5], [1225.8, 19.3, -7.45, .5], [1228, 20.3, -6.25, -.9]],
    { base: 10, color: C.nest, side: C.leaf });
  ribbon('Reedbank', [[1227.95, 20.3, -9.25, 9.5], [1233, 20.8, -8.3, 8.35],
    [1239, 20.8, -8.5, 8.5], [1246, 23.5, -9.2, 9.3], [1250, 23.5, -9.45, 9.65]], { base: 7 });
  // Give the dry saddle above the wallow a far slope. Earth flares out
  // under both banks where the trail meets the mouth of the next reach.
  const shoulder = { base: 5, color: C.stone, side: C.clay };
  ribbon('Reedbank · right shoulder', [
    [1231, 20.8, 9.1, 12.7, .2], [1239, 23.2, 8.55, 15.35, .28],
    [1246, 24.5, 9.2, 18.6, .35], [1254, 23.15, 9.95, 16.75, .22],
    [1261, 22.8, 10.5, 19.4, .36], [1274, 22.15, 17.24, 25.7, .25],
    [1281, 17.25, 17.55, 21.45, .19],
  ], shoulder);
  ribbon('Reedbank · left shoulder', [
    [1231, 20.6, -12.4, -9.15, -.28], [1239, 23.45, -16.95, -8.58, -.22],
    [1247, 24.1, -17.3, -9.31, -.27], [1254, 25.45, -20.4, -10, -.29],
    [1261, 23.8, -23.8, -10.95, -.22], [1274, 21.8, -23.75, -17.24, -.19],
    [1282, 16.5, -21.75, -16.85, -.3],
  ], shoulder);
  cp(1235, 20.8);
  scene(12, 'The lagoon slalom');
  // The basin is deeper on the right. Leave the top at speed for
  // the ski run, or stay on the raised left lip for the reed steps.
  ribbon('Reedbank · roll in', [[1250, 23.5, -9.45, 9.65], [1255, 22.25, -9.95, 10, -.21],
    [1262, 20.1, -11, 10.5, -.116]], { base: 7, sweptLanding: true, ds: 1.3 });
  water(1282, 1381, 6, 57);
  const reach = k.basin('The broad reach', [
    [1261.9, -10.85, 10.4, 11, 23.85, 21.45], [1274, -17.5, 17.5, 11, 21.3, 20.2],
    [1290, -16.5, 18, 11, 20.5, 22.45], [1304, -18, 17, 11.2, 22.1, 21.6],
    [1319, -16, 17.5, 11.8, 20.8, 21.5], [1322, -16.5, 17.45, 11.8, 20.95, 21.4, 1, .1],
    [1326, -16.6, 17.25, 11.8, 21.15, 16.1], [1333, -16.2, 17.2, 11.8, 20.85, 16.1],
    [1336, -16, 17.24, 11.8, 20.75, 21.55, 1, .15], [1349, -13.65, 14.65, 16.1, 21.95, 21.6],
    [1358, -11, 11, 19.6, 21.45, 21.6],
  ], 16.1, { id: 9, rise: 2.55, low: 5.85, high: 4.3, travel: 2.25, wake: 26.5 },
  { feeds: [[1301, 29.9, -18.35, 6.2, 14.2], [1301, 31.8, 17.4, 6.9, 8.25]], speed: 3.05, river: 6 });
  k.gauges([[1276.75, 12.7], [1293, -14.55], [1305.1, 13.65], [1321, -12.2],
    [1338.5, 14.5], [1341.75, -12]], 16.1, 18.65);
  // Roll onto the water on the right. On the left you can hop a
  // hummock or run up the shelving bank under the first row of boxes.
  step('Reed hummock', 1267.1, 19.45, -7.15, 7.85, 7.7, { vertical: true, depth: 10 });
  ribbon('Reed spit', [[1262, 19.46, -.55, 10.5, -.116], [1269, 16.1, 1.5, 12, -.065],
    [1273, 14.4, 2.7, 13.5]], { base: 10, color: C.stone, sweptLanding: true, openFront: true });
  ribbon('Reed island', [[1269, 14.4, -12, .35], [1273, 16.85, -12.15, -.15], [1277, 18.95, -12, -.3],
    [1283, 19.52, -14.15, .45], [1291, 19.52, -12.5, -1.7], [1295, 18.69, -11.6, -3.6],
    [1302, 15.1, -11, -5.35]], { base: 10, color: C.nest, side: C.leaf, sweptLanding: true, ds: 1.5 });
  trail([1246.75, 24.4, -2.75], [1256.2, 23.8, -6.1], [1261, 22.45, -7],
    [1267, 20.35, -7.15], [1273, 22, -6.2], [1279, 20.05, -5.4]);
  row('A drift of boxes', 1288.5, 19.52, -5.1, 4);
  // The current cuts across the end of the island into the jump
  // bank. Let the wave carry you over or use the foot of the ramp.
  reach.afloat('Reed bundles', [1296.8, -.7], [1296.55, 6.65], [1296.65, 1.25]);
  reach.afloat('Reed bundles', [1298.8, .45], [1298.55, 7.3], [1298.75, 2.1]);
  foe('The wake', 'skimmer', 1298, 18.65, 10.65, 3.6, 2.65, { aloft: true, yaw: yaw(1298) });
  // Start both slopes below a swimmer's feet at low tide. Spinning
  // through the last reed bundle should carry straight onto the bank.
  ribbon('Jump bank', [[1300, 14.04, -3.5, 9.9], [1302.8, 16.31, -3.8, 9.8],
    [1306.8, 18.22, -4.2, 9.7],
    [1312, 19.56, -4, 8.6], [1316, 20.55, -3.65, 8.2]],
    { base: 13, sweptLanding: true });
  stripe(1316, 20.55, 2.25, 11.8, C.orange, .96);
  glide('Cargo raft', 1327.55, 19.12, -5.45, 10.5, 10.2, 2.1, 0, 0, 1.17, 1.35);
  trail([1313.7, 21.05, -1.85], [1318.9, 23.25, -3.3], [1323.5, 22.05, -5.5], [1328.2, 20.03, -5.55]);
  shoal(k);
  ribbon('Last mud', [[1358, 19.6, -11, 11], [1373, 18, -8.2, 9.8], [1390, 18, -8, 8],
    [1394, 17.66, -8.9, 8.75, .055], [1399, 16.37, -9.65, 9.15, .145],
    [1405, 13.6, -10.7, 10.3, .175]], { base: -1, sweptLanding: true, ds: 1.3 });
  stack('The high mark', 1376.5, 18, .8, 3);
  trail([1240, 22.1], [1250, 24.4, 1.15], [1258, 21.6, 3.3], [1265, 19.65, 4.25],
    [1273, 19.65, 5.15], [1281, 19.65, 6.25], [1290, 19.65, 5.2], [1299, 19.65, 4.7], [1309, 20.24, 2.2],
    [1315, 21.3, 2.65], [1321, 23.8, 3.6], [1326, 19.65, 4.2], [1331, 19.65, 3.4],
    [1339, 19.65], [1349, 20.96, -1], [1357, 20.55], [1367, 19.55, .55], [1382, 18.9, .1]);
}

// One continuous shore. Hop off the raft onto the high left tongue at
// speed, or skim up the long shallow side on the right. The cross slope
// lets a swimmer move between the two without hitting a vertical seam.
function shoal({ p, bank }) {
  // Distance, heights of the two sides, then the four edges of each row.
  bank('Shoal', [
    [1335.5, 14, 14, -8.75, -4.2, .2, 5.65], [1337, 17.35, 14, -9.5, -3.5, .1, 6],
    [1338.4, 19, 15.08, -9.9, -2.7, .1, 6.2], [1339, 19.33, 15.55, -10, -2.65, .08, 6.28],
    [1339.4, 19.4, 15.86, -10.2, -2.6, .05, 6.34], [1340.5, 19.65, 16.62, -10.5, -2.8, 0, 6.5],
    [1341.5, 19.87, 17.2, -10.8, -2.95, -.1, 6.65], [1344, 19.88, 18.68, -10.65, -2.85, -.4, 7],
    [1347, 20.06, 20.06, -10.2, -2.8, -.45, 8.1], [1351, 20.06, 20.06, -10.5, -3, 0, 10.4],
    [1354.5, 19.83, 19.83, -10.75, -3, 0, 10.7], [1358, 19.6, 19.6, -11, -3, 0, 11],
  ].map(([s, high, low, left, crest, foot, right]) => [
    p(s, high, left), p(s, high, crest), p(s, low, foot), p(s, low, right),
  ]), 13);
}

function drawdown(k) {
  const { scene, water, cp, ribbon, step, stack, row, trail, stripe, drift } = k;
  scene(13, 'The water draws back');
  cp(1389, 18);
  water(1381, 1499, -.4, 54);
  // A falling tide reveals the same choice as the opening. Now the
  // current runs out of the bend. Swim right for the high third toe.
  // The two sides of the heel feed a bowl. The low saddle cut through
  // its outer wall is the only place a flood can spill into the gorge.
  // Wake distance includes height. A 15.75 m radius starts the drain
  // just past checkpoint 13 as before, with the crest now 7.3 m below it.
  // Taper the left bank to a cliff on either side of the notch so the
  // camera can follow a swimmer all the way down into the gorge.
  const bend = k.basin('Draining the bend', [
    [1404.85, -10.3, 9.25, .7, 15.45, 15.2], [1411, -14.4, 11.5, .7, 15.15, 14.1, .19],
    [1418, -17.65, 14.2, .7, 12.8, 13.2], [1421, -18.4, 15, .7, 12.25, 13.85],
    [1425, -18.75, 16, .7, 12.25, 14.3], [1429, -18.75, 17, .7, 11.9, 15, .08],
    [1432, -18.6, 17.5, .7, 4.35, 15.85], [1437, -18.2, 17, .7, 4.35, 14.7],
    [1442, -17.95, 16.4, 1.4, 4.35, 14.2],
    [1446, -17.85, 16.3, 2.45, 14.15, 13.45, .06], [1451, -16.65, 13.8, 5.95, 14.8, 14.4, .35],
    [1455, -15.95, 12.75, 8.95, 13.65, 15.1], [1459, -14.45, 10.85, 11.65, 13.1, 14.3],
  ], 4.35,
    { id: 3, rise: 6.35, low: 5.05, travel: 2.1, high: 4.25, wake: 15.75, start: 'drain' },
    { feeds: [[1426, 21.8, 16.35, 6.2, 5.95], [1425.5, 21.7, -22.2, 3.7, 18.65]], speed: 4.55, river: -.4 });
  // Put the middle gauge against the downstream bank, clear of the outflow.
  k.gauges([[1413, -12.9], [1416, 10.8], [1429.5, -16.97], [1431, 14.1], [1445, -16.45], [1444, 14.4]], 4.35, 10.7);
  // Match the slope of Last mud at the spill in the path. The low
  // side feeds the long rim. The short shelf above looks over the toes.
  ribbon('Heels', [[1405, 13.6, -10.7, 10.3, .175], [1410, 10.1, -12.4, 8, .13],
    [1413.5, 8.72, -13, 6.9, .07], [1416, 8.1, -13.3, 6.5]],
    { base: -1, sweptLanding: true, openFront: true, ds: 1.3 });
  ribbon('Heel · outside', [[1416, 8.1, -13.3, -3.4], [1420, 8.9, -15.4, -5.7],
    [1427, 8.9, -16.3, -8.2], [1433, 7.4, -16.5, -7.55, -.135],
    [1438, 7.35, -16.25, -7.25]], { base: -1, line: C.rim, sweptLanding: true, ds: 1.45 });
  // A single bank catches a jump anywhere across its width. Cant it
  // down into the water on the inside so a swimmer can join the line.
  ribbon('Slumped rim', [[1438.15, 2.65, -14.6, -6.75], [1441, 6.65, -16, -6.9, -.32],
    [1443.5, 8, -15.8, -7.1, -.24], [1446, 9.15, -15.64, -7.25, -.18],
    [1450, 10.45, -15.35, -7.15, -.13], [1454, 11.27, -14.95, -6.8, -.085],
    [1459, 11.65, -14.45, -6.45]], { base: -1, sweptLanding: true, ds: 1.45, line: C.rim });
  ribbon('Return lip', [[1462.5, 10.45, -12.9, -5.3], [1470, 10, -11.2, -3.4], [1477, 10, -9, 2]], { base: -1 });
  trail([1397, 17.97, -1.8], [1404, 14.28, -4.4], [1409, 11.22, -6], [1414, 9.75, -8], [1419, 9.68, -9.6],
    [1427.75, 9.6, -12.1], [1434, 8.85, -11.45], [1439.7, 10.45, -11.6],
    [1446, 10.55, -11.15], [1456.7, 12.5, -10.85], [1461.1, 14.3, -9.6], [1468, 11.2, -7.4], [1475, 10.9, -4.5]);
  // Cut the two facing lips back to leave a swim channel and a clear
  // view from above when the high jump falls short at low water.
  for (const [j, s, y, u, w, length = w + .8] of [[0, 1423, 8.9, 2, 9], [1, 1433.4, 8.08, 6.3, 7.5, 7.3],
    [2, 1445.95, 11, 8.65, 8.7, 7.7], [3, 1456.8, 11.42, 5.3, 8.1], [4, 1468.65, 10.65, 3.6, 9]]) {
    step('Dried toe ' + (j + 1), s, y, u, w, length, { vertical: true, depth: y + 1, color: C.rim });
    if (j === 3) stack('High and dry', s, y, u, 3, 'life');
    else if (j !== 0) k.fruit(s, y + .9, u);
    trail([s - 5.25, y + (j === 1 ? 4.15 : 3.65), u - (j < 3 ? 1.7 : -1.5)]);
  }
  drift(3, 'Rolled onto the rim', 8.9, 'wood', [1421.7, 1.3], [1420.6, -10.1], [1421.65, -7.9]);
  drift(3, 'Rolled onto the rim', 8.9, 'wood', [1423.6, 2.15], [1423, -11.3], [1423.15, -.1]);
  drift(3, 'Rolled onto the rim', 8.9, 'wood', [1425.55, 2.85], [1425.55, -11.6], [1425.45, 1.85]);
  drift(3, 'Spillway', 4.06, 'nitro', [1428, 12], [1430.2, -4.4], [1428.3, -1.45]);
  drift(3, 'Spillway', 4.06, 'nitro', [1438.5, 13.6], [1437, -4], [1437.25, .35]);
  // The last two planks ride the channel between the exits. Both
  // stops leave several strokes to get onto the inner climb for the life.
  bend.afloat('In the eddy', [1444.15, -2], [1444.1, -6.13], [1444.15, -4.1]);
  bend.afloat('In the eddy', [1445.97, -1.85], [1446, -5.7], [1446, -3.95]);
  // Swim inside the high toe to walk up the clay bank. Reach the top
  // just before the fourth toe so its vertical side can't catch a swimmer.
  ribbon('Climb out of the eddy', [[1438.9, .7, .55, 4.35], [1443.5, 4.4, -.32, 4.2],
    [1446.9, 7.12, -.54, 4.4], [1449, 8.87, -2.4, 5.5], [1452, 11.42, -2.9, 6.5], [1456.8, 11.42, 2.95, 6.75]],
    { base: -.8, color: C.nest, side: C.leaf });
  trail([1443.3, 5.16, 2.1], [1447.5, 8.66, 2.5], [1451.8, 12.3, 3.55]);
  ribbon('Channel floor', [[1476.8, 10, -9, 9.5], [1486, 10, -9.5, 10.4], [1498, 10, -7.4, 8]], { base: -1 });
  row('Salvage', 1480.55, 10, -.1, 4);
  cp(1486, 10);
}

export function race(k) { migration(k); pools(k); drawdown(k); }
