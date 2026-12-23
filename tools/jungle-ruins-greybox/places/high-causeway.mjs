// High Causeway. The last rail sets him down on his board, and the old water road carries him home: three broken bridges
// between three jungle hills, each a little lower than the one before. The hills hide what comes next; the bends lie in
// their cuttings. On the board the whole way flows; on foot every part of it can be done as well.
//   Bridge 1  steer: the left side of the floor is gone, then the right side; a lip he flies off; a full gap into the hill
//   Bridge 2  no floor at all, only its two edges: grind one, or ride along it. One of them is broken half-way
//   Bridge 3  the fallen middle: great pieces of it lie one below the other, down to the lower road
//   Bridge 4  two ways side by side, then a long run with the sea ahead and the widest gap of the course
import { C } from '../kit.mjs';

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
  /** The outer corner of a bend, cut off so that he slides round it. */
  const corner = (x, z, yaw, y, w = 13) => course.add({ t: 'wall', p: [x, DEEP, z], s: [w, y - DEEP, 5], yaw, tex: 'solid', color: C.jungle2, nm: 'cut corner' });

  /** A tall gate he rides through. Its beam hangs well above the lens. */
  const arch = (l, f, y, { high = 11.5, w = W + 1.2, whole = true } = {}) => { for (const k of [-1, 1]) l.wall(f - 1.6, f + 1.6, k * w, k * (w + 3), DEEP - l.y, y + high - (whole || k < 0 ? 0 : 2.6), { c: C.wall, nm: 'arch' }); if (whole) l.wall(f - 1.3, f + 1.3, -w - 2.6, w + 2.6, y + high - 2.4, y + high + .4, { c: C.wall2, nm: 'arch beam' }); };

  // ---- bridge 1: z -506 to -395 -------------------------------------------------------------------------------------
  // The rail sets him down in the middle, so both holes reach past the middle: whoever only holds Up falls.
  const b1 = a, strip = 2.75; // heights from y 30 · the middle of the strip beside a hole
  b1.floor(-6, 44, 2 * W, 0, inside); kerb(b1, 8, 46, 0, -1); kerb(b1, 2, 46, 0, 1);
  b1.block(38, 46, 1, 2.2, 0, { c: C.ledge, nm: 'edge' }); b1.block(38, 46, 2.2, W, 0, { nm: 'strip of floor', ...inside }); // the left side gone; the yellow edge can be ground
  b1.ramp(46, 56, 0, -1, WIDE, inside); b1.floor(56, 6, WIDE, -1, inside); // (a slope that ends in a drop would let a walker hang on its lip)
  b1.floor(62, 15, 2 * W, -2.2, inside); kerb(b1, 62, 85, -2.2, -1); // a lip to fly off
  b1.block(77, 85, -1.8, -.6, -2.2, { c: C.ledge, nm: 'edge' }); b1.block(77, 85, -W, -1.8, -2.2, { nm: 'strip of floor', ...inside }); // the right side gone, and the low wall with it
  b1.floor(85, 12, WIDE, -2.2, inside); kerb(b1, 88, 96.9, -2.2, 1, false);
  // the gap: 5.2 wide on the left, a stride more on the right
  b1.block(102.2, 103.4, -W, 0, -4, { nm: 'broken edge', ...inside }); b1.floor(103.4, 10, 2 * W, -4, inside);
  for (const [f, y, w] of [[12, 0, 7], [29, 0, 9], [55, -1, 7], [70, -2.2, 9], [92, -2.6, 7]]) pier(b1, f, y, { w });
  arch(b1, 4, 0); b1.checkpoint(10, 3.2, 0, 'head of the causeway');
  b1.trail(20, 34, { r0: 0, r1: strip, n: 5 }); b1.trail(38, 45, { r0: strip, n: 3 }); b1.trail(63, 74, { r0: 0, r1: -strip, y0: -2.2, n: 4 }); b1.trail(78, 85, { r0: -strip, y0: -2.2, n: 3 }); b1.arc(96, 104, { r0: -1, y0: -2.2, y1: -4, up: 1.4 });
  b1.pit(-8, 104, -26, 26, -11, { floor: false });
  b1.cam(0).cam(14).cam(28).cam(42).cam(56, 0, -.8).cam(70, 0, -2.2).cam(84, 0, -2.2).cam(97, 0, -2.4).cam(110, 0, -4).cam(124, 0, -4.2);
  b1.act('mount', 14, 0, 0).run(34, strip).run(47, strip).run(60, 0, { y: -1 }).run(75, -strip, { y: -2.2 }).run(87, -strip, { y: -2.2 }).hop(97, 119, { r: -1.6, r1: -1, y: -2.2, y1: -4, slack: 1.6 });

  // ---- first hill: the channel bends to the right ---------------------------------------------------------------------
  b1.floor(113.4, 9, 15, -4, inside); b1.ramp(122.4, 140.4, -4, -5.4, 15, inside); b1.floor(140.4, 22.1, 15, -5.4, { h: 2, ...inside });
  for (const s of [-1, 1]) b1.wall(103.2, 107.6, s * 5.7, s * 9.4, DEEP - 30, 6.4 - (s > 0 ? 2.4 : 0), { c: C.wall, nm: 'gate stump' });
  bank(212.5, 250, -396, -300, 35); bank(150, 212.5, -337.5, -300, 33.4); bank(150, 197.5, -393, -352.5, 34.6, C.jungle2); bank(212.4, 230, -393, -372, 37.4, C.jungle2); bank(197.5, 201, -393, -376, 33.8);
  corner(210.6, -339.4, 45, 34);
  const b2 = course.leg(205, 24.6, -345, 'W');
  b2.floor(7.5, 34.5, 15, 0, { h: 2, ...inside }); b2.floor(42, 3, 2 * W, 0, inside); b2.floor(45, 12, 5.8, 0, inside); kerb(b2, 44, 57, 0, -1, false); kerb(b2, 44, 57, 0, 1, false);
  b2.crates(27, 6.2, 'w/ww'); b2.crates(34, -6.2, 'ww'); b2.checkpoint(38, 4.4, 0, 'first hill');
  b1.cam(138, 0, -5.2).cam(155, 0, -5.4, 20);
  b2.cam(20).cam(34).cam(48).cam(57).cam(68, 0, .2).cam(79, 0, -.6).cam(92, 0, -1).cam(110, 0, -1, 20);
  b1.run(140, -1.5, { y: -5.4 }); b2.run(12, -1, { near: 9 }).run(28, -1).run(44, -2.6);

  // ---- bridge 2: only its edges are left -------------------------------------------------------------------------------
  // Each edge begins on the road, 12 m before the hole: whoever presses Grind early has it all the way across. The ground behind is
  // wide, so that all of them end over it.
  b2.block(45, 79, -W, -2.9, 0, { c: C.ledge, nm: 'edge' }); b2.block(45, 65, 2.9, W, 0, { c: C.ledge, nm: 'edge' }); b2.block(70, 79, 2.9, W, 0, { c: C.ledge, nm: 'edge' });
  pier(b2, 52, 0); pier(b2, 68, 0, { w: 2.4, r: -3.4, d: 2.4 }); pier(b2, 84, -1);
  b2.trail(59, 77, { r0: -3.7, y0: .3, n: 6 }); b2.crate(76, 3.7, 0, 'life');
  b2.pit(53, 82, -26, 26, -10, { floor: false });
  b2.act('grind', 88, -3, -1, { on: b2.at(52, -3.2, 0), reach: 4 });

  // ---- second hill: the channel bends to the left ------------------------------------------------------------------------
  b2.floor(79, 38.5, 15, -1, { h: 2, ...inside });
  bank(55, 124, -396, -352.5, 34.6); bank(55, 87.5, -352.5, -300, 35.4, C.jungle2); bank(102.5, 124, -337.5, -300, 34); bank(96, 123.8, -372, -352.4, 37, C.jungle2);
  corner(89.4, -350.6, 45, 34);
  const b3 = course.leg(95, 22.4, -300, 'S');
  b3.floor(-37.5, 7.5, 15, 1.2, { h: 2, ...inside }); b3.ramp(-30, -14, 1.2, 0, 15, inside); b3.floor(-14, 8, 15, 0, { h: 2, ...inside }); b3.floor(-6, 12, 2 * W, 0, inside);
  b3.crates(-10.5, -6.2, 'w/ww'); b3.checkpoint(-9, 4.6, 0, 'second hill');
  b2.run(98, -1, { y: -1 }); b3.run(-33, -1, { y: 1.2, near: 9 }).run(-14, 0);

  // ---- bridge 3: the fallen middle, down and down -------------------------------------------------------------------------
  b3.block(9.4, 20, -6.5, 3, -2.2, { bottom: -5, c: C.floor2, nm: 'fallen piece' }); b3.block(12, 17, -5, 1.4, -5, { bottom: DEEP - 22.4, c: C.temple2, nm: 'rubble', ...inside });
  b3.block(23.8, 35, -2.5, 7, -4.4, { bottom: -7.4, c: C.floor2, nm: 'fallen piece' }); b3.block(26, 32, -1, 5.4, -7.4, { bottom: DEEP - 22.4, c: C.temple2, nm: 'rubble', ...inside });
  b3.floor(39.6, 25.6, 2 * W, -6.6, inside); kerb(b3, 44, 65.2, -6.6, -1); kerb(b3, 42, 65.2, -6.6, 1); pier(b3, 46, -6.6); pier(b3, 63, -6.6, { w: 9 });
  b3.ramp(65.2, 81.2, -6.6, -7.6, WIDE, inside); b3.floor(81.2, 15, WIDE, -7.6, inside); kerb(b3, 82, 95, -7.6, -1); pier(b3, 86, -7.6);
  arch(b3, 56, -6.6, { whole: false }); b3.crates(18, -5.2, 'ww', -2.2); b3.crates(33, 5.6, 'w/ww', -4.4);
  b3.arc(6, 11, { r0: -1, y0: 0, y1: -2.2, up: 1 }); b3.arc(20, 25, { r0: -.5, r1: 1.5, y0: -2.2, y1: -4.4, up: 1 }); b3.arc(35, 41, { r0: 1.5, r1: 0, y0: -4.4, y1: -6.6, up: 1 });
  b3.pit(2, 96, -26, 26, -16.4, { floor: false });
  b3.cam(-22, 0, .7).cam(-8).cam(5).cam(18, 0, -2.2).cam(30, 0, -4.4).cam(44, 0, -6.6).cam(58, 0, -6.6).cam(72, 0, -7).cam(86, 0, -7.6).cam(98, 0, -7.6).cam(112, 0, -7.6, 20);
  b3.act('dismount', -4, 0, 0).run(4.5, -1).hop(6, 11, { r: -1, r1: -1, y1: -2.2 }).run(17, -.5, { y: -2.2 }).hop(20, 26, { r: -.5, r1: 1.5, y: -2.2, y1: -4.4 }).run(32, 1.5, { y: -4.4 }).hop(35, 42, { r: 1.5, r1: .5, y: -4.4, y1: -6.6 });
  // and without getting off
  course.alt('fallen middle on the board', b3.at(-34, 0, 1.2), () => b3.act('mount', -20, 0, .6).run(-2, -1).hop(6, 16, { r: -1, r1: -.6, y1: -2.2 }).hop(20, 31, { r: -.6, r1: .8, y: -2.2, y1: -4.4 }).hop(35, 50, { r: .8, r1: 0, y: -4.4, y1: -6.6 }).run(62, 0, { y: -6.6 }), [0, 0, 1])

  // ---- third hill: a chicane ----------------------------------------------------------------------------------------------
  // the road comes in at x 95 and leaves at x 112
  const y3 = 14.8;
  course.box([87.5, y3 - 2, -204], [103.5, y3, -186], { c: C.floor, nm: 'floor', ...inside }); course.box([87.5, y3 - 2, -186], [119.5, y3, -156], { c: C.floor, nm: 'floor', ...inside }); course.box([103.5, y3 - 2, -156], [119.5, y3, -140], { c: C.floor, nm: 'floor', ...inside });
  bank(60, 87.5, -206, -140, 26); bank(119.5, 150, -206, -140, 25); bank(103.5, 119.5, -206, -186, 24.4, C.jungle2); bank(87.5, 103.5, -156, -140, 25, C.jungle2);
  corner(89.6, -157.6, 135, 24.6); corner(117.4, -184.4, 135, 24.2);
  const b4 = course.leg(112, y3, -140, 'S');
  b3.checkpoint(99, 5, -7.6, 'third hill'); course.leg(95, y3, -170, 'S').crates(0, 5.6, 'w/ww');
  b4.cam(-20, 0, 0, 20).cam(-6).cam(8).cam(22).cam(36).cam(50, 0, -.6).cam(64, 0, -.6).cam(78, 0, -1).cam(92, 0, -1.8).cam(106, 0, -1.8).cam(119, 0, -1.8);
  b3.act('mount', 70, 0, -7).run(94, 0, { y: -7.6 }).run(112, -2, { y: -7.6 }); b4.run(-14, 1, { near: 4 }).run(4, 1.5);

  // ---- bridge 4: two ways, then the widest gap ---------------------------------------------------------------------------------
  b4.floor(0, 8, 2 * W, 0, inside); kerb(b4, 2, 17, 0, 1); kerb(b4, 2, 8, 0, -1, false);
  b4.block(8, 27, .3, WIDE / 2, 0, { nm: 'low side', ...inside }); b4.block(31.8, 46, .3, W, -.6, { nm: 'low side', ...inside });
  b4.ramp(8, 22, 0, 2.4, 4.2, { r: -2.4, c: C.option, nm: 'high side', ...inside }); b4.block(22, 26, -W, -.3, 2.4, { c: C.option, nm: 'high side', ...inside }); b4.block(34, 46, -W, -.3, .8, { bottom: -1.8, c: C.option, nm: 'high side' });
  b4.crates(39, -2.4, 'l/ww', .8); b4.arc(26, 34, { r0: -2.4, y0: 2.4, y1: .8, up: 1.6, n: 4 }); b4.arc(27, 32, { r0: 2.4, y0: 0, y1: -.6, up: 1.2 });
  b4.floor(46, 26, WIDE, -.6, inside); kerb(b4, 48, 62, -.6, -1); kerb(b4, 34, 62, -.6, 1);
  b4.floor(82.5, 21.5, 2 * W, -1.8, inside); b4.floor(104, 16, WIDE, -1.8, inside); kerb(b4, 88, 112, -1.8, 1);
  // Under the gap lies a low road with a wall at its end. The way up is on the left: a board that runs square into a wall bounces to
  // the left. At the top a cut corner turns him back onto the road. Whoever falls short loses his speed, nothing else.
  b4.block(70, 84, -W - 5, W + 1.5, -4.6, { bottom: -6.4, c: C.floor2, nm: 'low road', ...inside }); b4.block(82.6, 84, -W, W + 1.5, -3, { bottom: -4.6, c: C.temple2, nm: 'end of the low road', ...inside });
  b4.ramp(84, 97, -4.6, -1.8, 5, { r: -W - 2.5, nm: 'way up', ...inside }); b4.block(97, 105.9, -W - 5, -W, -1.8, { nm: 'floor', ...inside }); b4.block(70, 105.9, -W - 6.2, -W - 5, -.7, { bottom: -6.5, c: C.temple2, nm: 'outer wall', ...inside });
  corner(121.5, -34, 45, 21.2, 5); b4.checkpoint(108, -3.4, -1.8, 'end of the causeway');
  for (const [f, y, w] of [[5, 0, 7], [24, 0, 9], [40, -.6, 9], [58, -.6, 7], [77, -4.8, 9], [96, -1.8, 7], [112, -1.8, 7]]) pier(b4, f, y, { w });
  arch(b4, 66, -.6, { high: 10.5 }); b4.trail(50, 68, { y0: -.6, n: 5 }); b4.arc(71, 84, { y0: -.6, y1: -1.8, up: 2.2, n: 5 });
  b4.pit(-2, 112, -22, 22, -12, { floor: false });
  b4.run(20, 2.4).hop(27, 48, { r: 2.4, r1: 1.6, y1: -.6 }).run(58, 0, { y: -.6 }).hop(72, 96, { r: 0, y: -.6, y1: -1.8, hold: 'full' }); course.move({ do: 'dismount' }); b4.run(118, 0, { y: -1.8 });
  // the whole causeway on foot, for whoever has lost his board
  course.alt('causeway on foot', a.at(12, 2), () => { b1.run(47, 2.2).run(74, -2.2, { y: -2.2 }).run(92, -1.5, { y: -2.2 }).hop(97, 106, { r: -1.5, r1: -1.5, y: -2.2, y1: -4, hold: 'full' }); });
  course.alt('edge on foot', b2.at(44, 0), () => { b2.run(56, -3.6).run(78, -3.7).run(84, -2, { y: -1 }); });
  course.alt('broken edge on the board', b2.at(30, 0), () => { b2.act('mount', 34, 1, 0).run(56, 3.7).hop(65, 78, { r: 3.7, y1: 0 }).run(90, 1, { y: -1 }); });
  course.alt('two ways on foot', b4.at(2, 1), () => { b4.run(24, 2.4).hop(27, 34, { r: 2.4, y1: -.6, hold: 'full' }).run(60, 0, { y: -.6 }).hop(72, 79, { r: -1, r1: -3, y: -.6, y1: -4.6 }).run(82, -6.6, { y: -4.6 }).run(99, -6.8, { y: -1.8 }).run(110, 0, { y: -1.8 }); });
  course.alt('high side on the board', b4.at(-8, -1), () => { b4.act('mount', -4, -1.5, 0).run(10, -2.4, { y: .3 }).run(20, -2.4, { y: 2 }).hop(26, 42, { r: -2.4, y: 2.4, y1: .8 }).run(56, -1, { y: -.6 }); });
  course.alt('high side on foot', b4.at(4, -1), () => { b4.run(20, -2.4, { y: 2 }).hop(26, 36, { r: -2.4, y: 2.4, y1: .8, hold: 'full', dbl: true }).run(42, -2.4, { y: .8, spin: 9 }).run(50, -1, { y: -.6 }); });
  course.alt('short of the widest gap, on the board', b4.at(52, 0, -.6), () => { b4.act('mount', 55, 0, -.6).run(76, -3, { y: -4.6 }).run(82, -7, { y: -4.6 }).run(98, -7, { y: -1.8 }).run(116, 0, { y: -1.8 }); });
}
