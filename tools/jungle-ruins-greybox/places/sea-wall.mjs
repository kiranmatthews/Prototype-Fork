// 13 SEA WALL AND HOME GATE: the last wall and the way home. The road falls in big steps to a court beside the sea. One wall bars it, two storeys
// high. From its top he sees, all at once, the island with the green gem, the broken gate he started from and, over the trees behind it,
// the same gate whole. What is left of an aqueduct carries the last ride there: over the headland, a leap over the beach where he
// began, down into the forest and up into its clearing. The gate stands there, and in it, far away, the temple.
import { C, SHOT, r3 } from '../kit.mjs';
import { Ride, tap } from './serpent-rails.mjs';

/** A leg in any direction: `deg` as a component's yaw (0 north, 90 west, 180 south). Its boxes are turned with it. */
function slanted(course, x, y, z, deg) {
  const l = course.leg(x, y, z, 'S'), k = deg * Math.PI / 180, f = [-Math.sin(k), -Math.cos(k)], block = l.block.bind(l);
  l.h = { f, r: [-f[1], f[0]], yaw: deg }; l.block = (f0, f1, r0, r1, top, more) => block(f0, f1, r0, r1, top, { ...more, yaw: deg }); return l;
}
/**
 * The last ride: west from the wall's top, then a quarter turn to the right, so that it ends in line with the temple. `leap`: where the
 * rail breaks off and where it goes on. It goes on `raise` higher: who does not jump falls short, and a jump counts for the last 6 m.
 */
export const HOME = { from: [83.5, 21.2, 30], plan: [['s', 99.5], ['a', 30, 97], ['s', 15]], leap: [77.5, 85.5], raise: 1.1, cove: 17, deck: .5,
  slopes: [[0, -.12], [9, -.12], [16, -.3], [23, -.3], [32, 0], [42, .07], [58, .07], [68, -.05], [77.5, -.05], [89.5, -.06], [95, -.1], [103, -.4], [120, -.4], [130, 0], [139, .36], [149, .36], [158, .06], [166, .05]] };

