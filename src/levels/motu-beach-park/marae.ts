import * as C from '../../parkKit/curves';
import type { Curve, Point } from '../../parkKit/curves';
import * as P from '../../parkKit/parts';
import type { Zone } from '../../parkKit/plan';
import { FACE, MARAE_SHORE, PROCESSION, Y, facade, pro, xz, type XZ } from './lines';
import { DARK, PALE, STEPS, STEPS_DARK, type Site } from './site';

// THE MARAE: an island of slabs between the river's arms, crisp where the river is soft. A low court in the west, a high one in
// the east, a façade between them that looks to the setting sun, and the temple at the end of the Procession.

/** A carved post. */
const post = (z: Zone, at: XZ, y: number, h: number, r = .5): void => z.turned('Carved post', 'carved', at, [[r * 1.2, 0], [r * 1.2, .9], [r, 1], [r * 1.12, h * .5], [r * .86, h * .53], [r, h - 1], [r * 1.35, h - .8], [r * 1.35, h - .15], [r * .3, h]], { y, sides: 7 });

export function marae({ plan }: Site): void {
  const z = plan.zone('Marae'), S0 = C.corner(MARAE_SHORE, [18, -31.2]), N0 = C.corner(MARAE_SHORE, [-18, -70]), long = FACE.long;
  const westSide = C.slice(MARAE_SHORE, [18, -31.2], [-18, -70]), eastSide = C.slice(MARAE_SHORE, [-18, -70], [18, -31.2]);
  const f = (a: number, y: number, o = 0): Point => facade(a, o, y), line = (y: number): Curve => ({ closed: false, points: [0, 4, 14, 16, 26, 28, 41, long].map(a => f(a, y)) });
  z.ground('Lower court', 'basalt', C.plot(westSide, line(0)), [], { spacing: 3 });
  z.ground('Upper court', 'terrace', C.plot(eastSide, line(Y.bank)), [], { spacing: 5 });
  // the façade: a wall in stretches, with a bank, a flight and a quarter in it
  for (const [a, b] of [[0, 4], [14, 28], [41, long]] as const) z.face('Façade', 'stone', C.curve([f(a, Y.bank), f(b, Y.bank)]), 0, 'left');
  z.face('Façade', 'stone', C.curve([S0, f(0, Y.bank)]), (_, p) => p[0] > 16 ? Y.bank - .01 : 0, 'left'); z.face('Façade', 'stone', C.curve([f(long, Y.bank), N0]), (_, p) => p[2] < -68 ? Y.bank - .01 : 0, 'left');
  P.ramp(z, 'Marae bank', 'basalt-dark', C.straight(f(4, Y.bank), f(14, Y.bank), 2), { down: 'left', to: 0, steepest: 26, foot: 5, crown: 2.6, coping: false, side: 'stone' });
  const steps = P.stairs(z, 'Marae steps', { at: xz(f(21, 0)), top: Y.bank, way: FACE.way, width: 9.6, steps: 16, paint: STEPS_DARK });
  for (const s of [-5.4, 5.4]) P.hubba(z, 'Marae hubba', DARK, steps, s, { over: .55, width: 1.1 });
  P.handrail(z, steps, 1.6, { paint: 'rail' });
  P.ramp(z, 'Sunset quarter', { paint: 'flower', bands: [[.5, 'band-coral']] }, C.straight(f(28, Y.bank), f(41, Y.bank), 2), { down: 'left', to: 0, foot: 3.2, side: 'stone' });

  // the temple at the end of the Procession, square to it: a flight between two banks, and a roll-in to the wave behind
  const S = 130, N = 142, T = Y.temple, edge = (s: number, r: number): Point => pro(s, r, T);
  z.ground('Temple', 'terrace', { closed: true, points: [edge(S, -11), edge(S, -8), edge(S, 8), edge(S, 11), edge(N, 11), edge(N, 5.5), edge(N, -5.5), edge(N, -11)] }, [], { spacing: 6 });
  z.face('Temple wall', 'stone-pale', C.curve([edge(N, -5.5), edge(N, -11), edge(S, -11), edge(S, -8)]), Y.bank, 'left'); z.face('Temple wall', 'stone-pale', C.curve([edge(S, 8), edge(S, 11), edge(N, 11), edge(N, 5.5)]), Y.bank, 'left');
  const flight = P.stairs(z, 'Temple steps', { at: xz(pro(S)), top: T, way: 180 + PROCESSION, width: 6, steps: 16, paint: STEPS });
  for (const s of [-1, 1]) {
    P.hubba(z, 'Temple hubba', PALE, flight, s * 3.5, { over: .55, width: 1 });
    P.ramp(z, 'Temple bank', 'basalt', { closed: false, points: s > 0 ? [edge(S, -8), edge(S, -4)] : [edge(S, 4), edge(S, 8)] }, { down: 'right', to: Y.bank, steepest: 27, foot: 5, crown: 2.6, coping: false, side: 'stone-pale' });
  }
  P.ramp(z, 'Temple roll-in', 'terrace', { closed: false, points: [edge(N, -5.5), edge(N, 0), edge(N, 5.5)] }, { down: 'left', to: Y.bank, steepest: 27, foot: .6, crown: 3.4, coping: false, side: 'stone-pale' });
  for (const [s, r] of [[131.6, -9.6], [131.6, 9.6], [140.4, -9.6], [140.4, 9.6]] as const) post(z, xz(pro(s, r)), T, 7.6, .52);
  for (const [s, r] of [[116, -6.4], [116, 6.4], [123, -9.4], [123, 9.4]] as const) post(z, xz(pro(s, r)), Y.bank, 5.2, .42);

  // to skate in the courts: a seat that follows the river, a slab to manual, a ledge square to the façade
  P.ledge(z, 'River seat', DARK, C.lift(C.offset(C.part(westSide, 37, 60), 5.4, 'right'), .55), { width: 1.3, base: 0 });
  P.pad(z, 'Court pad', { top: 'trim', side: 'stone-pale' }, [3, -59.5], [13, 3.6], Y.bank + .4, Y.bank, { yaw: 14 });
  P.ledge(z, 'Court ledge', PALE, C.lift(C.straight([6, 0, -50.5], [18.5, 0, -47.6], 20), Y.bank + .6), { width: 1.4, base: Y.bank });
  for (const [x, y, q, h] of [[21, 3.2, -33.6, 11], [-13, 3.2, -67.4, 11]] as const) z.palm([x, y, q], h);
}
