// Three craters that share their brims, each a step higher than the last: the hop over the fire comes round every four beats, and he goes into each faster than into the one before.
// Jump held up a wall takes him four metres higher out of it, through the boxes that hang there.
export const name = 'Uphill'; export const lava = -5.2;
// The far walls are 1.5 m higher than the near ones, so every brim is that much higher. The fire of the second and third lies .6 m further on: he comes down into them out of the air.
const NEAR = 3.5, UP = 5, LAST_UP = 4, HALF = 6.5;
export function build(v) {
  v.floor(0, 6, 0, 'Before the three craters'); v.checkpoint(2.4, 0, 'before three craters uphill');
  const crater = (nm, west, lip, up, decks, fire) => v.crater(`Uphill, ${nm}`, west, lip, { near: NEAR, up, half: HALF, decks, pools: [fire] });
  const one = crater('first', 9.5, 0, UP, [3.5, 0], [9.6, 11.7]), two = crater('second', one.east, one.eastY, UP, [0, 0], [10.2, 12.4]), three = crater('third', two.east, two.eastY, LAST_UP, [0, 0], [10.2, 12.4]);
  // A box where he is highest over each brim, and more of them over it for whoever held Jump.
  for (const [q, y, more] of [[one, 3.6, [7.6, 8.56]], [two, 4.6, [8.6, 9.56]], [three, 5.4, [8.6]]]) { v.crate(q.east + 1.3, q.eastY + y, 'wood', 'At the top of the hang'); for (const h of more) v.crate(q.east + 1.6, q.eastY + h, 'wood', 'Over the top of the hang, Jump held up the wall'); }
  // The far bank stands 1.8 m past the last brim: out of the hang he comes down on it whatever he does.
  const bank = three.east + 1.8, top = three.eastY + 1.5; v.lava(three.east, bank, three.eastY - 5); v.floor(bank, bank + 7, top, 'Over the third crater', { body: -5 });
  [one, two, three].forEach((q, i) => v.mark({ [`lip${i}`]: q.west, [`fire${i}`]: q.pools[0][0], [`out${i}`]: q.east, [`out${i}Y`]: q.eastY })); return v.end(bank + 7, top);
}
export function* ride(b, m, { all }) {
  yield* b.enter(m.lip0);
  for (const i of [0, 1, 2]) { if (i) yield* b.land(); yield* b.hop(m[`fire${i}`]); yield* b.land(); yield* b.out(m[`out${i}`], m[`out${i}Y`], { pump: all }); }
  yield* b.land();
}
