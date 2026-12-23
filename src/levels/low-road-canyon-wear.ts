import { clamp, mix, smooth } from '../downhill/course';
import { dice, noise, round, shade, tint, type RoadKit, type Tint } from './low-road-kit';
import type { RoadScenery } from './low-road-scenery';

export interface Wear {
  finish: number;
  /** Lies along the broken edges and over them. */
  dirt: Tint;
  /** Where boards were thrown across the road: from metre, metres right of the middle, to metre, and which way they went. */
  marks: readonly (readonly [from: number, u: number, to: number, way: -1 | 1])[];
  /** Where SLOW is painted on the road: before the bends that want a slide. */
  slow: readonly number[];
  /** Mended pieces, a little darker or lighter than the road round them. */
  mended: Tint;
  /** Metres between one crack and the next, about. */
  cracks: number;
  seed: number;
}

/** What weather and wheels have done to the canyon's road and the forest's: cracks with tar run into them, mended pieces,
 * dirt over the broken edges, black marks on the way into the hard bends, the two lines painted across it, and the
 * barriers that shut it behind the start and behind the finish. */
export function wear(made: RoadScenery, { finish, dirt, marks, slow, mended, cracks, seed }: Wear): void {
  const { half, course } = made.kit.land, roll = dice(seed), tar = tint('#2b2829'), seam = tint('#3b3637'), white = tint('#d9d1c0');
  for (let s = 26; s < course.length - 16; s += 22 + roll() * 46) {
    const right = roll() < .5, long = 2.5 + roll() * 8, a = right ? .3 + roll() * .6 : -half + .4 + roll() * .5;
    made.patch(s, s + long, a, Math.min(a + 1.1 + roll() * 1.6, right ? half - .3 : -.3), shade(mended, .92 + roll() * .22), .05);
  }
  for (let s = 9; s < course.length - 16; s += cracks * (.5 + roll())) {
    // Across the road a crack runs nearly straight; along it, it wanders.
    const across = roll() < .45, at0 = roll() * 99, start = -half + .3 + roll() * half * 1.4, n = across ? 10 + Math.floor(roll() * 8) : 12 + Math.floor(roll() * 14);
    made.crack(Array.from({ length: n }, (_, i): [number, number] => across
      ? [s + noise(at0, i * .3) * .9 + noise(at0 + 3, i * 1.3) * .08, clamp(start + i * .4, -half + .1, half - .1)]
      : [s + i * .7, clamp(start + noise(at0 + 5, i * .18) * 1.1 + noise(at0 + 8, i * .9) * .08, -half + .1, half - .1)]), .012 + roll() * .016, seam);
  }
  made.joints(4, course.length, seam);
  for (const side of [-1, 1] as const) made.crumble(0, course.length, side, dirt, .55);
  for (const [from, u, to, way] of marks) for (const pair of [0, .55]) made.crack(Array.from({ length: 12 }, (_, i): [number, number] => { const t = i / 11; return [mix(from, to, t), u + pair * way * smooth(0, .3, t) + way * 1.5 * t * t]; }), .04, shade(seam, .8));
  for (const s of slow) made.slow(s);
  made.barrier(4); made.barrier(course.length - 3);
  made.patch(12, 12.45, -half + .34, half - .34, white, .02);
  for (const row of [0, 1]) for (let i = 0; i < 10; i++) made.patch(finish - 1.6 + row * .7, finish - .9 + row * .7, -3.4 + i * .68, -2.72 + i * .68, (i + row) % 2 ? tar : white, .015);
}

/** A dark strip under each edge of the road, a hand's breadth below it. The road and the ground beside it are laid in
 * steps of their own, which leaves cracks a hair wide between them, and at speed the bright sky twinkles through. */
export function hem(kit: RoadKit, colour: Tint): void {
  const { half, course } = kit.land, edge = half + .35, n = Math.ceil(course.length / 3);
  for (const side of [-1, 1]) {
    const across = [-.3, .02, .36].map(d => side * (edge + d)), vertices: number[] = [], colors: number[] = [], indices: number[] = [];
    if (side < 0) across.reverse();
    for (let i = 0; i <= n; i++) {
      const s = mix(0, course.length, i / n);
      for (const u of across) {
        const p = kit.point(s, u); vertices.push(round(p[0]), round(Math.min(p[1], kit.height(s, side * edge)) - .05), round(p[2])); colors.push(...colour);
      }
      if (i < n) for (const k of [i * 3, i * 3 + 1]) indices.push(k, k + 1, k + 3, k + 1, k + 4, k + 3);
    }
    kit.add({ t: 'mesh', p: [0, 0, 0], vertices, colors, indices, tex: 'solid', solid: false, castShadow: false, grp: 2, nm: 'Under the edge of the road' });
  }
}
