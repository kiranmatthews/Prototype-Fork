import * as C from '../../parkKit/curves';
import type { Point } from '../../parkKit/curves';
import type { Zone } from '../../parkKit/plan';
import { ball, beam, cutout, disc, moved, space } from '../../parkKit/shapes';
import { surface, tube, turned, type Surface } from '../../parkKit/surfaces';
import { CREST } from './lines';
import { FELT, FLAT, SEEN } from './props/props';
import { RAD, tentacle } from './works';

// THE SEA SERPENT'S HEAD. The old coaster's station at the top of the first hill was the head of the beast the ride is named for, and it still is: one starts in its open mouth and drops down
// its tongue. It is the creature of the train (props/rides.ts, SERPENT_HEAD), ten times as large: sleepy, grinning, one tooth gone. The kraken has it by the nose, and that arm is all that holds it up. All of
// it is over the rider or beside him: from the brink he sees the park between the points of its teeth; from everywhere else in the park it looks down at whoever comes back.
//
// It is plaster on a timber frame, like everything here: whoever looks into it from behind sees the frame. The skaters hung their sheet in its teeth (hill.ts). It stands on the promenade on legs as thick as
// huts, like the monsters along the old road, and the crest with it: from down there it is one beast one rides through under, not a wood of posts. One leg broke off years ago.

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

/** Where its nose and its back are, what its upper head is measured from, and how high its upper lip is over a place: it hangs its head, and grins. (So low that whoever starts sees the points of its teeth along the
 * upper edge of his picture, and so high that the ninth arm and the burnt wheel stand free under them.) */
export const M = CREST - .1, NOSE = 83;
const BACK = 103, lip = (q: number): number => M + 9 + 3.6 * C.clamp((q - NOSE) / (BACK - NOSE), 0, 1) ** 1.6;
/** One tooth is gone: the second to the right of the middle, as he looks out. The one in the middle is of gold. */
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
  const high = round(ROUND, 9.2, NOSE + 1.6, BACK, (_, q) => lip(q) + .35), tip = round(ROUND, 9, NOSE + 1.5, BACK, (t, q) => lip(q) - 2.8 + .8 * Math.abs(t));
  for (let i = 1; i < ROUND.length - 2; i++) {
    if (i === GONE) continue; const side = (row: readonly V[], k: number): V[] => [.07 + k, .93 - k].map((t): V => [C.lerp(row[i][0], row[i + 1][0], t), C.lerp(row[i][1], row[i + 1][1], .5), C.lerp(row[i][2], row[i + 1][2], t)]), back = (row: readonly V[]): V[] => row.map(([x, y, q]): V => { const l = Math.hypot(x, q - 97) || 1; return [x - x / l * .75, y, q - (q - 97) / l * .75]; });
    const a = side(high, 0), b = side(tip, .07), c = back(b), d = back(a), mid = [0, 1, 2].map(k => (a[0][k] + a[1][k] + d[0][k] + d[1][k] + b[0][k] + c[1][k]) / 6) as unknown as V;
    z.put(`Serpent tooth ${i}`, i === 6 ? 'rail' : i % 2 ? 'white-trim' : 'cream-trim', skin([[a[0], a[1], d[1], d[0], a[0]], [b[0], b[1], c[1], c[0], b[0]], [c[0], c[1], c[1], c[0], c[0]]], mid), FLAT);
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
  // ---- THE ARM: up out of its gully beside the hill (with a knee, so that whoever comes down the witch, over the counter and through the gully rides under it), over the serpent's nose behind the nostrils, down the other side, and its tip curls up in front
  const fine = space([[33.3, -3.6, 45.8], [33.4, 1.7, 48.4], [33.5, 6.6, 52.6], [33.4, 10.8, 58.4], [32.5, 17, 68], [27.6, 28, 79], [17.6, 36.4, 85.4], [6.4, M + 16.5, 88.2], [-4, M + 16.3, 88.1], [-10.6, M + 12.8, 86.2], [-13.6, M + 8.2, 83], [-13.8, M + 4.2, 80.4], [-11.2, M + 2.6, 79], [-8.9, M + 4.4, 79], [-9.5, M + 6.3, 79.2], [-11, M + 6.3, 79.4]], .8), arm = C.curve(fine.points.filter((_, i, all) => i > all.length * .84 || i % (i > all.length * .72 ? 2 : 5) === 0)); // (its tip curls tightly, the rest of it is one long bend)
  // (nobody is stopped by it: it grows out of the side of the gully to which whoever holds X is carried in the bend)
  tentacle(z, 'Start arm', arm, { thick: 2.55, tip: .36, taper: .95, sides: 9, suckers: 1.75, holds: (_, t) => t < .5 ? [0, 8, 92] : t < .8 ? [0, M + 12, 96] : [-11, M + 4.6, 79.6] });
}

