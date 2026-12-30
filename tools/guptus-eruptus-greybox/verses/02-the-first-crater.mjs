// THE FIRST CRATER: the same figure on the board and in the round. Drop in, hop the fire, out over the far lip, be caught.
//
// Twice the same pipe. The first is dry: in the middle of its floor, exactly where the fire will be, lie two boxes, and all he can do wrong is swing
// back and try again. The second has the fire where the boxes lay. After it no floor waits behind the lip, but a rope.
export const name = 'The first crater';
export const lava = -5.6;

/** Where the fire lies, in metres from the near lip: a beat and a half after he has dropped in. */
const FIRE = [9.8, 11.9];
/** Both pipes: in over a wall of 3.5 m, out over one of 4.5 m, so that each is a step up. */
const PIPE = { up: 4.5 };

export function build(v) {
  v.floor(0, 6, 0, 'Before the craters'); v.checkpoint(2.4, 0, 'before the first crater');
  const a = v.crater('The dry crater', 10, 0, { ...PIPE, decks: [4, 2], pools: [] });
  v.row(a.west + FIRE[0] - .1, a.floor, 2, 'Boxes where the fire will be'); v.crate(a.east + 1.6, a.eastY + 3.9, 'wood', 'Box over the lip');
  v.floor(a.end, a.end + 5, a.eastY, 'Between the craters'); v.drum(a.end + 3, a.eastY, 'Boxes between the craters');
  const c = v.crater('The first crater', a.end + 9, a.eastY, { ...PIPE, decks: [4, 0], pools: [FIRE] }), E = c.east, L = c.eastY;
  // (The rope's end hangs 1.8 m under the brim: so it catches whoever leaves late and low as well, wherever it swings.)
  // It hangs where the hang carries him, and so near to the floor beyond it that he may let go at any moment of its swing: nobody waits here.
  v.rope(E + 2.8, L + 9.4, 11.2, .14, 3, 0, 'The rope that catches him'); v.lava(E, E + 6.3, L - 5.5);
  v.floor(E + 6.3, E + 12.3, L + 1.5, 'Where the rope sets him down');
  v.mark({ lip1: a.west, boxes: a.west + FIRE[0], out1: a.east, out1Y: a.eastY, lip2: c.west, fire2: c.pools[0][0], out2: E, out2Y: L }); return v.end(E + 12.3, L + 1.5);
}

export function* ride(b, m) {
  yield* b.enter(m.lip1); yield* b.out(m.out1, m.out1Y); yield* b.land();
  yield* b.enter(m.lip2); yield* b.hop(m.fire2); yield* b.out(m.out2, m.out2Y); yield* b.caught({ x: 1 }); yield* b.swing(); yield* b.land();
}
