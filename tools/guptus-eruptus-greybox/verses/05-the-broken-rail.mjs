// A rail that runs down over the lava, breaks off, and goes on again a jump further: onto it with Grind, a hop over the break, off its end and down onto
// a net. The net throws him at a rope, and the rope takes his board: he swings off it and is on his feet, as the mill behind it wants him.
export const name = 'The broken rail'; export const lava = -5.8;
export function build(v) {
  v.floor(0, 11, 0, 'Before the rail'); v.checkpoint(3, 0, 'before the broken rail');
  // The first piece begins 40 cm past the brink and at his shins, so that a running hop with Grind is on it at once; it falls 2.3 m, which takes him from 9 to 16 m/s.
  v.rail(11.4, .2, [[0, 0], [1.6, .35], [5.4, -1.5], [9, -2.1], [13, -2.3]], 'The rail');
  // The break is 4 m wide and the second piece .9 m higher than the end of the first: whoever only holds Grind falls short of it. A hop at 16 m/s carries 8.6 m, so it may come anywhere on the last 4.5 m.
  v.rail(28.4, -1.2, [[0, 0], [10, 0], [12, .5]], 'The rail after the break');
  v.lava(11, 55.4); v.net(43, 50, -2.2, 'The net under its end');
  // He comes past it half a second after the net, 4 to 7 m over the net's height: the rope reaches from below that to far above it, so it has him however fast he is, with Jump held on the net or without.
  v.rope(51.6, 13, 10.4, .11, 3, 0, 'The rope over the net'); v.floor(55.4, 61.4, 4.4, 'After the rope');
  v.row(6, 0, 2, 'Before the rail'); v.crate(20.6, -2, 'wood', 'On the rail'); v.crate(26.4, -.5, 'wood', 'Over the break'); v.crate(35.6, -1.2, 'wood', 'On the rail after the break');
  v.crate(54, 4.6, 'wood', 'Behind the end of the swing, a Spin', { z: -1.3 }); v.row(58.4, 4.4, 2, 'After the rope');
  v.mark({ edge: 11, hop: 21.3 }); return v.end(61.4, 4.4);
}
export function* ride(b, m, { all }) {
  yield* b.jump(m.edge, { short: 1.5, hold: 3 }); yield* b.tap(); yield* b.ride(m.hop); yield* b.tap({}); yield* b.ride();
  yield* b.bounce(); yield* b.caught({ x: 1 }); yield* b.swing(); if (all) yield* b.spin(); yield* b.land();
}
