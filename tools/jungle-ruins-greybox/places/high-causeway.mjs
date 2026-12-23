// High Causeway. The last rail sets him down on his board, and the old water road carries him home: broken bridges between three
// jungle hills, each a little lower than the one before. On the board the whole way flows; on foot every part of it can be done as well.
//   Bridge 1  steer past a hole, over to the span beside it, and hop the beam that has fallen across it
//   Hill 1    a cleft from side to side. A slab leans at its edge: with some speed he flies over, and from up there he sees the way home
//   Bridge 2  no floor at all, only its two edges: grind one, or ride along it. One of them is broken half-way
//   Hill 2    a turtle walks across the road
//   Bridge 3  the fallen middle: two holes with a slab behind each, then a long slope, and a wide hole at its foot
//   Hill 3    the road has caved in where it bends: round it on either side, or straight over
//   Bridge 4  two ways side by side, then a long run with the sea ahead and the widest gap of the course
// What keeps it readable at 20 m/s: the road goes down on solid stone, and the ground behind a hole is level with the ground before it or
// a little higher, so that its yellow front shows where to land (only the last bridge steps down, and he looks down on that from far off).
// The bends and the narrow places have drawn walls that lead a board round at any speed. The checkpoints stand in the rider's line.
import { C, r3 } from '../kit.mjs';

const DEEP = -14, W = 4.5, WIDE = 12; // the jungle floor · half the width of the channel · the road where a low wall ends: a rider who comes off its top still lands on it
// Every slab has grind edges of its own. Where a low wall or a hill covers the side of a floor nobody sees them, and they would carry
// a rider straight into the next hole: such floors have none. What is left to grind is what looks like it.
const inside = { edgeGrinding: false };

