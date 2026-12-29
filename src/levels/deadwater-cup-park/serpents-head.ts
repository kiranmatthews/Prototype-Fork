import * as C from '../../parkKit/curves';
import type { Point } from '../../parkKit/curves';
import { letters } from '../../parkKit/letters';
import type { Zone } from '../../parkKit/plan';
import { ball, beam, cutout, moved, space } from '../../parkKit/shapes';
import { surface, turned, type Surface } from '../../parkKit/surfaces';
import { CREST } from './lines';
import { FELT, FLAT, SEEN } from './props/props';
import { RAD, tentacle } from './works';

// THE SEA SERPENT'S HEAD. The old coaster's station at the top of the first hill was the head of the beast the ride is named for, and it still is: one starts in its open mouth and drops down
// its tongue. It is the creature of the train (props/rides.ts, SERPENT_HEAD), ten times as large: sleepy, grinning, one tooth gone. The kraken has it by the nose, and that arm is all that holds it up. All of
// it is over the rider or beside him: from the brink he sees the park between the points of its teeth; from everywhere else in the park it looks down at whoever comes back.
//
// It is plaster on a timber frame, like everything here: whoever looks into it from behind sees the frame. The skaters hung their sheet in its teeth.

type V = readonly [number, number, number];
/** A skin over rows of corners, all listed the same way; each of its faces looks away from `core` (a place inside it, or one for each row). */
function skin(rows: readonly (readonly V[])[], core: V | readonly V[]): Surface {
  const s = surface(), n = rows[0].length, all = rows.flat(), mid = (j: number): V => typeof core[0] === 'number' ? core as V : (core as readonly V[])[Math.min(j, core.length - 1)];
  for (const p of all) { s.positions.push(...p); s.normals.push(0, 1, 0); s.uvs.push(p[0] + p[2], p[1]); }
  for (let j = 0; j + 1 < rows.length; j++) for (let i = 0; i + 1 < n; i++) {
    const a = j * n + i, b = a + 1, c = a + n, d = c + 1, far = (p: number, q: number): number => Math.hypot(...[0, 1, 2].map(k => all[p][k] - all[q][k])), m = mid(j);
    for (const [p, q, r] of far(a, d) <= far(b, c) ? [[a, b, d], [a, d, c]] : [[a, b, c], [b, d, c]]) {
      const [A, B, D] = [all[p], all[q], all[r]], u = [0, 1, 2].map(k => B[k] - A[k]), v = [0, 1, 2].map(k => D[k] - A[k]), w = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      if (Math.hypot(...w) < 1e-4) continue;
      if (w.reduce((h, x, k) => h + x * ((A[k] + B[k] + D[k]) / 3 - m[k]), 0) >= 0) s.indices.push(p, q, r); else s.indices.push(p, r, q);
    }
  }
  return s;
}
const power = (x: number, p: number): number => Math.sign(x) * Math.abs(x) ** p;
/** A line round the front of a head from its left cheek (west) round its nose to its right: `half` as wide, from `back` to `nose` along Z, as high as `y` says by how far round it is (-1 to 1) and how far back. */
const round = (steps: readonly number[], half: number, nose: number, back: number, y: (t: number, q: number) => number): V[] => steps.map((t): V => { const a = t * 90 * RAD, q = back + (nose - back) * power(Math.max(0, Math.cos(a)), .7); return [power(Math.sin(a), .72) * half, y(t, q), q]; });
const ROUND = [-1, -.84, -.68, -.52, -.37, -.22, -.075, .075, .22, .37, .52, .68, .84, 1] as const;

/** Where its nose and its back are, what its upper head is measured from, and how high its upper lip is over a place: it hangs its head, and grins. (High enough that from the brink the ninth arm and the
 * burnt wheel stand free under its teeth and under the sheet.) */
const M = CREST + 2, NOSE = 83, BACK = 103, lip = (q: number): number => M + 9 + 3.6 * C.clamp((q - NOSE) / (BACK - NOSE), 0, 1) ** 1.6;
/** One tooth is gone: the third to the right of the middle, as he looks out. */
const GONE = 8;

