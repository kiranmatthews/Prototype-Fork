// The miners' cable, strung between two stacks over six pylons that stand in his way. From each hangs a counterweight, all swing as one, and he dances against them.
import { lerp } from '../kit.mjs';
import { LIGHT, PALE, bar, byBeat, columns, edge, face, flown, hang, on, slab, world } from './flight.mjs';
export const title = 'Second flight: partners';
export function lay(line) {
  line.profile([[9.6, 0], [221.6, 19]], k => k.bend(158.3, -87.23).bend(28.3, 14).bend(28.3, -14).bend(15.5, -8.06));
}
const PYLONS = [2, 3, 4, 5, 6, 7].map(on), BRACED = [on(3), on(7)], STACKS = [on(4.5), on(5.5)], WIDE = [0, 1, 2, 5]; // one on every beat; the low stacks between them on the half-beat
const KEYS = [[1.33, 'L'], [2.21, 'R'], [3.21, 'L'], [4.21, 'R'], [4.19, 'J+'], [4.89, 'J-'], [5.21, 'L'], [5.19, 'J+'], [5.89, 'J-'], [6.21, 'R'], [7.47, '0']], LINE = flown(KEYS);
const IRON = '#3b3a55', BEAM = '#8c7a74'; // the miners' things: dark iron, pale timber

export function draw(c) {
  slab(c, 'Slab 1', -2 - c.y0);
  PYLONS.forEach((s, i) => {
    const nm = `Pylon ${i + 1}`, sea = -2 - c.y0 - c.h(s), P = (u, v, a = 0) => world(c, s, u, v, a);
    face(c, nm, s, -1.7, 1.7, -40, 3.9);
    c.pendulum(`Counterweight ${i + 1}`, s, { foot: .9, len: 9.4, amp: .64, at: 0 }); // at its right end on ONE: the first of all flights that begins to the left. (It hangs so low that a thumb held still, which carries him along 5 m out and 1.5 m up, meets it)
    // Where no Jump is asked, whoever keeps it held down strikes a crosspiece on the pylon, or the brace over his way: else a thumb that stays still would carry him past them all.
    if (WIDE.includes(i)) face(c, `${nm} · crosspiece`, s, -4.4, 4.4, 4.2, 5.4);
    if (BRACED.includes(s)) face(c, `${nm} · brace`, s, -11, 11, 5.6, 7.7); // (drawn as a line of light only: a beam stood between him and the lens just when he has to swing)
    c.draw(nm, b => {
      const foot = [[-3, -2.4], [3, -2.4], [3, 2.4], [-3, 2.4]].map(([u, a]) => P(u, sea, a)), head = [[-1.7, -1.3], [1.7, -1.3], [1.7, 1.3], [-1.7, 1.3]].map(([u, a]) => P(u, -.8, a)); // the mast, up to where the weight swings through it
      for (let k = 0; k < 4; k++) b.quad(foot[k], foot[(k + 1) % 4], head[(k + 1) % 4], head[k], IRON); b.quad(...head, IRON);
      for (const a of [-1.2, 1.2]) { for (const u of [-1.45, 1.45]) bar(b, P(u, -1, a), P(u, 3.9, a), .5, IRON); bar(b, P(-1.5, -.6, a), P(1.5, 3.6, a), .32, IRON); bar(b, P(1.5, -.6, a), P(-1.5, 3.6, a), .32, IRON); }
      for (const side of [-1, 1]) { for (const a of [-1, 1]) bar(b, P(side * 1.6, -15, a), P(side * 10.6, -.1, a * .2), .5, BEAM); bar(b, P(side * 1.7, -7.6), P(side * 6.1, -7.6), .4, BEAM); }
      for (let v = -9; v > -42; v -= 8) { const k = 1.7 - (v + .8) * .0125, w = 1.35 - (v + .8) * .011; bar(b, P(-k, v, -w), P(k, v - 7, -w - .08), .3, BEAM); bar(b, P(k, v, -w), P(-k, v - 7, -w - .08), .3, BEAM); }
    });
    c.draw(`${nm} · where the weight strikes`, b => { for (const a of [-1.25, 1.25]) { bar(b, P(-1.8, 4, a), P(1.8, 4, a), .5, c.C.hurt); if (WIDE.includes(i)) bar(b, P(-4.4, 4.8, a), P(4.4, 4.8, a), .4, c.C.hurt); } for (const u of [-10.1, 10.1]) b.box(P(u, 3.6), [.3, 3.2, .9], c.yaw(s), c.C.hurt); });
  });
  // The cable runs over the ends of the gallows, one line on each side of him, and shows him the bend before he is in it.
  c.draw("The miners' cable", b => {
    const over = [[-3, 4.7, 3.6], ...PYLONS.map(s => [s, 10.6, 12.1]), [230.4 + 3, 4.7, 3.6]]; // [station, metres to the side, metres up]: a post on each slab, and the gallows
    for (const side of [-1, 1]) {
      over.slice(1).forEach((B, i) => { const A = over[i], sag = t => world(c, lerp(A[0], B[0], t), side * lerp(A[1], B[1], t), lerp(A[2], B[2], t) - 5.6 * t * (1 - t)); for (const t of [0, .25, .5, .75]) bar(b, sag(t), sag(t + .25), .22, BEAM); });
      for (const [s, u, v] of [over[0], over.at(-1)]) bar(b, world(c, s, side * u, -.5), world(c, s, side * u, v), .5, BEAM);
    }
  });
  STACKS.forEach((s, i) => { const nm = `Low stack ${i + 1}`; face(c, nm, s, -4, 4, -40, 1.9, 1.2); c.draw(nm, b => columns(b, c, [s - .6, s + 3], [-4, 4], 2, -2 - c.y0 - c.h(s), () => 1.9, PALE)); });
  c.draw('Light on the edges', b => {
    for (const s of PYLONS) for (const u of [-1.75, 1.75]) edge(b, c, s, [u, -7], [u, 3.6], -1.45);
    for (const s of BRACED) edge(b, c, s, [-10.3, 7.95], [10.3, 7.95], -1.25); for (const s of STACKS) edge(b, c, s, [-4, 1.9], [4, 1.9], -.7);
  }, LIGHT);
  PYLONS.forEach((s, i) => c.voice(s, i % 2 ? 1.6 : 0, { deep: 6.5 })); // a knock on every beat; between them the weights rush through the middle
  hang(c, LINE, 12, 222, [['Over the first stack', [112.5, 117, 121.5]], ['Over the second stack', [140.5, 145, 149.5]]]);
}
export const legs = [
  { name: 'Partners', from: 0, flow: true, *go(r) { yield* byBeat(r, KEYS, 230.4); } },
];
