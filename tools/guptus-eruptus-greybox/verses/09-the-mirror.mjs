// The mirror. The far wall is too high to leave by, and closed on top by the crater above it: he rolls back down, hops the same fire the other way, and is
// out over the brim he came in by. There, over his own way in, hangs a ladder; from it he leaps into the crater above, which goes on to the right.
export const name = 'The mirror'; export const lava = -5.2;
export function build(v) {
  v.floor(0, 6, 0, 'Before the mirror'); v.checkpoint(2.4, 0, 'before the wall that is too high'); v.stack(5.4, 0, 2, 'Before the mirror');
  // 7.6 m of wall: he comes 6.5 m up it, with Jump held to its very edge, and there the crater above lies on it like a lid. The rock behind it (2.5) closes the rest.
  // The fire is 40 cm narrower than usual: the second time he comes over it he does 26 m/s, and a step is half a metre.
  const a = v.crater('Crater with the high wall', 10, 0, { up: 7.6, half: 7.6, decks: [4, 2.5], pools: [[9.9, 11.6]] });
  // The ladder hangs in the picture from the first step on: over his head at the checkpoint, up on the left when he comes back. Its lowest rung is at 6.4 m:
  // too high for a jump from the floor (or nobody would ride the crater), right for whoever is thrown up over the brim (he meets it at 7.4 m).
  v.ropeLadder(7, 11, 4.6, { amp: .08, nm: 'The ladder over the way in' });
  // Fruit draws the way he flies: straight up over the brim, and over to the ladder. (No box there: a box over his head takes all the way he has up.)
  v.fruit([10, 1.6], [10, 3], [9.8, 4.4], [9.4, 5.7], [8.9, 6.9], [8.3, 7.9]);
  const b = v.crater('Crater above', 15, 8.5, { up: 4.5, decks: [0, 2], hangs: .8 }); v.floor(11.2, 15, 8.5, 'The way into the crater above', { body: false }); v.drum(13.6, 8.5, 'Before the crater above');
  v.crate(b.east + 1.6, b.eastY + 3.9, 'wood', 'The top note'); v.floor(b.end, b.end + 6, b.eastY, 'Beyond the mirror'); v.row(b.end + 1.4, b.eastY, 2, 'Beyond the mirror');
  v.mark({ lip: a.west, fire: a.pools[0][0], back: a.pools[0][1], east: a.east, lip2: b.west, lip2Y: b.westY, fire2: b.pools[0][0], out2: b.east, out2Y: b.eastY, boxes: b.end + 3.6 }); return v.end(b.end + 6, b.eastY);
}
export function* ride(b, m) {
  const { p } = b, L = { x: -1 }; yield* b.enter(m.lip); yield* b.hop(m.fire);
  yield* b.until(() => p.pos.x > m.east - 5 && p.pos.x < p.prevPos.x, { x: 1 }, 200, 'the turn'); yield* b.hop(m.back, { way: -1 });
  // out to the left as he got out to the right before: Jump in the hang, the stick over the brim
  yield* b.until(() => p.vertAir && p.pos.x < m.lip + 3, L, 300, 'the hang over the way in'); b.left = null; yield* b.hold(L, Math.max(0, 3 + b.slip())); yield* b.hold({ x: -1, jump: true }, 4); yield* b.caught(L);
  yield* b.hold({ y: 1 }, 6); yield* b.climb(m.lip2Y - .3); yield* b.leap(); yield* b.land();
  yield* b.enter(m.lip2); yield* b.hop(m.fire2); yield* b.out(m.out2, m.out2Y, { wait: 2 }); yield* b.land(); yield* b.to(m.boxes);
}
