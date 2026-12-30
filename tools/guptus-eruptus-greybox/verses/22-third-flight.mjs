// The third flight, at 21.6 m/s: everything together. Left, right, left, a beat of rest between; then right and up at once, over a high sill, Jump held;
// a breath of plain night at the highest point; then left under a roof of fire, where Jump has to be let go; and down into right, left, right, with half a
// beat between two swings. (A swing takes two beats, so two is as fast as the kite can go; but then a slab he does not expect would leave him .25 s to
// answer it.) Last a gate: up over a low wall, and for the first time through the middle. Behind it lies the crater's rim.
import { BEAT, HEAD, fly, pace, post, slab } from './fire.mjs';
export const name = 'The third flight';
const FAST = 21.6, M = FAST * BEAT, BRINK = 56, LIFT = 52, A = LIFT + 3 * M, G = [0, 3, 6, 10, 15, 17.5, 20, 22.5, 26.5].map(q => A + q * M), OFF = G[8] + 38; // the ledge's end; where the kite lifts him off it; the first slab, three beats on; and how many beats from it to each of the nine
export function build(k) {
  k.go(60).go(G[8] - 60, { rise: 28 }).go(OFF - G[8]); k.air(LIFT, OFF).shot(0, OFF - 18, { ease: 30, camDist: 11, camHeight: 4.4, camPitch: 10, camFov: 70, follow: .72 });
  pace(k, 13, LIFT, FAST); k.path.release = k.path.length - 5;
  k.ledge(0, BRINK, { wide: 20, thick: 4, at: 10, where: 'the second ledge' }); k.crate(26.8, 0, 0).crate(43.6, 0, 0);
  const side = (i, way, edge, o) => slab(k, `${i + 9}, go ${way < 0 ? 'left' : 'right'}`, G[i], way, { edge, up: G[i - 1] - HEAD * FAST, ...o });
  side(0, -1, 2, { up: A - 62 }); post(k, G[0] + 7.5, -6.6, 2.7, 'behind the first fire of the third flight'); side(1, 1, 2); k.crate(G[1] + 3, 7, 3.7); side(2, -1, 2); post(k, G[2] + 3, -6.6, 2.7, 'before the corner');
  slab(k, '12, right and up', G[3], 1, { edge: 2, sill: 5, up: G[2] - HEAD * FAST }); post(k, G[3] + 3, 6.6, 2.7, 'behind the corner'); k.crate(G[3] + 3 + M / 2, 7.2, 7.2); // (that one hangs under him: he has it as he comes by)
  side(4, -1, 2.5, { up: G[4] - 34, roof: 5.6 }); post(k, G[4] + 4, -6.5, 2.7, 'behind the roof'); side(5, 1, 2.5); k.crate(G[5] + 3, 6.9, 3.6); side(6, -1, 2.5); k.crate(G[6] + 3, -6.9, 3.6); side(7, 1, 2.5); post(k, G[7] + 8, 6.6, 2.7, 'before the rim');
  slab(k, '17, over it', G[8], 0, { deep: 2, gate: 4.5, up: G[8] - 44 }); k.crate(G[8] + 3.6, -2.6, 3.5);
  return k.end();
}
const HANDS = { x: [[0, 0], [G[0] - 2.5 * M, -1], [G[1] - 2.5 * M, 1], [G[2] - 2.5 * M, -1], [G[3] - 2.4 * M, 1], [G[4] - 2.2 * M, -1], [G[5] - 2.1 * M, 1], [G[6] - 2.1 * M, -1], [G[7] - 2.1 * M, 1], [G[8] - 2.1 * M, 0]], up: [[0, false], [G[3] - 2.4 * M, true], [G[3] + 2.6 * M, false], [G[8] - 1.5 * M, true], [G[8] + 2 + .5 * M, false]] };
export function* ride(b, m, how) { yield* fly(b, how, HANDS); yield* b.land({}); }
