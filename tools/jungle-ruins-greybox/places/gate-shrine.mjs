// Gate Shrine. Up, look, ride. The first climb is an S over the shrine's door: a hop, a tall ledge he catches, a jump across the
// open doorway, a net, a last haul. At the top the temple stands before him and the first rail begins at his feet.
//   Ride 1  straight and slow, over a broken bridge, to a deck on piers: he learns to catch, balance and land
//   Ride 2  one wide bend to the right, down into a gully and up again into the first street
// Both rails start at a light golden bridge head, and beside each start a sunken span of the old bridge slopes down: whoever forgets to
// press Grind runs down the span, with the rail in reach the whole way, and can walk up again. Whoever falls off the second ride lands
// in the gully, and two ledges and a net lead up to the street.
import { C, SHOT } from '../kit.mjs';
import { Ride } from './serpent-rails.mjs';

const DEEP = -14; // the jungle floor

export function build(course, a, next) {
  const bank = (x0, x1, z0, z1, y, c = C.jungle) => course.box([x0, DEEP, z0], [x1, y, z1], { t: 'wall', c, nm: 'bank' });

  // ---- the forecourt and the front (heights from y 9) ------------------------------------------------------------------------
  const g = a.from(0, -3), F = 22; // the front of the shrine stands 22 m in, a little to the left: that way he meets the rail straight ahead of him
  // what he climbs onto has a light cap on the brown stone. The stone reaches up inside the cap, so its edge is the only one he can hang on
  const ledge = (f0, f1, r0, r1, y, c, nm, side = .1) => { g.block(f0, f1, r0, r1, y, { c: C.ledge, nm }); g.block(f0 + .2, f1 + .3, r0 + side, r1 - side, y - .1, { bottom: -1, c, nm: `${nm}, its stone` }); };
  g.block(-2, F + .5, -20.2, 19, 0, { bottom: -4 }); // it runs on under the banks: no crack along them
  g.enemy('grunt', 7, -3.6, 0, { walk: 'across', range: 2.8, speed: 1.7, nm: 'crab before the shrine' });
  g.block(F - 4, F + .6, -12, -7, 2.2, { bottom: -1, c: C.ledge, nm: 'first block' });
  ledge(F, F + 5, -14, -1.6, 5.6, C.temple, 'tall ledge');
  g.block(F + .5, F + 5, -1.6, 1.6, 0, { h: 2, nm: 'doorway' }); g.wall(F + 4.2, F + 5, -1.6, 1.6, 0, 5, { c: C.back, nm: 'dark door', solid: false });
  g.block(F, F + 5, 1.6, 5, 6.8, { bottom: -1, c: C.ledge, nm: 'tread' }); ledge(F, F + 5, 5, 14, 8.2, C.temple, 'foot of the net');
  g.block(F + 5, F + 9, -14, 2, 11.5, { bottom: -1, c: C.temple2, nm: 'upper wall' }); ledge(F + 5, F + 9, 2, 14, 13.8, C.temple2, 'upper ledge', .2);
  g.net(F + 5, 9.6, 13.8, { len: 5.4, w: 6.4, nm: 'first net on the front' });
  ledge(F + 9, F + 10.6, -14, 14, 17, C.temple2, 'edge of the top', .2); g.block(F + 10.6, F + 21, -14, 14, 17, { bottom: -23, nm: 'shrine top' });
  // two pylons close the front left and right
  for (const s of [-1, 1]) { g.wall(F - 1, F + 12, s * 14, s * 20, -23, 24.2, { c: C.wall, nm: 'pylon' }); g.wall(F + 1, F + 9.5, s * 14.6, s * 18.6, 24, 29 - (s > 0 ? 3 : 0), { c: C.wall2, nm: 'pylon head' }); }
  bank(-34, -15, -386, -357, 21); bank(24, 46, -386, -357, 20); bank(-27, -16.2, -374, -360, 25, C.jungle2); bank(26.2, 40, -380, -364, 24, C.jungle2);
  // finds: in the doorway and on the quiet ends of the two ledges
  g.crates(F + 2.4, 0, 'ww'); g.crates(F + 2.4, -12, 'w/ww', 5.6); g.crate(F + 7, 12.4, 13.8);
  g.trail(4, F - 6, { r0: 0, r1: -9.5, n: 4 }); g.fruit(F + 2.4, -7, 5.6); g.fruit(F + 2.4, -4.4, 5.6); g.arc(F + 2.4, F + 2.4, { r0: -1.6, r1: 1.8, y0: 5.6, y1: 6.8, up: 1.1, n: 2 }); for (const y of [9.6, 11.2, 12.8]) g.fruit(F + 4.4, 9.6, y - .9);
  g.view(F - 12, F + 9, -20, 20, -3, 23, SHOT.climb);
  g.cam(-1, 3).cam(6, 1.8).cam(13, .4).cam(F, 0, 4).cam(F + 5, 0, 9).cam(F + 9, 0, 14).cam(F + 14, -.8, 17).cam(F + 19, -2.2, 17).cam(F + 24, -3, 17);
  g.run(3.4, -3.4).act('hit', 7, -3.6).run(12, -9.5).hop(F - 5.6, F - 2, { r: -9.5, y: 0, y1: 2.2 }).hop(F - 1.4, F + 2.5, { r: -9.5, y: 2.2, y1: 5.6, hang: true }).run(F + 2.5, -5, { y: 5.6 }).hop(F + 2.5, F + 2.5, { r: -1.6, r1: 3.4, y: 5.6, y1: 6.8 }).run(F + 2.5, 9.6, { y: 8.2 }).act('climb', F + 7, 9.6, 13.8).run(F + 7, 5, { y: 13.8 }).hop(F + 7.2, F + 11.5, { r: 4.6, r1: 3, y: 13.8, y1: 17, hang: true });
  course.alt('back out of the doorway', g.at(F + 1, 0, 0), () => { g.run(F - 5, -9.5).hop(F - 5.6, F - 2, { r: -9.5, y: 0, y1: 2.2 }); });
  course.alt('fallen onto the upper wall', g.at(F + 7, -6, 11.5), () => { g.hop(F + 7, F + 7, { r: 2, r1: 4.4, y: 11.5, y1: 13.8, hang: true }).run(F + 6.8, 6, { y: 13.8 }).hop(F + 7.2, F + 11.5, { r: 6, y: 13.8, y1: 17, hang: true }); });

  // ---- the top, and the first ride: straight, slow, over a broken bridge -------------------------------------------------------
  const t = course.leg(2, 26, -406, 'N'); // the lip of the bridge head, where the rail starts
  /** The last metres before a rail: a light golden bridge head. Its own edges cannot be ground, so Grind always means the rail. */
  const head = (leg, r, more) => leg.block(-3, 0, r - 4.5, r + 4.5, 0, { c: C.ledge, nm: 'bridge head', edgeGrinding: false, ...more });
  /** A piece of the old bridge on its pier. */
  const piece = (leg, f0, f1, pier, y, foot, w = 3) => { leg.wall(pier - 1.5, pier + 1.5, -2.4, 2.4, foot, y - .9, { c: C.temple2, nm: 'pier', edgeGrinding: false }); leg.block(f0, f1, -w, w, y, { h: 1, c: C.floor2, nm: 'piece of the bridge', edgeGrinding: false }); };
  /** The first span has sunk at its far end: it slopes down from the bridge head, beside and under the rail. */
  const sunk = (leg, f0, f1, y, foot) => { leg.ramp(0, f0, 0, y, 9, { nm: 'sunken span', edgeGrinding: false }); piece(leg, f0, f1, f0 + .6, y, foot, 4.5); };
  head(t, 0, { bottom: DEEP - 26 }); t.checkpoint(-5.5, 3.4, 0, 'top of the shrine'); t.crates(-6.4, 11.6, 'w/ww'); t.trail(-10.4, -3.2, { r0: 4.2, r1: .4, n: 3 });
  t.rail([[-.6, 0, .2], [9, 0, -1.2], [27, 0, -4.6, 8], [38, 0, -4, 6], [50, 0, -1.6]], { nm: 'first rail' });
  sunk(t, 9.6, 12.6, -3.3, DEEP - 26); piece(t, 20, 26, 23, -7, DEEP - 26); piece(t, 33, 39, 36, -6.4, DEEP - 26);
  // the deck on piers, y 23.8. Its far half lies further right, but reaches back to the line of the first rail: who rolls on by mistake is still caught
  const d = t.from(47.4, 0, -2.2);
  d.floor(0, 19.4, 9, 0, { h: 1.6 }); d.block(23, 35.6, -1.6, 10.5, 0, { h: 1.6 }); for (const [f, r] of [[4, 0], [14.6, 0], [28.6, 6]]) d.wall(f - 1.6, f + 1.6, r - 3.4, r + 3.4, DEEP - 23.8, -1.5, { c: C.temple2, nm: 'pier' });
  d.checkpoint(14.6, -2.9, 0, 'deck on piers'); d.crates(27.6, 8.9, 'w/ww'); d.arc(19.4, 23, { r0: 2.6, r1: 4, up: 1.3 });
  for (const [f, y] of [[12, -1], [20, -2.6], [28, -4], [36, -3.6], [44, -2.2]]) t.fruit(f, 0, y + .5);
  course.pit(-18, 26, -490, -403, 12, { floor: false });
  for (const [f, y] of [[4, -.4], [10, -1.3], [16, -2.6], [22, -3.8], [28, -4.5], [34, -4.3], [40, -3.7], [46, -2.4]]) t.cam(f, 0, y);
  d.cam(5, .4).cam(11, 1.4).cam(17, 2.8).cam(23, 4.2).cam(29, 5.4).cam(35, 6);
  t.run(-6, 1); course.move({ do: 'grind', on: t.at(-.6, 0, .2), to: d.at(9, 0, 0) }); course.move({ do: 'dismount' }); d.run(15.6, 2).hop(19.4, 25.2, { r: 2.6, r1: 4.4 }).run(31, 5.8);
  course.alt('missed the first rail: back up', t.at(11, -2, -3.3), () => { t.run(4, -2, { y: -1.4 }).run(-2, 0); }, [0, 0, 1]);
  course.alt('missed the first rail: onto it from the span', t.at(1, 1, -.3), () => { course.move({ do: 'grind', on: t.at(8, 0, -1), to: d.at(9, 0, 0) }); course.move({ do: 'dismount' }); });

  // ---- the second ride: one wide bend to the right, down into the gully, up into the street ----------------------------------------
  const e = d.from(38.6, 6), w = course.leg(66, 8, -535, 'E'); // the deck's far lip: (8, 23.8, -492) · the lip of the street
  head(e, 0, { h: 1.6 }); sunk(e, 7, 9, -3.3, DEEP - 23.8);
  const R = new Ride(course, e.at(-.6, 0, .2), 0, [['s', 7.6], ['a', 36, 90], ['s', 23]], [[0, -.14], [8, -.4], [51.5, -.4], [62.7, 0], [72.7, .4], [79, .4], [87.1, .06]]);
  R.rail(0, R.length, { nm: 'second rail' }); R.fruit(13, 81, { every: 6 }); R.cam(3, 85, 5);
  // the gully: a dry river bed between the bank and the houses. Its floor is safe; two ledges and a net lead up to the street
  course.box([-16, -8, -550], [66, -4.6, -519], { c: C.floor2, nm: 'gully' }); course.box([-16, -8, -519], [22, -4.6, -490], { c: C.floor2, nm: 'gully' });
  bank(-40, -16, -560, -486, 24); bank(-16, -8, -575, -550, 22, C.jungle2); bank(22, 65.8, -519, -500, 17); bank(28, 50, -516, -502, 21, C.jungle2); bank(-34, -15.8, -520, -492, 28, C.jungle2); bank(20, 28, -500, -486, 15);
  w.block(-17, -9, -14.9, 15.9, -9.2, { bottom: -16, c: C.ledge, nm: 'ledge out of the gully' }); w.block(-9, -.1, -14.9, 15.9, -5.8, { bottom: -16, c: C.ledge, nm: 'ledge out of the gully' });
  w.net(0, 4.6, 0, { len: 5.7, w: 4.4, nm: 'net out of the gully' });
  course.leg(2, -4.6, -535, 'E').trail(14, 44, { r1: 4.6, n: 5 });
  course.move({ do: 'grind', on: e.at(-.6, 0, .2), to: w.at(11) }); course.move({ do: 'dismount' });
  course.alt('missed the second rail: back up', e.at(8, -2, -3.3), () => { e.run(3, -2, { y: -1.4 }).run(-2, 0); }, [0, 0, 1]);
  course.alt('out of the gully', [20, -4.6, -533], () => { w.hop(-17, -14.6, { r: 4.6, y: -12.6, y1: -9.2, hang: true }).hop(-9, -6.6, { r: 4.6, y: -9.2, y1: -5.8, hang: true }).act('climb', 1.6, 4.6, 0); }, [1, 0, 0]);
}
