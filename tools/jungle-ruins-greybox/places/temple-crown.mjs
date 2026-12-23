// 9b GREAT TEMPLE, the climax. Up through the heart (a tall cleft with a beating stone in it), round the back on a broken ledge
// high over the plaza, and over the top from the north: the last wall hides the way home until he swings round its corner.
import { C, SHOT, r3 } from '../kit.mjs';

export function build(course, a) {
  const box = (x0, x1, z0, z1, y0, y1, c, nm, more) => course.box([x0, y0, z0], [x1, y1, z1], { c, nm, ...more });
  const slab = (x0, x1, z0, z1, y, nm, h = 1.2) => box(x0, x1, z0, z1, y - h, y, C.floor, nm); // where he walks, a pale slab lies on the mass

  // ---- the mass. Tier 3 to y 62, tier 4 to 74, the crown to 84. North of z -868 it all stops at x 44: one sheer west wall --------
  box(32.1, 52, -868, -856.1, 37, 61, C.temple, 'tier 3', { edgeGrinding: false }); slab(32, 52.1, -867.9, -856, 62, 'west roof');
  box(68, 88, -868, -856, 37, 62, C.temple, 'tier 3'); box(67.9, 75, -867.9, -856.1, 61, 65.6, C.temple2, 'east pylon');
  box(44.1, 69, -892, -868, 37, 61.9, C.temple, 'tier 3'); box(69, 87.8, -892, -868, 37, 42, C.temple2, 'broken flank');
  box(50, 87.2, -905.1, -891.9, 37, 61, C.temple, 'tier 3', { edgeGrinding: false }); slab(49.2, 88, -905.9, -892, 62, 'north terrace');
  box(52.4, 69.1, -891.4, -885.9, 61, 73, C.temple2, 'tier 4'); slab(52.3, 69.2, -892.2, -886, 74, 'shoulder');
  // West of the crown the roof lies one haul lower: whoever slips off the corner net lands here, in sight, and walks back to the last block.
  box(44, 52.5, -891.9, -868.3, 61, 69.3, C.temple2, 'lower roof'); slab(45.1, 52.4, -892.1, -870.9, 70.4, 'lower roof'); box(43.9, 45.2, -889.1, -871, 61, 74.8, C.temple2, 'parapet');
  for (const [x0, x1] of [[43.9, 51.1], [69, 76.1]]) box(x0, x1, -871, -868.1, 61, 81.5, C.temple2, 'brow'); // it hides the south from below
  box(51.1, 68.9, -886, -868.2, 61, 83, C.temple, 'crown', { t: 'wall' }); slab(51, 69, -887.3, -868.1, 84, 'crown top');

  // ---- the heart: up the right, over a broken lintel, left, then up on the stone that beats, and out to the left ----------------
  const h = a;
  // its back ends 8 m above the west roof, out of reach of a double jump, and 7 m under the spot where whoever falls off the crown dies
  box(51.9, 68.1, -868, -866, 36, 69.9, C.back, 'back of the heart'); box(51.9, 68.1, -866.1, -856, 36, 38, C.floor2, 'floor of the heart'); box(52.2, 67.8, -856.1, -851.1, 36, 37.9, C.floor2, 'sill');
  h.block(4, 8, 4.4, 8, 2.4, { bottom: -.5, c: C.ledge, nm: 'bracket' });
  h.block(4, 7, -8, 3, 5.6, { c: C.ledge, nm: 'broken lintel' });
  h.block(7, 13, -8, -3, 8, { c: C.ledge, nm: 'left ledge' }); h.crates(12, -6.2, 'w/ww', 8);
  h.mover(11, -.8, 10.8, { w: 4, d: 3.8, h: 1, amp: 3.6, speed: 1.15, nm: 'the heart', ...keystone(4, 1, 3.8, 1.9) }); h.panel(13, -.8, 14.4, 8.2, 4.4, { c: C.pit, nm: 'shaft of the heart' });
  h.net(13, 1.3, 21.6, { len: 6.8, w: 8.2, back: false, nm: 'net in the heart' }); h.panel(13, 1.3, 21.6, 6.8, 8.2, { c: C.pit });
  h.block(4, 13, 5.6, 8, 14.6, { c: C.option, nm: 'right ledge' }); h.crates(5, 6.8, 'lw', 14.6);
  h.block(7.6, 13, -8, -4.4, 20.6, { c: C.ledge, nm: 'last ledge' });

  // ---- round the back: a ledge on the sheer west wall, passing three ribs. No two are passed alike -------------------------------
  const w = course.leg(44, 62, -868, 'N'), rib = { bottom: -45, c: C.temple2 };
  // the first rib he walks round
  w.block(0, 12.5, -6.4, 0, 0, { h: 2, nm: 'ledge' }); w.block(4, 7.5, -3.2, .1, 11.9, { ...rib, nm: 'buttress' });
  // at the second the ledge has fallen: he jumps past it, one step higher. This rib and the parapet on the roof end more than 10 m above the
  // corbel, so nobody gets from there onto the roof, past the whole climb on the north side. Higher they would hide the plaza from the corner net
  w.block(12.5, 16, -3.2, .1, 13.2, { ...rib, nm: 'buttress' }); w.block(16, 21, -6.4, 0, 1.2, { h: 2.2, nm: 'ledge' });
  // the third closes the corner: up and out onto a corbel over the drop, then a leap down to the bastion
  w.block(21, 27, -3.2, 1, 13.4, { ...rib, nm: 'corner pier' }); w.block(24, 26.8, -5.5, -3.1, .8, { h: 1.2, c: C.ledge, nm: 'corbel foot' }); w.block(23.8, 27, -8.6, -5.4, 2.6, { h: 2, c: C.ledge, nm: 'corbel' });
  // The near end of the bastion stands a step higher: so he sees, over the lip of the corbel, where the leap ends and that there is a hole before it.
  // The floor beside it keeps .25 m away from the step: whoever hangs in that corner has room to pull himself up
  w.block(31, 34.2, -9.6, -5.2, 1.4, { h: .8, c: C.ledge, nm: 'bastion step' });
  w.block(34.1, 39.9, -9.6, -4.95, 0, { nm: 'bastion', edgeGrinding: false }); w.block(31, 39.9, -4.95, 1, 0, { nm: 'bastion', edgeGrinding: false }); // their edges meet, or lie under the step
  // what carries it is wall and stands back under the floors: nobody who falls short finds a second lip there
  for (const [f0, r0, r1, y] of [[31.8, -8.8, -5.3, .75], [34.1, -8.8, -5, -1], [31.8, -5, .2, -1]]) w.wall(f0, y > 0 ? 34.1 : 39.1, r0, r1, rib.bottom, y, { c: rib.c, nm: 'foot of the bastion', edgeGrinding: false });
  w.crates(9.5, -1.4, 'ww', 0, { deep: 2 }); // one layer only: a stack here would be a step onto the roof
  w.checkpoint(-6, -1.4, 0, 'west roof'); w.checkpoint(37.4, -2.6, 0, 'bastion');

  // ---- the north side and the crown: haul, jump, hop, haul, a net. The net ends under a bare wall: the only way on is a swing
  // round the corner to the next net, and there the south opens beside him ----------------------------------------------------------
  const g = course.leg(60, 62, -906, 'S'), step = { bottom: -1, c: C.ledge };
  g.block(10, 13.9, -9, -4.5, 3.6, { ...step, nm: 'block' }); g.block(10, 13.9, -1.5, 3.5, 5.8, { ...step, nm: 'block' }); g.block(10, 13.9, 3.5, 10.6, 8.4, { ...step, nm: 'block' });
  g.net(20, 5, 17.6, { len: 5.4, w: 6.4, nm: 'net on the crown' }); g.net(23.8, 9, 22, { len: 6.2, w: 7.2, turn: 90, nm: 'corner net' });
  g.checkpoint(17, 0, 12, 'shoulder'); g.checkpoint(29, 2.6, 22, 'crown'); g.crates(25, -6.6, 'w/ww/www', 22); g.crates(32, 11, 'ww', 8.4, { deep: 2 });
  // one moa paces across the road in the middle of the terrace, well behind the landing: a short beat, so a spin in the middle always meets it.
  // The other keeps the way to the moon arm
  g.enemy('moa', 5, 1, 0, { walk: 'along', range: 1.6, speed: 1.9, nm: 'moa on the terrace' }); g.enemy('moa', 7, -16, 0, { walk: 'along', range: 2.6 });

  // ---- the head: two horns that open upwards, the sun between them ------------------------------------------------------------
  for (const s of [-1, 1]) for (const [x0, x1, y0, y1] of [[4.6, 8.9, 83.5, 92], [5.7, 11.6, 92, 98.6], [8.6, 13.4, 98.6, 104]]) box(60 + s * x0, 60 + s * x1, -872, -868.2, y0, y1, C.temple, 'horn');
  disc(course, 60, 98.6, -870.1, 5.5, 1.6, C.rail);

  // ---- the moon arm: three precise hops from the north-east corner -----------------------------------------------------------
  const m = course.leg(88, 62, -900, 'E'), opt = { c: C.option };
  m.block(0, 3.4, -2, 2, 0, { ...opt, h: 2, nm: 'moon arm' });
  m.block(7.6, 10.2, -2.6, 0, .8, { ...opt, h: 1.6, nm: 'moon arm' }); m.block(8, 9.8, -2.2, -.4, -.7, { bottom: -76, c: C.temple2, nm: 'pillar' });
  m.block(13.6, 16, -.4, 2, 0, { ...opt, h: 1.6, nm: 'moon arm' }); m.block(13.9, 15.7, 0, 1.7, -1.5, { bottom: -76, c: C.temple2, nm: 'pillar' });
  m.block(19.6, 28, -2, 2, 1.4, { ...opt, bottom: -1.2, nm: 'moon' }); m.block(26, 30.4, -2, 2, 3.6, { ...opt, bottom: -.6, nm: 'moon' }); m.block(27.4, 31.4, -1.9, 1.9, 9.4, { ...opt, bottom: 1, nm: 'moon' }); m.block(26, 30.4, -2, 2, 11.2, { ...opt, bottom: 7.6, nm: 'moon' }); m.block(20.8, 28, -2, 2, 12, { ...opt, bottom: 9.6, nm: 'moon' });
  m.block(22, 29, -3, 3, -1, { bottom: -76, c: C.temple2, nm: 'moon tower' });
  m.put('crystal', 24, 0, 1.4);

  // ---- fruit: it draws the line, most of all where he has to leave a wall and trust the air -----------------------------------
  h.trail(5.4, 5.4, { r0: 0, r1: -5, y0: 5.6, n: 3 }); for (const y of [15.4, 17, 18.6]) h.fruit(12.1, -1.6, y); h.fruit(11.4, -3.7, 20.6);
  for (const [f, r] of [[-5.4, 3], [-4.6, -.6], [-3.2, -3.6], [.6, -4.8], [5.6, -4.9], [9.4, -4.8]]) w.fruit(f, r, 0);
  w.arc(12.5, 16, { r0: -4.8, y1: 1.2 }); w.arc(21, 23.8, { r0: -5.6, r1: -7, y0: 1.2, y1: 2.6 }); w.arc(27, 31, { r0: -7, r1: -6.8, y0: 2.6, y1: 1.4, up: 1.3 });
  const e = course.leg(45, 62, -901.5, 'E'); e.arc(0, 4.2); for (const [f, r] of [[8, 0], [11, 0], [14, .2], [16.8, 1], [19.2, 2.2], [21.3, 3.2]]) e.fruit(f, r, 0);
  g.arc(12, 12, { r0: -4.5, r1: -1.5, y0: 3.6, y1: 5.8 }); g.fruit(12, 6.2, 8.4); g.fruit(17, 5.4, 12);
  for (const [f, r, y] of [[19.2, 6, 13.6], [19.2, 7.2, 15], [19, 8.7, 16], [19.3, 10, 16.8], [20.6, 10.5, 17.2], [22.2, 10, 17.4], [23, 9.9, 19], [23, 9.9, 20.6]]) g.fruit(f, r, y);
  g.trail(25.4, 36, { r0: 7, r1: 0, y0: 22, n: 4 });
  m.arc(3.4, 7.6, { r0: -.6, r1: -1.3, y1: .8 }); m.arc(10.2, 13.6, { r0: -.8, r1: .6, y0: .8, y1: 0, n: 2 }); m.arc(16, 19.6, { r0: .6, r1: 0, y1: 1.4, n: 2 });

  // ---- a fall from any open edge ends at once --------------------------------------------------------------------------------
  const kill = (x0, x1, z0, z1, y) => course.pit(x0, x1, z0, z1, y, { floor: false, nm: 'the drop' });
  kill(2, 43.9, -906, -868.1, 52); kill(44, 49.1, -906, -892.2, 52); kill(2, 125, -955, -906.1, 52); // west ledge, the gap at the bastion, north side
  kill(2, 32.1, -868, -850, 58); kill(32.1, 51.6, -855.9, -846, 58); // west roof, off its west and its south edge
  kill(69.1, 125, -906, -868.1, 52); kill(88, 101, -906, -868.1, 41); // east side and moon arm; the low roof there has no way back
  kill(69.3, 90, -891, -871.1, 70); kill(30, 90, -868, -856, 77); // off the shoulder or the crown to the east; off the crown to the south, past the rail

  // ---- camera ------------------------------------------------------------------------------------------------------------------
  // Three times the lane dives into the rock and comes up again elsewhere, so that he never sees it turn on the way over.
  // (`rise` is an upright piece that still says which way is forward.)
  const rise = (x, y0, y1, z, hx, hz) => { course.cam(x - hx * .03, y0, z - hz * .03); course.cam(x, y1, z); };
  for (const [x, y, z] of [[60, 38, -854], [60, 40, -857], [60, 46, -859], [60, 54, -861], [60, 62, -864]]) course.cam(x, y, z);
  course.cam(60, 44, -878); rise(31, 44, 62, -869, 0, -1);
  for (const [x, y, z] of [[32.4, 62, -873.4], [34, 62, -879], [36, 63, -885], [38, 64, -891], [39, 62.6, -896]]) course.cam(x, y, z);
  course.cam(38.8, 62, -901.8, 3);
  // the terrace: one line goes on east to the moon arm, the road bends off it to the south
  for (const [x, y, z] of [[48, 62, -902], [54, 62, -903.6], [60, 62, -904.8], [67, 61.6, -904.8], [67.03, 53, -904.8]]) course.cam(x, y, z);
  rise(56, 53, 62, -901.4, 1, 0); course.cam(62.8, 62, -901.4, 6);
  for (const [x, y, z] of [[62.8, 62, -895], [62.6, 66, -893], [62, 72, -889], [61.6, 75, -886], [61.1, 77, -882.6], [60.6, 78, -879.4]]) course.cam(x, y, z);
  h.view(-3, 19, -16, 16, -7, 32, SHOT.climb);
  // three that join, so that the west ledge below and the south lip above stay outside
  g.view(6, 26, -14, 14, -6, 28, SHOT.climb); g.view(6, 32, -14, 21, 5, 34, SHOT.climb); g.view(20, 43, 2, 18, 5.4, 15, { ...SHOT.climb, feather: 3 });
  m.view(-3, 34, -8, 8, -6, 14, { dist: 17, tilt: 46, aim: 1.2, fov: 59, feather: 5 });

  // ---- the scripted player ------------------------------------------------------------------------------------------------------
  h.run(2, 6.2).hop(2.8, 6, { r: 6.2, y: 0, y1: 2.4 }).hop(5.6, 5.6, { r: 4.4, r1: .8, y: 2.4, y1: 5.6 }).run(5.4, -5.4, { y: 5.6 }).hop(6.2, 9, { r: -5.4, y: 5.6, y1: 8, hold: 'tap' });
  h.run(10.2, -3.8, { y: 8 }).act('board', 11, -.8, 8, { lift: 'the heart', stay: h.at(10.6, -4.4, 8) }).act('climb', 12.4, -1, 19.6, { at: h.at(12.3, -1, 14.4), off: false }).act('leap', 10.6, -5.6, 20.6).hop(10.4, 10.4, { r: -6.4, r1: -10, y: 20.6, y1: 24 });
  w.run(-5, 2, { y: 0 }).run(-4, -4).run(5.6, -4.9).run(10, -4.7).hop(12.5, 18.2, { r: -4.8, y1: 1.2 }).run(18.6, -5, { y: 1.2 }).hop(21, 25.4, { r: -5.6, r1: -7, y: 1.2, y1: 2.6 }).hop(27, 32.6, { r: -7, r1: -6.6, y: 2.6, y1: 1.4 });
  e.run(-3, 0).hop(0, 6.4).act('hit', 14, 0, 0).run(18, 2); g.hop(8.4, 12, { r: -6.7, y: 0, y1: 3.6 }).hop(12, 12, { r: -4.5, r1: .4, y: 3.6, y1: 5.8, hold: 'tap' }).hop(12, 12, { r: 2.2, r1: 6.2, y: 5.8, y1: 8.4, hold: 'tap' }).hop(12.4, 16.6, { r: 6.2, y: 8.4, y1: 12, hold: 'tap' });
  g.run(17, 6, { y: 12 }).act('climb', 19.4, 6, 15.4, { off: false }).act('shift', 19.4, 7.4, 15.4).act('wrap', 23, 9.5, 16).act('climb', 24, 7, 22).run(34, 0, { y: 22 });
  course.alt('floor of the heart', h.at(11, 2, 0), () => { h.run(6, 3.2).run(2.6, 5).hop(2.8, 6, { r: 6.2, y: 0, y1: 2.4 }); });
  course.alt('right ledge', h.at(10.2, -3.8, 8), () => { h.act('board', 11, -.8, 8, { lift: 'the heart', stay: h.at(10.6, -4.4, 8) }).act('climb', 12.4, 1, 17, { at: h.at(12.3, 1, 14.4), off: false }).act('shift', 12.4, 4.6, 17).act('leap', 11, 6.8, 14.6, { hold: 'tap' }).run(6.6, 6.8, { y: 14.6, spin: true }).run(10.4, 6.4, { y: 14.6 }).hop(11.4, 12.4, { r: 5.8, r1: 3.4, y: 14.6, y1: 17, onto: 'net' }); });
  course.alt('lower roof', g.at(24, 11, 8.4), () => { g.run(30.4, 11, { y: 8.4, spin: true }).run(17, 11, { y: 8.4 }).run(12.4, 8.6, { y: 8.4 }).hop(12.8, 16.6, { r: 5.4, y: 8.4, y1: 12, hold: 'tap' }); });
  course.alt('moon arm', e.at(22, 0, 0), () => { m.run(-14, -4.2).run(-6, -2).run(-1, 0).hop(3.4, 8.9, { r: -.6, r1: -1.3, y1: .8, hold: 'full' }).hop(10.2, 14.8, { r: -.6, r1: .8, y: .8, y1: 0 }).hop(16, 21, { r: .6, r1: 0, y: 0, y1: 1.4 }).run(24, 0, { y: 1.4 }).hop(19.6, 14.8, { r: 0, r1: .8, y: 1.4, y1: 0 }).hop(13.6, 8.9, { r: .8, r1: -1.3, y: 0, y1: .8 }).hop(7.6, 2, { r: -1.3, r1: -.6, y: .8, y1: 0 }); });
}

