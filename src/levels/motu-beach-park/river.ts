import * as C from '../../parkKit/curves';
import type { Point } from '../../parkKit/curves';
import { painted, shore, type ShoreMouth } from '../../parkKit/shore';
import { crest } from '../../parkKit/wave';
import { honu } from './honu';
import { HONU, HULL, MARAE_SHORE, RIVER, SEA, WAKA, bank, bed, pro, xz, type XZ } from './lines';
import type { Site } from './site';

// THE RIVER: its outer bank from end to end, its bed, the shores of its three islands (the Great Honu, the Marae, the Waka),
// and The Break, the wave its northern bank stands up into.

/** Where one rides into it over a bank instead of a coping. */
export const MOUTHS = {
  south: { at: [-8.6, 40], width: 15, ease: 6, steepest: 30, foot: 7, crown: 5 },
  snake: { at: [-60.5, 32.5], width: 12, ease: 5, steepest: 30, foot: 6, crown: 4 },
  arena: { at: [57.8, 22.7], width: 9, ease: 6, steepest: 38, foot: 5, crown: 3.2 },
} satisfies Record<string, ShoreMouth>;

export function river({ plan }: Site): void {
  const z = plan.zone('River'), depth = (p: Point): number => p[1] - bed(p[0], p[2]), to = (_: number, p: Point): number => bed(p[0], p[2]);
  const outer = shore(z, 'River', RIVER, { down: 'in', to, foot: (_, p) => Math.max(.6, depth(p) * .9), mouths: Object.values(MOUTHS), mouthPaint: 'lagoon-floor', gaps: [{ at: xz(pro(89.4)), width: 9 }],
    paint: ([x, , q]) => x > 43 && q > -56 ? ['band-coral', 'sun'] : q < -72 || x > 43 ? ['band', 'wave'] : q < -30.2 || x > 0 && q < -5.5 && x < 43.4 ? ['band-coral', 'reef'] : ['band', 'lagoon'] });
  // THE GREAT HONU lies in it: his whole outline is one coping, laid back at his nose, his tail and his hind flippers
  const t = honu(plan.zone('Honu'), 'The Great Honu', { at: HONU.at, way: HONU.way, y: 0, size: HONU.size });
  const turtle = shore(z, 'Honu shore', t.lip, { down: 'out', to, foot: (_, p) => Math.max(.5, depth(p) * .84), mouths: t.mouths.map(m => ({ ...m, at: [m.at[0], m.at[1]] as XZ })), least: 1.6, mouthPaint: 'lagoon-floor', paint: () => ['band-lava', 'lagoon'] });
  // THE MARAE's shore: masonry, with point bars let into its low western side where one rides up on it
  const isle = shore(z, 'Marae shore', MARAE_SHORE, { down: 'out', to, foot: (_, p) => Math.max(.8, depth(p) * .9), gaps: [{ at: xz(pro(111)), width: 9 }], mouthPaint: 'basalt', mouths: [
    { at: [-5.6, -30.6], width: 10, ease: 5, steepest: 30, foot: 5, crown: 3.4 }, { at: [-22, -50], width: 11, ease: 5, steepest: 28, foot: 5, crown: 3.4 }, { at: [-37.6, -66.4], width: 6, ease: 4, steepest: 30, foot: 5, crown: 3.4 },
    { at: [37.3, -68.9], width: 11, ease: 5, steepest: 33, foot: 7, crown: 1.4 },
  ], paint: p => p[0] > -18 && p[2] < -60 || p[0] > 14 ? ['band', 'stone-pale'] : ['band', 'stone'] });
  // THE WAKA: a canoe whose two gunwales are the copings of a spine
  const canoe = shore(z, 'Waka hull', HULL, { down: 'out', to, foot: (_, p) => depth(p) * .85, band: .5, paint: () => ['band-coral', 'carved'] });
  z.ground('Waka', 'deck', HULL, [], { spacing: 2 });
  const a = WAKA.way * Math.PI / 180;
  for (const [s, h] of [[1, 5.6], [-1, 7.4]] as const) {
    const e: XZ = [WAKA.at[0] + Math.sin(a) * 12.2 * s, WAKA.at[1] - Math.cos(a) * 12.2 * s], n = C.straight([e[0], .7, e[1]], [e[0] + Math.sin(a) * 3.4 * s, .7, e[1] - Math.cos(a) * 3.4 * s], 1.1);
    z.loft('Waka post', 'carved', n, q => { const up = h * (.35 + .65 * q ** .6), w = .3 - .16 * q; return [[w, q * .6 - .2], [w * .6, up], [-w * .6, up], [-w, q * .6 - .2]]; });
  }
  painted(z, 'River', outer.foot, [turtle.foot, isle.foot, canoe.foot], { spacing: (_, q) => q < -70 ? 3.4 : 2.8, finest: 2.8, relief: (x, q) => bed(x, q) },
    (x, q) => q < -73.4 + 2.5 * Math.sin(x * .16) && x > -57 || x > 45.5 ? 'wave-deep' : 'lagoon-floor');

  // THE BREAK: what stands behind the lip of the northern bank, and is thrown over it where it breaks into the arena
  const lip = bank([-75, -78], [71.4, -65]), along = (x: number, q: number): number => C.reach(lip, x, q).s;
  crest(plan.zone('The Break'), 'Break', lip, { to: bed(0, -90), sea: SEA, crest: (_, p) => 1.1 + Math.max(0, p[1] - 2) * .34, curl: { from: along(47, -101), to: along(70, -72), radius: 5.2, turn: 212, ease: 9 } });
}
