import { Body, range, smooth } from '../ripcord-river-greybox/kit.mjs';
import { P } from './course.mjs';
import { dress, frame, flood, ribs, sign, stilts } from './structures.mjs';

// The double chevrons at the top of each measuring stick repeat the cue
// on the high dive. On a common ridge they point into the next pool.
function gauge(c, s, y, width, high = 9) {
  const b = new Body('Height gauge · tap out');
  const { box } = frame(c, s, 0, y);
  for (const e of [-1, 1]) {
    box(b, e * (width / 2 + 0.72), (high - 15) / 2, 0, 0.69, high + 15, 1.4, P.deep);
    for (let i = 0; i <= high; i += 2)
      box(b, e * (width / 2 + 0.58), i, 0, i % 4 ? 1 : 1.75, 0.28, 1.5, i % 4 ? P.porcelain : P.red);
    for (let i = 0; i < 2; i++)
      for (const k of [-1, 1])
        box(b, e * (width / 2 - 2.2) + k * 0.53, 1 + i * 1.24, 0, 1.43, 0.49, 0.28, P.red, { roll: -k * 31 });
  }
  dress(c, b);
}

export function pools(c) {
  c.scene('Wave Court · three crests');
  c.trail('Look for the first wave', 629, 645, 0, {
    base: s => (s < 638 ? 60 - Math.sqrt(Math.max(0, 64 - (638 - s) ** 2)) : 52),
    ds: 3.9,
  });
  for (const [s, y, u] of [
    [642, 52, 0],
    [671, 48, -2.5],
    [700, 48, 0.75],
  ])
    c.arrow(s, u, { color: P.porcelain, y: () => y });
  c.slab('Poolside check-in', 613, 624, 18, 60, P.concrete);
  c.guard('Check-in curb', 613, 624, 17);
  c.check(618, 'The three crests');
  c.arrow(625, 0, { color: P.porcelain });
  c.stripe(629, 17, P.porcelain);
  c.pool('Wave Court · drop into the shallows', 630, 52, 8, 8, 8, 18, 6, 0, P.tile);
  c.pool('Wave Court · deep end transfer', 654, 48, 12, 10, 10, 18, 0, 0, P.orange);
  c.pool('Wave Court · over the sluice', 686, 48, 10, 10, 8, 18, 0, 10, P.tile);
  c.pipeEnds('Closed pool ends', 623, 725, 17.5, 44, 59);
  for (const [s, y] of [
    [654, 60],
    [686, 58],
    [714, 58],
  ])
    gauge(c, s, y, 18, 13);
  c.slab('Sun deck', 724, 752, 18, 58, P.porcelain);
  c.guard('Sun deck rail', 724, 752, 17);
  c.check(742, 'Flying fish');
  // Crane above the right seats. At the bottom the next wall fills the
  // shot. The high edge feathers out into the ordinary view on each air.
  c.view('Across the three crests', 609, 738, {
    heading: -48,
    pitch: 60,
    lead: 0.28,
    lift: 3.7,
    distance: 15.6,
    fov: 54,
    feather: 20,
    anchor: 40,
    height: 85,
  });
  c.trail('Across the sun deck', 730, 751, s => 2.5 - 2.5 * smooth((s - 730) / 18));
  for (const e of [-1, 1]) c.stack('First crest · touch the sky', 654, e * 0.576, 1, { y: 72 });
  for (const e of [-1, 1]) c.stack('Second crest · carve left', 686, -2.55 + e * 0.576, 1, { y: 68 });
  for (const e of [-1, 1])
    c.stack('Third crest · launch right', 715.5, 1.23 + e * 0.576, 1, { y: 69, top: e > 0 ? 'life' : 'wood' });
  for (const [s, u, y] of [
    [654, 0, 60],
    [686, -3, 58],
    [714, 2.6, 58],
  ]) {
    c.fruit(
      [1, 3, 5].map(h => c.p(s, u, h, y)),
      'Rise with the wave'
    );
  }
  c.trail('Carve left', 662, 679, s => -3 * smooth((s - 662) / 11), { base: () => 48 });
  c.trail('Carve right', 695, 706, s => -3 + 5.6 * smooth((s - 695) / 10), { base: () => 48 });
  poolhouse(c);
  flyingFish(c);
}

function poolhouse(c) {
  const b = new Body('Gutted grandstand');
  for (const e of [-1, 1]) {
    const { box } = frame(c, 671, 0, 46);
    box(b, 15.5 * e, 0, 0, 13, 5, 104, P.deep);
    for (let i = 0; i < 5; i++) {
      const u = e * (10.5 + 2.31 * i);
      box(b, u, 4 + i * 1.4, 0, 2.36, 12 + i * 2.8, 101, P.concrete);
      box(b, u, 10.18 + i * 2.8, 0, 2.43, 0.4, 101, i % 2 ? P.porcelain : P.blue);
      for (const s of [-4, -24, 17, 33]) {
        if ((i + s) % 3) box(b, u, 10.84 + i * 2.8, s, 1, 1, 11, P.rust, { roll: e * (i + s) });
      }
    }
    for (const d of [-41, -23, 13, 34, 47]) {
      box(b, e * 21, 15, d, 0.72, 30, 1, P.deep);
      box(b, e * 20.7, 29, d, 2, 3, 5, P.metal);
      for (let j = -1; j <= 1; j++) box(b, e * 19.6, 29, d + 1.5 * j, 0.22, 2, 1.3, j === 0 ? P.concrete : P.porcelain);
    }
  }
  dress(c, b);
  stilts(c, 617, 751, 15, 21, { height: s => (s > 625 && s < 724 ? 47 : 57), step: 13 });
}

