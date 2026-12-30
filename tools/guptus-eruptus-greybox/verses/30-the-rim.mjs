// Where the kite lets go of him. He falls 5 m onto the rim, and four planks go down from it like a stair, into the volcano. (The lava lies higher here
// than under the great crater after it, so that he sees what he hops over: that is why the end is two files.)
import { GR } from '../parts.mjs';
export const name = 'The rim'; export const lava = -11.6;
export function build(v) {
  // The kite carries him north, away from the viewer, and lets go of him 5 m before the line: he comes down on it, up to 5 m to either side of x = 0.
  // The floor is wide (x -15 to +11) and deep towards the viewer (z -3 to +9), so that he sees from the kite where he will land.
  const T = -5; v.floor(-15, 11, T, 'The rim, where he comes down', { thick: 3, p: [-2, T - 1.5, 3], s: [26, 3, 12] });
  // He flies in over the front of it. Once he stands there a rail nobody sees, 3 m high, keeps him from its front edge and leads him to the line.
  v.add({ t: 'wallpath', p: [0, T, 0], pts: [[-15.3, 3.3, 0, 0], [0, 3.3, 0, 0], [10.2, .83, 0, 0], [12.6, .83, 0, 0]], w: .6, rise: 3, collisionHeight: 3, invisible: true, containment: true, glide: true, grp: GR.camera, nm: 'Leads him to the line' });
  v.checkpoint(3.4, T, 'on the rim'); v.row(5.8, T, 3, 'Boxes on the rim');
  // The planks: a running hop apart (8.4 m, two beats), each .7 m lower.
  const e = [11]; for (let i = 0; i < 4; i++) { const x = 11 + i * 8.4, y = T - .7 * (i + 1); v.crumble(x + 3.2, x + 8.4, y, `Plank ${i + 1}, going down`); e.push(x + 8.4); }
  const end = e[4] + 3, B = T - 3.5; v.lava(11, end);
  v.mark(Object.fromEntries(e.map((x, i) => [`e${i}`, x]))); return v.end(end, B);
}
export function* ride(b, m) { for (let i = 0; i < 5; i++) { yield* b.jump(m[`e${i}`], { short: 1.3 }); yield* b.land(); } }