export function build(course, a, next) {
  const bank = (x0, x1, z0, z1, y, c = C.jungle) => course.box([x0, DEEP, z0], [x1, y, z1], { t: 'wall', c, nm: 'bank' });
  /** A low wall on the edge of the channel. side -1 left, 1 right. Its top can be ground, unless it leads to a hole. */
  const kerb = (l, f0, f1, y, side, grind = true) => l.block(f0, f1, side * W, side * (W + 1.2), y + 1.1, { bottom: y - 1.6, c: C.floor2, nm: 'low wall', ...(grind ? {} : inside) });
  /** A pier under the road. Its head may not be ground: it would pull a rider down through the floor. */
  const pier = (l, f, y, { w = 7, d = 3.2, r = 0 } = {}) => l.wall(f - d / 2, f + d / 2, r - w / 2, r + w / 2, DEEP - l.y, y - 1.3, { c: C.temple2, nm: 'pier', ...inside });
  /**
   * A low wall along the outer side of a bend, and where the road grows narrow. It is one drawn piece: a board slides along it at any
   * speed, while turned boxes would stop it dead. `pts` are [x, z, how round the bend is, height of the road there]; the wall is 1.2
   * wide, so its middle lies .6 outside the road's edge.
   */
  const rim = (...pts) => { const [x, z, , y] = pts[0]; course.add({ t: 'wallpath', p: [x, r3(y - 1.6), z], pts: pts.map(([a, b, round, h]) => [r3(a - x), r3(b - z), round, r3(h - y)]), curve: 'corner', w: 1.2, rise: 2.8, collisionHeight: 2.8, tex: 'solid', color: C.floor2, nm: 'parapet', ...inside }); };
  /** The dark foot of a slab behind a hole. The slab on it is thin, so the hole shows as a black band under its golden edge. */
  const foot = (l, f0, f1, r0, r1, y, bottom) => l.wall(f0, f1, r0, r1, bottom, y, { c: C.pit, nm: 'foot in the dark', ...inside });
  /** The rock under a hill's road. It is seen in the holes, and it stops whoever would fly on under the far side. */
  const rock = (x0, x1, z0, z1, y) => course.box([x0, DEEP, z0], [x1, y, z1], { t: 'wall', c: C.jungle2, nm: 'rock', ...inside });
  /** The jungle outside a bend, behind the low wall: crowns far below the road, and what ends a fall. */
  const below = (x0, x1, z0, z1, y, crowns) => { for (const [a0, a1, b0, b1, h, c = C.jungle] of crowns) bank(a0, a1, b0, b1, h, c); course.pit(x0, x1, z0, z1, y, { floor: false }); };

  /** A tall gate he rides through. Its beam hangs well above the lens. */
  const arch = (l, f, y, { high = 11.5, w = W + 1.2, whole = true } = {}) => { for (const k of [-1, 1]) l.wall(f - 1.6, f + 1.6, k * w, k * (w + 3), DEEP - l.y, y + high - (whole || k < 0 ? 0 : 2.6), { c: C.wall, nm: 'arch' }); if (whole) l.wall(f - 1.3, f + 1.3, -w - 2.6, w + 2.6, y + high - 2.4, y + high + .4, { c: C.wall2, nm: 'arch beam' }); };

  // ---- bridge 1: z -506 to -400 ---------------------------------------------------------------------------------------------------
  // The rail sets him down in the middle, and the hole reaches past the middle: he has to steer to the right. The low wall on the left
  // can be ground past the hole as well.
  const b1 = a, strip = 2.75; // heights from y 30 · the middle of the strip beside the hole
  b1.floor(-6, 44, 2 * W, 0, inside); kerb(b1, 8, 46, 0, -1); kerb(b1, 2, 46, 0, 1);
  b1.block(38, 46, 1, 2.2, 0, { c: C.ledge, nm: 'edge' }); b1.block(38, 46, 2.2, W, 0, { nm: 'strip of floor', ...inside }); // the left side gone; the yellow edge can be ground
  // The straight way on has fallen, two stumps of its piers are left. A broad pier head leads over to the span beside it. Its left end is
  // wider than the road, for whoever comes off the low wall.
  b1.ramp(46, 59, 0, -2.2, 20.5, { r: 3.25, ...inside }); b1.block(59, 63, -7, 13.5, -2.2, inside); // (a slope that ends in a drop would let a walker hang on its lip)
  b1.wall(72, 75.4, -3.4, 3.4, DEEP - 30, -12.6, { c: C.temple2, nm: 'broken pier' }); b1.wall(88, 91.2, -3.4, 2.2, DEEP - 30, -17, { c: C.temple2, nm: 'broken pier' });
  const s2 = b1.from(0, 8.5); // the second span, x 196.5
  rim([211.6, -451, 0, 30.1], [201.6, -435.5, 4, 28], [201.6, -429, 0, 27.8]); // a slanted wall leads him over
  s2.floor(63, 27, 2 * W, -2.2, inside); s2.ramp(90, 100, -2.2, -3.8, WIDE, inside); kerb(s2, 70, 90, -2.2, -1); kerb(s2, 66, 90, -2.2, 1);
  // A gate has fallen, its beam lies across the road. Hopped it costs nothing; whoever runs into it climbs over and has lost his speed.
  s2.block(76, 77.4, -W + .1, W - .1, -1.1, { bottom: -2.2, c: C.wall2, nm: 'fallen beam', ...inside });
  s2.wall(75, 78.2, -W - 5, -W - 2, DEEP - 30, 7.4, { c: C.wall, nm: 'gate post' }); s2.block(75, 78.2, W + 2, W + 5, .9, { bottom: DEEP - 30, c: C.wall, nm: 'broken gate post', ...inside });
  for (const [l, f, y, w, r = 0] of [[b1, 12, 0, 7], [b1, 29, 0, 9], [b1, 54, -1.4, 12, 4.5], [s2, 70, -2.2, 7], [s2, 86, -2.2, 9]]) pier(l, f, y, { w, r });
  arch(b1, 4, 0); b1.checkpoint(18, .4, 0, 'head of the causeway');
  b1.trail(24, 34, { r0: .6, r1: strip, n: 4 }); b1.trail(38, 45, { r0: strip, n: 3 }); b1.trail(50, 60, { r0: 4.4, r1: 7.6, y0: -.7, y1: -2.2, n: 3 }); s2.arc(72, 82, { y0: -2.2, up: 1.5, n: 3 }); s2.crates(86, 3.2, 'w/ww', -2.2);
  b1.pit(-8, 100, -20, 32, -11, { floor: false });
  b1.cam(0).cam(14).cam(28).cam(38, .1).cam(48, 3.2, -.4).cam(56, 6.6, -1.7); s2.cam(66, 0, -2.2).cam(80, 0, -2.2).cam(94, 0, -2.9).cam(108, 0, -3.8).cam(122, 0, -3.8);
  b1.act('mount', 14, 0, 0).run(34, strip).run(47, strip); s2.run(62, -.6, { y: -2.2 }).hop(72, 89, { r: -.4, y: -2.2, y1: -2.2 });

  // ---- first hill: split by a cleft, then the road bends to the right -------------------------------------------------------------
  // At 17 m/s the slab carries him over by itself, at 12 he has to jump off it. On foot there is a stone in the cleft, on the right.
  const cleft = [108.5, 117.1];
  s2.floor(100, 8.5, 15, -3.8, { h: 3, ...inside }); s2.ramp(101.5, cleft[0], -3.8, -2.4, 6.8, { r: -.4, c: C.ledge, nm: 'leaning slab', ...inside }); s2.body(101.5, cleft[0], -3.8, -2.4, 6.8, { r: -.4 });
  s2.pillar(112.8, 5.6, -3.8, 2.8, { bottom: DEEP - 30, c: C.ledge, nm: 'stone in the cleft', ...inside });
  s2.block(cleft[1], 120.1, -7.5, 7.5, -3.8, { h: .9, c: C.ledge, nm: 'far side', ...inside }); foot(s2, cleft[1] + .2, 120, -7.5, 7.5, -3.9, -8); s2.floor(120.1, 7.9, 15, -3.8, { h: 2, ...inside }); s2.ramp(128, 140, -3.8, -5.4, 15, inside); s2.floor(140, 22.5, 15, -5.4, { h: 2, ...inside });
  rock(189.3, 203.7, -399.7, -391.8, 23.4); rock(189.3, 203.7, -382.6, -360, 24.5); rock(163.3, 203.7, -360, -337.8, 23.5); rock(172, 203.6, -337.8, -332.4, 23.4);
  course.pit(160, 236, -391.5, -382.9, 15.4);
  for (const [z0, z1] of [[-402, -391.5], [-382.9, -360]]) { bank(150, 189, z0, z1, 34.6, C.jungle2); bank(204, 240, z0, z1, 35); } // the cleft runs on through both sides
  bank(150, 181, -360, -352.5, 34.6, C.jungle2); course.box([181, 22.6, -360], [189, 24.6, -352.5], { c: C.floor, nm: 'floor', ...inside }); // the inner corner is open: he sees round it, and it holds crates
  bank(204, 240, -360, -300, 35); bank(204.1, 222, -376, -340, 38, C.jungle2); bank(160, 180.9, -374, -356, 37.4);
  s2.trail(104, 107, { r0: -.4, y0: -3.2, y1: -2.6, n: 2 }); s2.arc(108.5, 121, { r0: -.4, y0: -2.4, y1: -3.8, up: 2.2, n: 4 }); s2.arc(114.2, 117.1, { r0: 5.6, y0: -3.8, n: 1, up: 1.1 });
  // He may arrive with 23 m/s: the bend is 5 m wider on its outer side, so that he is through his turn before he meets the low wall
  course.box([163, 22.6, -337.5], [204, 24.6, -332], { c: C.floor, nm: 'floor', ...inside });
  // the outer side is open: he sees the rest of the causeway, the last arch and the sea
  rim([206.2, -357, 0, 24.6], [204.5, -353.6, 2, 24.6], [204.5, -331.4, 17, 24.6], [182, -331.4, 14, 24.6], [158, -339.9, 12, 24.6], [148, -339.9, 0, 24.6]); rim([170.6, -354.7, 0, 24.6], [167.2, -353.1, 1, 24.6], [161, -350.1, 3, 24.6], [148, -350.1, 0, 24.6]);
  below(150, 214, -336, -296, 16.6, [[150, 172, -334, -310, 13], [172, 190, -331, -300, 10.4, C.jungle2], [190, 208, -335, -306, 14.6]]);
  const b2 = course.leg(205, 24.6, -345, 'W');
  b2.floor(16, 29, 15, 0, { h: 2, ...inside }); b2.floor(45, 12, 5.8, 0, inside);
  for (const [f, r] of [[9, 11.1], [11.2, 6.4], [14.9, 2.7], [19.6, .5], [25, -1.2], [31, -2.6], [36.8, -3.2]]) b2.fruit(f, r); b2.crates(20.6, 13.4, 'w/ww'); b2.crates(27, -10.6, 'ww'); b2.checkpoint(42.4, -3.4, 0, 'first hill');
  s2.cam(155, 0, -5.4, 20);
  b2.cam(41).cam(48).cam(57).cam(68, 0, .2).cam(79, 0, -.8).cam(110, 0, -1, 20);
  s2.run(101, -.4, { y: -3.8 }).hop(cleft[0], 139, { r: -.4, r1: -.8, y: -2.4, y1: -4.4, slack: 1.8 }); b2.run(20, -1, { near: 9 }).run(33, -2.6, { near: 8 }).run(46, -3.4, { near: 4 });

  // ---- bridge 2: only its edges are left -------------------------------------------------------------------------------
  // Each edge begins on the road, 12 m before the hole: whoever presses Grind early has it all the way across. The ground behind is
  // wide, so that all of them end over it.
  b2.block(45, 79, -W, -2.9, 0, { c: C.ledge, nm: 'edge' }); b2.block(45, 65, 2.9, W, 0, { c: C.ledge, nm: 'edge' }); b2.block(70, 79, 2.9, W, 0, { c: C.ledge, nm: 'edge' });
  pier(b2, 52, 0); pier(b2, 68, 0, { w: 2.4, r: -3.4, d: 2.4 }); pier(b2, 84, -1);
  b2.trail(59, 77, { r0: -3.7, y0: .3, n: 6 }); b2.crate(76, 3.7, 0, 'life');
  b2.pit(53, 82, -26, 26, -10, { floor: false });
  b2.act('grind', 88, -3, -1, { on: b2.at(52, -3.2, 0), reach: 4 });

  // ---- second hill: a turtle on the road, then the road bends to the left -----------------------------------------------------------
  b2.floor(79, 38.5, 15, -1, { h: 2, ...inside }); b2.enemy('turtle', 98, 1.4, -1, { range: 2.6, speed: 1.8, nm: 'turtle on the road' });
  for (const [f, r, y = -1] of [[93, -4], [98.5, -5.1], [103.4, -8.4], [107, -13.5], [109, -19, -1.3]]) b2.fruit(f, r, y); // past the turtle on the inside of the bend
  bank(55, 124, -396, -352.5, 34.6); bank(96, 123.8, -372, -352.4, 37, C.jungle2); bank(110, 124, -337.5, -300, 34); bank(102.5, 110, -329, -300, 34); course.box([102.5, 21.6, -337.5], [110, 23.6, -329], { c: C.floor, nm: 'floor', ...inside });
  // open to the west, over the jungle to the far hills
  rim([108, -354.7, 0, 23.6], [104.6, -353.1, 2, 23.6], [86.9, -353.1, 15, 23.6], [86.9, -330, 0, 23.6], [86.9, -317.4, 0, 22.7]);
  rim([85.3, -316.2, 0, 22.4], [86.9, -312.8, 1, 22.4], [89.9, -306.2, 3, 22.4], [89.9, -302, 0, 22.4]); rim([104.7, -316.2, 0, 22.4], [103.1, -312.8, 1, 22.4], [100.1, -306.2, 3, 22.4], [100.1, -302, 0, 22.4]);
  rock(87.8, 125.7, -352.5, -337.5, 22.5); rock(87.8, 102.2, -337.5, -306.3, 22);
  bank(55, 87.5, -318, -300, 33, C.jungle2);
  below(50, 86, -352.5, -318, 15.6, [[60, 85, -350, -334, 13.4], [50, 72, -334, -318.1, 10.6, C.jungle2]]);
  const b3 = course.leg(95, 22.4, -300, 'S');
  b3.floor(-37.5, 7.5, 15, 1.2, { h: 2, ...inside }); b3.ramp(-30, -14, 1.2, 0, 15, inside); b3.floor(-14, 8, 15, 0, { h: 2, ...inside }); b3.floor(-6, 4.2, 10.4, 0, inside); b3.floor(-1.8, 7.8, 2 * W, 0, inside);
  course.leg(106.8, 23.6, -331, 'S').crates(0, 0, 'w/ww'); b3.checkpoint(-9, .3, 0, 'second hill');
  b2.run(98, -4.4, { y: -1, near: 3 }); b3.run(-33, -1, { y: 1.2, near: 9 }).run(-14, 0);

  // ---- bridge 3: the fallen middle ------------------------------------------------------------------------------------------------
  // The near edge of each fallen slab stands up, .6 higher than the floor before the hole: he has to jump, unless he is very fast. On foot
  // 4.8 m is what an ordinary jump makes.
  const s3 = b3.from(0, 2); // the lower road, x 93
  b3.block(10.8, 14.2, -6, 3, .6, { bottom: -.3, c: C.ledge, nm: 'fallen slab' }); foot(b3, 11, 14.1, -5.9, 2.9, .5, -3.4); b3.ramp(14.2, 22, .6, -1.8, 9, { r: -1.5, nm: 'fallen slab', ...inside }); b3.block(22, 27, -6, 3, -1.8, { bottom: -3.4, c: C.floor2, nm: 'fallen slab' });
  b3.block(14.2, 22, -5.9, 2.9, -1.9, { bottom: -3.4, c: C.floor2, nm: 'fallen slab', ...inside }); b3.block(16, 22, -4.6, 1.6, -3.4, { bottom: DEEP - 22.4, c: C.temple2, nm: 'rubble', ...inside });
  s3.block(31.8, 35.4, -W, W, -1.2, { bottom: -2.1, c: C.ledge, nm: 'fallen slab' }); foot(s3, 32, 35.3, -W + .1, W - .1, -1.3, -4); s3.floor(35.4, 14.6, 2 * W, -1.2, inside); s3.ramp(50, 74, -1.2, -5.6, 2 * W, inside); s3.floor(74, 6, 2 * W, -5.6, inside);
  kerb(s3, 37, 50, -1.2, -1, false); kerb(s3, 37, 50, -1.2, 1, false); for (const [f, y] of [[39, -1.2], [52, -1.6], [66, -4.2], [77, -5.6]]) pier(s3, f, y);
  arch(s3, 45, -1.2, { whole: false }); b3.crates(24.6, -4.7, 'ww', -1.8); s3.crates(39, 3.3, 'w/ww', -1.2);
  b3.arc(6, 12.4, { r0: -1, y0: 0, y1: .6, up: 1.2 }); b3.arc(27, 33.6, { r0: -.6, r1: .8, y0: -1.8, y1: -1.2, up: 1.2 }); s3.trail(54, 70, { y0: -1.9, y1: -4.9, n: 4 });
  b3.pit(2, 91, -26, 26, -12.4, { floor: false });
  b3.cam(-8).cam(5).cam(18, .4, -.6).cam(30, 1.2, -1.4); s3.cam(44, 0, -1.2).cam(56, 0, -2.3).cam(68, 0, -4.5).cam(80, 0, -5.6).cam(90, 0, -5.6); b3.cam(112, 0, -7.6, 20);
  b3.act('mount', -8, 0, 0).run(-2, -1).hop(6, 21, { r: -1, r1: -.8, y1: -.6, slack: 1.8 }).hop(27, 43, { r: -.6, r1: 1.4, y: -1.8, y1: -1.2 }); s3.run(50, 0, { y: -1.2 }).run(72, 0, { y: -5 });

  // ---- third hill: a wide hole at its door, and where the road bends it has caved in ----------------------------------------------
  // The slope before the wide hole gives him the speed for it. On foot he takes the tongue on the right.
  s3.block(87.4, 91, -6, 5.5, -5.4, { h: .9, c: C.ledge, nm: 'far side', ...inside }); s3.block(84.8, 87.4, 1.9, 5.5, -5.4, { h: .9, c: C.ledge, nm: 'tongue', ...inside }); foot(s3, 87.6, 90.9, -5.9, 5.4, -5.5, -8.4); foot(s3, 85, 87.6, 2.1, 5.3, -5.5, -8.4); s3.ramp(91, 103, -5.4, -7.6, 11.5, { r: -.25, ...inside });
  s3.arc(80, 88.6, { r0: -1, y0: -5.6, y1: -5.4, up: 1.9, n: 4 });
  // the road comes in at x 95 and leaves at x 112; the cave-in lies on the straight line between, with room on both sides of it
  const y3 = 14.8, slab = (x0, x1, z0, z1, more = {}) => course.box([x0, y3 - 2, z0], [x1, y3, z1], { c: C.floor, nm: 'floor', ...inside, ...more }), hole = [100.4, 108, -173.2, -167.8], [hx0, hx1, hz0, hz1] = hole;
  slab(87.5, 103.5, -197, -186); slab(103.5, 111, -190.6, -186); slab(87.5, 119.5, -186, -176.4); slab(87.5, hx0 - 1.2, -176.4, -164.6); slab(hx1 + 1.2, 119.5, -176.4, -164.6); slab(hx0, hx1, -176.4, hz0); slab(hx0, hx1, hz1, -164.6); slab(87.5, 119.5, -164.6, -161); slab(90.4, 119.5, -161, -154); slab(95.4, 119.5, -154, -147); slab(100, 119.5, -147, -140);
  slab(hx0 - 1.2, hx0, -176.4, -164.6, { c: C.ledge, nm: 'edge', edgeGrinding: true }); slab(hx1, hx1 + 1.2, -176.4, -164.6, { c: C.ledge, nm: 'edge', edgeGrinding: true });
  slab(hx0, hx0 + 1.7, hz1 - 1.8, hz1, { nm: 'broken floor' }); slab(hx1 - 1.9, hx1, hz0, hz0 + 1.6, { nm: 'broken floor' }); // two corners still hold, so that it looks broken and not built
  course.pit(...hole, 8);
  rock(87.8, 98.7, -208.7, -196.8, 14.6); rock(87.8, 90.8, -214.6, -208.7, 14.5); rock(87.8, hx0 - .3, -196.8, -161.4, 13.6); rock(95.8, hx0 - .3, -161.4, -147.4, 13.6); rock(hx1 + .3, 119.5, -185.8, -140.2, 13.6); rock(hx0 - .3, hx1 + .3, -196.8, hz0 - .3, 13.6); rock(hx0 - .3, hx1 + .3, hz1 + .3, -140.2, 13.6);
  bank(60, 87.5, -212.6, -140, 26); bank(119.5, 150, -187.3, -140, 25);
  // both outer sides are open, on the last bridge and the sea
  rim([104.1, -197.2, 0, y3], [104.1, -190, 6, y3], [121.7, -177.4, 0, y3]);
  rim([85.3, -172, 0, y3], [86.9, -168.4, 6, y3], [106.9, -138.8, 5, y3], [106.9, -123, 0, y3]); rim([121.7, -150.6, 0, y3], [120.1, -147.2, 1, y3], [117.1, -140.4, 3, y3], [117.1, -132.2, 0, y3]);
  below(105, 150, -214, -187.4, 5, [[106, 126, -212, -189, 2.4], [126, 150, -210, -188, 5.6, C.jungle2]]); below(60, 98, -139.6, -110, 5, [[84, 97, -138, -124, 2.6, C.jungle2], [62, 84, -136, -112, 5.8]]);
  const b4 = course.leg(112, y3, -140, 'S');
  b3.checkpoint(109, -1, -7.6, 'third hill'); course.leg(95, y3, -170, 'S').crates(0, 6.2, 'w/ww');
  { const c = course.leg(100, y3, -176, 'S'); c.arc(2.8, 8.2, { r0: -1.6, r1: -4.4, up: 1.9, n: 3 }); }
  b4.enemy('turtle', -9, .2, 0, { range: 2.2, speed: 1.7, nm: 'turtle between the ways' });
  b4.cam(-20, 0, 0, 20).cam(8).cam(22).cam(36).cam(50, 0, -.6).cam(64, 0, -.6).cam(78, 0, -1).cam(92, 0, -1.8).cam(106, 0, -1.8).cam(119, 0, -1.8);
  s3.hop(80, 98, { r: -1, y: -5.6, y1: -6.6, slack: 1.8 }); b3.run(108, -.4, { y: -7.6 }).run(130, .4, { y: -7.6, near: 3 }); b4.run(-9, 6.4, { near: 3 }).run(6, 2.6, { near: 2.4 });

  // ---- bridge 4: two ways, then the widest gap ---------------------------------------------------------------------------------
  b4.floor(0, 8, 10.4, 0, inside);
  // the two ways touch: whoever keeps to the middle rolls on along the low side
  b4.block(8, 27, -.3, WIDE / 2, 0, { nm: 'low side', ...inside }); b4.block(31.8, 34, -1, W, -.6, { h: .7, c: C.ledge, nm: 'far side', ...inside }); foot(b4, 32, 33.9, -.9, W - .1, -.7, -4); b4.block(34, 46, -1, W, -.6, { nm: 'low side', ...inside }); b4.block(8, 22, -5.2, -.3, -.1, { nm: 'under the high side', ...inside });
  b4.ramp(8, 22, 0, 2.4, 4.2, { r: -2.4, c: C.option, nm: 'high side', ...inside }); b4.block(22, 26, -W, -.3, 2.4, { c: C.option, nm: 'high side', ...inside }); b4.block(34, 46, -W, -1.05, .8, { bottom: -1.8, c: C.option, nm: 'high side' });
  b4.body(8, 22, 0, 2.4, 4.2, { r: -2.4, bottom: -.1, inset: .6 }); b4.block(22, 25.9, -4.4, -.9, 1.1, { bottom: -.6, c: C.floor2, nm: 'body of the slope', ...inside }); // a rider who drifts over from the low side bumps against them
  b4.crates(39, -2.4, 'w/ww', .8); b4.arc(26, 34, { r0: -2.4, y0: 2.4, y1: .8, up: 1.6, n: 4 }); b4.arc(27, 32, { r0: 2.4, y0: 0, y1: -.6, up: 1.2 });
  b4.floor(46, 26, WIDE, -.6, inside); kerb(b4, 48, 62, -.6, -1); kerb(b4, 34, 62, -.6, 1);
  b4.block(82.5, 85.5, -W, W, -1.8, { c: C.ledge, nm: 'far side', ...inside }); b4.floor(85.5, 18.5, 2 * W, -1.8, inside); b4.floor(104, 16, WIDE, -1.8, inside); kerb(b4, 88, 112, -1.8, 1);
  // Under the gap lies a low road with a wall at its end. The way up is on the left: a board that runs square into a wall bounces to
  // the left. At the top a cut corner turns him back onto the road. Whoever falls short loses his speed, nothing else.
  b4.block(70, 84, -W - 5, W + 1.5, -4.6, { bottom: -6.4, c: C.floor2, nm: 'low road', ...inside }); b4.block(82.6, 84, -W, W + 1.5, -3, { bottom: -4.6, c: C.temple2, nm: 'end of the low road', ...inside });
  b4.ramp(84, 97, -4.6, -1.8, 5, { r: -W - 2.5, nm: 'way up', ...inside }); b4.block(97, 105.9, -W - 5, -W, -1.8, { nm: 'floor', ...inside }); b4.block(70, 105.9, -W - 6.2, -W - 5, -.7, { bottom: -6.5, c: C.temple2, nm: 'outer wall', ...inside });
  course.add({ t: 'wall', p: [121.5, DEEP, -34], s: [5, 21.2 - DEEP, 5], yaw: 45, tex: 'solid', color: C.jungle2, nm: 'cut corner' }); b4.checkpoint(108, -.4, -1.8, 'end of the causeway');
  for (const [f, y, w] of [[5, 0, 7], [24, 0, 9], [40, -.6, 9], [58, -.6, 7], [77, -4.8, 9], [96, -1.8, 7], [112, -1.8, 7]]) pier(b4, f, y, { w });
  arch(b4, 66, -.6, { high: 10.5 }); b4.trail(50, 68, { y0: -.6, n: 5 }); b4.arc(71, 84, { y0: -.6, y1: -1.8, up: 2.2, n: 5 });
  b4.pit(-2, 112, -22, 22, -12, { floor: false });
  b4.run(20, 2.4).hop(27, 48, { r: 2.4, r1: 1.6, y1: -.6 }).run(58, 0, { y: -.6 }).hop(72, 96, { r: 0, y: -.6, y1: -1.8, hold: 'full' }).run(112, -.3, { y: -1.8, near: 2 }); course.move({ do: 'dismount' }); b4.run(118, 0, { y: -1.8 });

  // ---- side ways, and the whole causeway on foot, for whoever has lost his board ----------------------------------------------------
  const S = [0, 0, 1];
  course.alt('first bridge on foot', a.at(12, 2), () => { b1.run(47, 2.2); s2.run(60, -1, { y: -2.2 }).run(74, -.4, { y: -2.2 }).run(82, 0, { y: -2.2 }).run(100, 2, { y: -3.8 }); }, S);
  course.alt('left low wall, ground past the first hole', a.at(6, -1), () => { b1.act('mount', 10, -2, 0).act('grind', 60, 1, -2.2, { on: b1.at(24, -4.9, 1.1), reach: 4 }); s2.run(68, -1, { y: -2.2 }); }, S);
  course.alt('cleft on foot, over the stone', s2.at(101, 4.6, -3.8), () => { s2.hop(cleft[0], 112.8, { r: 5.6, y: -3.8 }).hop(114.2, 119, { r: 5.6, y: -3.8 }).run(134, 0, { y: -4 }); }, S);
  course.alt('edge on foot', b2.at(44, 0), () => { b2.run(56, -3.6).run(78, -3.7).run(84, -2, { y: -1 }); });
  course.alt('broken edge on the board', b2.at(30, 0), () => { b2.act('mount', 34, 1, 0).run(56, 3.7).hop(65, 78, { r: 3.7, y1: 0 }).run(90, 1, { y: -1 }); });
  course.alt('fallen middle on foot', b3.at(-8, 0), () => { b3.run(3, -1).hop(6, 13, { r: -1, r1: -1, y1: .6, hold: 'full', hang: true }).run(24, -.6, { y: -1.8 }).hop(27, 34.4, { r: -.6, r1: .8, y: -1.8, y1: -1.2, hold: 'full', hang: true }); s3.run(60, 0, { y: -3 }).run(77, 3, { y: -5.6 }).hop(80, 87, { r: 3.4, y: -5.6, y1: -5.4, hang: true }).run(100, 1, { y: -7 }); }, S);
  course.alt('left of the cave-in and up the high side', b3.at(104.5, 0, -7.6), () => { const c = course.leg(112, y3, -197, 'S'); c.act('mount', 4, 16, 0).run(9, 15.6).run(14, 7, { near: 3 }).run(24, -1, { near: 3 }).run(40, -3.6, { near: 3 }).run(66, -2.6, { y: .4, near: 3 }).run(78, -2.4, { y: 2.2 }); b4.hop(26, 44, { r: -2.4, y: 2.4, y1: .8 }).run(56, -1, { y: -.6 }); }, S);
  course.alt('straight over the cave-in', b3.at(104.5, 0, -7.6), () => { const c = course.leg(98, y3, -197, 'S'); c.act('mount', 4, 2, 0).run(12, -.6, { near: 2 }).hop(23.8, 38, { r: -3.4, r1: -8 }).run(46, -18, { near: 4 }); }, S);
  course.alt('two ways on foot', b4.at(2, 1), () => { b4.run(24, 2.4).hop(27, 34, { r: 2.4, y1: -.6, hold: 'full' }).run(60, 0, { y: -.6 }).hop(72, 79, { r: -1, r1: -3, y: -.6, y1: -4.6 }).run(82, -6.6, { y: -4.6 }).run(99, -6.8, { y: -1.8 }).run(105, 1.6, { y: -1.8 }).run(112, 1.6, { y: -1.8 }); });
  course.alt('high side on the board', b4.at(-8, -5), () => { b4.act('mount', -4, -3, 0).run(10, -2.4, { y: .3 }).run(20, -2.4, { y: 2 }).hop(26, 42, { r: -2.4, y: 2.4, y1: .8 }).run(56, -1, { y: -.6 }); }, S);
  course.alt('high side on foot', b4.at(4, -1), () => { b4.run(20, -2.4, { y: 2 }).hop(26, 36, { r: -2.4, y: 2.4, y1: .8, hold: 'full', dbl: true }).run(42, -2.4, { y: .8, spin: 9 }).run(50, -1, { y: -.6 }); });
  course.alt('short of the widest gap, on the board', b4.at(52, 0, -.6), () => { b4.act('mount', 55, 0, -.6).run(76, -3, { y: -4.6 }).run(82, -7, { y: -4.6 }).run(98, -7, { y: -1.8 }).run(116, 0, { y: -1.8 }); });
}