/** ITS LEGS: three of them as tall as the crest, its belly between them, and where the fourth broke off the skaters stood a crutch into the old foot. (Its first and its third: north, where its chin is; the others
 * under its cheeks. Between them everything is open, from one end of the promenade to the other.) */
export function serpentsLegs(z: Zone): void {
  // (radius, height, how far it bends forwards)
  const LEG = [[1.4, 23.35, 0], [1.75, 19.4, .1], [1.5, 14.4, -.6], [1.32, 11, -1.2], [1.02, 8.6, -.7], [.95, 3.8, .1], [1.3, .3, .2]] as const, places = [[-9.3, 0, 90, 352], [9.3, 0, 90, 8], [9.5, 0, 103.4, 14], [-9.5, 0, 103.4, 346]] as const;
  const bone = (from: number, to: number = LEG.length): Surface => { const part = LEG.slice(from, to); return tube(C.curve(part.map(([, y, q]): Point => [0, y, q])), (_t, _p, i) => part[i][0], 8, false); };
  z.repeat(places.slice(0, 3), w => {
    w.put('Serpent leg', 'green-trim', bone(0), SEEN);
    w.box('Serpent leg, felt', { top: 'green-trim', side: 'green-trim' }, [0, 0], [2, 2], 8, -.2, { ...FELT, rock: true });
  }, [0, 0, 0, 0]);
  z.repeat(places, w => {
    w.put('Serpent foot', 'green-trim', moved(ball([1.95, 1.25, 2.5], { sides: 9, rings: 3, from: 0 }), { at: [0, -.05, -.5] }), SEEN);
    for (const [x, q, turn] of [[-1.1, -2.2, 24], [0, -2.75, 0], [1.1, -2.2, -24]] as const) w.put('Serpent claws', 'cream-trim', moved(turned(0, 0, [[.46, -.5], [.36, .35], [.02, 1.15]], { sides: 5 }), { turn: [-98, turn, 0], at: [x, .32, q] }), SEEN);
    w.box('Serpent foot, felt', { top: 'green-trim', side: 'green-trim' }, [0, -.7], [3.2, 3.8], .95, -.2, { ...FELT, rock: true });
  }, [0, 0, 0, 0]);
  // the one that broke: its stump, a mattress under it, and THE CRUTCH
  const [x, , q] = places[3];
  z.put('Serpent stump', 'green-trim', moved(bone(0, 3), { at: [x, 0, q] }), SEEN); z.put('Serpent stump, end', 'plaster', moved(turned(0, 0, [[.02, -1.5], [.5, -1.1], [.9, -.35], [1.5, 0]], { sides: 7 }), { at: [x, 14.42, q - .6] }), SEEN);
  z.put('Crutch, mattress', 'red', beam([x - 2.3, 12.75, q - .6], [x + 2.3, 12.68, q - .6], 1.7, .62, true), SEEN);
  // (it was never nailed to anything. Whoever comes by sees it shake, and it comes down beside him along the way to the camp: two planks to grind out by, flat enough to roll over. The beast does not even blink)
  const c = q - .4, y = .14; z.wreck('Crutch', { does: 'topples', pivot: [x, y, c], from: { turn: -90, axis: [0, 0, 1] }, zone: [x - 6.5, 1.5, 101, 19, 4, 13.5], hold: .55, seconds: 1.25, back: 30 }, w => {
    const at = (l: number, off: number, up = 0): Point => [x - l, y + up, c + off]; for (const e of [-1, 1]) { w.put('Crutch', 'new', beam(at(-.02, e * .24), at(12.1, e * 1.75), .5, .24, true)); w.rail(C.curve([at(2.8, e * .57, .13), at(12, e * 1.74, .13)]), { bare: true, name: `Crutch, ${e < 0 ? 'north' : 'south'}` }); }
    for (const [l, half] of [[7.2, 1.05], [12.2, 2.2]] as const) w.put('Crutch', 'new', beam(at(l, -half, -.01), at(l, half, -.01), .42, .22, true));
  });
  // its belly, which the crest lies in: broad plates, one pale and one paler
  const hull = ([[88.4, .35], [91.6, .94], [95.4, 1.05], [99.3, 1.06], [103.3, .95], [106.9, .5]] as const).map(([d, k]): V[] =>
    ([[-7.42, 23.47], [-5.6, 22.1], [-2, 21.1], [2, 21.1], [5.6, 22.1], [7.42, 23.47]] as const).map(([a, y]): V => [a, 23.47 - (23.47 - y) * k, d]));
  for (let k = 0; k < 5; k++) z.put(`Serpent belly plate ${k % 2}`, k % 2 ? 'white-trim' : 'plaster', skin([hull[k], hull[k + 1]], [0, 40, 98]), SEEN);
  for (const [end, d] of [[hull[0], 200], [hull[5], 0]] as const) z.put('Serpent belly plate 0', 'plaster', skin([end, end.map(([a, , q]): V => [a, 23.47, q])], [0, 23, d]), SEEN);
}

