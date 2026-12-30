// The second flight, from a ledge. The new thing is fire below: first a low wall right across, and Jump lifts him over it, as short a press as in every
// crater before; then left; then a floor of fire to cross on the way to the right, and over that Jump has to be held through the whole swing; and both once
// more. Four beats from one to the next, and a checkpoint behind each: it costs him a second to try the new thing again.
import { BEAT, HEAD, fly, pace, post, slab } from './fire.mjs';
export const name = 'The second flight';
const M = 18 * BEAT, BRINK = 53, LIFT = 49, FIRST = LIFT + 3.2 * M, G = i => FIRST + 4 * M * i, OFF = G(4) + 38; // the ledge's end; where the kite lifts him off it; the slabs; and where it sets him down on the next one
const LEDGE = OFF - 13, after = i => G(i) - HEAD * 18; // a slab shows itself when he is through the one before
export function build(k) {
  k.go(63).go(LEDGE - 71, { rise: 10 }).go(8); k.air(LIFT, OFF).shot(0, LEDGE, { ease: 30, camDist: 11, camHeight: 4.4, camPitch: 10, camFov: 70, follow: .72 });
  k.ledge(0, BRINK, { wide: 20, thick: 4, at: 10, where: 'the first ledge' }); k.crate(26.8, 0, 0).crate(43.6, 0, 0); pace(k, 13, LIFT, 18);
  k.crate(62, 0, 3.3).crate(68, 0, 3.3); // (two boxes in the air before the wall: whoever holds Jump goes through them, and knows what it does before he needs it)
  slab(k, '4, over it', G(0), 0, { deep: 2, high: 1.2, up: G(0) - 61 }); post(k, G(0) + 3.7, 0, 2.7, 'over the low fire');
  slab(k, '5, go left', G(1), -1, { edge: 1.5, up: after(0) + 2 }); post(k, G(1) + 3, -6.6, 2.7, 'before the first floor of fire');
  slab(k, '6, go right, over the fire', G(2), 1, { edge: 1.5, up: after(1), floor: G(1) + 17, floorUp: G(1) - 24 }); post(k, G(2) + 7, 6.6, 2.7, 'behind the first floor of fire');
  slab(k, '7, go left', G(3), -1, { edge: 1.5, up: after(2) }); post(k, G(3) + 3, -6.6, 2.7, 'before the second floor of fire');
  slab(k, '8, go right, over the fire', G(4), 1, { edge: 1.5, up: after(3), floor: G(3) + 17, floorUp: G(3) - 24 }); post(k, G(4) + 7, 6.6, 2.7, 'behind the second floor of fire'); // (for whoever comes to the ledge with the stick still over, and misses the one that stands there)
  return k.end();
}
const HANDS = { x: [[0, 0], ...[1, 2, 3, 4].map(i => [G(i) - 3 * M, i % 2 ? -1 : 1]), [OFF - 30, 0]], up: [[0, false], [53, true], [G(0) + 2 + .5 * M, false], ...[2, 4].flatMap(i => [[G(i) - 3 * M, true], [G(i) - 3 * M + 14.4, false]])] };
export function* ride(b, m, how) { yield* fly(b, how, HANDS); }