export function build(course, a) {
  const deep = { bottom: -14 }, road = { ...deep, nm: 'road' };
  // ---- down to the sea: a rift with a step behind it, then big steps. No grinding on the first block: its edges would end in the rift --
  a.block(0, 8, -6, 6, 0, { ...road, edgeGrinding: false }); a.block(12.4, 16, -6, 6, -1, { ...road, c: C.ledge }); a.block(16, 19.6, -6, 6, -2.4, road); a.block(19.6, 25.4, -6, 6, -4.6, { ...road, c: C.floor2, nm: 'great step' }); a.block(25.4, 31, -6, 6, -6.8, { ...road, nm: 'great step' });
  a.arc(8, 12.4, { r0: 1.5, y1: -1, up: 1.2 }); a.trail(17, 19, { y0: -2.4, n: 2 }); a.trail(21, 24, { y0: -4.6, n: 2 }); a.fruit(28.4, 0, -6.8); a.crates(17.8, 4.2, 'w/ww', -2.4);
  course.pit(100, 124, -12, -7.6, 2, { nm: 'rift' });
  a.wall(-14, 11.6, 6.1, 28, -27, 8.4, { c: C.jungle, nm: 'west bank' }); a.wall(11.6, 27.6, 6, 28, -27, 7.05, { c: C.jungle2, nm: 'west bank' }); a.wall(-10, 11, 9, 26, 8.4, 13.4, { c: C.jungle2, nm: 'west crown' });
  a.wall(-14, 14, -20, -6, -27, 8.3, { c: C.jungle, nm: 'east bank' }); a.wall(14, 26, -18, -6, -27, 6.2, { c: C.jungle2, nm: 'east bank' }); a.wall(-8, 10, -19, -9, 8.3, 12.6, { c: C.jungle2, nm: 'east crown' });

  // ---- the court ---------------------------------------------------------------------------------------------------------------
  const b = a.from(46, 0, -8.8, 'right'), W = 11, T = W + 9; // heading west, y 4.2; the wall's face is at f 11, its top begins at f 20
  b.block(-11, 7.6, -12, 15.4, 0, { ...deep, nm: 'court' }); b.block(7.6, W, -12, -1.6, 0, { ...deep, nm: 'court' });
  b.block(-10.9, -9.6, -11.9, 11, 2.4, { ...deep, c: C.floor2, nm: 'parapet' }); b.block(-9.6, 4, -11.9, -10.6, 2.4, { ...deep, c: C.floor2, nm: 'parapet' });
  b.checkpoint(-3.6, 5.4, 0, 'sea wall'); b.crates(-7.4, -8.6, 'w/ww/www', 0);
  b.enemy('grunt', 2.2, 8.6, 0, { walk: 'along', range: 2.6, speed: 1.8, nm: 'crab in the court' }); b.enemy('turtle', -4.4, -8, 0, { walk: 'across', range: 2, speed: 1.6, nm: 'turtle at the crates' });
  course.pit(91, 104.4, 8, 14.1, 2, { nm: 'crack' }); b.pit(7.6, T, -2.6, 1.8, -2.2, { nm: 'crack in the wall' });
  // ---- the last wall, first storey: up, up, across the crack, up the net ----------------------------------------------------------
  b.block(8, W, -9, -3.8, 2.4, { bottom: 0, c: C.ledge, nm: 'wall block' });
  b.block(W, W + 3.6, -12, -9, 12.2, { ...deep, c: C.temple2, nm: 'sea wall' }); b.block(W, W + 3.6, -9, -1, 6, { ...deep, c: C.ledge, nm: 'wall ledge' });
  b.block(W, W + 3.6, 1.6, 8, 7, { ...deep, c: C.ledge, nm: 'wall ledge' }); b.block(W, W + 3.6, 8, 12, 12.6, { ...deep, c: C.temple2, nm: 'sea wall' });
  b.net(W + 3.6, 4.6, 12, { len: 5, w: 5, nm: 'last net' });
  // ---- second storey: back over the crack, and one more pull. Only the rail is to be ground up here, so the tops' own edges are not -----
  const top = { ...deep, c: C.temple, edgeGrinding: false, nm: 'sea wall' };
  b.block(W + 3.6, T, 1.6, 12, 12, { ...top, c: C.ledge, nm: 'upper ledge' }); b.block(W + 3.6, T, -10, -2.4, 13.2, { ...top, c: C.ledge, nm: 'upper ledge' });
  b.block(T, T + 12, -8, 12, 16.8, { ...top, c: C.floor2, nm: 'wall top' });
  b.wall(W - .4, W + 13, 12, 18, -18, 25, { c: C.wall, nm: 'sea wall tower' }); b.wall(W + 2, W + 10, 12.6, 17, 25, 30, { c: C.wall2, nm: 'sea wall tower' });
  b.crates(W + 1.6, -7.6, 'w', 6); b.arc(W + 1.6, W + 1.6, { r0: -1, r1: 1.6, y0: 6, y1: 7 }); b.trail(W + 3, W + 3, { r0: 4.6, y0: 7.4, y1: 11, n: 3 });
  b.arc(W + 6.4, W + 6.4, { r0: 1.6, r1: -2.4, y0: 12, y1: 13.2 }); b.crates(W + 6.4, 9.6, 'w/ww', 12);
  b.checkpoint(T + 4.6, -5.4, 16.8, 'last ride'); b.crates(T + 8, 7.4, 'ww/www', 16.8);
  // the picture turns to the wall where the road does, not while he is still on the steps; on the top it opens on everything that lies ahead
  b.view(3, T, -20, 20, -4, 20, SHOT.climb); b.view(-14, 9, -20, 0, -4, 14, SHOT.climb);
  b.view(T - 1, T + 13, -18, 18, 14.6, 24, { dist: 15, tilt: 9, aim: 2.6, fov: 62, feather: 3, turn: -9, nm: 'home in sight' });

  // ---- the last ride --------------------------------------------------------------------------------------------------------------------
  const R = new Ride(course, HOME.from, 270, HOME.plan, HOME.slopes), end = R.length, [off, on] = HOME.leap, up = HOME.raise;
  R.rail(0, off, { nm: 'last rail' }); R.rail(on, end, { up, nm: 'home' });
  R.fruit(8, 70, { every: 5.2 }); for (const [s, high] of [[78.5, .9], [81.5, 1.5], [84.5, 1.6]]) R.fruit(s, s, { up: high }); R.fruit(92, 156, { up, every: 5 });
  // the aqueduct: piers on the headland, and a broken stump of its channel on both sides of the beach
  for (const [s, w] of [[13, 4.4], [31, 4], [48, 4.4], [66.5, 5]]) { const [x, y, z] = R.at(s); course.box([x - w / 2, -14, z - 2], [x + w / 2, y - 3.1, z + 2], { t: 'wall', c: C.temple2, nm: 'aqueduct pier' }); }
  for (const [s0, s1] of [[62, 74.5], [89, 103]]) { const [x0, y0, z] = R.at(s0), [x1, y1] = R.at(s1); course.box([x0, Math.min(y0, y1) - 3.1, z - 2.4], [x1, Math.min(y0, y1) - 1.5, z + 2.4], { t: 'wall', c: C.temple2, solid: false, nm: 'aqueduct channel' }); }

  // ---- the headland between the wall and the beach, and the one behind the beach. Nothing under the ride can be walked on -----------------
  const land = (x0, x1, z0, z1, y, c, nm = 'headland') => course.box([x0, -14, z0], [x1, y, z1], { t: 'wall', c, nm }), K = HOME.cove;
  land(56, 88, -34, 14.4, 7, C.jungle, 'promontory');
  land(K, 34, 14.05, 34, 10.6, C.jungle); land(34, 58, 13.9, 40, 11.3, C.jungle2); land(58, 79.9, 14.3, 45, 9.4, C.jungle);
  for (const [x0, x1, z0, z1, y0, y1] of [[20, 31, 15, 24.4, 10.6, 16.6], [35, 46, 14.6, 23.6, 11.3, 18.8], [48, 57, 15.4, 24.6, 11.3, 16.4], [60, 72, 16, 24, 9.4, 17], [36, 44, 36, 39.4, 11.3, 14], [49, 56.6, 35.8, 39.6, 11.3, 13.4], [61, 70, 37, 44, 9.4, 13.2]]) course.box([x0, y0, z0], [x1, y1, z1], { t: 'wall', c: C.jungle2, nm: 'headland crown' });
  land(-22, -K, 14.05, 44, 9.8, C.jungle, 'west headland'); land(-38, -22, 35.4, 46, 12.4, C.jungle2, 'west headland');
  // the forest he dives into: a cut between trees that follows the ride
  const grove = (s0, s1, side, gap, wide, y, c = C.jungle) => { const s = (s0 + s1) / 2, [x, , z] = R.at(s), d = slanted(course, x, 0, z, -R.heading(s)), k = (s1 - s0) / 2 * (s > 99.5 && s < 150 ? 1 - side * (gap + wide) / 30 : 1) + .6; d.wall(-k, k, ...(side > 0 ? [gap, gap + wide] : [-gap - wide, -gap]), -14, y, { c, nm: 'forest' }); };
  for (const [s0, s1, gap, wide, y, c] of [[106, 115, 5, 7, 14.6, C.jungle], [115, 124, 6.8, 5.4, 17, C.jungle2], [124, 134, 5, 7, 15.4, C.jungle], [134, 143, 6.8, 6.4, 18.6, C.jungle2], [143, 152, 5, 8, 17, C.jungle], [152, 163, 6.6, 6, 19.6, C.jungle2]]) grove(s0, s1, 1, gap, wide, y, c);
  for (const [s0, s1, gap, wide, y, c] of [[104, 113, 6.6, 8, 13.6, C.jungle], [113, 123, 5, 11, 17.6, C.jungle2], [123, 133, 7, 11, 20, C.jungle], [133, 142, 5, 12, 22.4, C.jungle2], [142, 152, 6.8, 10, 20.6, C.jungle], [152, 163, 5, 11, 23, C.jungle2]]) grove(s0, s1, -1, gap, wide, y, c);
  // what ends a fall: high over the beach, where nobody jumps from below, and low in the cut
  course.pit(56, 88, -34, 14.4, 8.6, { floor: false, nm: 'promontory' }); course.pit(30, 79.8, 14.4, 46, 12, { floor: false, nm: 'fall from the ride' }); course.pit(-K, 30, 14.6, 46, 13.2, { floor: false, nm: 'fall from the ride' });
  course.pit(-62, -K - 5, 14.6, 43, 2.3, { floor: false, nm: 'dark of the forest' }); course.pit(-62, -31.2, -18, 14.6, 2.3, { floor: false, nm: 'dark of the forest' });
  course.box([-60, -2, -20], [-22, .9, 36], { t: 'wall', c: C.deep, solid: false, nm: 'forest floor' });

  // ---- the clearing and the gate ------------------------------------------------------------------------------------------------------------
  const e = R.at(end, 0, up), d = slanted(course, e[0], r3(e[1] - HOME.deck), e[2], -R.heading(end)), G = 18;
  d.block(-2.4, 5, -7.6, 7.6, 0, { ...deep, nm: 'clearing' }); d.block(5, 27, -12, 12, 0, { ...deep, nm: 'clearing' });
  for (const s of [-1, 1]) {
    const w = (f0, f1, r0, r1, y0, y1, c, nm = 'home gate pylon') => d.wall(f0, f1, Math.min(s * r0, s * r1), Math.max(s * r0, s * r1), y0, y1, { c, nm });
    w(G - 4, G + 4, 5, 12, -.1, 9.8, C.temple); w(G - 3, G + 3, 5.8, 11.2, 9.8, 17.6, C.temple2); w(G - 2, G + 2, 6.8, 10.2, 17.6, 22, C.temple);
    w(-3, 5.4, 7.6, 17, -20, s > 0 ? 9.4 : 11, C.jungle, 'forest'); w(5.4, 15, 12, 21, -20, s > 0 ? 11.6 : 13.4, C.jungle2, 'forest'); w(15, 24, 12, 22, -20, s > 0 ? 9.6 : 11.4, C.jungle, 'forest'); w(24, 28.6, 12, 21, -20, s > 0 ? 8.2 : 9.4, C.jungle2, 'forest');
  }
  d.wall(G - 2, G + 2, -6.2, 6.2, 9.8, 13, { c: C.ledge, nm: 'lintel' });
  d.block(27, 28.6, -12, 12, 1.4, { ...deep, c: C.floor2, nm: 'parapet' });
  d.block(8, 11.4, -11.6, -8.6, 1.8, { bottom: 0, c: C.wall, nm: 'broken wall' }); d.crates(9.4, 9, 'w/ww', 0); d.crates(7.6, 0, 'w.w.w', 0); d.trail(2.6, G - 3, { n: 5 });
  { const p = d.at(G, 0, 0); course.add({ t: 'gate', p, yaw: r3(-(R.heading(end) - 360)) }); }
  // behind it the forest goes on, low enough to leave the temple free
  for (const [x0, x1, z0, z1, y, c] of [[-74, -52, -74, -50, 9, C.jungle], [-52, -36.4, -84, -56, 6.4, C.jungle2], [-86, -60, -106, -78, 7.6, C.jungle2], [-60, -52.4, -116, -88, 8.8, C.jungle], [-84, -57, -146, -112, 6, C.jungle]]) course.box([x0, -14, z0], [x1, y, z1], { t: 'wall', c, nm: 'forest behind the gate' });
  land(-78, -56, -40, -8, 15, C.jungle, 'forest'); land(-80, -58, -8, 26, 17, C.jungle2, 'forest'); land(-66, -38, 26, 45, 14.6, C.jungle, 'forest');

  // ---- camera and the scripted player -------------------------------------------------------------------------------------------------------
  for (const [f, y] of [[-4, 0], [2, 0], [8, -.4], [14, -1.6], [20, -3.6], [26, -6], [33, -8.8], [40, -8.8]]) a.cam(f, 0, y); a.cam(47, 0, -8.8, 5); b.cam(1.6, -3.4, 0);
  for (const [f, y] of [[5, 0], [10, 2], [14, 8], [17, 12.4], [20, 15], [23, 16.8], [27, 16.8]]) b.cam(f, -4, y); // straight west: Up stays towards the wall, whatever he jumps to
  // over the beach the line runs 6 m above the rail, so that down there the start stays the nearest road
  for (let s = 2; s <= end; s += 5) { const [x, y, z] = R.at(s); course.cam(x, y + 6 * Math.max(0, Math.min(1, (s - 48) / 14, (112 - s) / 10)), z); }
  for (const f of [4, 9, 14, G, G + 7]) d.cam(f);
  a.run(5, 0).hop(8, 14.4, { y1: -1 }).run(17.8, 0, { y: -2.4 }).run(22.6, 0, { y: -4.6 }).run(28.4, 0, { y: -6.8 }).run(36, 1, { y: -8.8 });
  b.act('hit', 2.2, 8.6, 0).run(1, 2).run(2.4, -4).hop(7.8, 9.6, { r: -6.4, y1: 2.4 }).hop(10.8, 12.6, { r: -6.4, r1: -5, y: 2.4, y1: 6, hang: true }).hop(12.8, 12.8, { r: -1, r1: 3.8, y: 6, y1: 7 });
  b.act('climb', W + 6, 4.6, 12, { at: b.at(W + 3, 4.6, 7) }); b.hop(W + 6.4, W + 6.4, { r: 1.6, r1: -5.4, y: 12, y1: 13.2 }).hop(T - .4, T + 2, { r: -6, r1: -6, y: 13.2, y1: 16.8, hang: true });
  tap(course, R, 0, off - 3.8, 0, R, on + 3); course.move({ do: 'grind', on: R.at(on + 3), to: d.at(9, 0, 0) }); d.act('gate', G, 0, 0);
  course.homeRide = R;
}
