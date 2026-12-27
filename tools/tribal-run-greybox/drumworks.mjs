import { createLoopMeshData } from '../../src/loopRide.ts';
import { Body, smooth, n2, range } from '../ripcord-river-greybox/kit.mjs';
import { C, BOX } from './course.mjs';

function tile(c, s, y, length, shake, nm) {
  const body = new Body(nm).box([0, 0, 0], [length, 1.2, 7], 0, C.red);
  const [{ vertices, indices }] = body.emit({ origin: [0, 0, 0] });
  c.object('crumble', nm, s, 0, y, { s: [length, 1.2, 7], shake, speed: 32, vertices, indices, tex: 'solid', color: C.red });
}

function pipe(c, s, y, nm) {
  c.slab(nm + ' · footing', s - 5, s + 17, 7, y - 4.06, 0, C.deep, 2, { edgeGrinding: false });
  c.object('vertramp', nm, s + 6, 0, y - 4, {
    vkind: 'half', sideOn: true, len: 7, w: 2, rise: 4, wallRise: [4, 4], wallDeck: [5, 5],
    tex: 'solid', color: C.ice,
  });
  // Coloured blocks on the near face stay visible in profile. Red at
  // the Jump exit, gold where the second exit offers an airborne grind.
  const cue = new Body(nm + ' · exit lip');
  const color = s === 920 ? C.red : C.gold;
  for (const [back, drop] of [[0, 0], [.83, 1.19], [1.66, 2.18]]) {
    cue.box(c.p(s + 12.45 - back, 3.54, -.36 - drop, y), [back ? .43 : 1.05, .8, .18], 0, color);
  }
  c.put(cue.emit({ castShadow: false }));
}

