// The plunge. A rail runs down over the lava and into a crater: he slides in on it, goes over the fire on the speed it has given him, and out higher than
// ever; a net catches him up there and throws him on to the top.
export const name = 'The plunge'; export const lava = -5.8;
// The rail from its first point, half a metre past the edge (a rail that stands on his floor would trip him up): a level start to catch it on, then 3.4 m down and nearly flat again at its end, over the crater's floor.
const SLIDE = [[0, 0], [3.4, 0], [6, -.9], [9, -2.2], [12, -3], [14.6, -3.4]];
export function build(v) {
  v.floor(0, 11, 0, 'Before the plunge'); v.checkpoint(2.4, 0, 'before the plunge'); v.stack(6, 0, 2, 'Before the plunge'); v.rail(11.5, .4, SLIDE, 'The rail down into the crater');
  for (const [x, y] of [[18.3, -.9], [20.9, -2]]) v.crate(x, y, 'wood', 'On the rail');
  // Its near wall is one metre: he comes by rail. The fire is half a beat and his hop further on (at 23 m/s).
  const w = 24.7, floor = -4.2, a = v.crater('Crater under the rail', w, floor + 1, { near: 1, up: 5, half: 13.2, decks: [0, 0], pools: [[18.6, 20.7]] }); v.lava(11, w); const E = a.east, L = a.eastY;
  // He flies four metres over the brim. The net hangs two over it, a good metre out, so that he is past its edge on the way up; it throws him 5.6 m.
  v.net(E + 1.3, E + 6.6, L + 2, 'The net beyond the plunge'); v.lava(E, E + 7.2); const top = L + 6.6; v.floor(E + 7.2, E + 14, top, 'Out of the plunge'); v.row(E + 10, top, 2, 'Out of the plunge');
  v.mark({ edge: 11, fire: a.pools[0][0], out: E, outY: L, boxes: E + 11.5 }); return v.end(E + 14, top);
}
export function* ride(b, m) { yield* b.jump(m.edge, { short: 1.5, hold: 3 }); yield* b.tap(); yield* b.ride(); yield* b.land(); yield* b.hop(m.fire); yield* b.out(m.out, m.outY, { wait: 2 }); yield* b.bounce(); yield* b.land(); yield* b.to(m.boxes); }
