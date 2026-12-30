// The first flight. The kite takes him into the picture, and for six seconds nothing stands there: fruit leads him out to the right, to a checkpoint, and
// boxes to the left. Then the same swing three times with fire: right, left, right. Five beats from one to the next: two to swing, three to hang there and
// look. What he has to learn is that the stick stays over: he hangs like a pendulum, and who lets go swings back.
import { BEAT, HEAD, fly, post, slab } from './fire.mjs';
export const name = 'The first flight';
const M = 18 * BEAT, OUT = 46, BACK = OUT + 5 * M, GATES = [1, 2, 3].map(i => BACK + 5 * M * i), OFF = GATES[2] + 42; // a beat in metres; where he is out to the right for the first time, and to the left; the three slabs; and where the kite sets him down on the ledge
const LEDGE = OFF - 13;
export function build(k) {
  // Level until he has swung, then 5 m up to the ledge.
  k.go(40).go(LEDGE - 48, { rise: 5 }).go(8);
  // The sail waits low over the last crater and rises after 12 m. The swing is his after 4 m, half a second after he has the bar (over the last 34 m of a piece
  // the game takes it away from him: so the piece in which it is his goes on to the ledge).
  k.air(0, 4, { canopy: [44, 11] }).air(4, OFF, { canopy: [44, 11] }).air(12, 13, { canopy: [88, 34] }).shot(0, LEDGE, { ease: 30, camDist: 11, camHeight: 4.4, camPitch: 10, camFov: 70, follow: .72 });
  post(k, OUT + 3, 6.7, 2.8, 'out on the first swing'); k.crate(BACK - 8, -6.6, 2.7).crate(BACK - 2, -6.6, 2.7); post(k, BACK + 4, -6.6, 2.7, 'out on the second swing');
  GATES.forEach((s, i) => { const way = i % 2 ? -1 : 1; slab(k, `${i + 1}, ${way < 0 ? 'go left' : 'go right'}`, s, way, { edge: 1, up: s - 5 * M - HEAD * 18 }); post(k, s + 3, way * 6.6, 2.7, `behind the ${['first', 'second', 'third'][i]} fire`); k.crate(s + 3 + M, way * 6.6, 3); });
  return k.end();
}
// The stick goes over three and a quarter beats before a slab: he is out there a beat before it. (The first time earlier: he comes to the kite with the stick to the right.)
const HANDS = { x: [[0, 0], [OUT - 4 * M, 1], [BACK - 3.25 * M, -1], ...GATES.map((s, i) => [s - 3.25 * M, i % 2 ? -1 : 1]), [OFF - 30, 0]] };
export function* ride(b, m, how) { yield* fly(b, how, HANDS); }