export function serpentsHead(z: Zone): void {
  const core: V = [0, M + 13, 98], up = (front: number, rear: number) => (_t: number, q: number): number => C.lerp(M + front, M + rear, C.clamp((q - NOSE) / (BACK - NOSE), 0, 1) ** .8);
  // ---- the upper jaw and the skull: a lip, a fold over it, the long nose, the brow. (One name and paint, sharp at every edge: the ink draws its planes)
  const at = (_t: number, q: number): number => lip(q), inner = round(ROUND, 8.9, NOSE + 2.2, BACK, at), low = round(ROUND, 10.3, NOSE + .5, BACK, (_, q) => lip(q) - .15), fat = round(ROUND, 10.9, NOSE, BACK, (_, q) => lip(q) + 1.3), fold = round(ROUND, 10.1, NOSE + .9, BACK, (_, q) => lip(q) + 2.3);
  const cheek = round(ROUND, 9, NOSE + 2, BACK, up(12.6, 18)), nose = round(ROUND, 6.4, NOSE + 3.6, BACK, up(13.9, 20)), ridge = round(ROUND, 2.6, NOSE + 6, BACK, up(14.6, 21));
  z.put('Serpent lip', 'green-trim', skin([inner, low, fat, fold], [0, M + 11.4, 95]), SEEN); z.put('Serpent skull', 'green-trim', skin([fold, cheek, nose, ridge, ridge.map(([, y, q]): V => [0, y + .25, q])], core), SEEN);
  // (its palate: the ribbed roof one looks up into)
  z.put('Serpent palate', 'red', skin([inner, inner.map(([x, y, q]): V => [x * .55, y + 1.7, C.lerp(q, 96, .3)]), inner.map(([, y, q]): V => [0, y + 2.3, C.lerp(q, 97, .5)])], [0, M + 34, 96]), FLAT);
  // ---- its teeth: large square ones side by side
  const high = round(ROUND, 9.2, NOSE + 1.6, BACK, (_, q) => lip(q) + .35), tip = round(ROUND, 9, NOSE + 1.5, BACK, (t, q) => lip(q) - 2.5 + .5 * Math.abs(t));
  for (let i = 1; i < ROUND.length - 2; i++) {
    if (i === GONE) continue; const side = (row: readonly V[], k: number): V[] => [.04 + k, .96 - k].map((t): V => [C.lerp(row[i][0], row[i + 1][0], t), C.lerp(row[i][1], row[i + 1][1], .5), C.lerp(row[i][2], row[i + 1][2], t)]), back = (row: readonly V[]): V[] => row.map(([x, y, q]): V => { const l = Math.hypot(x, q - 97) || 1; return [x - x / l * .75, y, q - (q - 97) / l * .75]; });
    const a = side(high, 0), b = side(tip, .07), c = back(b), d = back(a), mid = [0, 1, 2].map(k => (a[0][k] + a[1][k] + d[0][k] + d[1][k] + b[0][k] + c[1][k]) / 6) as unknown as V;
    z.put(`Serpent tooth ${i}`, i % 2 ? 'white-trim' : 'cream-trim', skin([[a[0], a[1], d[1], d[0], a[0]], [b[0], b[1], c[1], c[0], b[0]], [c[0], c[1], c[1], c[0], c[0]]], mid), FLAT);
  }
  // ---- its eyes: heavy lids, half shut. It looks down at whoever comes back up its tongue, and after everybody else
  for (const e of [-1, 1]) {
    const p: V = [e * 5.1, M + 20.7, 92], r = 4.3, shut = e < 0 ? 16 : 3;
    z.put(`Serpent eye ${e}`, 'white-trim', moved(ball(r, { sides: 18, rings: 7, from: -.85, to: .85 }), { at: p }), FLAT);
    z.wreck(e < 0 ? 'Serpent, left eye' : 'Serpent, right eye', { does: 'watches', pivot: p, looks: [e * -.15, -.24, -.96], turn: [26, 20] }, w => w.put(`Serpent pupil ${e}`, 'night', moved(ball(r * 1.03, { sides: 14, rings: 1, from: .9 }), { turn: [-104, 0, e * 9], at: p }), FLAT));
    z.put(`Serpent lid ${e}`, 'green-trim', moved(ball(r * 1.14, { sides: 16, rings: 5, from: 0 }), { turn: [-shut, 0, e * -8], at: p }), SEEN);
    z.put('Serpent nostril', 'green-trim', moved(ball([1.6, 1.4, 1.9], { sides: 10, rings: 3, from: -.2 }), { at: [e * 2.9, M + 12.7, 85.4] }), SEEN); z.put('Serpent nostril hole', 'night', moved(ball([.8, .3, .7], { sides: 9, rings: 1, from: 0 }), { turn: [-70, e * 10, 0], at: [e * 3, M + 13, 83.75] }), FLAT);
    // the corner of its mouth, where its jaws hang together: behind the tracks that come in at its gills. Red inside, like its palate
    const lips = [[7.4, 104.2], [10.5, 104.4], [11.1, 103], [10.2, 101.5], [7.9, 101.3]] as const, ring = (y: number, w: number): V[] => lips.map(([x, q]): V => [e * (9.3 + (x - 9.3) * w), y, 102.8 + (q - 102.8) * w]), mouth = [ring(CREST - 5, .7), ring(CREST - .6, 1), ring(CREST + 5, .74), ring(M + 9, .9), ring(lip(BACK) + 1.6, 1.25), ring(lip(BACK) + 1.7, .02)];
    z.put(`Serpent cheek ${e}`, 'green-trim', skin(mouth.map(r => r.slice(0, 4)), [e * 9.2, M + 5, 102.8]), SEEN); z.put(`Serpent gullet ${e}`, 'red', skin(mouth.map(r => [r[3], r[4], r[0]]), [e * 9.2, M + 5, 102.8]), SEEN); z.box(`Serpent cheek ${e}, felt`, { top: 'green-trim', side: 'green-trim' }, [e * 9.2, 102.8], [2.6, 2.6], CREST + 6, CREST - .5, FELT);
    const root: V = [e * 10.3, M + 14.4, 99.4], tips: V[] = [[e * 13.2, M + 24, 104.5], [e * 17.4, M + 20.4, 105.6], [e * 18.6, M + 15.2, 105.8], [e * 16.4, M + 10.6, 105]]; for (let i = 0; i < 3; i++) { const [a, b] = [tips[i], tips[i + 1]], dip = a.map((v, k) => C.lerp((v + b[k]) / 2, root[k], .16)) as unknown as V; for (const w of [1, -1]) z.put(`Serpent fin ${i % 2}`, i % 2 ? 'red' : 'mustard', skin([[a, dip, b], [root, root, root]], [root[0], root[1], root[2] + w * 30]), SEEN); }
    for (const q of tips) z.put('Serpent fin ribs', 'mustard', beam(root as unknown as Point, q as unknown as Point, .3), SEEN);
    // scales on its cheeks
    for (const [q, y] of [[95.4, 15], [98.6, 14.6], [97, 16.6], [100.4, 16.6]] as const) z.put('Serpent scales', 'green-dark', moved(cutout([[-1, .3], [-.88, -.4], [-.4, -.86], [.4, -.86], [.88, -.4], [1, .3], [.5, -.36], [-.5, -.36]].map(([a, b]) => [a * 1.15, b * 1.15] as const), .02).front, { turn: [0, 90 * e, 0], at: [e * (10.35 - (y - 13.6) * .32), M + y, q] }), FLAT);
  }
  z.put('Serpent uvula', 'red', moved(turned(0, 0, [[.01, -3.1], [.62, -2.9], [.86, -2.3], [.7, -1.6], [.34, -.9], [.3, 0]], { sides: 9 }), { at: [0, M + 13.1, 98.6] }), FLAT);
  // ---- a crest of spikes down its back
  for (const [q, y, r, h, back] of [[90, 17, 1.3, 4.6, 12], [95.2, 19, 1.8, 6.2, 24], [100.6, 20.4, 1.6, 5.4, 38]] as const) z.put('Serpent crest', 'mustard', moved(turned(0, 0, [[r, 0], [r * .7, h * .5], [.02, h]], { sides: 6 }), { size: [.6, 1, 1.25], turn: [back, 0, 0], at: [0, M + y - .4, q] }), SEEN);
  // ---- its lower jaw hangs either side of the tongue; the tongue covers the rest of it
  const deep = (t: number): number => CREST - 1.2 - 5.8 * Math.max(0, Math.cos(t * 90 * RAD)) ** .7;
  for (const e of [-1, 1]) {
    const part = ROUND.filter(t => t * e > .3).map(Number), near = 88, row = (half: number, nose2: number, down: number): V[] => round(part, half, nose2, near, t => deep(t) - down), heart: V = [e * 5.5, CREST - 6, near];
    z.put(`Serpent chin ${e}`, 'green-trim', skin([row(7.6, 81.6, .1), row(8.9, 80.6, -.15), row(10.6, 79.4, .6), row(10.9, 79.2, 1.6), row(9.6, 81, 3.4)], heart), SEEN); z.put(`Serpent throat ${e}`, 'plaster', skin([row(9.6, 81, 3.4), row(5.6, 83.4, 5)], heart), SEEN);
    row(9, 80.8, 0).forEach(([x, y, q], i) => { if (i > 5 || i === (e > 0 ? 1 : 9)) return; const h = e > 0 ? .9 + .25 * (i % 2) : 1.5 + .6 * (i % 2); z.put('Serpent lower teeth', i % 2 ? 'white-trim' : 'cream-trim', moved(turned(0, 0, [[.7, 0], [.56, h * .6], [.14, h]], { sides: 6 }), { at: [x, y - .1, q] }), SEEN); });
  }
  // ---- behind it the boards and the frame that nobody was meant to see
  const rim = [low, fat, fold, cheek, nose, ridge].map(r => r[0]), wall = [...rim, ...[...rim].reverse().map(([x, y, q]): V => [-x, y, q])].map(([x, y, q]): V => [x, y, q - .06]); z.put('Serpent back', 'timber-pale', skin([wall, wall.map(() => [0, M + 15, BACK - .06] as const)], [0, M + 15, BACK - 30]), SEEN); z.put('Serpent back', 'timber-pale', skin([[wall[0], wall[wall.length - 1]], [[0, M + 15, BACK - .06], [0, M + 15, BACK - .06]]], [0, M + 15, BACK - 30]), SEEN);
  const bar = (a: Point, b: Point, w: number): void => z.put('Serpent frame', 'timber', beam(a, b, w), SEEN), top = lip(BACK);
  bar([-9.6, top + 1.4, BACK + .16], [9.6, top + 1.4, BACK + .16], .46); bar([-7.6, M + 17.2, BACK + .14], [7.6, M + 17.2, BACK + .14], .4); for (const x of [-6.8, -2.3, 2.3, 6.8]) bar([x, top - .2, BACK + .36], [x * .86, M + 19.6 - Math.abs(x) * .34, BACK + .36], .34); for (const e of [-1, 1]) bar([e * 6.4, top + 1.6, BACK + .6], [e * 2.6, M + 17, BACK + .6], .26);
  // ---- THE ARM: up out of its gully beside the hill, over the serpent's nose behind the nostrils, down the other side, and its tip curls up in front
  const fine = space([[31.9, -2.4, 53.8], [32.6, 5, 60.5], [32.4, 16, 70], [27.6, 28, 79], [17.6, 36.4, 85.4], [6.4, M + 16.5, 88.2], [-4, M + 16.3, 88.1], [-10.6, M + 12.8, 86.2], [-13.6, M + 8.2, 83], [-13.8, M + 4.2, 80.4], [-11.2, M + 2.6, 79], [-8.9, M + 4.4, 79], [-9.5, M + 6.3, 79.2], [-11, M + 6.3, 79.4]], .8), arm = C.curve(fine.points.filter((_, i, all) => i > all.length * .74 || i % 3 === 0)); // (its tip curls tightly, the rest of it is one long bend)
  tentacle(z, 'Start arm', arm, { thick: 2.9, tip: .36, taper: .95, sides: 9, suckers: 1.5, holds: (_, t) => t < .5 ? [0, 8, 92] : t < .8 ? [0, M + 12, 96] : [-11, M + 4.6, 79.6] });
  // ---- THE SHEET in its teeth
  const sheet: Point[] = [[-5.5, M + 4.75, NOSE + .5], [5.6, M + 5.05, NOSE + .5], [5.7, M + 7.5, NOSE + .35], [-5.4, M + 7.3, NOSE + .35]];
  const [a, b, c, d] = sheet, back = ([x, y, q]: Point): Point => [x, y, q - .04]; z.quad('Sheet', 'sheet', [a, b, c, d], SEEN); z.quad('Sheet', 'sheet', [back(b), back(a), back(d), back(c)], SEEN); for (const way of [180, 0]) letters(z, 'Sheet letters', 'DEADWATER', [.1, M + 5.18, NOSE + (way ? .56 : .38)], way, { high: 1.26, deep: .03, paint: 'spray-black', gap: .15, flush: true });
}
