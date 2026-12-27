import { Body, C } from './kit.mjs';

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
  const { scene, water, add, yaw, cp, stripe, step, stack, trail, row, pool, glide, cache, ribbon, foe, breach } = k;
  scene(11, 'Hippo pools');
  cp(1155, 22);
  water(1161, 1282, 8, 56);
  pool('The wallow', [[1163.8, -8, 9], [1173, -15, 14], [1187, -16, 16], [1198, -15, 15],
    [1208, -16, 14.4], [1219, -12, 13.65], [1230, -9.25, 9.5]], 18.15, 1219, 20.8);
  stripe(1164, 22, 4.2, 7.4);
  const back = { color: '#d3ac91', side: C.ledge, depth: 7.4 };
  step('Sleeping back', 1173, 20.75, 4.8, 10.5, 10.3, back);
  glide('Surfacing', 1183.25, 19.65, 3, 8.5, 8.9, 0, 1.55, 0, 1.74, 0, { color: C.gold });
  step('Across the snout', 1194, 20.05, -1.65, 8.55, 9, back);
  cache('Hippo tick', 1194, 20.05, -1.65);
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
  step('Mud spit', 1199.6, 18.55, -11.25, 6.7, 9.55, { depth: 5.5 });
  k.box('Dry out the thorns', 1199.6, 18.55, -11.25, 'nitrobang');
  foe('Ripple', 'skimmer', 1199, 18.15, 7, 4, 2.35, { aloft: true, yaw: yaw(1199) });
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
  breach('Flying fish', 21.7, 18.6, 1323, 2, 8, { wake: 22, phase: 1.8 });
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
  const { scene, water, cp, ribbon, step, stack, row, trail, stripe, p, emit, foe } = k;
  scene(13, 'The water draws back');
  cp(1389, 18);
  water(1381, 1499, -.4, 54);
  const sheet = new Body('Draining the bend');
  for (let s = 1405; s < 1477; s += 3) {
    const at = (a, u, y = 17.6) => p(a, y, u);
    sheet.quad(at(s, -19), at(s, 19), at(s + 3, 19), at(s + 3, -19), C.falls);
    for (const d of [-19, 19]) sheet.quad(at(s, d, -.4), at(s, d), at(s + 3, d), at(s + 3, d, -.4), C.water);
    const u = 15 * Math.sin(s * 17);
    sheet.quad(at(s, u, 17.66), at(s + .3, u + .52, 17.66), at(s + 2.65, u + 1.3, 17.66), at(s + 2, u + .55, 17.66), C.foam);
  }
  emit(sheet, { castShadow: false, doubleSided: true, cue: {
    by: 'runner', zone: [...p(1391, 18), 19, 35, 19], to: { move: [0, -18.3, 0] }, seconds: 2.45, ease: 'slide',
  } });
  // The footprint from the very first bend, now seen from above, dry
  // and deep enough that missing a toe costs a life.
  stripe(1405, 18, 0, 16.5);
  ribbon('Heels', [[1404.9, 15.75, -10, 9], [1410, 15.75, -12.4, 8], [1416, 14.1, -13.3, 6.5]], { base: -1 });
  ribbon('Heel · outside', [[1416, 14.1, -13.3, -3.4], [1420, 14, -15.4, -5.7],
    [1425, 14, -16.3, -8.2],
    [1438, 12.4, -16.25, -7.25]], { base: -1, line: C.rim });
  ribbon('Broken rim', [[1441, 12.4, -16, -7.25], [1450, 12, -15.35, -8.1],
    [1459, 11.65, -14.45, -6.45]], { base: -1 });
  ribbon('Return lip', [[1462.5, 10.45, -12.9, -5.3], [1470, 10, -11.2, -3.4], [1477, 10, -9, 2]], { base: -1 });
  trail([1397, 18.9, -1.8], [1404, 18.9, -4.4], [1409, 16.65, -6], [1414, 15.5, -8], [1419, 15, -9.6],
    [1425, 14.9, -11.85], [1434, 13.76, -11.45], [1439.7, 15.45, -11.6],
    [1446, 13.08, -11.15], [1456.7, 12.65, -10.85], [1461.1, 14.3, -9.6], [1468, 11.2, -7.4], [1475, 10.9, -4.5]);
  for (const [j, s, y, u, w] of [[0, 1423, 14.9, 2, 9], [1, 1433.4, 14.08, 6.3, 7.5],
    [2, 1445, 13.7, 8.65, 8], [3, 1456.8, 12.1, 6.2, 7.2], [4, 1468.65, 10.65, 3.6, 9]]) {
    step('Dried toe ' + (j + 1), s, y, u, w, w + .8, { depth: y + 1, color: C.rim });
    if (j === 2) stack('High and dry', s, y, u, 3, 'life');
    else k.fruit(s, y + .9, u);
    trail([s - 5.25, y + 3.65, u - (j < 3 ? 1.7 : -1.5)]);
  }
  foe('Beneath the surface', 'burrower', 1424.45, 14.02, -10.3, 0, 0, { wake: 9 });
  ribbon('Channel floor', [[1476.8, 10, -9, 9.5], [1486, 10, -9.5, 10.4], [1498, 10, -7.4, 8]], { base: -1 });
  row('Salvage', 1480.55, 10, -.1, 4);
  cp(1486, 10);
}

export function race(k) { migration(k); pools(k); drawdown(k); }
