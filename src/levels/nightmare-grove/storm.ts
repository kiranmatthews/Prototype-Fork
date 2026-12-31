import type { CustomComponent } from '../../level';
import { GROVE_PAINTED } from '../../nightmareGrove/ground';
import { DESCENT, FIELDS, LAST, LEAP, MOUTH, PIPE, SUMMIT } from './fields';
import { floorAt } from './land';

// THE STORM. It is far off when he sets out and over him at the end. Every stroke lights all of the picture for a second, in two soft
// pulses: then he sees the jungle he is running through, the road where it bends away, and from the bridge the mountain.
//
// What kills him shines or clicks, in any light: lightning never shows a danger that nobody could know of without it. In three places it
// does more than show. It burns a third off a page, it is the only lamp of another, and it fells a tree across the green.
//
// Most of it goes with him: a stroke on a beat strikes only while he is near it, and its beat begins when he comes (storm.ts).

const r2 = (v: number): number => Math.round(v * 100) / 100;
/** Where the storm holds its breath, or has a part of its own to play: [from, to] along the course. */
const quiet = (id: number, before: number, behind: number): readonly [number, number] => [FIELDS[id - 1].hall - before, FIELDS[id - 1].top + behind];

export function storm(add: (c: CustomComponent) => unknown, grp: number): void {
  const bolt = (x: number, s: number, data: NonNullable<CustomComponent['bolt']>, nm: string, up = 0): unknown => add({ t: 'bolt', p: [r2(x), r2(floorAt(Math.min(MOUTH, Math.max(0, s))) + up), r2(-s)], bolt: data, grp, nm });
  /** When he comes past `at`. */
  const cued = (x: number, s: number, at: number, data: NonNullable<CustomComponent['bolt']>, nm: string, up = 0, quake?: number): unknown => add({ t: 'bolt', p: [r2(x), r2(floorAt(Math.min(MOUTH, Math.max(0, s))) + up), r2(-s)], bolt: data, cue: { by: 'runner', zone: [0, r2(floorAt(at) + 5), r2(-at), 40, 22, 3], ...(quake ? { quake } : {}) }, grp, nm });

  // ---- With him, all along the road: to his left and to his right by turns, nearer and more often the further he gets. The road is cut into
  // stretches of some fifty metres, each with a stroke of its own that begins when he comes into it, so that it stands ahead of him, and no two
  // of them ever go at once. (Where the storm has something to do of its own there is none of these.)
  const own = [quiet(11, 0, 0), quiet(13, 26, 0), quiet(15, 26, 14), quiet(16, 4, 4), quiet(17, 14, 4), [FIELDS[17].from - 4, FIELDS[18].to] as const], lot = (n: number): number => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5; return v - Math.floor(v); };
  let from = 6, i = 0; for (const [a, b] of [...own, [MOUTH - 8, MOUTH] as const]) {
    const n = Math.round((a - from) / 52); for (let k = 0; k < n; k++, i++) {
      const long = (a - from) / n, s = from + (k + .5) * long; if (s > SUMMIT - 16 && s < DESCENT) continue; // (the bridge has two of its own, and a stroke lights nothing that comes within a second of another)
      const near = Math.min(1, s / FIELDS[13].to), aside = (i % 2 ? 1 : -1) * (76 - 38 * near + 14 * lot(i + 40));
      bolt(aside, s, { every: r2(11.5 - 4.5 * near + 3 * lot(i + 80)), phase: r2(.5 + 1.9 * lot(i + 7)), reach: r2(Math.hypot(aside, long / 2)), high: Math.round(110 + 60 * lot(i + 3)), lean: [Math.round(-aside * .4 * lot(i + 9)), Math.round(-30 - 40 * lot(i + 5))], flash: r2(.55 + .35 * near), seconds: r2(.8 + .4 * lot(i + 11)), thunder: r2(.35 + .4 * near) }, 'Lightning in the jungle');
    }
    from = b;
  }
  // ---- The bridge: some steps on to it, when all of the sky is before him, and far away, behind everything, the first great one. He sees where
  // he is going.
  cued(190, SUMMIT + 560, SUMMIT + 8, { high: 420, lean: [-60, -30], flash: 1, seconds: 1.7, thunder: .8 }, 'Behind the mountain'); cued(-150, SUMMIT + 420, SUMMIT + 22.5, { high: 380, lean: [40, 20], flash: .85, seconds: 1.4, thunder: .7 }, 'Over the river');
  for (const [d, x] of [[30, 70], [66, -60]]) cued(x, DESCENT + d + 46, DESCENT + d, { high: 200, flash: .8, seconds: 1, thunder: .6 }, 'Beside the way down');

  // ---- 11: under every pipe with a wire on it hangs what the wire goes to. It hangs in the shadow; in a flash one sees it. (The crosses on the
  // paper say the same: nobody needs his eyes for this, but whoever has them is the first to know.)
  {
    const f = FIELDS[10], grpf = 100 + f.id, vertices: number[] = [], colors: number[] = [], indices: number[] = [], o = f.from + 22;
    for (const { x, from, to, right } of f.plan.rails ?? []) if (!right) for (let v = from + 2.4; v < to - 1; v += PIPE.foot) for (const [dx, dy] of [[-.075, 0], [.075, 0], [0, .1]]) {
      const n = 6, first = vertices.length / 3, y = f.floor + PIPE.high - .36 + dy, r = .07;
      for (const [k, dz] of [[0, -.24], [1, .24]]) for (let j = 0; j < n; j++) { const a = j / n * Math.PI * 2; vertices.push(r2(x + dx + Math.cos(a) * r), r2(y + Math.sin(a) * r), r2(-(f.from + v - o) + dz)); colors.push(...(k ? [.62, .05, .025] : [.42, .035, .02])); }
      for (let j = 0; j < n; j++) { const q = (j + 1) % n; indices.push(first + j, first + q, first + n + j, first + q, first + n + q, first + n + j); }
      // (the pale end that looks at him)
      const c = vertices.length / 3; vertices.push(r2(x + dx), r2(y), r2(-(f.from + v - o) + .25)); colors.push(.8, .62, .4); for (let j = 0; j < n; j++) { const a = j / n * Math.PI * 2; vertices.push(r2(x + dx + Math.cos(a) * r), r2(y + Math.sin(a) * r), r2(-(f.from + v - o) + .245)); colors.push(.8, .62, .4); } for (let j = 0; j < n; j++) indices.push(c, c + 1 + j, c + 1 + (j + 1) % n);
    }
    add({ t: 'mesh', p: [0, 0, r2(-o)], vertices, colors, indices, tex: GROVE_PAINTED, solid: false, seen: 'pipes', castShadow: false, grp: grpf, nm: 'What the wires go to' });
    bolt(34, f.from + 34, { every: 5.2, phase: .4, reach: 62, high: 130, flash: .8, seconds: 1.1, shows: 'pipes', thunder: .4 }, 'Over the pipes');
  }
  // ---- 13: into the frame of the page, as he comes up to it. When its lamp is on again a third of it is gone.
  { const f = FIELDS[12]; cued(-8.4, f.from + 8, f.hall - 24, { high: 120, lean: [-22, -26], flash: .9, seconds: .9, thunder: 1 }, 'Into the page', 6.6, .25); }
  // ---- 15: the lamp of that field. It counts from when he comes, so that the first one falls as he gets to the logs, on every try.
  { const f = FIELDS[14]; bolt(-26, f.from + 14, { every: 4.2, phase: .5, reach: 43, high: 140, lean: [18, -36], flash: .85, seconds: 1.5, thunder: .5 }, 'The lamp of the page'); }
  // ---- 19: as he leaves the edge all of it stands white: the mountain, the far side, and what is under him.
  { const lip = LAST - LEAP.hole; cued(150, lip + 420, lip - 5, { high: 380, lean: [-50, -20], flash: 1, seconds: 1.7, thunder: .9 }, 'As he jumps'); }
  cued(60, LAST + 130, LAST + 34, { high: 200, flash: .9, seconds: 1.2, thunder: .8 }, 'Over the last of the road'); cued(-44, MOUTH + 40, MOUTH - 22, { high: 160, flash: .8, seconds: 1, thunder: .9 }, 'Over the mouth of the tunnel');
}
