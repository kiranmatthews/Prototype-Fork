// Silence. A round stone in the middle of the crusted lake: his feet strike it on ONE, and then nothing moves and nothing sounds until he goes on. It is a dial
// without a hand. All that is to come stands round him, asleep under the same black crust.
import { rad, range } from '../kit.mjs';
import { pool, strip } from '../look.mjs';
import { LAKE, bowl } from './crater.mjs';
export const title = 'The drum';
export function lay(line) {
  line.go(3).bend(20, 94.05).go(2);
}

const R = 15;
export function draw(c) {
  const [x, y, z] = c.square(0, 3, 9, 0); // its middle: 9 m on from where the kite lets him go, and 3 to the right
  const ring = (r, wide, from, to) => { const on = (a, r) => [x + r * Math.sin(rad(a)), y + .03, z - r * Math.cos(rad(a))], A = range(from, to, 6); return { nm: 'A dial without a hand', ...strip(A.map(a => on(a, r)), A.map(a => on(a, r - wide)), { color: '#8f8a9c', solid: false, castShadow: false }) }; };
  c.draw('The drum', b => b.drum([x, y - 6, z], R - .8, R, 6, 48, c.C.floor), { solid: true });
  c.put(ring(13.4, .35, 0, 360), ring(12.7, 1.5, -3, 3), ring(12.7, 1.5, 177, 183), );
  c.checkpoint(4, { u: 1.4, nm: 'Checkpoint · The drum' }); // (beside the place where he comes down: its jingle belongs to the blow, and then it is quiet)
  c.put(pool('Lava under the crust', bowl(c), y + LAKE, { kills: true }));
  // Here he goes where the picture says: up is north, right is east, as far as the middle of the fourth flagstone, where the road itself runs north. So the picture never turns, and he sees every answer come out of the wall as he knocks.
  c.steer('By the compass, as far as the fourth flagstone', [[x - 17, x + 48], 0, [c.p(64.7)[2], z + 24]], 'S');
  c.lens('The whole last act, asleep', [[x - 39, x + 17], [y - 30, y + 34], [z - 40, z + 15]], 14, { from: 155, back: 42, tilt: 14, aim: 2.4, fov: 60 });
}
export const legs = [
  { name: 'He strikes the drum', from: 1, *go(r) { yield* r.bank(4); } },
  { name: 'Silence', from: 4, *go(r) { yield* r.stand(.4); yield* r.run(24); } },
];
