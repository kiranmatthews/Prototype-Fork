import { arcade } from '../../parkKit/arcade';
import * as C from '../../parkKit/curves';
import type { Curve, Point } from '../../parkKit/curves';
import { plume, volcano } from '../../parkKit/mountain';
import * as P from '../../parkKit/parts';
import { GATE, RIM, SNAKE, TONGUE, WEST_ROAD, Y } from './lines';
import { level, loop, type Site } from './site';

// FIRE: the rim he starts on with the crater at his back, the two ways the lava comes down (the Tongue, the Snake), the high
// road that climbs back, and the mountain itself.

/** The lips of the Tongue's chute, which the terraces beside it are laid up to. */
export interface Chute { left: Curve; right: Curve }

export function fire(site: Site): Chute {
  const { plan } = site, z = plan.zone('Fire'), lava = plan.zone('Lava');
  // THE TONGUE: 22 metres in one breath, down a chute of black glass with lava on both its lips
  const t = TONGUE, half = (q: number): number => C.lerp(5.6, 8, C.ramp(q, .15, 1));
  const tongue = P.trough(lava, 'Tongue', { paint: 'lava-stone', bands: [[.5, 'band-lava']] }, t, { half, left: q => 2.6 * C.ramp(q, .03, .3) * (1 - C.ramp(q, .76, .95)), foot: 2.6, floor: 'cinder-dark', coping: false, body: { base: (_, p) => p[1] - 6, rim: 1, rimPaint: 'basalt', side: 'lava-stone' } });
  site.keep(loop(level(C.offset(tongue.left, 1.1, 'left'), (_, i) => t.points[i][1]), level(C.offset(tongue.right, 1.1, 'right'), (_, i) => t.points[i][1])), { under: .8, slope: 2.4, ledge: .4 });

  // THE SNAKE: a bank off the rim, a landing, and ninety metres of bends
  const s = SNAKE, tall = (q: number): number => 3.6 * C.ramp(q, .01, .12) * (1 - C.ramp(q, .84, .97));
  const snake = P.trough(lava, 'Snake', { paint: 'lava', bands: [[.6, 'band-lava']] }, s, { half: 7, left: tall, foot: q => Math.max(.5, tall(q) * .88), floor: 'ember', coping: false, body: { base: (_, p) => p[1] - 6, rim: 1.2, rimPaint: 'basalt', side: 'lava-stone', open: ['last'] } });
  for (const [lip, side] of [[snake.left, 'right'], [snake.right, 'left']] as const) { const l = C.lengthOf(lip); lava.coping(C.part(lip, l * .075, l * .885), side); }
  site.keep(loop(level(C.offset(snake.left, 1.3, 'left'), (_, i) => s.points[i][1]), level(C.offset(snake.right, 1.3, 'right'), (_, i) => s.points[i][1])), { under: .8, slope: 1.9, ledge: .5 });

  // THE RIM, where he starts, with the fire at his back; and the landing under it in the west
  const pit = C.circle(-13, 91, 9.2, { y: Y.rim, from: 180, to: 360, step: 1.8 }), top = t.points[0], tl = tongue.left.points[0], tr = tongue.right.points[0], sl = snake.left.points[0], sr = snake.right.points[0];
  const deck = C.plot(RIM, [25.3, Y.rim, 84.2], [23, Y.rim, 90.8], [12, Y.rim, 92.5], C.reverse(pit), [-24, Y.rim, 92.5], [-28.6, Y.rim, 89], C.reverse(GATE), tl, top, tr);
  z.ground('Rim', 'basalt', deck, [], { spacing: 4 }); site.keep(level(deck, Y.rim), { ledge: 1.2 });
  const gate = P.ramp(z, 'West gate', 'ember', GATE, { down: 'right', to: Y.landing, steepest: 30, foot: 5, crown: 3, coping: false, side: 'lava-stone', base: Y.landing - 3 });
  const landing = C.plot(gate.foot, [-33.5, Y.landing, 90.5], [-37.8, Y.landing, 86.8], [-37.2, Y.landing, 80.2], sl, s.points[0], sr, [-20.8, Y.landing, 70]);
  z.ground('West landing', 'basalt', landing, [], { spacing: 4 });
  site.keep(level(C.plot(GATE, [-28.6, 0, 89], [-33.5, 0, 91], [-38, 0, 87], [-37.2, 0, 80], sl, sr, [-19.6, 0, 69.5]), Y.landing), { ledge: .8 });

  // THE HIGH ROAD back up
  arcade(z, 'High road', WEST_ROAD, { width: 7.4, ground: (x, q) => C.lerp(-2.2, -4, C.ramp(Math.hypot(x + 13, q - 60), 84, 96)), span: 10.5, inset: [2.5, 2] });
  site.keep(loop(C.offset(WEST_ROAD, 3.9, 'left'), C.offset(WEST_ROAD, 3.9, 'right')), { slope: 1.6, ledge: .6 });
  return tongue;
}

/** The rock, laid last: it stays clear of all that was ridden into it, and of the ground at its foot. */
export function mountain(site: Site): void {
  const { plan } = site;
  site.keep({ closed: true, points: ([[-97, 12], [-86, 30], [-72, 28], [-62, 40], [-44, 46], [-20, 47], [1.4, 46], [1.4, 34], [-22, 28], [-80, 0]] as const).map(([x, q]) => [x, 0, q] as Point) }, { slope: 1.5, ledge: .5 });
  const table: readonly (readonly [bearing: number, reach: number])[] = [[0, 50], [30, 62], [60, 74], [90, 80], [120, 66], [150, 30], [210, 30], [262, 88], [298, 89], [318, 76], [340, 58], [360, 50]];
  const foot = (b: number): number => { let k = 1; while (k < table.length - 1 && table[k][0] < b) k++; const [a0, r0] = table[k - 1], [a1, r1] = table[k], own = C.lerp(r0, r1, C.clamp((b - a0) / (a1 - a0), 0, 1)), c = Math.cos(b * Math.PI / 180); return c < -.02 ? Math.min(own, 10.2 / -c) : own; };
  volcano(plan.zone('Volcano'), 'Volcano', { at: [-13, 91], foot, base: -5, rim: 39, crater: 8, depth: 20, hollow: 1.2, ribs: 13, rough: .9, seed: 7, clear: site.clear, sides: 96, rows: 18, streams: [{ bearing: 292, width: 2.8, down: .4, bend: 8 }] });
  plume(plan.zone('Smoke'), 'Smoke', [-13, 27, 93], { tall: 32, lean: [14, 6], puffs: 9, size: 3.6 });
}