// The camera turns while the board is already locked to a rail. The sticks
// either side of a transfer never have to switch direction in mid-air.
export function drumworks(c) {
  c.scene(732, '05  Broken keys');
  c.slab('First key', 754, 760, 7, -19);
  c.slab('Second key', 765, 790, 7, -19);
  tile(c, 800, -19, 9, 1, 'Loose key');
  tile(c, 809, -19, 9, 1, 'Looser key');
  c.slab('Firm lip', 813.5, 820, 7, -19);
  c.slab('Release', 826, 851, 7, -19);
  for (const s of [760, 790, 820]) {
    c.edge(s, 7);
    c.fruitAt('Long, long, short', s - 5, s + 13, 4.5, 0, q => 1 + 1.7 * Math.max(0, 1 - ((q - s - 5) / 7) ** 2));
  }
  // A spout chases a fast rider's heels, then one nearer the apex. Keep
  // the middle crossing to the loose keys free of a second moving hazard.
  c.breach(762.5, -18.3, -31, 11.5);
  c.breach(823, -18.4, -31, 18.5);
  c.edge(851, 7, -19, false);
  c.drum('Pedal drum', 858.5, -22, 7.4, 23);
  // A fast roll-off reaches the landing while the board is still rising.
  // Scoop the front lip down so the nose passes it before the drum's apex.
  c.road('Scoop the landing', 866, 882, 7, { y: s => -18.7 + 2.7 * smooth((s - 866) / 16) });
  c.slab('Organ loft', 882, 915, 7, -16);
  c.stack(887, 0, 3, 'Back on the flat', -16);
  c.check(898, 'Under the far lip', -16);
  c.scene(898, '06  Resonators');
  pipe(c, 920, -16, 'The small cup');
  c.slab('Between cups', 937, 957, 7, -16);
  c.fruitAt('Pop over the coping', 932, 936, 1.9, 0, s => 1.15 + 3.1 * Math.max(0, 1 - ((s - 934) / 2.4) ** 2), -16);
  c.stack(946, 0, 2, 'Between cups', -16);
  pipe(c, 962, -16, 'The singing cup');
  const fall = s => -12.45 - 4.5 * (1 - Math.max(0, 1 - (s - 974) / 20) ** 3);
  // Set the bar behind the lip. A second vert pop passes in front of it,
  // and a missed catch gets a clear path down to the deck.
  const back = s => -1.24 * (1 - smooth((s - 993) / 11));
  c.bar('Play the rim', 974.1, 1007, fall, back);
  c.road('Sounding board', 979, 1006.5, 7, { y: s => -16 - 2.4 * smooth((s - 979) / 9), color: C.teal });
  c.fruitAt('Redrop', 979, 1005, 5, back, 1.1, fall);
  c.drum('Ringing skin', 1013.5, -19, 7, 24);
  c.road('Second scoop', 1021, 1035, 7, { y: s => -15.6 + 2.6 * smooth((s - 1021) / 14) });
  c.slab('Back in the open', 1035, 1085, 7, -13);
  // Hold Jump as the skin recoils. This is the first, recoverable rehearsal of
  // the crystal ascent. The ordinary throw carries him under the whole row.
  c.row(1030.5, 0, 2, 'Hold the note', -5.5);
  c.crate(1030.5 + 2 * BOX, 0, { nm: 'Long note', y: -5.5, kind: 'life' });
  c.fruitAt('A stronger rebound', 1017, 1028, 3.6, 0, s => 1 + 13 * (1 - ((s - 1032) / 18) ** 2), -19);
  c.check(1059, 'Across the anvils', -13);
  c.scene(1059, '07  The anvils');

  // Two bars, the same rhythm. The first throws a late rider into the catch lane.
  const catchY = s => -16.6 + 3.6 * smooth((s - 1101) / 18);
  c.road('Anvil catch lane', 1085, 1119, 7, { color: C.teal, y: catchY });
  c.bar('Practice bar', 1073, 1120, -12.1);
  c.pop(1089.5, -12.1);
  c.crate(1094, 0, { kind: 'metal', y: -12.1, nm: 'Anvil · hop' });
  c.slab('Solid again', 1119, 1148, 7, -13);
  c.bar('Live bar', 1137, 1181, -12.1);
  c.crate(1158, 0, { kind: 'nitro', y: -12.1, nm: 'Anvil · live' });
  c.pop(1153.5, -12.1);
  for (const s of [1094, 1158]) {
    c.row(s + 12, 0, 3, 'On the recatch', -12.1);
    c.fruitAt('Pop and catch', s - 11, s + 11, 3.6, 0, q => 1.05 + 2.3 * Math.max(0, 1 - ((q - s) / 5.5) ** 2), -12.1);
  }
  c.slab('Roll before the drum', 1172, 1299, 7, -13);
  c.check(1199, 'Inside the bass drum', -13);
  c.scene(1199, '08  Inside the bass drum');
  // The loop is a circle viewed from the side but its entry and exit pass
  // on opposite sides of the line. Leave the crossover clear for both feet.
  const centre = 1222, radius = 4, width = 2, offset = 3.2;
  c.object('speedpad', 'Strike the pedal', centre - 8, 0, -12.94,
    { s: [5, .12, 4], yaw: -90, speed: 36, cycle: .6, boards: true });
  const loop = createLoopMeshData(radius, width, offset, 128);
  for (const key of ['vertices', 'normals', 'uvs']) loop[key] = loop[key].map(n => Math.round(n * 10000) / 10000);
  c.object('mesh', 'The big hoop', centre, -offset / 2, -12.98, {
    yaw: -90, ...loop, loopRadius: radius, loopOffset: offset, loopSide: true, w: width,
    tex: 'solid', color: C.gold, doubleSided: true, edgeGrinding: false,
  });
  c.stack(1238, 0, 3, 'First accent', -13);
  c.stack(1251, 0, 3, 'Second accent', -13);
  c.check(1270, 'Back to the river', -13);
  c.arrow(1282, -13); c.arrow(1286, -13);
  const descent = s => -12.2 - 4 * smooth((s - 1322) / 56);
  c.bar('Around the other rim', 1289, 1387, descent);
  const grp = c.switchFor('Strike the great rim');
  c.crate(1315, 0, { nm: 'Strike on the turn', y: descent(1315), kind: 'bang', grp });
  for (const start of [1329, 1355]) for (let i = 0; i < 4; i++) {
    const s = start + i * BOX;
    c.crate(s, 0, { nm: 'The other half of the beat', y: descent(s), outline: true, grp });
  }
  c.fruitAt('Back into the river', 1295, 1384, 6, 0, 1.1, descent);
  c.slab('Lower quay', 1379, 1437, 16, -17);
  c.check(1414, 'The water stair', -17);

  for (const [a, b, depth] of [[701, 973, .88], [973, 1005, 2.18], [1005, centre - 14, .88], [centre + 14, 1321, .88]]) {
    const mid = (a + b) / 2;
    for (const u of [-depth, .88]) c.object('wall', 'Play line', mid, u, -36,
      { s: [n2(b - a), 80, .6], invisible: true, containment: true });
  }
}
