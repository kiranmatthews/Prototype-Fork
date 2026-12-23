// 8 SUNKEN PLAZA — down, across, and there it is. Off the last rail along a causeway to a quiet rim, down into a huge square well, over
// three diamonds point to point, up again and south between broken columns: there the road has fallen, and crates throw him across. A low
// road beside the water under the great wall hides the temple; round its corner it stands whole, straight ahead, behind two square Cs.
import { C, SHOT } from '../kit.mjs';

/** The well from a little higher: the black pit and its three diamonds lie before him like a drawing. */
const WELL = { ...SHOT.climb, dist: 16.5, tilt: 21, aim: 2.2, fov: 59, feather: 5 };
/** Up the temple's axis: the whole temple, and still enough of the floor to read the holes. */
const AXIS = { ...SHOT.tall, dist: 18, tilt: -6, aim: 7.8, fov: 66, feather: 5 };

export function build(course, a) {
  // a: south from (-24, 0, -930). f = metres south of there, r = metres WEST of x -24.
  const D = { bottom: -16 }, one = { ...D, c: C.floor2, nm: 'ring' }, two = { ...D, c: C.floor, nm: 'ring' }, low = { bottom: -14, c: C.wall, nm: 'low wall' };

  // ---- the causeway: 35 m of clear floor for the board, then the north rim ------------------------------------------------
  a.block(-11.9, 25, -12.4, 12.4, 0, { bottom: -14, nm: 'causeway' }); a.block(25, 33, -36, 31.7, 0, { ...D, nm: 'north rim' });
  a.block(-9, 1, 10, 12.3, 1.5, low); a.block(5, 17, 10, 12.3, 2.6, low); a.block(-5, 9, -12.3, -10, 2.1, low); a.block(13, 21, -12.3, -10, 1.3, low);
  a.checkpoint(21, -3.4, 0, 'north rim'); a.crates(29.6, 7.4, 'w/ww', 0); a.trail(9, 29, { n: 6 });

  // ---- the well: three rings down on the north side ------------------------------------------------------------------------
  a.block(33, 38.4, -36, 31.7, -2.2, one); a.block(38.4, 59, 26.3, 31.7, -2.2, one); a.block(38.4, 59, -36, -26.3, -2.2, one);
  a.block(38.4, 43.8, -26.3, 26.3, -4.4, two); a.block(43.8, 59, 20.9, 26.3, -4.4, two); a.block(43.8, 59, -26.3, -20.9, -4.4, two);
  a.block(43.8, 49.6, -20.9, 20.9, -6.6, one); a.block(49.6, 59, 15.5, 20.9, -6.6, one); a.block(49.6, 59, -20.9, -15.5, -6.6, one);
  // three diamonds, tip to tip: level, up to the big one, down again, and level to the far side
  const gem = (tip, y, w) => { const half = w * Math.SQRT1_2, f = tip + half; course.add({ t: 'platform', p: a.at(f, 0, (y - 16) / 2), s: [w, y + 16, w], yaw: 45, tex: 'solid', color: C.ledge, nm: 'diamond' }); return { f, far: f + half, y }; };
  const g1 = gem(52.6, -6.6, 3.6), g2 = gem(g1.far + 3.3, -5.8, 5.4), g3 = gem(g2.far + 3.5, -6.6, 3.6), S = g3.far + 3.3; // S: the lip on the south side
  // three rings up on the south side. The ways round are cut through on both sides
  a.block(S, 86, -20.9, 20.9, -6.6, one); a.block(70, S, 15.5, 20.9, -6.6, one); a.block(70, S, -20.9, -15.5, -6.6, one);
  for (const s of [-1, 1]) a.block(86, 91, s * 8.2, s * 26.3, -4.4, two); a.block(70, 86, 20.9, 26.3, -4.4, two); a.block(70, 86, -26.3, -20.9, -4.4, two);
  a.block(91, 96, -36, -8.2, -2.2, one); a.block(91, 96, 8.2, 31.7, -2.2, one); a.block(70, 91, 26.3, 31.7, -2.2, one); a.block(70, 91, -36, -26.3, -2.2, one);
  a.block(96, 101, -36, 31.7, 0, { ...D, nm: 'south rim' });
  // two cheeks make a grand stair of the middle, with yellow treads: up there it goes on. One fruit a step beats the time: hop, hop, hop
  a.block(86, 91, -8.2, 8.2, -4.4, { ...D, c: C.ledge, nm: 'tread' }); a.block(91, 96, -8.2, 8.2, -2.2, { ...D, c: C.ledge, nm: 'tread' });
  for (const s of [-1, 1]) a.block(85.7, 96, s * 6.6, s * 9.8, 0, { ...D, nm: 'stair cheek' }); for (const [f, y] of [[88.6, -4.4], [93.6, -2.2], [98.6, 0]]) a.fruit(f, 0, y);
  course.pit(-56, 12, -887, -845, -11.4, { c: C.pit, nm: 'the well' });
  a.wall(22, 54, 31.7, 36, -16, 9.2, { nm: 'west wall' }); a.wall(54, 75, 32.2, 36, -16, 8, { c: C.wall2, nm: 'west wall' }); a.wall(75, 104, 31.7, 36, -16, 10.4, { nm: 'west wall' });
  a.wall(101, 104.4, 9, 31.7, -16, 10.2, { c: C.wall2, nm: 'south wall' }); a.wall(101, 104.4, -36, -9, -16, 8.6, { c: C.wall2, nm: 'south wall' });
  // what the arms of the rings keep: crates behind a moa on two of them, the bonus pad on the lowest, a little fruit
  a.crates(56.4, 23.6, 'w/ww', -4.4); a.enemy('moa', 51.4, 23.6, -4.4, { range: 1.6, speed: 2, nm: 'moa one' }); a.trail(50, 57.6, { r0: -18.2, y0: -6.6, n: 4 });
  const pad = a.at(75, 18.2, -6.6), back = a.at(83.6, 10, -6.6); course.add({ t: 'bonusplatform', p: [pad[0], pad[1] + .05, pad[2]], to: [back[0], back[1] + .05, back[2]], nm: 'Bonus pad' });
  a.crates(72.6, -23.6, 'ww/ww', -4.4); a.enemy('moa', 78, -23.6, -4.4, { range: 1.6, speed: 2.2, nm: 'moa two' });
  a.crate(g2.f, -2.4, g2.y);

  // ---- the broken colonnade: the road between the columns has fallen; stumps with crates are left. One tap at the lip, then he
  // only holds Up: every crate throws him on to the next. Without crates the stumps are plain stepping stones ------------------
  const road = { bottom: -14, nm: 'colonnade' };
  /** A stump `w` wide with a row of crates on it, or `deep` rows one behind the other, in line with `at`; their lids stand at `lid`. */
  const stump = (f, r, lid, w, row, deep = 1, at = r) => { a.pillar(f, r, lid - 1.152, w, { bottom: -14, c: C.ledge, nm: 'stump' }); a.crates(f - (deep - 1) * .576, at, row, lid - 1.152, { deep }); };
  const column = (f, r, y, c = C.wall) => y < 7 ? a.pillar(f, r, y, 2.6, { bottom: -14, c, nm: 'broken column' }) : a.wall(f - 1.3, f + 1.3, r - 1.3, r + 1.3, -14, y, { c, nm: 'column' });
  a.block(101, 112, -9, 9, 0, road); a.checkpoint(105.4, 3.6, 0, 'south rim');
  stump(116.7, -.5, 0, 3, 'w', 2, 0); stump(122.45, .5, 0, 3, 'w', 2, 0); stump(128.2, -.5, 0, 3, 'w', 2, 0); for (const f of [119.6, 125.3, 130.9]) a.fruit(f, 0, 2.5); // so high that only a bounce brings him there
  // a walled court to land in: the road steps aside to the left; a moa keeps the crates on the right
  a.block(132.4, 148.4, -20, 9, 0, road); a.enemy('moa', 141, 1.6, 0, { range: 3.4, speed: 2.4, nm: 'moa three' }); a.crates(144.8, 5.4, 'w/ww/www', 0); a.checkpoint(143.4, -7.4, 0, 'walled court'); a.wall(131.2, 152, -24.4, -20, -14, 8.8, { c: C.wall2, nm: 'court wall' });
  // the same again, turned: left, right, and up. Here he has to steer from crate to crate: the fruit draws every bounce
  stump(153.2, -10.9, .7, 3.6, 'ww'); stump(158.4, -13.1, 1.4, 3.6, 'ww'); stump(163.6, -10.9, 2.1, 3.6, 'ww');
  a.arc(153.2, 158.4, { r0: -10.9, r1: -13.1, y0: .7, y1: 1.4, up: 2.5 }); a.arc(158.4, 163.6, { r0: -13.1, r1: -10.9, y0: 1.4, y1: 2.1, up: 2.5 });
  // down into the yard before the low road. The yellow step lies only 1 m under the lip, on a dark foot that stands well back: so he sees the hole
  a.block(167.2, 174, -20, -6, 2.1, road);
  a.block(178, 181.4, -20, -2, 1.1, { h: .8, c: C.ledge, nm: 'step to the yard' }); a.block(178.8, 181.3, -19.9, -2.1, .9, { bottom: -14, c: C.pit, nm: 'foot of the step' });
  a.block(181.4, 184.4, -20, -2, -.3, { bottom: -14, c: C.floor2, nm: 'step to the yard' }); a.block(184.4, 188, -20, -2, -1.6, road); a.arc(174, 178, { r0: -12, y0: 2.1, y1: 1.1 });
  for (const [f, r, y, c] of [[108, -7.4, 8], [115.4, -7.4, 8], [122.8, -7.4, 8], [108, 10.4, 9.2], [123, 7.6, -3], [155, -20, 9.6], [163, -20, 10.4], [155, -4, 10], [163.6, -4, 4.6]]) column(f, r, y, c);
  a.pillar(116.2, 7.2, 2.1, 3.6, { bottom: -14, c: C.option, nm: 'broken column' }); a.crates(117.2, 8.2, 'w/w', 2.1); // beside the lip, one hop up: for whoever looks right
  a.wall(106.7, 124.1, -9, -5.8, 8, 9.7, { c: C.wall2, nm: 'architrave' });

  // ---- the low road under the great wall. The canal beside it is ankle deep, and so are the two channels that cut the road:
  // up over the first onto a higher piece, down over the second. A miss is a wet foot ------------------------------------------
  const b = a.from(196, -12, -3.6, 'left'), lane = { bottom: -10, nm: 'low road' }; // east from (-12, -3.6, -734)
  b.block(-10, 21.6, -8, 4.5, 0, lane); b.block(24.8, 45, -8, 4.5, 1.2, lane); b.block(49.3, 84, -8, 4.5, 0, lane);
  b.block(-10, 84, -7.9, 10.7, -1.2, { bottom: -9.8, c: C.shallow, nm: 'canal' });
  b.wall(8, 27, -11, -8, -10, 11.9, { nm: 'cloister wall' }); b.wall(27, 58, -10.8, -8, -10, 10.2, { nm: 'cloister wall' }); b.wall(8, 12, -26, -11, -10, 13.2, { nm: 'cloister corner' });
  b.wall(84, 92, -7.8, 10.6, -10, 8.4, { c: C.wall2, nm: 'east wall' }); b.wall(-16, -10, -20, 10.6, -10, 11.9, { c: C.wall2, nm: 'west end' });
  for (const f of [36, 46.8, 55.2]) b.wall(f, f + 2.6, -8, -6.4, -1.4, 8.4, { c: C.wall2, nm: 'buttress' });
  // the foot of the great wall: a tall plinth out of the water, and flat piers up the wall
  b.wall(-16, 92, 10.6, 17.1, -10, 8.5, { c: C.temple, nm: 'foot of the great wall' }); for (const [f, y] of [[0, 26], [15, 29], [33, 27], [51, 25], [77, 28]]) b.wall(f - 2.4, f + 2.4, 13, 17.1, 7, y, { c: C.temple, nm: 'pier' });
  // the colonnade's own gate, walled up: straight ahead when he lands, so he looks left along the water
  b.wall(-4.6, 4.6, 10.1, 12, -1.4, 8.3, { c: C.wall2, nm: 'gate frame' }); b.panel(0, 10.1, 6.2, 7.6, 4.8, { turn: -90, c: C.wall, nm: 'walled-up gate' });
  // crates in the water: four before the gate, where he learns that he can wade, more under the high piece for whoever looks over its kerb.
  // The channels come out of the cloister wall through dark culverts
  b.crates(-2.7, 8.2, 'ww/ww', -1.2); b.crates(33.4, 8, 'w/ww', -1.2); b.crate(37.6, 8, -1.2, 'multihit');
  for (const f of [23.2, 47.1]) b.panel(f, -8, .8, 2.2, 1.8, { turn: 90, c: C.pit, nm: 'culvert' });
  b.trail(-2.5, 6.5, { r0: -5, r1: 0, n: 4 }); b.arc(21.6, 24.8, { y1: 1.2, up: 1.1, n: 3 }); b.arc(45, 49.3, { y0: 1.2, y1: 0, up: 1.2, n: 3 }); b.trail(28, 42, { r0: 4.4, y0: 1.2, n: 5 }); b.trail(52, 62, { r0: 4.4, n: 4 }); // fruit on the kerb: a lip to grind
  b.crates(79.6, 1.4, 'w/ww', 0); b.checkpoint(60, -3.4, 0, 'under the wall');

  // ---- up a broad ramp onto the temple's axis: two square Cs, the first open towards him, the second away from him: a short jump
  // off the end of a tongue, then a long one onto the next. The long one is 5.4 m and wants a late or a held jump: he sees it from
  // the ramp on, has a clear run at it, and lands on 7 m of empty floor ----------------------------------------------------------
  const c = b.from(72, 0, 3.6, 'left'), way = { bottom: -14, nm: 'axis' }; // north from (60, 0, -734)
  /** A slab on a dark foot, so that the holes between them read as black shapes. The foot stands well back: nobody who falls short finds a second lip under the slab. */
  const slab = (f0, f1, w, back = .8) => { c.block(f0, f1, -w, w, 0, { bottom: -1.3, nm: 'axis' }); c.block(f0 + .8, f1 - back, .8 - w, w - .8, -1.3, { bottom: -14, c: C.pit, nm: 'axis foot', t: 'wall' }); };
  c.ramp(8, 18, -3.6, 0, 16, { nm: 'ramp to the axis' }); c.block(8, 18, -8, 8, -3.7, { bottom: -14, c: C.floor2, nm: 'under the ramp' });
  slab(18, 23.4, 14); slab(23.4, 32.4, 3.6); slab(35.6, 41.2, 14); slab(46.6, 53.4, 3.6); slab(53.4, 56, 14, 0);
  for (const s of [-1, 1]) { c.block(24.2, 32.4, s * 9.2, s * 13.9, 2.2, { ...way, c: C.option, nm: 'plinth' }); c.block(45.6, 53.2, s * 9.2, s * 13.9, 4.6, { ...way, c: C.temple, nm: 'tall plinth' }); }
  c.enemy('moa', 28, 0, 0, { range: 2.1, speed: 2.4, nm: 'moa four' }); c.crates(28.4, -11.5, 'w/ww', 2.2); c.trail(26, 31, { r0: 11.5, y0: 2.2, n: 3 }); c.trail(9.5, 21, { y0: -3.1, y1: .2, n: 4 });

  // ---- how he sees it: the well from above, the axis with the whole temple ------------------------------------------------------
  a.view(27, 98, -42, 38, -20, 7, WELL); c.view(3, 60, -20, 20, -12, 14, AXIS);
  for (const [f, y] of [[-10, 0], [-4, 0], [2, 0], [8, 0], [14, 0], [20, 0], [26, 0], [32, 0], [37, -2.2], [42, -4.4], [47, -6.6], [g1.f, g1.y], [g2.f, g2.y], [g3.f, g3.y], [83, -6.6], [88.4, -4.4], [93.4, -2.2], [98.4, 0], [104, 0], [110, 0], [116, 0], [122, 0]]) a.cam(f, 0, y);
  for (const [f, r] of [[128, -.4], [133, -3.2], [137.4, -7.4], [141.6, -10.8], [146.4, -12]]) a.cam(f, r); for (const [f, y] of [[152, .4], [158, 1.2], [163, 2], [169, 2.1], [174, 2.1], [180, 1.1], [183, -.3], [186.4, -1.6]]) a.cam(f, -12, y);
  a.cam(190, -12, -3.6); a.cam(195.6, -12.4, -3.6, 8); b.cam(5); for (let f = 11; f <= 64; f += 6) b.cam(f, 0, f > 24 && f < 46 ? 1.2 : 0); b.cam(67.6); b.cam(72, 0, 0, 8); for (const [f, y] of [[5, -3.6], [10, -2.9], [15, -1.1], [20, 0], [26, 0], [32, 0], [38, 0], [44, 0], [50, 0], [55, 0]]) c.cam(f, 0, y);

  // ---- the scripted player -----------------------------------------------------------------------------------------------------
  a.run(24, 0).run(31, 0).run(36, 0, { y: -2.2 }).run(41, 0, { y: -4.4 }).run(46, 0, { y: -6.6 });
  a.hop(49.6, g1.f - .4, { y: g1.y }).hop(g1.far, g2.f - 1, { y: g1.y, y1: g2.y }).hop(g2.far, g3.f - .4, { y: g2.y, y1: g3.y }).hop(g3.far, S + 1.8, { y: g3.y });
  a.hop(85.4, 88.2, { y: -6.6, y1: -4.4, hang: true }).hop(90.4, 93.2, { y: -4.4, y1: -2.2, hang: true }).hop(95.4, 98.4, { y: -2.2, y1: 0, hang: true }).run(107, 0);
  // the first row in one go: a tap at the lip, then only Up
  a.hop(112, 134.4, { hold: 'tap' });
  a.run(136.6, -3).run(142, -9.4).run(145.4, -11.4).hop(148.4, 153.2, { r: -11, r1: -11.5, y1: -.45 }).hop(154.8, 158.4, { r: -11.9, r1: -12.5, y: -.45, y1: .25 }).hop(160, 163.6, { r: -12.1, r1: -11.5, y: .25, y1: .95 }).hop(165.2, 170.2, { r: -11.6, y: .95, y1: 2.1, hang: true });
  a.hop(174, 179.4, { r: -12, y: 2.1, y1: 1.1, hold: 'tap' }).run(187, -12, { y: -1.6 }).run(192, -12, { y: -3.6 }); b.run(8, 0).run(17, 0).hop(21.6, 26.8, { y1: 1.2 }).run(40, 0, { y: 1.2 }).hop(45, 51.6, { y: 1.2, y1: 0 }).run(66, 0);
  c.run(6, 0, { y: -3.6 }).run(20, 0).act('hit', 28, 0, 0).hop(32.4, 37).hop(41.2, 48.2).run(54.6, 0);

  // ---- side ways, and the ways back ----------------------------------------------------------------------------------------------
  const south = [0, 0, 1], east = [1, 0, 0];
  course.alt('north-west arm', a.at(36, 0, -2.2), () => { a.run(36, 20, { y: -2.2 }).run(41, 23.6, { y: -4.4 }).act('hit', 51.4, 23.6, -4.4).act('hit', 56.4, 23.6, -4.4).run(41.6, 23.6, { y: -4.4 }).run(41.4, 8, { y: -4.4 }).run(47, 4, { y: -6.6 }); }, south);
  course.alt('north-east arm', a.at(46, 0, -6.6), () => { a.run(47, -18, { y: -6.6 }).run(57, -18.2, { y: -6.6 }).run(47, -18, { y: -6.6 }).run(47, -4, { y: -6.6 }); }, south);
  course.alt('south-east arm', a.at(83.4, 0, -6.6), () => { a.run(83.4, -13, { y: -6.6 }).hop(85.4, 88.4, { r: -14, y: -6.6, y1: -4.4, hang: true }).run(88.4, -23.6, { y: -4.4 }).act('hit', 78, -23.6, -4.4).act('hit', 72.6, -23.6, -4.4).run(88, -23.6, { y: -4.4 }).run(88, -14, { y: -4.4 }).run(83.4, -11, { y: -6.6 }).run(83.4, -2, { y: -6.6 }); }, south);
  course.alt('to the bonus pad', a.at(83.4, 0, -6.6), () => { a.run(83.6, 18, { y: -6.6 }).run(78, 18.2, { y: -6.6 }).run(83.8, 17.6, { y: -6.6 }).run(83.6, 6, { y: -6.6 }); }, south);
  course.alt('back up to the north rim', a.at(46, 6, -6.6), () => { a.hop(43.9, 41.4, { r: 6, y: -6.6, y1: -4.4, hang: true }).hop(38.5, 36, { r: 6, y: -4.4, y1: -2.2, hang: true }).hop(33.1, 30.6, { r: 4, y: -2.2, y1: 0, hang: true }); }, south);
  course.alt('broken column', a.at(107, 4, 0), () => { a.hop(112, 115.6, { r: 6.2, r1: 6.6, y1: 2.1 }).act('hit', 117.2, 8.2, 2.1).hop(114.5, 109.8, { r: 6.8, r1: 4, y: 2.1, y1: 0 }); }, south);
  course.alt('court crates', a.at(134.4, 0, 0), () => { a.act('hit', 141, 1.6, 0).act('hit', 144.8, 5.4, 0).run(141, -5); }, south);
  course.alt('crates at the gate', b.at(-3, 0, 0), () => { b.run(-3.6, 6.2, { y: -1.2 }).act('hit', -2.7, 8.2, -1.2).run(3, 6.4, { y: -1.2 }).hop(4.4, 6, { r: 5.6, r1: 1.6, y: -1.2, y1: 0 }); }, east);
  course.alt('crates in the canal', b.at(16, 0, 0), () => { b.run(19, 7.4, { y: -1.2 }).act('hit', 33.4, 8, -1.2).act('hit', 37.6, 8, -1.2).hop(39.4, 40.4, { r: 5.8, r1: 2, y: -1.2, y1: 1.2, hang: true }); }, east);
  course.alt('out of the canal', b.at(12, 9, -1.2), () => { b.hop(13.6, 15, { r: 5.6, r1: 1.6, y: -1.2, y1: 0 }); }, east);
  course.alt('out of the first channel', b.at(23.2, 0, -1.2), () => { b.hop(24, 26.6, { y: -1.2, y1: 1.2, hang: true }); }, east);
  course.alt('over the plinth', c.at(20, -4, 0), () => { c.run(21, -10).hop(23.6, 26.4, { r: -11.5, y: 0, y1: 2.2, hang: true }).run(31, -11.5, { y: 2.2, spin: 9 }).hop(32.4, 37.4, { r: -11.5, y: 2.2, y1: 0 }).run(38, 0); }, [0, 0, -1]);
}
