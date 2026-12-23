import * as C from '../../parkKit/curves';
import type { Point } from '../../parkKit/curves';
import { plume, volcano } from '../../parkKit/mountain';
import { RIVER, type XZ } from './lines';
import type { Site } from './site';

// THE MOUNTAIN: cut rock with fire in its crater and smoke over it.

/** The rock, laid last: it stays clear of all that was ridden into it, and of the ground at its foot. */
export function mountain(site: Site): void {
  const { plan } = site;
  site.keep({ closed: true, points: ([[-97, 10], [-94.6, 40], [-84, 34], [-76, 24], [-60, 24], [-40, 20], [-2, 40], [1.4, 34], [-22, 0], [-80, 0]] as const).map(([x, q]) => [x, -.6, q] as Point) }, { slope: 1.5, ledge: .5 });
  const table: readonly (readonly [bearing: number, reach: number])[] = [[0, 50], [30, 62], [60, 74], [90, 80], [120, 66], [150, 30], [210, 30], [262, 88], [298, 89], [318, 76], [340, 58], [360, 50]];
  const wide = (b: number): number => { let k = 1; while (k < table.length - 1 && table[k][0] < b) k++; const [a0, r0] = table[k - 1], [a1, r1] = table[k], own = C.lerp(r0, r1, C.clamp((b - a0) / (a1 - a0), 0, 1)), c = Math.cos(b * Math.PI / 180); return c < -.02 ? Math.min(own, 10.2 / -c) : own; };
  // (its foot ends short of the lagoon, wherever a ray from the crater meets the river's lip)
  const dry = (b: number): number => { const x = Math.sin(b * Math.PI / 180), q = -Math.cos(b * Math.PI / 180); for (let r = 30; r < 100; r++) { const at: XZ = [-13 + x * r, 91 + q * r]; if (at[1] < 60 && (C.reach(RIVER, ...at).distance < 2.4 || at[0] > -84 && at[1] < 40)) return r - 1; } return 100; };
  volcano(plan.zone('Volcano'), 'Volcano', { at: [-13, 91], foot: b => Math.min(dry(b), wide(b)), base: -5, rim: 46, crater: 8, depth: 27, hollow: 1.2, ribs: 13, rough: .9, seed: 7, clear: site.clear, sides: 96, rows: 18 });
  plume(plan.zone('Smoke'), 'Smoke', [-13, 32, 93], { tall: 34, lean: [16, 8], puffs: 7, size: 3.4 });
}
