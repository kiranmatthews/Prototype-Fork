// Everything he has learnt, in one line and without a rest: crater, rope, a stone to take breath on (the second checkpoint), two planks that fall, the
// rail down, the crater under it, and the chimney. The longest verse of the climb: 13 s; a death costs half of it.
export const name = 'All of it'; export const lava = -6.4;
// The rail: level for one stride, then down. It gives him 24 m/s, which is what the last crater is built for.
const SLIDE = [[0, 0], [2.6, 0], [5.6, -1.4], [9.2, -3.7], [12.6, -5.3], [15, -5.9]];
export function build(v) {
  // The crater, out over its far wall, and a rope is there. (Its end hangs 1.8 m under the brim: so it catches whoever leaves late and low as well, wherever it swings.)
  v.floor(0, 6, 0, 'Before all of it'); v.checkpoint(2.4, 0, 'before all of it');
  const a = v.crater('Crater under the rope', 10, 0, { up: 4.5 }), E = a.east, L = a.eastY;
  v.rope(E + 2.8, L + 9.4, 11.2, .14, 3, 0, 'The rope that catches him');
  // The stone in the middle: he comes down on it 6 to 8 m past the rope's lip.
  const s0 = E + 7, s1 = s0 + 9, S = L + 1.2; v.floor(s0, s1, S, 'A stone in the middle'); v.checkpoint(s0 + 4.2, S, 'before the planks and the rail');
  // Two planks, a running hop (8.4 m) from the one to the other, each a step up.
  const p1 = s1 + 2.4, p2 = p1 + 8.4 - 2, P1 = S + 1.2, P2 = P1 + 1.2; v.crumble(p1, p1 + 4.4, P1, 'First plank'); v.crumble(p2, p2 + 4.4, P2, 'Second plank');
  // The rail begins a step past the plank and a little under it: who hops onto it, who runs onto it and who is late all land on it.
  const e = p2 + 4.4, rx = e + .5, ry = P2 + .1; v.rail(rx, ry, SLIDE, 'The rail down');
  // (two boxes sit on the rail, half a beat apart: whoever grinds goes through them)
  for (const dx of [5.6, 9.8]) v.crate(rx + dx, ry + (dx < 9.2 ? -1.4 - (dx - 5.6) * .639 : -3.7 - (dx - 9.2) * .471) + .05, 'wood', 'Box on the rail');
  // The crater under the rail. A long flat: he comes down 7 m into it at 24 m/s and has 14 m before the fire.
  const w = rx + 13.4, floor = ry - 6.6, b = v.crater('Crater under the rail', w, floor + 1, { near: 1, up: 5, half: 13, decks: [0, 0], pools: [[18.6, 21.2]] }), F = b.east, M = b.eastY;
  v.lava(E, w);
  // The chimney: two bare faces 4.8 m apart; the near one begins 4 m over the lip, so that he flies in under it. Five kicks.
  const right = F + 3, left = right - 4.8, top = M + 15.2; v.wall(right, right + .5, lava, top - 1, 'The far face'); v.wall(left - 1, left, M + 4, top + 3, 'The near face'); v.lava(F, right);
  v.floor(right, right + 9, top, 'Over the chimney', { back: .5 }); v.row(right + 5, top, 3, 'Boxes over the chimney');
  v.mark({ lip: a.west, f1: a.pools[0][0], o1: E, o1Y: L, stone: s0 + 2, s1, e1: p1 + 4.4, e2: e, f2: b.pools[0][0], o2: F, o2Y: M, left, right, topY: top });
  return v.end(right + 9, top);
}
export function* ride(b, m, { cp }) {
  if (!cp) { yield* b.enter(m.lip); yield* b.hop(m.f1); yield* b.out(m.o1, m.o1Y, { wait: 2 }); yield* b.caught({ x: 1 }); yield* b.swing(); yield* b.land(); }
  yield* b.jump(m.s1, { short: 1.3 }); yield* b.land(); yield* b.jump(m.e1, { short: 1.3 }); yield* b.land(); yield* b.jump(m.e2, { short: 1.3 }); yield* b.tap(); yield* b.ride(); yield* b.land();
  yield* b.hop(m.f2); yield* b.out(m.o2, m.o2Y, { wait: 2 }); yield* b.faces(m.left, m.right, m.topY);
}
