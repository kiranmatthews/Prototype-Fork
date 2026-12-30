// The figure of the whole course once more, and this time what catches him is the kite.
export const name = 'To the kite'; export const lava = -5.2;
export function build(v) {
  v.floor(0, 7, 0, 'Before the last crater'); v.checkpoint(2.4, 0, 'before the crater under the kite'); v.row(4.8, 0, 2, 'Boxes before the last crater');
  // A crater 2.5 m shorter than the others: the bar hangs over its far lip, 19 m from the near one, and that is as far as the picture reaches ahead of him.
  // So he sees it, and the fruit that leads up to it, while he still stands at the near lip.
  const a = v.crater('Crater under the kite', 10.5, 0, { near: 3.5, up: 3.5, half: 6, decks: [3.5, 0], pools: [[9.2, 11.1]] }); v.lava(a.east, a.east + 14);
  v.mark({ lip: a.west, fire: a.pools[0][0], out: a.east, outY: a.eastY });
  // Where the kite waits: straight over the far lip. He has its bar within 2.5 m to either side, and from 2 m under this height to 5 m over it: so
  // whoever hangs over the lip has it, whether he presses Jump (as in every crater before) or not, early, late or low.
  // (Three fruit lead up from the lip to the bar, on the line he rises along.)
  v.fruit([a.east, a.eastY + 1.2], [a.east, a.eastY + 2.5], [a.east, a.eastY + 3.8]); return v.end(a.east, a.eastY + 2.8);
}
export function* ride(b, m) { yield* b.enter(m.lip); yield* b.hop(m.fire); yield* b.land(); yield* b.out(m.out, m.outY); yield* b.until(() => b.p.kiteTowing, { x: 1 }, 120, 'the kite'); }