function flyingFish(c) {
  c.scene('Flying fish · across the old splashdown');
  const bank = (s, u) => c.y(s) - 0.22 * u * Math.sin((Math.PI * (s - 752)) / 98) ** 2;
  c.road('Flying fish · fast right-hander', 752, 850, 18, P.tile, { height: bank });
  c.guard('Outer pool edge', 752, 850, 17, { height: bank });
  c.slab('Starting blocks', 850, 872, 18, 43, P.orange);
  c.guard('Start rail', 850, 872, 17);
  c.jump(872, 17);
  for (const s of [767, 799, 814, 827, 842]) c.arrow(s, 0, { color: P.porcelain, y: bank });
  c.foe('sideswipe', 'Cut across the wet corner', 787, 1.4, { y: bank(787, 1.4), range: 3.1, wake: 31 });
  c.pack('Late apex · inside', 807, 3.4, [2, 1], { base: s => bank(s, 3.4) });
  c.trail('Cross for the high line', 793, 847, s => (s < 815 ? 3.4 : 3.4 - 7.8 * smooth((s - 815) / 31)), {
    base: s => bank(s, s < 815 ? 3.4 : 3.4 - 7.8 * smooth((s - 815) / 31)),
  });

  // One lane asks for an ollie on the red lip. To the left, balance
  // along a broken diving board high above the empty grandstands.
  const top = s => 43.84 + 5.5 * smooth((s - 850) / 24) - 9.5 * smooth((s - 887) / 38);
  c.bar('The high board', 846, 925, -4.4, top, { wobble: 0.56 });
  const struts = new Body('Diving board trestles');
  for (const s of range(847, 924, 6.5)) {
    const bottom = s < 872 ? 43 : s < 887 ? 22 : 39,
      height = top(s) - bottom;
    frame(c, s, -4.4, bottom).box(struts, 0, height / 2 - 0.05, 0, 0.35, height - 0.1, 0.35, P.metal);
  }
  dress(c, struts);
  c.row('The high board prize', 876, -4.4, 4, top(876));
  c.trail('Keep your balance', 854, 916, -4.4, { base: top, ds: 6 });
  c.trail('Jump the splashdown', 867, 896, 1.6, {
    base: s => 43 - 4 * smooth((s - 882) / 16),
    lift: s => 1 + 2.7 * Math.sin((Math.PI * (s - 867)) / 29),
    ds: 4,
  });
  c.stripe(870.8, 4.8, P.gold, { u: -4.5 });
  flood(c, 'Splashdown tank', 878, 23, 43, 49);
  c.slab('Spectators’ landing', 887, 927, 21, 39, P.porcelain);
  c.guard('Spectators’ rail', 887, 927, 19);
  c.pipeEnds('Keep the board in shot', 871, 889, 19, 18, 52);
  c.view('Clear the splashdown', 851, 907, { heading: 75, pitch: 19, distance: 13, lift: 1.8, fov: 57, feather: 13 });
  stilts(c, 732, 871, 14, 20, { height: s => c.y(s) - 1.1 });
  stilts(c, 889, 963, 14, 20);

  c.scene('The shuttered arcade · service entrance');
  // Face north in front of the entrance. Give the lens a straight run
  // to settle before the floor peels off to the player's right.
  const width = s => 19 - 11 * smooth((s - 1016) / 51);
  c.road('Access ramp', 927, 1067, s => width(s) + 1.2, P.concrete, { ds: 1.4 });
  c.guard('Converging queues', 927, 1067, width, { ds: 1.4 });
  stilts(c, 977, 1061, 8, 20);
  c.check(1007, 'At the arcade door');
  for (const s of [937, 961, 984, 1011, 1023, 1034, 1043, 1054, 1063]) c.arrow(s);
  c.trail('Through the shutters', 937, 1066, 0);
  c.stripe(975, 3.6, P.red, { u: -6.1, thick: 0.65 });
  c.trail('Stay left off the rail', 934, 971, s => -4.4 - 1.5 * smooth((s - 934) / 37), { ds: 5 });
  c.trail('Ollie out to the Valve House', 974, 986, s => -6.1 - 0.08 * (s - 974), {
    ds: 3,
    lift: s => 1 + 1.56 * Math.sin((Math.PI * Math.max(0, s - 975)) / 15),
  });
  c.thing('bonusplatform', 'Closed arcade side entrance', 988, -7.32, 39, { to: c.p(988, -1.8, 0.1) });
  sign(c, 'ARCADE', 990, 0, 52.5, { width: 16 });
  ribs(c, 989, 998, 19, { step: 9, h: 13 });
  for (const e of [-1, 1]) gatehousePair(c, e);
}

function gatehousePair(c, e) {
  const b = new Body('Shuttered service hatch');
  const { box } = frame(c, 992, e * 14, 39);
  box(b, 0, 1, 0, 8, 10, 22, P.rust);
  box(b, 0, 6, 0, 8.6, 0.65, 23, P.metal);
  box(b, -3.96 * e, 2, 0, 0.25, 4, 19, P.deep);
  for (let j = 0; j < 6; j++) box(b, -4.16 * e, 0.55 + j * 0.58, 0, 0.28, 0.35, 18, P.blue);
  dress(c, b);
}
