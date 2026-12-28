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
  for (const u of [-6.5, 4.6]) for (const s of [1090, 1090.96]) box('Thorns', s, 22, u, 'nitro');
  for (const [s, u] of [[1105, 12], [1115.1, 13.35], [1124, 10]]) {
    step('The long crossing', s, 23.5, u, 8, 9, { color: C.nest, side: C.leaf, depth: 13 });
    trail([s - 4.6, 26.3, u], [s, 24.4, u]);
  }
  trail([1090, 22.9, -2.35], [1095, 22.9, -2.75], [1123.3, 22.9, -3.1],
    [1127, 22.9, -2.95], [1130.4, 25.2, -2.5], [1135, 22.9, -2.15]);
  stripe(1128, 22, -2.75, 6);
  ribbon('The straggler', [[1132.1, 22, -8, 7.5], [1146, 22, -7, 9.25], [1158, 22, -8, 9.5], [1164, 22, -7, 9]],
    { base: 11 });
  row('River cargo', 1143.5, 22, -.95, 4);
}
function pools(k) {
  const { scene, water, add, yaw, cp, stripe, step, stack, trail, row, pool, glide, drift, ribbon, foe } = k;
  scene(11, 'Hippo pools');
  cp(1155, 22);
  water(1161, 1282, 8, 56);
  // Bring the submerged bank up to the first edge of Reedbank so a
  // swimmer can run out on either side of the last back.
  pool('The wallow', [[1163.8, -8, 9], [1173, -15, 14], [1187, -16, 16], [1198, -15, 15],
    [1208, -16, 14.4], [1219, -12, 13.65], [1227.98, -9.25, 9.5]], 18.15, 1219, 20.8,
    { id: 2, rise: 3.65, low: 4.65, travel: 1.85, high: 3.65, current: [-1.85, 2.95], wake: 8 });
  k.gauges([[1168, -8.6], [1170, 10.4], [1189, -13.6], [1196, 11.7], [1212, -10.6], [1217, 12.8]], 18.15, 21.8);
  stripe(1164, 22, 4.2, 7.4);
  const back = { vertical: true, color: '#d3ac91', side: C.ledge, depth: 7.4 };
  step('Sleeping back', 1173, 20.75, 4.8, 10.5, 10.3, back);
  glide('Surfacing', 1183.25, 19.65, 3, 8.5, 8.9, 0, 1.55, 0, 1.74, 0, { color: C.gold });
  step('Across the snout', 1194, 20.05, -1.65, 8.55, 9, back);
  // At low water the diagonal points to the switch behind the backs.
  // Wait a wave and two of the boxes wash right up beside it.
  drift(2, 'Hippo tick', 20.05, 'wood', [1193.3, -.7], [1192, .35], [1191.65, -.65]);
  drift(2, 'Hippo tick', 20.05, 'wood', [1194.2, -2.7], [1197.35, -10.45], [1193.8, -1.3]);
  drift(2, 'Hippo tick', 20.05, 'wood', [1194.9, -4.5], [1197.1, -12.95], [1196, -2.2]);
  glide('Drifting across', 1204.2, 20, -5.7, 8.3, 8, 0, 0, 2.4, 1.45, 1.8);
  step('Above the eye', 1214.3, 20.55, -2.2, 9.55, 10.1, back);
  step('The baby', 1224.4, 20.85, 2, 9.25, 8.6, back);
  stack('Alone in the pool', 1224.4, 20.85, 2);
  trail([1160, 22.9, 2.6], [1163.6, 22.9, 4.2], [1167.7, 24.65, 4.5], [1173, 21.65, 4.8],
    [1178, 23.2, 3.9], [1183, 21.8, 3], [1189, 23, .65], [1199.5, 23.15, -3.75], [1204.2, 20.9, -5.7],
    [1209.6, 23.3, -4.25], [1214.3, 21.45, -2.2], [1219.5, 23.4, .7], [1229.45, 23.7, 1.45]);
  // A second swim line slips behind the backs to the detonator.
  for (const [s, u] of [[1168, -4], [1174, -7], [1179, -10], [1186, -10.25],
    [1192, -11.1], [1211, -10], [1216, -8], [1223, -6]]) k.fruit(s, 18.76, u, 'Behind the herd');
  step('Mud spit', 1199.6, 20.05, -11.25, 7.25, 10.9, { vertical: true, depth: 7, color: C.nest, side: C.leaf });
  // Keep the green switch above the crest. Jump to the crown from
  // the snout or land among the beached boxes and climb up the side.
  step('Crown of the spit', 1199.65, 22.05, -10.15, 3.55, 3.3, { vertical: true, depth: 2.4, color: C.nest, side: C.leaf });
  k.box('Dry out the thorns', 1199.65, 22.05, -10.15, 'nitrobang');
  // The player on the far bank can watch both crossings. This switch
  // clears the downstream charges too, even if they are mid-crossing.
  drift(2, 'Across the snout', 17.86, 'nitro', [1188.8, -7.35], [1190.2, 6.65], [1186.5, -3.95]);
  drift(2, 'Wake of the herd', 17.86, 'nitro', [1207.3, -11.1], [1209.4, 5.1], [1208.8, -.35]);
  ribbon('Reedbank', [[1227.95, 20.8, -9.25, 9.5], [1239, 20.8, -8.5, 8.5], [1254, 20.8, -9.95, 9.9],
    [1262, 20.8, -11, 10.5]], { base: 7 });
  cp(1235, 20.8);
  scene(12, 'The lagoon slalom');
  add('speedpad', 'Skip across the wallow', 1244, 20.84, 0, { s: [17, .2, 4], boards: true, speed: 21, cycle: 1.1, yaw: yaw(1244) });
  water(1282, 1381, 6, 57);
  pool('The broad reach', [[1261, -12, 12], [1274, -17.5, 17.5], [1290, -16.5, 18], [1304, -18, 17],
    [1319, -16, 17.5], [1336, -16, 18], [1349, -13.65, 14.65], [1358, -11, 11]], 18.65, 1336, 18);
  ribbon('Reed island', [[1275, 18.68, -12, -1.55], [1283, 19.52, -14.15, .45],
    [1295, 19.52, -11.6, -.75], [1302, 18.68, -11, -4.3]], { base: 13, color: C.nest, side: C.leaf });
  row('A drift of boxes', 1288.5, 19.52, -5.1, 4);
  foe('The wake', 'skimmer', 1298, 18.65, 10.65, 3.6, 2.65, { aloft: true, yaw: yaw(1298) });
  ribbon('Jump bank', [[1304, 18.65, -4.1, 8.2], [1312, 19.56, -4, 7.8], [1316, 20.55, -3.65, 8.2]],
    { base: 13, sweptLanding: true });
  stripe(1316, 20.55, 2.25, 11.8, C.orange, .96);
  glide('Cargo raft', 1327.55, 19.12, -5.45, 10.5, 10.2, 2.1, 0, 0, 1.17, 1.35);
  trail([1313.7, 21.05, -1.85], [1318.9, 23.25, -3.3], [1323.5, 22.05, -5.5], [1328.2, 20.03, -5.55]);
  ribbon('Shoal', [[1340, 18.65, -8.85, 6], [1347, 20.06, -10.2, 8.1],
    [1351, 20.06, -10.5, 10.4], [1358, 18, -11, 11]], { base: 13, sweptLanding: true });
  ribbon('Last mud', [[1358, 18, -11, 11], [1373, 18, -8.2, 9.8], [1390, 18, -8, 8],
    [1405, 18, -10.7, 10.3]], { base: -1, feetOnly: true });
  stack('The high mark', 1376.5, 18, .8, 3);
  trail([1240, 21.7], [1250, 21.7, 1.15], [1258, 21.7, 3.3], [1265, 20.65, 4.25],
    [1273, 19.65, 5.15], [1281, 19.65, 6.25], [1290, 19.65, 5.2], [1299, 19.65, 4.7], [1309, 20.24, 2.2],
    [1315, 21.3, 2.65], [1321, 23.8, 3.6], [1326, 19.65, 4.2], [1331, 19.65, 3.4],
    [1339, 19.65], [1349, 20.96, -1], [1357, 19.5], [1367, 18.9, .55], [1382, 18.9, .1]);
}

