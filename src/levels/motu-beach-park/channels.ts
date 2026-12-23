import { arcade } from '../../parkKit/arcade';
import * as C from '../../parkKit/curves';
import * as P from '../../parkKit/parts';
import { BED, FLUME, GATE, JOIN, RIM, BATHS, BATH_ENDS, CHANNEL, CHANNEL_WALLS, SPILLWAY, WEST_ROAD, Y, bank } from './lines';
import { creeper } from './props/beach';
import { level, loop, type Site } from './site';

// THE CHANNELS: the town was built round a storm drain. From the lookout by the reservoir water has two ways down to the baths, the
// Spillway in one straight drop and the Storm Channel in a long bend, and the Flume is the overflow that feeds the terraces. Here are
// all three, the lookout he starts on, the shore at their feet and the high road that climbs back. (The hill they are cut into is hill.ts.)

/** The three channels as they were built: the baths and the terraces are laid up to their lips. */
export interface Channels { spillway: ReturnType<typeof P.trough>; channel: ReturnType<typeof P.trough>; flume: ReturnType<typeof P.trough> }

export function channels(site: Site): Channels {
  const { plan } = site, drains = plan.zone('Channels'), t = SPILLWAY, s = CHANNEL, W = CHANNEL_WALLS;
  // THE SPILLWAY: 22 metres in one breath
  const half = (q: number): number => C.lerp(5.6, 8, C.ramp(q, .15, 1));
  const spillway = P.trough(drains, 'Spillway', { paint: 'poured', bands: [[.5, 'tile']] }, t, { half, left: q => 2.6 * C.ramp(q, .03, .3) * (1 - C.ramp(q, .76, .95)), foot: 2.6, floor: 'concrete-mid', coping: false, body: { base: () => -.6, rim: q => C.lerp(.05, 1, C.ramp(q, 0, .06)), rimPaint: 'trim', side: 'concrete-dark' } });
  site.keep(loop(level(C.offset(spillway.left, 1.1, 'left'), (_, i) => t.points[i][1]), level(C.offset(spillway.right, 1.1, 'right'), (_, i) => t.points[i][1])), { under: .8, slope: 2.4, ledge: .4 });
  site.keep(C.plot([-5.4, 4.6, 52.4], [-2, 4.6, 52.4], [-3.6, 14.2, 62.6], [-6.4, 14.2, 62.6]), { under: .4, slope: 8, ledge: .1 }); // (under its rim, where that lies against the terraces' wall)
  // (its flank over the band shell never sees the sun: creepers hang there too)
  const brow = C.offset(spillway.left, 1.02, 'left'), sAt = (x: number, q: number): number => C.reach(brow, x, q).s; creeper(drains, 'Spillway creeper', C.part(brow, sAt(-19, 64), sAt(-19, 51)), 'left', t => 2 + .9 * Math.sin(t * 8), { seed: 4 });
  // THE STORM CHANNEL: a hundred metres; the copings of its lips are the baths' own, that go on up it (baths.ts)
  const channel = P.trough(drains, 'Storm channel', { paint: 'poured', bands: [[.6, 'tile']] }, s, { half: JOIN.half, left: W.outer, rightLip: W.inner, foot: (_, p, i) => Math.max(.5, (p[1] - s.points[i][1]) * .9), steepest: 78, floor: 'concrete-mid', coping: false, body: { base: () => BED - .5, rim: 1.2, rimPaint: 'trim', side: 'concrete-dark', open: ['last'] } });
  site.keep(loop(level(C.offset(channel.left, 1.3, 'left'), (_, i) => s.points[i][1]), level(C.offset(channel.right, 1.3, 'right'), (_, i) => s.points[i][1])), { under: .8, slope: 1.9, ledge: .5 });
  // THE FLUME: the reservoir's overflow, a banked left-hander. Open on its inner side where it comes down on the terrace, a wall of
  // 3.4 metres on its outer
  const flume = P.trough(drains, 'Flume', { paint: 'pool-wall', bands: [[.6, 'tile']] }, FLUME, { half: 4.6, left: q => .9 * C.ramp(q, .02, .1) * (1 - C.ramp(q, .5, .72)), rightLip: q => 3.4 * C.ramp(q, .02, .2) * (1 - C.ramp(q, .78, .94)), foot: 2.9, floor: 'pool-floor', coping: false, body: { base: () => -5.5, rim: .9, rimPaint: 'trim', side: 'stone', open: ['last'] } });
  const edge = C.lengthOf(flume.right); drains.coping(C.part(flume.right, edge * .12, edge * .86), 'left');
  site.keep(loop(level(C.offset(flume.left, 1, 'left'), (_, i) => FLUME.points[i][1]), level(C.offset(flume.right, 1, 'right'), (_, i) => FLUME.points[i][1])), { under: .8, slope: 1.9, ledge: .4 });

  // THE LOOKOUT, where he starts, with the reservoir at his back; and the landing under it in the west
  const z = plan.zone('Lookout'), pit = C.circle(-13, 91, 9.2, { y: Y.rim, from: 180, to: 360, step: 1.8 }), top = t.points[0], tl = spillway.left.points[0], tr = spillway.right.points[0], sl = channel.left.points[0], sr = channel.right.points[0];
  const deck = C.plot(RIM, flume.left.points[0], FLUME.points[0], flume.right.points[0], [12, Y.rim, 92.8], C.reverse(pit), [-24, Y.rim, 92.5], [-28.6, Y.rim, 89], C.reverse(GATE), tl, top, tr);
  z.ground('Lookout', 'terrace', deck, [], { spacing: 4 }); site.keep(level(deck, Y.rim), { ledge: 1.2 });
  const gate = P.ramp(z, 'West gate', 'concrete-mid', GATE, { down: 'right', to: Y.landing, steepest: 30, foot: 5, crown: 3, coping: false, side: 'concrete-dark', base: Y.landing - 3, open: ['last'] });
  const landing = C.plot(gate.foot, [-33.5, Y.landing, 90.5], [-37.8, Y.landing, 86.8], [-37.2, Y.landing, 80.2], sl, s.points[0], sr, [-20.8, Y.landing, 70]);
  z.ground('West landing', 'terrace', landing, [], { spacing: 4 });
  site.keep(level(C.plot(GATE, [-28.6, 0, 89], [-33.5, 0, 91], [-38, 0, 87], [-37.2, 0, 80], sl, sr, [-19.6, 0, 69.5]), Y.landing), { ledge: .8 });

  // THE SHORE: the ground between the cliff and the baths, and the ridge between the storm channel and the Round Pool
  const south = bank([-1, 36], BATH_ENDS.south), inside = C.part(C.offset(channel.right, .7, 'right'), 17, 1e3), ridge = C.lift(inside, (_, p) => Math.min(p[1] - .02, p[0] > -50 ? 0 : Math.max(0, C.reach(BATHS, p[0], p[2]).y)));
  const shore = C.plot(south, C.reverse(ridge), [-30, 0, 51.5], [-19, 0, 49], [-17.4, 0, 42.9], [-.4, 0, 44.4]); // (its corner lies under the spillway's end)
  z.ground('Shore', 'plaza', shore, [], { spacing: 4.4 }); site.keep(level(shore, -.2), { slope: 1.35, ledge: .3 });
  site.keep(level({ closed: true, points: BATHS.points }, BED - .3), { slope: 3, ledge: .3 });

  // THE HIGH ROAD back up (the line of its sea side goes on over the high wall: lookout.ts lays it)
  arcade(z, 'High road', WEST_ROAD, { width: 7.4, ground: (x, q) => C.lerp(-2.2, -4, C.ramp(Math.hypot(x + 13, q - 60), 84, 96)), span: 10.5, nose: [3, 0], inset: [2.5, 10], covered: { right: [[-86.9, 19.6], [-32, 85]], left: [[-94.3, 51], [-81.4, 76.6]] } });
  site.keep(loop(C.offset(WEST_ROAD, 3.9, 'left'), C.offset(WEST_ROAD, 3.9, 'right')), { slope: 1.6, ledge: .6 });
  return { spillway, channel, flume };
}
