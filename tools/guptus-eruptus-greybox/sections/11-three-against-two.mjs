// The broken pipes of the organ stand in the sea and over the gallery: left, right, left, right, three to every two beats, a waltz over the march.
import { hash } from '../kit.mjs';
import { BAR, BEAT, DARK, LEFT, LIGHT, OVER, PALE, RIGHT, byBeat, closed, column, edge, flown, hang, on, slab } from './flight.mjs';
export const title = 'Third flight: three against two';
export function lay(line) {
  line.profile([[9.2, 0], [221.2, 21]], k => k.bend(157.3, -81.94).bend(19.7, 14).bend(19.7, -14).bend(33.7, -17.24));
}
// Where each stands, how far past the middle it closes his way, and where it has its foot. The first four stand in the sea. Under the others runs the gallery: they hang
// over it like a broken arch, from the flank (`stands` metres from the edge inwards the first of them reaches the ground) or from a stack outside of the road.
const PIPES = [[LEFT, 1], [RIGHT, 1], [LEFT, 1.5], [RIGHT, 1.5], [LEFT, 2, 32, 61], [RIGHT, 2, 32], [LEFT, 2.5, 0, 85], [RIGHT, 2.5, 34.5]].map(([side, e, stands = 0, foot = -2], i) => ({ s: on(2 + i * 2 / 3), side, e, stands, foot, wide: stands ? stands + 7 : 17 + e }));
const KEYS = [[1.27, 'R'], [1.97, 'L'], [2.63, 'R'], [3.28, 'L'], [3.95, 'R'], [4.62, 'L'], [5.29, 'R'], [5.95, 'L'], [7.09, '0']], LINE = flown(KEYS);
const HIGH = [[1, LEFT], [4, RIGHT], [5, LEFT]], LIFTS = [[2.2, 'J+'], [2.85, 'J-'], [4.2, 'J+'], [5.5, 'J-']]; // three boxes over the place where he hangs widest: for whoever has a thumb to spare; and when to press

export function draw(c) {
  slab(c, 'Slab 2', -2 - c.y0);
  PIPES.forEach(({ s, side, e, stands, foot, wide }, i) => {
    const nm = `Organ pipe ${i + 1}, from the ${side === LEFT ? 'left' : 'right'}`, u = q => -side * (e - q), ground = foot - c.y0 - c.h(s), color = side === LEFT ? DARK : PALE;
    closed(c, nm, s, side, e);
    c.draw(nm, b => {
      for (let q = 0, k = 0; q < wide; k++) { // a keyboard of thick pipes, as high as he can just see over
        const w = 2.2 + .9 * hash(nm, k), m = q + w / 2, low = q >= stands ? ground : -8.5 - 1.05 * m - 5 * hash(nm, k, 'end');
        column(b, c, s, u(m), w, low, m > 17 ? OVER - .5 * (m - 17) - 3 * hash(nm, k, 'top') : OVER, { ahead: q > e + 3 ? 1.2 * (hash(nm, k, 'a') - .5) : 0, color }); q += w;
      }
      for (let q = e + 4.6, k = 0; q < 17 + e; k++, q += 2.1) column(b, c, s, u(q), 1.2, 3, 7.6 + .55 * (q - e - 4) + 1.4 * hash(nm, k, 'high'), { color: side === LEFT ? '#5a6096' : '#868cb8' }); // and thin ones on it, where he could swing up to them
    });
    c.voice(s, i * BEAT * 2 / 3 % BAR, { u: u(1.3), deep: 4 }); // each sounds as he passes it
  });
  c.draw('Light on the edges', b => { for (const { s, side, e } of PIPES) edge(b, c, s, [-side * (e - .05), -7], [-side * (e - .05), OVER + .15]); }, LIGHT);
  for (const [i, side] of HIGH) c.boxes(PIPES[i].s + .6, 'w', { u: side * 7.4, lift: 8.2, float: true, nm: 'High at the side' });
  hang(c, LINE, 12, 222, [['Before the first pipe', [40, 44, 48]], ['After the last pipe', [180, 184, 188]]]);
}
export const legs = [
  { name: 'Three against two', from: 0, flow: true, *go(r) { yield* byBeat(r, r.all ? [...KEYS, ...LIFTS] : KEYS, 230.4); } },
];
