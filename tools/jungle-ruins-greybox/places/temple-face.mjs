// 9a GREAT TEMPLE, the front. First a broken stair in three flights, then the wall above it, where the stone breathes:
// drawers slide out of it in a wave, a red stone beats in the gallery under the dark mouth, a net and one more drawer lead in.
// From the axis it is one picture: a stair between two broad cheeks, one gate tower standing, one broken off, and the mouth above.
import { C, SHOT } from '../kit.mjs';

export function build(course, a) {
  const g = a.from(10), deep = -15; // north from z -800, the foot of the stair; heights are world heights
  const T1 = { bottom: deep, c: C.temple }, T2 = { bottom: deep, c: C.temple2 }, step = { bottom: deep, c: C.ledge }, road = { bottom: deep };

  // ---- the mass, seen from all sides: tier 1 is a plinth to 10 and a course to 18, tier 2 stands on it to 38 and 48 --------------
  for (const s of [-1, 1]) {
    g.block(35.4, 132, s * 28.1, s * 50, 10, { ...T2, nm: 'plinth' }); g.block(36.5, 130, s * 28, s * 47.5, 18, { ...T1, nm: 'tier 1' });
    for (const f of [58, 86, 114]) g.block(f, f + 9, s * 46, s * 51, 14.5, { ...T1, nm: 'buttress' });
  }
  g.block(112, 132, -28.1, 28.1, 10, { ...T2, nm: 'plinth' }); g.block(51, 130, -28, 28, 18, { ...T1, nm: 'tier 1' });
  for (const r of [-34, -5, 24]) g.block(128, 133, r, r + 10, 14.5, { ...T1, nm: 'buttress' });
  const T3 = { bottom: 17, c: C.temple };
  g.block(51, 68, -28, -8.1, 48, { ...T3, nm: 'tier 2' }); g.block(51, 68, 8.1, 40, 48, { ...T3, nm: 'tier 2' }); g.block(68, 106, -16, 40, 38, { ...T3, nm: 'tier 2' });
  g.block(51.2, 68, -8.1, 8.1, 37.8, { ...T3, nm: 'threshold' });
  // two cheeks beside the stair, level with its great landing; on the right a gate tower stands, on the left its twin broke off.
  // The standing one ends 10 above the balcony of the mouth: nobody gets onto the roofs from there and round the climb inside.
  g.block(4, 25.2, -28, -14, 12, { ...T1, nm: 'west cheek' }); g.block(4, 25.2, 14, 28, 12, { ...T1, nm: 'east cheek' });
  g.block(25.3, 51.1, 20, 31, 48.2, { ...T2, nm: 'east tower' }); g.block(25.3, 44, -31, -20, 28.6, { ...T2, nm: 'broken tower' }); g.block(44, 62, -31.1, -20, 45, { bottom: 9, c: C.temple, nm: 'west tower' });

  // ---- forecourt and first flight: three broad treads, one hop each. A moa walks up and down before them, 11 m behind the spot where
  // the last leap of the plaza lands ------------------------------------------------------------------------------------------------
  g.block(-10, 2, -14, 14, 0, { ...road, nm: 'forecourt' }); g.enemy('moa', -6.6, 0, 0, { range: 4.5, speed: 2.4, nm: 'moa on the forecourt' });
  g.block(2, 5, -14, 14, 2, { ...step, nm: 'tread' }); g.block(5, 8, -14, 14, 4, { ...step, nm: 'tread' }); g.block(8, 13, -14, 14, 6, { ...road, nm: 'first landing' });

  // ---- second flight: left two slabs in a weave over missing treads, right two giants to haul up, crates on a stump between them -----
  for (const [f0, f1, y] of [[13, 19.4, 4], [19.4, 25.2, 5.8]]) g.block(f0, f1, -14, 14, y, { bottom: deep, c: C.back, nm: 'core of the stair' }); // a miss costs one haul
  g.block(16.2, 19.4, -13.9, -6.4, 7.4, { ...step, nm: 'slab' }); g.block(22, 25.1, -7.2, -2.4, 9.6, { ...step, nm: 'slab' });
  g.block(13.1, 19, 4.6, 13.9, 9.6, { ...step, nm: 'giant' }); g.block(19, 25.1, 4.6, 13.9, 12, { ...step, nm: 'giant' });
  g.block(16.4, 20.4, -1.8, 1.8, 8.2, { ...step, c: C.option, nm: 'stump' }); g.crates(19.4, 0, 'w/ww', 8.2);

  // ---- the great landing. The left half of the terrace has gone down into the temple; a fallen pillar points across the crack -----
  // Behind the pillar the floor goes on for 3: who slips off it, or falls short into the crack, lives. Nothing kills before the checkpoint.
  g.block(25.2, 33, -20, 20, 12, { ...road, nm: 'great landing' }); g.block(33, 40.5, -20, .2, 12, { ...road, nm: 'great landing' });
  g.block(33, 40.4, .2, 3.8, 10.4, { bottom: deep, c: C.back, nm: 'crack' });
  g.block(33.4, 37.4, -13.4, -6.6, 14.2, { bottom: 11.5, c: C.ledge, nm: 'fallen pillar' }); g.block(33.3, 37.5, -6.6, .1, 15.8, { bottom: 11.5, c: C.ledge, nm: 'fallen pillar head' });
  g.block(33.1, 46, 3.8, 20, 18, { ...road, nm: 'terrace' }); g.checkpoint(35, 8.6, 18, 'temple terrace');
  g.enemy('moa', 39.4, 13.2, 18, { walk: 'along', range: 1.5, speed: 1.8, nm: 'moa on the terrace' }); // it paces across his way to the first drawer, 5 m clear of the landing and of the spot where he waits; its beat is short, so a spin in the middle always meets it
  course.pit(39.9, 65.5, -851.2, -838.4, -4, { nm: 'the drop into the temple' });

  // ---- the wall that breathes: four drawers in a wave up to the gallery ----------------------------------------------------------
  const T = 4.8, wave = i => ({ w: 3.2, d: 3.2, cycle: T, phase: 1 - i / 4, slide: .6 });
  [18.2, 14, 9.8, 5.6].forEach((r, i) => g.slot(44.3, r, 20 + 2 * i, { ...wave(i), nm: `drawer ${i + 1}` }));
  const wall = { bottom: deep, c: C.temple2, nm: 'wall under the gallery' }, gallery = { h: 1.2, c: C.floor, nm: 'gallery' };
  // a wall under a slab ends .1 below the slab's top, so there is one lip to catch and not two
  g.block(46, 50.9, 8.4, 20, 37.9, { ...wall, nm: 'bastion' }); g.block(45.9, 51.2, -9.6, 20, 38, { h: 2.4, c: C.floor2, nm: 'sill of the mouth' });
  // the gallery under the mouth: a red stone beats in the middle of it, behind that it is cloven down to the ground
  g.block(46, 50.9, -4.9, 8.5, 27.9, wall); g.block(45.9, 51, -5, 8.4, 28, gallery); g.block(44.1, 50.9, -20, -9.1, 27.9, wall); g.block(44, 51, -20, -9, 28, gallery);
  // the hole is black inside, so he sees it from the landing; the crack that broke the terrace runs on up the wall to the gallery
  for (const [f, r, w] of [[44.1, -14.5, 10.3], [46, -.6, 8]]) g.panel(f, r, 12.2, 17, w, { c: C.pit, nm: 'inside of the chasm' });
  g.panel(51, -7, 27.2, 32, 3.4, { c: C.pit, nm: 'the cleft' });
  g.crusher(48.4, 0, 28, { w: 4.2, d: 4.8, h: 3, cycle: T, phase: 3.3, nm: 'gallery crusher' });
  // the net at its far end, and one more drawer to the sill; who misses it falls back on the gallery and only climbs the net again
  g.block(47.5, 51, -20, -16, 33.8, { bottom: 27, c: C.floor2, nm: 'shoulder' }); g.net(47.5, -18, 33.8, { len: 5.6, w: 3.8, nm: 'net to the shoulder' });
  g.slot(49.1, -12.9, 35.8, { ...wave(0), w: 3.4, d: 3.6, nm: 'drawer to the mouth' });
  g.checkpoint(46.2, -11.6, 28, 'behind the cleft'); g.checkpoint(53.6, -3.2, 38, 'the dark mouth');

  // ---- crates and fruit: every way up the second flight shows a lure, fruit over the slabs, crates on the stump, fruit on the giants ---
  g.crates(9, -21, 'wwwww', 12); g.crates(41.4, -27.4, 'w/ww', 28.6); g.crates(48.6, 16.6, 'w/ww', 38);
  g.fruit(3.5, 0, 2); g.fruit(6.5, 0, 4); g.arc(13, 16.4, { r0: -7.8, y0: 6, y1: 7.4, n: 2 }); g.arc(19.4, 22, { r0: -7.4, r1: -5.8, y0: 7.4, y1: 9.6, n: 2 }); g.fruit(16, 9, 9.6); g.fruit(21.6, 9, 12);
  for (const r of [-11, -8, -5, -2]) g.fruit(35.4, r, r < -6.6 ? 14.2 : 15.8); for (const [r, y] of [[1, 17.6], [2.4, 18.4]]) g.fruit(35.4, r, y);
  g.trail(49, 48.6, { r0: 4, r1: 12, y0: 38, n: 3 }); // along the sill to the crates on the balcony
  g.trail(39, 41, { r0: 8, r1: 16, y0: 18, n: 4 }); g.arc(48.5, 48.5, { r0: -5, r1: -9, y0: 28, n: 3, up: 1.4 }); for (const y of [29.6, 31.2, 32.8]) g.fruit(46.6, -18, y - .9);

  // ---- camera and scripted player ------------------------------------------------------------------------------------------------
  for (const [f, y] of [[-10, 0], [-4, 0], [1, 0], [5, 3], [9, 6], [14, 7], [20, 9.4], [26, 12], [31, 12.6], [35, 15.8], [39, 18], [43, 21], [46, 27], [49, 32], [51, 36], [53, 38]]) g.cam(f, 0, y);
  g.view(2, 60, -34, 34, -4, 50, SHOT.climb); // whole from the first landing on, where he chooses his way
  const at = (f, r, y) => g.at(f, r, y), turn = (nm, stay, long = .7) => ({ when: { slot: nm, in: .5, for: long }, stay });
  g.act('hit', -6.6, 0, 0).run(-2, 0).hop(1, 3.6, { y: 0, y1: 2, hold: 'tap' }).hop(4, 6.6, { y: 2, y1: 4, hold: 'tap' }).hop(7, 10, { y: 4, y1: 6, hold: 'tap' }).run(10.6, -7.2, { y: 6 });
  g.hop(13, 17.6, { r: -7.7, y: 6, y1: 7.4 }).hop(19.4, 23.6, { r: -7.4, r1: -5, y: 7.4, y1: 9.6, hang: true }).hop(24, 27, { r: -5.2, y: 9.6, y1: 12, hold: 'tap', hang: true });
  g.run(30, -9, { y: 12 }).hop(32.2, 35.2, { r: -9.4, y: 12, y1: 14.2, hold: 'tap', hang: true }).run(35.4, -3.6, { y: 15.8 }).hop(35.6, 36.2, { r: .1, r1: 6, y: 15.8, y1: 18, hang: true });
  g.run(38, 9, { y: 18 }).act('hit', 39.4, 13.2, 18).run(41, 17.8, { y: 18 });
  g.hop(42.7, 44.3, { r: 18.2, y: 18, y1: 20, ...turn('drawer 1', at(41, 18.2, 18), 1.2) });
  for (const i of [0, 1, 2]) g.hop(44.3, 44.3, { r: 16.8 - 4.2 * i, r1: 14 - 4.2 * i, y: 20 + 2 * i, y1: 22 + 2 * i, ...turn(`drawer ${i + 2}`, at(44.7, 17.6 - 4.2 * i, 20 + 2 * i)) });
  g.hop(45, 48.4, { r: 5.6, y: 26, y1: 28, hold: 'tap', hang: true });
  g.run(48.4, -3, { y: 28, when: { crusher: 'gallery crusher', in: .1, for: 1 }, stay: at(48.4, 5, 28) });
  g.hop(48.5, 48.5, { r: -5, r1: -10.8, y: 28 }).run(45.8, -15.4, { y: 28 }).act('climb', 49, -18, 33.8, { at: at(46.4, -18, 28) });
  g.hop(49.2, 49.2, { r: -16, r1: -12.9, y: 33.8, y1: 35.8, ...turn('drawer to the mouth', at(49.2, -17.8, 33.8)) }).hop(49.2, 48.8, { r: -11.2, r1: -6.6, y: 35.8, y1: 38, hang: true }).run(53, 0, { y: 38 });

  // the other ways, and the ways back out of the holes
  course.alt('giants', at(9.6, 6, 6), () => { g.hop(11.4, 15.6, { r: 8, y: 6, y1: 9.6, hold: 'tap', hang: true }).hop(17.6, 21, { r: 8, y: 9.6, y1: 12, hold: 'tap', hang: true }).run(28.6, 6, { y: 12 }).run(30, -3, { y: 12 }).hop(31.8, 35.4, { r: -3, y: 12, y1: 15.8, hang: true }); });
  course.alt('stump', at(8.7, 0, 6), () => { g.hop(13, 17.4, { y: 6, y1: 8.2, hang: true }).act('hit', 19.4, 0, 8.2).run(19.6, -1.2, { y: 8.2 }).hop(20.3, 23.4, { r: -1.4, r1: -4, y: 8.2, y1: 9.6 }); });
  course.alt('out of the core, before the slab', at(14.4, -7, 4), () => { g.hop(14.8, 17.8, { r: -7, y: 4, y1: 7.4, hold: 'tap', hang: true }); });
  course.alt('out of the core, behind the slab', at(20.6, -6.4, 5.8), () => { g.hop(21, 23.6, { r: -6, y: 5.8, y1: 9.6, hold: 'tap', hang: true }); });
  course.alt('out of the core, the corner', at(23.4, -9.6, 5.8), () => { g.hop(23.4, 23.4, { r: -8.4, r1: -5, y: 5.8, y1: 9.6, hold: 'tap', hang: true }); });
  course.alt('out of the core, beside the stump', at(15, 3.2, 4), () => { g.hop(18.6, 20.6, { r: 3.2, y: 4, y1: 5.8, hold: 'tap', hang: true }).run(23.4, 1.6, { y: 5.8 }).hop(23.6, 23.6, { r: -1, r1: -4.4, y: 5.8, y1: 9.6, hold: 'tap', hang: true }); });
  course.alt('out of the crack', at(36.4, 2, 10.4), () => { g.hop(34.4, 31.4, { r: 2, y: 10.4, y1: 12, hold: 'tap', hang: true }); });
  course.alt('behind the pillar', at(39.2, -3, 12), () => { g.run(39.6, -8.6, { y: 12 }).hop(38.4, 35.6, { r: -9, y: 12, y1: 14.2, hold: 'tap', hang: true }); });
  course.alt('west cheek', at(29, -16, 12), () => { g.run(20, -21, { y: 12 }).act('hit', 9, -21, 12).run(20, -18, { y: 12 }).run(28, -12, { y: 12 }); });
  course.alt('broken tower', at(46.4, -16, 28), () => { g.hop(44, 42, { r: -19, r1: -22, y: 28, y1: 28.6 }).act('hit', 41.4, -27.4, 28.6).run(41.4, -23, { y: 28.6 }).hop(43, 45.8, { r: -20.4, r1: -18, y: 28.6, y1: 28 }); });
  course.alt('balcony of the mouth', at(53, 6, 38), () => { g.act('hit', 48.6, 16.6, 38).run(53, 4, { y: 38 }); });
}
