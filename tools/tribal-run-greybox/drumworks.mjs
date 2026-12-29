import { lever, gallery, guideWidth, release, scoop, overlook } from './organ.mjs';
import { eastTurn, guide } from './bends.mjs';
import { createLoopMeshData } from '../../src/loopRide.ts';
import { Body, smooth } from '../ripcord-river-greybox/kit.mjs';
import { C, BOX, sample } from './course.mjs';

function tile(c, s, y, length, shake, nm) {
  const body = new Body(nm).box([0, 0, 0], [12, 1.2, length], 0, C.red);
  const [{ vertices, indices }] = body.emit({ origin: [0, 0, 0] });
  c.object('crumble', nm, s, 0, y, {
    s: [12, 1.2, length],
    yaw: c.yaw(s),
    shake,
    speed: 32,
    vertices,
    indices,
    tex: 'solid',
    color: C.red,
  });
}

function pipe(c, s, y, nm) {
  c.slab(nm + ' · footing', s - 5, s + 17, 7, y - 4.06, 0, C.deep, 2, { edgeGrinding: false });
  c.object('vertramp', nm, s + 6, 0, y - 4, {
    vkind: 'half',
    sideOn: true,
    len: 7,
    w: 2,
    rise: 4,
    wallRise: [4, 4],
    wallDeck: [5, 5],
    tex: 'solid',
    color: C.ice,
  });
  // Repeat the two red Jump marks up each wall. Only the last block
  // turns gold on the second cup, where the board can catch a rail.
  const cue = new Body(nm + ' · exit lip');
  for (const [back, drop] of [
    [0, 0], [0.83, 1.19], [1.66, 2.18],
  ]) {
    const color = s === 1002 && back === 0 ? C.gold : C.red;
    cue.box(c.p(s + 12.45 - back, 3.54, -0.36 - drop, y), [back ? 0.43 : 1.05, 0.8, 0.18], 0, color);
  }
  c.put(cue.emit({ castShadow: false }));
}