/** A stone with a flat top `w` by `d` that narrows to a point below: the drawing of a lift whose box is `h` high. */
function keystone(w, h, d, deep) {
  const p = [], v = [], ix = []; for (const [y, k] of [[h / 2, 1], [-h / 2, 1], [-h / 2 - deep, .28]]) for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) p.push([r3(sx * w / 2 * k), r3(y), r3(sz * d / 2 * k)]);
  const quad = (...q) => { const n = v.length / 3; for (const i of q) v.push(...p[i]); ix.push(n, n + 1, n + 2, n, n + 2, n + 3); };
  quad(3, 2, 1, 0); quad(8, 9, 10, 11); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; quad(i, j, 4 + j, 4 + i); quad(4 + i, 4 + j, 8 + j, 8 + i); }
  return { vertices: v, indices: ix };
}
/** An upright disc, eight-sided, facing south and north. Only looked at. */
function disc(course, x, y, z, radius, thick, c) {
  const v = [], ix = [], n = 8; for (const d of [-thick / 2, thick / 2]) for (let i = 0; i < n; i++) { const t = (i + .5) / n * Math.PI * 2; v.push(r3(Math.cos(t) * radius), r3(Math.sin(t) * radius), d); }
  for (let i = 1; i < n - 1; i++) ix.push(n, n + i, n + i + 1, 0, i + 1, i); for (let i = 0; i < n; i++) { const j = (i + 1) % n; ix.push(i, j, n + j, i, n + j, n + i); }
  course.add({ t: 'mesh', p: [x, y, z], vertices: v, indices: ix, solid: false, doubleSided: true, flatShading: true, edgeGrinding: false, tex: 'solid', color: c, nm: 'sun disc' });
}