/** ... AND ITS OTHER END, at the end of the promenade that says so: it comes up out of the paving, goes over the wave in one arch that everybody rides through under, dives, and its tip stands up by the sea wall. */
export function serpentsTail(z: Zone): void {
  const spine = 'mustard', part = (name: string, places: readonly V[], step: number, r0: number, r1: number, inside: V, spikes: readonly number[], sides: number): void => {
    const p = space(places, step).points, n = p.length - 1, r = (i: number): number => C.lerp(r0, r1, i / n);
    const away = (i: number): V => { const d = p[i].map((v, k) => v - inside[k]), a = p[Math.max(0, i - 1)], b = p[Math.min(n, i + 1)], w = [0, 1, 2].map(k => b[k] - a[k]), l = Math.hypot(...w), f = d.reduce((h, v, k) => h + v * w[k] / l, 0), o = d.map((v, k) => v - w[k] / l * f), m = Math.hypot(...o) || 1; return [o[0] / m, o[1] / m, o[2] / m]; };
    z.put(name, 'green-trim', tube(C.curve(p), (_t, _q, i) => r(i), sides), SEEN);
    // (its belly, on the inside of the bend, is a band laid over it; its spikes stand on the outside)
    const across = (i: number): V => { const o = away(i), a = p[Math.max(0, i - 1)], b = p[Math.min(n, i + 1)], w = [0, 1, 2].map(k => b[k] - a[k]), l = Math.hypot(...w); return [(w[1] * o[2] - w[2] * o[1]) / l, (w[2] * o[0] - w[0] * o[2]) / l, (w[0] * o[1] - w[1] * o[0]) / l]; };
    z.put(`${name}, belly`, 'plaster', skin(p.map((q, i): V[] => [-44, 0, 44].map(a => { const o = away(i), c = across(i), k = r(i) * (a ? 1.02 : 1.1); return [0, 1, 2].map(j => q[j] - o[j] * k * Math.cos(a * RAD) + c[j] * k * Math.sin(a * RAD)) as unknown as V; })), p.map((q): V => q)), SEEN);
    for (const t of spikes) { const i = Math.round(t * n), o = away(i), foot = p[i], big = r(i), out = (k: number): Point => [foot[0] + o[0] * big * k, foot[1] + o[1] * big * k, foot[2] + o[2] * big * k]; z.put(`${name}, spikes`, spine, tube(C.curve([out(.8), out(2.15)]), (_t, _q, k) => k ? .04 : big * .52, 5, false), SEEN); }
  };
  part('Serpent tail', [[-97, -1.6, 92.6], [-97, 1.6, 92.3], [-97.2, 5, 90.2], [-97.6, 6.5, 86.4], [-98.2, 5, 82.5], [-98.7, 1.6, 80.4], [-99, -1.6, 80]], 1.9, 1.32, 1.1, [-97.9, 0, 86.3], [.22, .36, .5, .64, .78], 8);
  part('Serpent tail, tip', [[-103, -1.4, 78.2], [-104.2, 1.2, 77.4], [-106.6, 4, 76.4], [-109.2, 6.6, 76], [-110.6, 9.4, 76.2], [-109.8, 12, 76.6]], 1.7, .98, .3, [-114, 9.5, 77], [.3, .5, .7], 7);
  // its fin
  const fin = cutout([[-.3, -.4], [-1.9, 1.1], [-1.5, 1.9], [-2.3, 3.1], [-.6, 2.7], [.2, 3.9], [.8, 2.5], [2.4, 2.4], [1.5, 1.4], [1.7, .5], [.3, -.3]], .22); for (const [paint, face] of [['red', fin.front], ['mustard', fin.edge], ['red', fin.back]] as const) z.put('Serpent tail, fin', paint, moved(face, { turn: [0, 24, 14], at: [-109.9, 11.6, 76.6] }), SEEN);
  // where it breaks out of the paving, and what stops whoever runs into it
  for (const [x, q, r] of [[-97, 92.4, 1.9], [-98.9, 80.2, 1.7], [-103.4, 77.9, 1.5]] as const) {
    z.put('Broken paving', 'concrete-dark', disc([x, .02, q], [0, 1, 0], r * 1.25, .01, 9, false), FLAT);
    for (const a of [20, 95, 160, 250, 320]) z.put('Broken paving', 'concrete-pale', beam([x + Math.cos(a * RAD) * r * .72, .5, q + Math.sin(a * RAD) * r * .72], [x + Math.cos(a * RAD) * r * 1.5, -.02, q + Math.sin(a * RAD) * r * 1.5], .8 + .4 * Math.sin(a), .16), SEEN);
    z.box('Serpent tail, felt', { top: 'green-trim', side: 'green-trim' }, [x, q], [r * 1.2, r * 1.2], 3.4, -.2, { ...FELT, rock: true });
  }
}