// Only the resonators are in profile. The keys sweep under the player in a reverse curve.
export function drumworks(c) {
  c.scene(732, 'Broken keys');
  c.slab('First key', 754, 760, 13, -19);
  lever(c, 'Up from the water', 765, 777, -18.5, 6, 742, 0.61);
  c.slab('Second key', 777, 790, 12, -18.5);
  tile(c, 800, -19, 9, 1, 'Loose key');
  tile(c, 809, -19, 9, 1, 'Looser key');
  c.slab('Firm lip', 813.5, 820, 12, -19);
  // The wet lever lands head on. The banked rim beyond it swings
  // right through a full quarter turn before the first boost.
  lever(c, 'Last lever', 826, 837, -18.8, 7.5, 805, 0.52, 0.1);
  const wash = { slip: true, slipGravity: 2, iceGrip: 0.85 };
  const entryEdge = s => {
    const w = 6 + 1.5 * smooth((853 - s) / 8) - 1.72 * smooth((s - 855) / 22) * smooth((886 - s) / 9);
    return [-w, w];
  };
  c.road('Release', 837, 877, 12, {
    edge: entryEdge, y: release, cols: 14, ds: 1, color: C.ice, sideColor: C.deep, extra: wash,
  });
  c.road('Release', 877, 891, 12, { edge: entryEdge, ds: 1, sideColor: C.deep });
  // The last flight carries a little rightward speed. Lead into the
  // line the board holds on the bank, then ease back towards the pad.
  const rim = s => 1.45 * smooth((s - 820) / 17) - 0.35 * smooth((s - 862) / 18);
  c.fruitAt('Follow the turned rim', 838, 880, 5.3, rim, 1, s => release(s, rim(s)));
  for (const s of [760, 790, 820]) {
    // The last key gives 6.5 m of firm ground. Centre the release
    // band 2 m back, with time on either side for an early or late ollie.
    c.edge(s, s === 760 ? 13 : 12, s === 790 ? -18.5 : -19, true, 0, [1.64, 3.84, 6.04]);
    c.fruitAt('Long, long, short', s - 5, s + 13, 4.5, rim, q => 1 + 1.7 * Math.max(0, 1 - ((q - s - 5) / 7) ** 2));
  }
  // The pad reaches the wheel line at both guides. Keep a strip of
  // stone either side and a white lip beyond the chevrons. Boost in
  // the direction of travel so a return from the drum stays westbound.
  c.object('speedpad', 'Into the cup', 888, 0, -18.93, {
    s: [11.1, 0.14, 3.74],
    yaw: -90,
    speed: 23.4,
    cycle: 0.4,
  });
  c.edge(891, 12, -19, false);
  // Delay the crest by one beat of the pad. Limit the drop to 1.45 m
  // even in the trough. One more frame in the air lets a held Up input
  // turn the deck too far for a clean landing.
  // A slow rebound from the scoop also has to clear the white lip.
  c.drum('Pedal drum', 897.05, -20.4, 5.84, 25.5, { amp: 0.05, phase: -Math.PI / 5 });
  // A fast roll-off reaches the landing while the board is still rising.
  // Scoop the front lip down so the nose passes it before the drum's apex.
  c.road('Scoop the landing', 903, 922, 13, {
    edge: s => [-1, 1].map(k => k * (6.5 - 3 * smooth((s - 903) / 19))),
    y: scoop,
  });
  c.slab('Organ loft', 922, 955, 7, -16);
  // Leave the two bends readable. Take the three boxes on the way
  // over the keys, one in each arc, before the board leaves the last lip.
  for (const [s, y] of [
    [764, -17.42], [795, -16.95], [825, -17.42],
  ]) {
    c.crate(s, 0, { nm: 'On the downbeat', y });
  }
  // Even a few centimetres of exposed wall end can reverse a fast board
  // just as the player changes control axes. Continue the approach all
  // the way through the cups, widening only for the high rail.
  guide(c, 'Draw into profile', 825, 1100, guideWidth, [1]);
  guide(
    c,
    'Behind the high rail',
    825,
    1100,
    s =>
      s < 998
        ? guideWidth(s)
        : sample(
            [
              [998, guideWidth(998)], [1010, 2.1], [1035, 2.1], [1046, 0.72],
            ],
            s,
          ),
    [-1],
  );
  c.check(938, 'Under the far lip', -16);
  c.scene(938, 'Resonators');
  pipe(c, 960, -16, 'The small cup');
  c.slab('Between cups', 977, 997, 7, -16);
  c.fruitAt('Pop over the coping', 972, 976, 1.9, 0, s => 1.15 + 3.1 * Math.max(0, 1 - ((s - 974) / 2.4) ** 2), -16);
  c.stack(986, 0, 2, 'Between cups', -16);
  pipe(c, 1002, -16, 'The singing cup');
  // Bow the leading end of the rail in over the coping. A rider who
  // holds Grind above the wall lands on the bar on the way down.
  // Jumping out first clears the lip and lets the rider catch it farther
  // along. Keep it behind both arcs for a clear path to the low deck.
  const fall = s => {
    const t = s - 1014;
    const descent = -12.45 - 4.5 * (1 - Math.max(0, 1 - t / 20) ** 3);
    return descent - 0.47 * Math.max(0, 1 - t / 2.05) ** 2;
  };
  // Put the bend just behind the wall. A vertical drop is within
  // reach of the bar. Even the first step of a late pop takes the
  // board clear of it. The gold trim narrows to clear the rider's
  // shoulder as the board levels out on an early pop.
  const bend = 1013.51;
  const flare = s => smooth(Math.abs(s - bend) / 1.5);
  const back = s => {
    const depth = 0.56 + (s < bend ? 0.68 : 0.86) * flare(s);
    return -(depth - 0.18 * smooth((s - 1015.1) / 4.5)) * (1 - smooth((s - 1033) / 11));
  };
  c.bar('Play the rim', 1011.99, 1047, fall, back, { rimHalfWidth: s => 0.11 + 0.07 * flare(s) });
  c.road('Sounding board', 1019, 1046.5, 7, { y: s => -16 - 2.4 * smooth((s - 1019) / 9), color: C.teal });
  c.fruitAt('Redrop', 1019, 1045, 5, back, 1.1, fall);
  c.drum('Ringing skin', 1053.5, -19, 7, 24);
  c.road('Second scoop', 1061, 1075, 7, { y: s => -15.6 + 2.6 * smooth((s - 1061) / 14) });
  c.slab('Back in the open', 1075, 1134, 7, -13);
  // Hold Jump as the skin recoils. This is the first, recoverable rehearsal of
  // the crystal ascent. The ordinary throw carries him under the whole row.
  c.row(1070.5, 0, 2, 'Hold the note', -5.5);
  c.crate(1070.5 + 2 * BOX, 0, { nm: 'Long note', y: -5.5, kind: 'life' });
  c.fruitAt('A stronger rebound', 1057, 1068, 3.6, 0, s => 1 + 13 * (1 - ((s - 1072) / 18) ** 2), -19);
  c.check(1091, 'Inside the bass drum', -13);
  c.scene(1091, 'The bass drum');
  // Leave the width of a board beside the crossover.
  const centre = 1114,
    radius = 4,
    width = 2,
    offset = 3.2;
  c.object('speedpad', 'Strike the pedal', centre - 8, 0, -12.94, {
    s: [5, 0.12, 4],
    yaw: -90,
    speed: 36,
    cycle: 0.6,
    boards: true,
  });
  const loop = createLoopMeshData(radius, width, offset, 128);
  for (const key of ['vertices', 'normals', 'uvs']) loop[key] = loop[key].map(n => Math.round(n * 10000) / 10000);
  c.object('mesh', 'The big hoop', centre, -offset / 2, -12.98, {
    yaw: -90,
    ...loop,
    loopRadius: radius,
    loopOffset: offset,
    loopSide: true,
    w: width,
    tex: 'solid',
    color: C.gold,
    doubleSided: true,
    edgeGrinding: false,
  });
  c.stack(1129, 0, 3, 'After the turn', -13);
  guide(c, 'Between the kickers', 1120, 1224, guideWidth);
  c.edge(1134, 7, -13, false);
  // Touch down on the straight before the left bank. The same shot
  // can see around this corner and up the runway to the first anvil.
  c.drum('The answering pedal', 1140.5, -15.49, 6.56, 19.6);
  c.fruitAt('Back into the gorge', 1133, 1168, 4.4, 0, s => 1 + 1.9 * Math.max(0, 1 - ((s - 1152) / 10) ** 2));
  c.scene(1147, 'The anvils');
  const runout = s => {
    const w = 4.1 + 2.9 * smooth((s - 1160) / 45);
    return [-w, w];
  };
  c.road('Anvil overlook', 1147, 1163, 14, { edge: runout, y: overlook, ds: 1, sideColor: C.deep });
  c.road('Anvil overlook', 1163, 1210, 14, {
    edge: runout, y: overlook, cols: 14, ds: 1, color: C.ice, sideColor: C.deep, extra: wash,
  });
  c.road('Anvil overlook', 1210, 1250, 14, { edge: runout, y: overlook, sideColor: C.deep });
  // Leave a beat of open road at each pair of painted arrows.
  c.fruit([1173, 1178, 1194, 1199, 1214, 1219, 1224].map(s => c.p(s, 0, 1, overlook(s))), 'Open the bend');
  c.check(1229, 'Across the anvils', -13);
  for (const s of [1260, 1324]) {
    c.bar(s === 1260 ? 'Practice bar' : 'Live bar', s - 21, s + 25, -12.1);
    if (s === 1260) {
      // Let the snap onto the bar settle before the carriage reads the
      // closing speed. Otherwise it fires early on a checkpoint restart.
      c.object('enemy', 'The answering hammer', 1263, 0, -12.1, { foe: 'railRider', aloft: true, wake: 18.5 });
      c.pop(1257, -12.1);
      // Start the fruit just past the band. Earlier pickups obscure the
      // warning as they sweep up to the HUD on this leftward diagonal.
      c.fruitAt('Over the hammer', 1258, 1268, 2.5, 0, q => 1.6 + 1.9 * (1 - ((q - 1263) / 5) ** 2), -12.1);
      c.row(1274, 0, 3, 'On the recatch', -12.1);
    } else {
      c.pop(s - 4.5, -12.1);
      c.crate(s, 0, { kind: 'nitro', y: -12.1, nm: 'Anvil · live' });
      c.row(s + 12, 0, 3, 'On the recatch', -12.1);
      c.fruitAt('Pop and catch', s - 11, s + 11, 3.6, 0, q => 1.05 + 2.3 * Math.max(0, 1 - ((q - s) / 5.5) ** 2), -12.1);
    }
    // Leave headroom all the way under the recatch. Rising earlier lets
    // a skater on the deck punch through the row from underneath.
    c.road('Catch under the anvil', s - 10, s + 32, 14, { color: C.teal, y: p => -17.2 + 4.2 * smooth((p - s - 12) / 20) });
  }
  c.slab('Reset the line', 1292, 1314, 14, -13);
  c.fruit([c.p(1292, 0, 1, -13)], 'Find the next bar');
  c.slab('Above the next fall', 1356, 1390, 15, -13);
  c.check(1370, 'Back to the river', -13);
  eastTurn(c);
  gallery(c);
}
