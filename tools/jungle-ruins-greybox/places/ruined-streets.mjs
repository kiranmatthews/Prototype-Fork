// 4 RUINED STREETS — turn the corner. The first rail throws him into a dead town. Its streets are plain and quick, and every
// corner of them is a hole of its own: cut across it, land on it and turn, stop on a kerb. The crushers begin here, always in a
// doorway. A second way runs over the roofs.
import { C } from '../kit.mjs';

export function build(course, a) {
  const deep = { bottom: -20 }, low = -12; // floors and houses stand in the dark under the town
  const house = (x0, x1, z0, z1, y, c = C.wall, nm = 'house', from = low) => course.box([x0, from, z0], [x1, y, z1], { t: 'wall', c, nm }); // out of reach: only stops him
  const crown = (x0, x1, z0, z1, y0, y1, c = C.jungle) => course.box([x0, y0, z0], [x1, y1, z1], { t: 'wall', c, nm: 'tree on a roof' });
  /** A roof he can walk on: a house with a pale green top. */
  const roof = (leg, f0, f1, r0, r1, y) => { leg.block(f0, f1, r0, r1, y - 1.1, { ...deep, c: C.wall, nm: 'house' }); leg.block(f0 - .1, f1 + .1, r0 - .1, r1 + .1, y, { h: 1.1, c: C.option, nm: 'roof walk' }); };

  // ---- first street, east: he swings up out of the gully on his board and rolls out. The south side lies open to the jungle -----
  a.block(-4, 47, -7, 7.4, 0, { ...deep, nm: 'first street' }); a.trail(6, 14, { n: 2 }); a.crates(44.2, .6, 'ww/www');
  // a long low wall beside the open side, with floor all round it: still on his board he can jump onto its edge and grind it for the fruit
  a.block(16, 35, 4.4, 5.8, 1.1, { ...deep, c: C.floor2, nm: 'low wall' }); a.trail(19.5, 33, { r0: 5.1, y0: 1.1, n: 5 });
  a.block(-3.4, 6, 7.5, 9.6, 3.6, { ...deep, c: C.floor2, nm: 'broken wall' }); a.block(40.4, 48, 7.5, 9.6, 2.4, { ...deep, c: C.floor2, nm: 'broken wall' });

  // ---- second street, north: the temple stands over the roofs. The first moa, a step up, the first corner ------------------
  const s2 = a.from(42, 0, 0, 'left'); // north, from (112, 8, -535)
  s2.block(7, 21, -5, 5, 0, { ...deep, nm: 'second street' }); s2.enemy('moa', 13.4, 0, 0, { range: 2.6, speed: 1.5, nm: 'first moa' });
  s2.block(21, 33.2, -5, 5, 2.2, { ...deep, c: C.ledge, nm: 'upper street' }); s2.checkpoint(25.4, 2.6, 2.2, 'upper street'); s2.crates(30, 4.2, 'w/w', 2.2);

  // the corner square is gone: hugging the inside it is a short hop, further out a long one
  const s3 = s2.from(40, 0, 0, 'left'); // west, from (112, 8, -575)
  s2.arc(33.2, 37.6, { r0: -4, r1: -8.4, y0: 2.2, y1: 1, n: 3 });
  s3.block(6.8, 27, -5, 5, 1, { ...deep, nm: 'third street' }); s3.trail(12, 25, { y0: 1, n: 3 }); s3.crates(19.4, 3.8, 'w/ww', 1);

  // ---- third street, west: the town's inner gate on its podium, one slow crusher in it. Room to wait before it; behind it a terrace,
  // a metre lower and long enough to stand clear of the block and look over the market -----------------------------------------------
  s3.block(27, 30, -5, 5, 2.1, { ...deep, c: C.ledge, nm: 'gate stair' }); s3.block(30, 38.4, -5, 5, 3.2, { ...deep, c: C.ledge, nm: 'gate podium' }); s3.block(38.4, 44, -5, 5, 2.2, { ...deep, c: C.ledge, nm: 'gate terrace' });
  s3.wall(33.8, 38.2, -13, -3.5, -20, 17, { c: C.wall2, nm: 'gate tower' }); s3.wall(33.8, 38.2, 3.5, 13, -20, 17, { c: C.wall2, nm: 'gate tower' }); s3.wall(34, 38, -3.5, 3.5, 10.9, 14.4, { c: C.wall2, nm: 'gate lintel' });
  s3.crusher(36, 0, 3.2, { w: 6.8, d: 2.6, h: 2.05, cycle: 4.6, nm: 'gate crusher' });

  // ---- the market, a sunken square. Down among the stalls with a moa, or over the gallery on the right --------------------------
  s3.block(44, 69, -8, 8, .2, { ...deep, c: C.floor2, nm: 'market' }); s3.enemy('moa', 57.5, -2.8, .2, { range: 2.8, speed: 1.6, nm: 'market moa' });
  s3.block(46.8, 53, 2.6, 8, 3.6, { bottom: -1, c: C.option, nm: 'gallery' }); s3.block(57.2, 64, 2.6, 8, 4.6, { bottom: -1, c: C.option, nm: 'gallery' });
  s3.arc(44, 46.8, { r0: 3.4, y0: 2.2, y1: 3.6, n: 2 }); s3.arc(53, 57.2, { r0: 4.4, y0: 3.6, y1: 4.6 }); s3.arc(64, 69, { r0: 4, r1: 3, y0: 4.6, y1: 1 }); s3.crates(61.8, 5.6, 'wqw', 4.6);
  s3.crates(50, -6.2, 'w/ww', .2); s3.crates(66.4, -5.4, 'www', .2); s3.trail(50, 65, { r0: -.6, y0: .2, n: 3 });
  s3.block(69, 84.5, -5, 5, 1, { ...deep, nm: 'third street' }); s3.checkpoint(75.4, 2.8, 1, 'crossroads'); s3.arc(84.5, 87.5, { y0: 1, y1: 0, n: 2 });

  // ---- the crossroads: an island with a moa. In from the east, out to the north; crates on the south arm, a net on the west -----
  const s4 = s3.from(92, 0, 0, 'right'); // north, from (20, 8, -575)
  s4.block(-4.5, 4.5, -4.5, 4.5, 0, { ...deep, c: C.ledge, nm: 'island' }); s4.enemy('moa', 0, -2, 0, { walk: 'along', range: 2.3, speed: 1.5, nm: 'island moa' });
  s4.block(-16, -7.5, -5, 5, 0, { ...deep, nm: 'south arm' }); s4.crates(-12, 0, 'ww/www');
  s4.block(-5, 3, -17, -7.5, 0, { ...deep, nm: 'west arm' });

  // ---- fourth street, north: its floors have fallen. Drop, haul up, leap. (The hole at the foot of the drop lies hidden behind the lip:
  // it is so narrow that he who only runs on still catches the far edge.) ------------------------------------------------------------------
  s4.arc(4.5, 7.5, { r0: 1.2, y0: 0, y1: 1, n: 2 }); s4.block(7.5, 13.9, -5, 5, 1, { ...deep, nm: 'fourth street' });
  s4.block(16.1, 23.5, -12, 5, -1.6, { ...deep, c: C.floor2, nm: 'fallen floor' }); s4.block(26.1, 32.9, -5, 5, 2.2, { ...deep, c: C.ledge, nm: 'fallen floor' }); s4.block(37.1, 43.5, -12, 5, 1.6, { ...deep, nm: 'fallen floor' });
  s4.checkpoint(39, 3.4, 1.6, 'end of the fourth street'); s4.arc(13.9, 16.5, { y0: 1, y1: -1.6, up: 1.2, n: 2 }); s4.arc(32.9, 37.1, { y0: 2.2, y1: 1.6 });
  // the street ends at a wall: all that is left is a kerb along its foot
  s4.block(47.1, 49.9, -5, 10, 1.6, { ...deep, c: C.ledge, nm: 'kerb' }); s4.arc(43.5, 47.1, { y0: 1.6, n: 2 });

  // ---- the alley, east: a stair down through two doorways with crushers in turn, an open yard between them to wait in --------------
  // (each floor behind a crusher lies lower, so that the block hanging there never stands between him and the camera)
  const s5 = s4.from(46.7, 0, 1.6, 'right'); // east, from (20, 9.6, -621.7)
  s5.block(10, 12.7, -3.8, 3.8, 0, { ...deep, nm: 'alley' }); s5.block(12.7, 25, -3.8, 3.8, -1, { ...deep, c: C.floor2, nm: 'alley' });
  s5.block(14.2, 18.8, -15.3, -3.8, -1, { ...deep, c: C.floor2, nm: 'yard' }); s5.crates(16.5, -13.6, 'www', -1);
  for (const [f, y, r, phase, n] of [[11.2, 0, -1.2, 0, 1], [22.5, -1, 1.2, 2.1, 2]]) { // the first doorway on the left, the second on the right
    s5.block(f - 1.4, f + 1.4, ...(r < 0 ? [1.4, 3.9] : [-3.9, -1.4]), y + 7.8, { ...deep, c: C.wall2, nm: 'doorway' });
    s5.block(f - 1.3, f + 1.3, -3.8, 3.8, y + 10.4, { bottom: y + 7.7, c: C.option, nm: 'lintel, a bridge between the roofs', edgeGrinding: false });
    s5.crusher(f, r, y, { w: 5, d: 2.2, h: 2.05, cycle: 4.2, phase, nm: `alley crusher ${n}` });
  }

  // ---- last street, north, straight at the great wall: a slab in a slot under a crusher --------------------------------------------
  const s6 = s5.from(30, 0, -1.2, 'left'); // north, from (50, 8.4, -621.7)
  s6.block(-3.8, 12.8, -5, 5, 0, { ...deep, nm: 'last street' }); s6.checkpoint(6.6, 2.8, 0, 'last street');
  s6.block(15.4, 19.9, -2.7, 2.7, 1.4, { ...deep, c: C.ledge, nm: 'gate slab' }); s6.crusher(17.65, 0, 1.4, { w: 5.2, d: 4.3, h: 2.2, cycle: 4.8, nm: 'last crusher' });
  s6.wall(15, 20.3, -5.1, -2.8, -20, 20, { c: C.wall2, nm: 'last gate' }); s6.wall(15, 20.3, 2.8, 5.1, -20, 20, { c: C.wall2, nm: 'last gate' }); s6.wall(15.2, 20.1, -2.8, 2.8, 9.1, 19.8, { c: C.wall2, nm: 'last lintel' });
  s6.block(22.4, 33.3, -5, 5, -.4, { ...deep, c: C.floor2, nm: 'last street' }); // near, because the slab hides the hole behind it: who only runs on catches the edge

  // ---- the roof walk: up from the west arm by a net and two hauls, over the roofs of the fourth street, down to the last one -----------
  s4.block(3, 6.5, -17, -5, 5, { ...deep, c: C.option, nm: 'first ledge' }); s4.net(3, -12, 5, { len: 4.9 });
  s4.block(6.5, 10, -17, -5, 8.4, { ...deep, c: C.option, nm: 'second ledge' });
  roof(s4, 10, 18.4, -12, -5, 12); roof(s4, 22.6, 38.6, -12, -5, 13.2); roof(s4, 42, 49.9, -12, -5, 12); roof(s4, 49.9, 62, -12, 2.4, 12);
  s4.arc(18.4, 22.6, { r0: -8.5, y0: 12, y1: 13.2 }); s4.trail(27, 35, { r0: -8.5, y0: 13.2, n: 2 }); s4.arc(38.6, 42, { r0: -8.5, y0: 13.2, y1: 12, n: 2 }); s4.crates(59.4, -8.6, 'www', 12);
  // a trench between two roofs: a jump across, or a walk along the narrow roof over the kerb. Who falls in hops out again
  roof(s4, 49.9, 51.1, 2.4, 6.8, 12); s4.block(51.1, 62, 2.4, 6.8, 9.7, { ...deep, c: C.wall2, nm: 'trench' }); roof(s4, 49.9, 62, 6.8, 14.2, 12);
  // over the yard to the last roof, and off its open side down into the last street. A chimney stands where a hole lies below
  roof(s4, 49.9, 62, 18.8, 25, 10.6); s4.block(58.8, 61.9, 21.6, 24.8, 12.8, { bottom: 10.5, c: C.wall2, nm: 'chimney' }); s4.arc(54.2, 54.2, { r0: 23.6, r1: 28.4, y0: 10.6, y1: 9 });
  // the roofs on the other side of the street: over a lintel to a life, and back over the other lintel
  roof(s4, 5, 42.9, 5, 12.4, 12); roof(s4, 34.6, 42.9, 12.6, 23.6, 12); s4.crates(27, 7.4, 'wlw', 12);

  // ---- the houses. Inner blocks low, outer blocks thick; the roofs open where the temple and the great wall shall be seen -----------------
  house(66.6, 84, -542.1, -570, 21, C.wall2); house(84, 96, -540.1, -570, 19); house(96, 107, -540, -566, 20.4, C.wall2); // between the first street and the third
  house(117, 136, -526, -592, 20.5); crown(119, 131, -541, -560, 20.6, 26);
  house(97, 117, -580, -612, 19.2); house(84, 97, -580, -612, 23, C.wall2); house(68, 84, -580.1, -612, 21); house(32.5, 68, -583, -609.4, 28.7, C.wall2);
  house(43, 66.6, -550, -567, 21); house(35, 43, -550, -570, 19.4, C.wall2); house(15, 34.9, -550, -559, 21.4); house(-8, 15, -550, -570, 24, C.wall2); crown(-4, 9, -553, -566, 24.1, 29);
  house(-8, 3, -570, -585, 31, C.wall); house(-8, 8, -585, -655, 28.6, C.wall2);
  house(45, 62, -609.5, -617.9, 28.3, C.wall);
  house(8, 33, -650, -655, 25.4, C.wall2); house(33, 45, -637.2, -655, 28.8, C.wall); house(55, 78, -612, -655, 27.9, C.wall);

  // ---- the dark under the holes -------------------------------------------------------------------------------------------------
  course.pit(94, 119, -584, -564, 0); course.pit(1, 46, -626, -557, -1); course.pit(43, 57, -646.5, -633.5, -1); course.pit(7, 38, -651, -636.5, 0);

  // ---- the camera's line -----------------------------------------------------------------------------------------------------------
  for (const f of [-4, 2, 8, 14, 20, 26, 32, 37]) a.cam(f); a.cam(42, 0, 0, 8);
  for (const [f, r, y, q] of [[5, 0, 0], [10, 0, 0], [16, 0, 0], [21, 0, 1.1], [25, 0, 2.2], [28.2, -.6, 2.2], [31.7, -2.6, 2.2], [35, -5, 1.6], [37.8, -8, 1], [39.6, -12, 1]]) s2.cam(f, r, y, q);
  for (const [f, y] of [[17, 1], [22, 1], [26.4, 1], [30.6, 3.2], [36, 3.2], [42.6, 2.2], [48, .6], [54, .2], [60, .2], [66, .2], [71, 1], [77, 1], [82, 1], [87, .5]]) s3.cam(f, 0, y);
  for (const [f, r, y, q] of [[0, 0, 0, 5], [5.5, 0, .5], [11, 0, 1], [15.5, 0, 0], [20, 0, -1.6], [25, 0, 0], [29.5, 0, 2.2], [35, 0, 1.8], [39.5, 0, 1.6], [42.5, 0, 1.6], [45.7, .8, 1.6], [47.6, 3, 1.6], [47.6, 7, 1.6], [46.9, 11, 1.6]]) s4.cam(f, r, y, q);
  for (const [f, y] of [[16, -1], [21, -1], [25.4, -1.2]]) s5.cam(f, 0, y); s5.cam(30, 0, -1.2, 6);
  for (const [f, y] of [[4.8, 0], [10, 0], [17.6, 1.4], [23.6, -.4], [28, -.4], [33.3, -.4]]) s6.cam(f, 0, y);

  // ---- the scripted player ------------------------------------------------------------------------------------------------------------
  a.run(20).run(36); s2.run(7); s2.run(16, 0, { spin: 6 }); s2.hop(21, 23.4, { y: 0, y1: 2.2, hang: true }).run(26, -2.6, { y: 2.2 });
  s2.hop(33.2, 37.4, { r: -4.2, r1: -8.6, y: 2.2, y1: 1 }); s3.run(16, 0, { y: 1 }).hop(26.4, 28.6, { y: 1, y1: 2.1, hang: true }).hop(29.4, 31.4, { y: 2.1, y1: 3.2, hang: true });
  s3.run(42.6, -1, { y: 2.2, when: { crusher: 'gate crusher', in: .1, for: .9 }, stay: s3.at(32.6, 0, 3.2) }).hop(44, 48.6, { r: -1.4, y: 2.2, y1: .2 }).run(62, -2, { y: .2, spin: 8 }).hop(68.2, 70.6, { r: -1, y: .2, y1: 1, hang: true }).run(79, 0, { y: 1 });
  s3.hop(84.5, 89.8, { y: 1, y1: 0 }); s4.run(0, -.4, { spin: 4 }); s4.hop(4.5, 9.4, { y1: 1 }).run(11, 0, { y: 1 });
  s4.hop(13.9, 18.6, { y: 1, y1: -1.6 }).run(21, 0, { y: -1.6 }).hop(23.5, 28, { y: -1.6, y1: 2.2, hang: true }).run(30, 0, { y: 2.2 }).hop(32.9, 39.4, { y: 2.2, y1: 1.6 }).hop(43.5, 48.5, { r: 1.4, r1: 1.8, y: 1.6 });
  s5.run(6.6, -1.6).run(18.6, .6, { y: -1, when: { crusher: 'alley crusher 1', in: .1, for: .7 }, stay: s5.at(7.4, -1.6) }).run(27, .6, { y: -1.2, when: { crusher: 'alley crusher 2', in: .1, for: .7 }, stay: s5.at(18.8, .8, -1) });
  s6.run(8, 0).hop(12.8, 17.2, { y: 0, y1: 1.4, when: { crusher: 'last crusher', in: .2, for: 1.1 }, stay: s6.at(9.4, 0) }).hop(19.9, 24.8, { y: 1.4, y1: -.4 }).run(32, 0, { y: -.4 });
  course.alt('gallery', s3.at(32.4, 0, 3.2), () => { s3.run(41.6, 2, { y: 2.2, when: { crusher: 'gate crusher', in: .1, for: .9 } }).hop(44, 48.6, { r: 3, r1: 3.6, y: 2.2, y1: 3.6, hold: 'tap' }).run(50, 4, { y: 3.6 }).hop(53, 58.8, { r: 4, y: 3.6, y1: 4.6 }).run(61, 3.4, { y: 4.6 }).hop(64, 71, { r: 3.8, r1: 2.6, y: 4.6, y1: 1 }); }, [-1, 0, 0]);
  course.alt('gallery from the market', s3.at(50, -4, .2), () => { s3.hop(50, 50, { r: 1.4, r1: 4.4, y: .2, y1: 3.6, hang: true, dbl: true }); }, [-1, 0, 0]);
  course.alt('south arm', s3.at(80, -2, 1), () => { s3.hop(84.5, 88.4, { r: -4.4, r1: -9, y: 1, y1: 0 }); s4.run(-10.2, 1.6).run(-9.4, -1).hop(-7.5, -2.6); }, [-1, 0, 0]);
  course.alt('roof walk', s3.at(80, 0, 1), () => {
    s3.hop(84.5, 89.4, { y: 1, y1: 0 }); s4.run(0, -1, { spin: 5 }); s4.hop(0, 0, { r: -4.5, r1: -9.4 }).run(0, -12).act('climb', 5, -12, 5, { at: s4.at(2.4, -12, 0) }).hop(6.5, 8.2, { r: -8.6, y: 5, y1: 8.4, hang: true }).hop(10, 12, { r: -8.6, y: 8.4, y1: 12, hang: true });
    s4.hop(18.4, 24.4, { r: -8.6, y: 12, y1: 13.2, hold: 'full' }).run(34, -8.6, { y: 13.2 }).hop(38.6, 43.8, { r: -8.6, y: 13.2, y1: 12 }).run(47, -8.4, { y: 12 }).run(55.6, -2, { y: 12 });
    s4.hop(56, 56, { r: 2.4, r1: 8.6, y: 12, hold: 'full' }).hop(56, 56, { r: 14.2, r1: 20.8, y: 12, y1: 10.6, hold: 'full' }).hop(54.2, 54.2, { r: 25, r1: 30, y: 10.6, y1: .4 });
  }, [-1, 0, 0]);
  course.alt('over the lintel to the life', s4.at(54, 10, 12), () => { s4.run(50.6, 11.2, { y: 12 }).run(42, 11.2, { y: 12 }).run(28.4, 7.4, { y: 12 }).run(39, 10, { y: 12 }).run(40, 21, { y: 12 }).run(44, 22.5, { y: 11.4 }).run(52, 22.5, { y: 10.6 }); });
  course.alt('fallen from the first roof', s4.at(20.5, -8.6, -1.6), () => { s4.run(20.5, 0, { y: -1.6 }); });
  course.alt('fallen from the second roof', s4.at(40.3, -8.6, 1.6), () => { s4.run(40.3, 0, { y: 1.6 }); });
  course.alt('fallen into the yard', s5.at(16.5, -10, -1), () => { s5.run(16.5, -1, { y: -1 }); });
  course.alt('along the narrow roof', s4.at(55, -2, 12), () => { s4.run(50.5, 1, { y: 12 }).run(50.5, 9, { y: 12 }); });
  course.alt('fallen into the trench', s4.at(56, 4.2, 9.7), () => { s4.hop(56, 56, { r: 6.8, r1: 8.8, y: 9.7, y1: 12, hang: true }); });
}
