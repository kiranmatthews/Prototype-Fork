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
    const color = s === 962 && back === 0 ? C.gold : C.red;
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
  // The last key comes up wet. Carry the takeoff heading while the
  // rider rolls from Up to Right, clear of the near guide.
  lever(c, 'Last lever', 826, 837, -19.6, 6, 805, 0.52, 0.1);
  c.road('Release', 837, 851, 12, { y: release });
  for (const s of [760, 790, 820]) {
    // The last key gives 6.5 m of firm ground. Centre the release
    // band 2 m back, with time on either side for an early or late ollie.
    c.edge(s, s === 760 ? 13 : 12, s === 790 ? -18.5 : -19, true, 0, [1.64, 3.84, 6.04]);
    c.fruitAt('Long, long, short', s - 5, s + 13, 4.5, 0, q => 1 + 1.7 * Math.max(0, 1 - ((q - s - 5) / 7) ** 2));
  }
  // The pad reaches the wheel line at both guides. Keep a strip of
  // stone either side and a white lip beyond the chevrons.
  c.object('speedpad', 'Into the cup', 848, 0, -18.93, {
    s: [11.1, 0.14, 3.74],
    yaw: -90,
    speed: 23.4,
    cycle: 0.4,
    boards: true,
  });
  c.edge(851, 12, -19, false);
  // Delay the crest by one beat of the pad. Limit the drop to 1.45 m
  // even in the trough. One more frame in the air lets a held Up input
  // turn the deck too far for a clean landing.
  c.drum('Pedal drum', 857.05, -20.4, 5.84, 23.15, { amp: 0.05, phase: -Math.PI / 5 });
  // A fast roll-off reaches the landing while the board is still rising.
  // Scoop the front lip down so the nose passes it before the drum's apex.
  c.road('Scoop the landing', 863, 882, 13, {
    edge: s => [-1, 1].map(k => k * (6.5 - 3 * smooth((s - 863) / 19))),
    y: scoop,
  });
  c.slab('Organ loft', 882, 915, 7, -16);
  // Keep break debris out of the pan. Take the three boxes on the way
  // over the keys, one in each arc, before the board leaves the last lip.
  for (const [s, y] of [
    [764, -17.42], [795, -16.95], [825, -17.42],
  ]) {
    c.crate(s, 0, { nm: 'On the downbeat', y });
  }
  // Even a few centimetres of exposed wall end can reverse a fast board
  // just as the player changes control axes. Continue the approach all
  // the way through the cups, widening only for the high rail.
  guide(c, 'Draw into profile', 825, 1060, guideWidth, [1]);
  guide(
    c,
    'Behind the high rail',
    825,
    1060,
    s =>
      s < 958
        ? guideWidth(s)
        : sample(
            [
              [958, guideWidth(958)], [970, 2.1], [995, 2.1], [1006, 0.72],
            ],
            s,
          ),
    [-1],
  );
  c.check(898, 'Under the far lip', -16);
  c.scene(898, 'Resonators');
  pipe(c, 920, -16, 'The small cup');
  c.slab('Between cups', 937, 957, 7, -16);
  c.fruitAt('Pop over the coping', 932, 936, 1.9, 0, s => 1.15 + 3.1 * Math.max(0, 1 - ((s - 934) / 2.4) ** 2), -16);
  c.stack(946, 0, 2, 'Between cups', -16);
  pipe(c, 962, -16, 'The singing cup');
  // Bow the leading end of the rail in over the coping. A rider who
  // holds Grind above the wall lands on the bar on the way down.
  // Jumping out first clears the lip and lets the rider catch it farther
  // along. Keep it behind both arcs for a clear path to the low deck.
  const fall = s => {
    const t = s - 974;
    const descent = -12.45 - 4.5 * (1 - Math.max(0, 1 - t / 20) ** 3);
    return descent - 0.47 * Math.max(0, 1 - t / 2.05) ** 2;
  };
  // Put the bend just behind the wall. A vertical drop is within
  // reach of the bar. Even the first step of a late pop takes the
  // board clear of it. The gold trim narrows to clear the rider's
  // shoulder as the board levels out on an early pop.
  const bend = 973.51;
  const flare = s => smooth(Math.abs(s - bend) / 1.5);
  const back = s => {
    const depth = 0.56 + (s < bend ? 0.68 : 0.86) * flare(s);
    return -(depth - 0.18 * smooth((s - 975.1) / 4.5)) * (1 - smooth((s - 993) / 11));
  };
  c.bar('Play the rim', 971.99, 1007, fall, back, { rimHalfWidth: s => 0.11 + 0.07 * flare(s) });
  c.road('Sounding board', 979, 1006.5, 7, { y: s => -16 - 2.4 * smooth((s - 979) / 9), color: C.teal });
  c.fruitAt('Redrop', 979, 1005, 5, back, 1.1, fall);
  c.drum('Ringing skin', 1013.5, -19, 7, 24);
  c.road('Second scoop', 1021, 1035, 7, { y: s => -15.6 + 2.6 * smooth((s - 1021) / 14) });
  c.slab('Back in the open', 1035, 1094, 7, -13);
  // Hold Jump as the skin recoils. This is the first, recoverable rehearsal of
  // the crystal ascent. The ordinary throw carries him under the whole row.
  c.row(1030.5, 0, 2, 'Hold the note', -5.5);
  c.crate(1030.5 + 2 * BOX, 0, { nm: 'Long note', y: -5.5, kind: 'life' });
  c.fruitAt('A stronger rebound', 1017, 1028, 3.6, 0, s => 1 + 13 * (1 - ((s - 1032) / 18) ** 2), -19);
  c.check(1051, 'Inside the bass drum', -13);
  c.scene(1051, 'The bass drum');
  // Leave the width of a board beside the crossover.
  const centre = 1074,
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
  c.stack(1089, 0, 3, 'After the turn', -13);
  guide(c, 'Between the kickers', 1080, 1135, s =>
    sample(
      [
        [1080, 4.8], [1089, 0.76], [1124, 0.84], [1135, 5.4],
      ],
      s,
    ),
  );
  c.edge(1094, 7, -13, false);
  // Enter profile on the boost. Leave it in the air over the answering
  // pedal. The lip and the runout both follow the same tangent.
  c.drum('The answering pedal', 1100.5, -15.49, 6.56, 19.6);
  c.fruitAt('Back into the gorge', 1093, 1128, 4.4, 0, s => 1 + 1.9 * Math.max(0, 1 - ((s - 1112) / 10) ** 2));
  c.scene(1107, 'The anvils');
  c.road('Anvil overlook', 1107, 1150, 14, {
    edge: s => {
      const w = 4.1 + 2.9 * smooth((s - 1107) / 16);
      return [-w, w];
    },
    y: overlook,
  });
  c.check(1129, 'Across the anvils', -13);
  for (const s of [1160, 1224]) {
    c.bar(s === 1160 ? 'Practice bar' : 'Live bar', s - 21, s + 25, -12.1);
    if (s === 1160) {
      // Let the snap onto the bar settle before the carriage reads the
      // closing speed. Otherwise it fires early on a checkpoint restart.
      c.object('enemy', 'The answering hammer', 1163, 0, -12.1, { foe: 'railRider', aloft: true, wake: 18.5 });
      c.pop(1157, -12.1);
      // Start the fruit just past the band. Earlier pickups obscure the
      // warning as they sweep up to the HUD on this leftward diagonal.
      c.fruitAt('Over the hammer', 1158, 1168, 2.5, 0, q => 1.6 + 1.9 * (1 - ((q - 1163) / 5) ** 2), -12.1);
      c.row(1174, 0, 3, 'On the recatch', -12.1);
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
  c.slab('Reset the line', 1192, 1214, 14, -13);
  c.fruit([c.p(1192, 0, 1, -13)], 'Find the next bar');
  c.slab('Above the next fall', 1256, 1290, 15, -13);
  c.check(1270, 'Back to the river', -13);
  eastTurn(c);
  gallery(c);
}