function drawdown(k) {
  const { scene, water, cp, ribbon, step, stack, row, trail, stripe, drift } = k;
  scene(13, 'The water draws back');
  cp(1389, 18);
  water(1381, 1499, -.4, 54);
  // A falling tide reveals the same choice as the opening. Now the
  // current runs out of the bend. Swim right for the high third toe.
  k.poolSurface('Draining the bend', [[1404.85, -10.3, 9.25], [1411, -14.4, 11.5],
    [1418, -17, 14.2], [1425, -18.75, 16], [1432, -18.6, 17.5], [1439, -18, 16.6],
    [1446, -17.85, 16.3], [1451, -16.65, 13.8]], 10.35,
    { id: 3, rise: 6.35, low: 5.05, travel: 2.1, high: 3.6, current: [3.05, 2.75], wake: 14, start: 'drain' });
  k.gauges([[1413, -12.9], [1416, 10.8], [1427, -17.4], [1431, 14.1], [1442, -16.45], [1444, 14.4]], 10.35, 16.7);
  stripe(1405, 18, 0, 16.5);
  ribbon('Heels', [[1404.9, 15.75, -10, 9], [1410, 15.75, -12.4, 8], [1416, 14.1, -13.3, 6.5]], { base: -1 });
  ribbon('Heel · outside', [[1416, 14.1, -13.3, -3.4], [1420, 14.9, -15.4, -5.7],
    [1427, 14.9, -16.3, -8.2],
    [1438, 12.4, -16.25, -7.25]], { base: -1, line: C.rim });
  ribbon('Broken rim', [[1441, 12.4, -16, -7.25], [1450, 12, -15.35, -8.1],
    [1459, 11.65, -14.45, -6.45]], { base: -1 });
  ribbon('Return lip', [[1462.5, 10.45, -12.9, -5.3], [1470, 10, -11.2, -3.4], [1477, 10, -9, 2]], { base: -1 });
  trail([1397, 18.9, -1.8], [1404, 18.9, -4.4], [1409, 16.65, -6], [1414, 15.5, -8], [1419, 15.68, -9.6],
    [1427.75, 15.6, -12.1], [1434, 14.35, -11.45], [1439.7, 15.45, -11.6],
    [1446, 13.08, -11.15], [1456.7, 12.65, -10.85], [1461.1, 14.3, -9.6], [1468, 11.2, -7.4], [1475, 10.9, -4.5]);
  // Cut the two facing lips back to leave a swim channel and a clear
  // view from above when the high jump falls short at low water.
  for (const [j, s, y, u, w, length = w + .8] of [[0, 1423, 14.9, 2, 9], [1, 1433.4, 14.08, 6.3, 7.5, 7.3],
    [2, 1445.95, 17, 8.65, 8.7, 7.7], [3, 1456.8, 12.1, 6.2, 7.2], [4, 1468.65, 10.65, 3.6, 9]]) {
    step('Dried toe ' + (j + 1), s, y, u, w, length, { vertical: true, depth: y + 1, color: C.rim });
    if (j === 2) stack('High and dry', s, y, u, 3, 'life');
    else if (j !== 0) k.fruit(s, y + .9, u);
    trail([s - 5.25, y + (j === 1 ? 4.15 : 3.65), u - (j < 3 ? 1.7 : -1.5)]);
  }
  drift(3, 'Rolled onto the rim', 14.9, 'wood', [1421.7, 1.3], [1420.6, -10.1], [1421.65, -13.2]);
  drift(3, 'Rolled onto the rim', 14.9, 'wood', [1423.6, 2.15], [1423, -11.3], [1422.15, .9]);
  drift(3, 'Rolled onto the rim', 14.9, 'wood', [1425.55, 2.85], [1425.55, -11.6], [1424.45, 3.5]);
  drift(3, 'Spillway', 10.06, 'nitro', [1428, 12], [1430.2, -4.4], [1428.3, -1.45]);
  drift(3, 'Spillway', 10.06, 'nitro', [1438.5, 13.6], [1437, -4], [1437.25, .35]);
  // If the player swims inside the high toe, a sloping tongue of clay
  // below the crown comes up beside the fourth toe. The open water to
  // the left of it still spills over the lip.
  ribbon('Climb out of the eddy', [[1442.7, 8.2, .5, 6.4], [1447, 9.2, .4, 9.6],
    [1451.6, 11.2, 1.9, 10.5], [1455, 12.1, 3.15, 8.6]], { base: -.8, color: C.nest, side: C.leaf });
  trail([1443.3, 10.96, 2.1], [1447.5, 10.95, 2.5], [1451.8, 12.14, 3.55]);
  ribbon('Channel floor', [[1476.8, 10, -9, 9.5], [1486, 10, -9.5, 10.4], [1498, 10, -7.4, 8]], { base: -1 });
  row('Salvage', 1480.55, 10, -.1, 4);
  cp(1486, 10);
}

export function race(k) { migration(k); pools(k); drawdown(k); }
